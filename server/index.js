import "dotenv/config";
import { createServer } from "node:http";
import { createHash, timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
import { ZodError } from "zod";
import { Store, AppError } from "./store.js";
import { OpenRouter, DEFAULT_MODELS } from "./openrouter.js";
import { defaultSettings, normalizeSettings, MODEL_PHASES } from "./settings.js";
import { studyRequest, chatRequest, speechRequest } from "./schemas.js";

const root = fileURLToPath(new URL("../", import.meta.url));
function integer(name, fallback, max) {
  const value = Number(process.env[name] || fallback);
  if (!Number.isInteger(value) || value < 1 || value > max)
    throw new Error(`${name} non valido.`);
  return value;
}
const store = new Store(
  process.env.AITINO_DATA_PATH || resolve(root, ".data/aitino.sqlite"),
  {
    daily: integer("AI_DAILY_LIMIT", 45, 1000),
    minute: integer("AI_MINUTE_LIMIT", 15, 60),
    perUser: integer("AI_USER_DAILY_LIMIT", 12, 1000),
  },
);
const configuredModels = Object.fromEntries(
  Object.entries(DEFAULT_MODELS).map(([kind, defaults]) => {
    const list =
      process.env[`OPENROUTER_${kind.toUpperCase()}_MODELS`]
        ?.split(",")
        .map((v) => v.trim())
        .filter(Boolean) || defaults;
    if (list.some((v) => !v.endsWith(":free")))
      throw new Error(
        "Nel file .env sono consentiti solo ID :free. Per i modelli a pagamento usa la dashboard.",
      );
    return [kind, list];
  }),
);
// Valori di partenza presi dall'ambiente; poi la dashboard puo' sovrascriverli.
const envDefaults = {
  models: configuredModels,
  maxAttempts: integer("AI_MAX_ATTEMPTS", 4, 8),
  limits: store.limits,
};
let settings = defaultSettings(envDefaults);
try {
  const stored = store.readSettings();
  if (stored) settings = normalizeSettings(stored, defaultSettings(envDefaults));
} catch {
  console.warn(
    "[AiTino] Impostazioni salvate non valide: uso i valori predefiniti.",
  );
}
store.limits = { ...settings.limits };
const adminToken = process.env.ADMIN_TOKEN || "";
if (adminToken && adminToken.length < 8)
  throw new Error("ADMIN_TOKEN deve avere almeno 8 caratteri.");
const router = new OpenRouter({
  key: process.env.OPENROUTER_API_KEY,
  store,
  models: configuredModels,
  maxAttempts: envDefaults.maxAttempts,
  settings,
});
const supabaseUrl = process.env.SUPABASE_URL;
const anonKey = process.env.SUPABASE_ANON_KEY;
const auth =
  supabaseUrl && anonKey
    ? createClient(supabaseUrl, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
// Client amministrativo (service role): usato solo dagli endpoint della
// dashboard per elencare gli iscritti e assegnarne il ruolo. Se manca, la
// sezione "Iscritti" avverte invece di fallire in modo opaco.
const adminAuth =
  supabaseUrl && serviceKey
    ? createClient(supabaseUrl, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;
const production = process.env.NODE_ENV === "production";
const origins = new Set(
  (
    process.env.APP_ORIGINS ||
    "http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:3001"
  )
    .split(",")
    .map((v) => v.trim()),
);
const traffic = new Map();

function send(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}
async function body(req) {
  if (!/^application\/json\b/i.test(req.headers["content-type"] || ""))
    throw new AppError(415, "Formato non supportato.");
  let size = 0;
  const parts = [];
  const maxSize = 12 * 1024 * 1024;
  const tooLarge = () =>
    new AppError(
      413,
      "Le immagini sono troppo grandi. Carica meno pagine o usa foto piu piccole.",
    );
  if (Number(req.headers["content-length"]) > maxSize) throw tooLarge();
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > maxSize) throw tooLarge();
    parts.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString());
  } catch {
    throw new AppError(400, "Dati della richiesta non validi.");
  }
}
function normalizeRole(value) {
  const role = String(value || "free");
  return Object.prototype.hasOwnProperty.call(settings.roles || {}, role)
    ? role
    : "free";
}
function roleLimits(user) {
  const limits = settings.roles[user.role];
  return user.guest ? { ...limits, perUser: settings.limits.perUser } : limits;
}
async function actor(req) {
  const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
  if (token) {
    if (!auth)
      throw new AppError(
        503,
        "L'autenticazione non e configurata sul server.",
        0,
        "AUTH_NOT_CONFIGURED",
      );
    const { data, error } = await auth.auth
      .getUser(token)
      .catch(() => ({ data: null, error: null }));
    if ((!data && !error) || (error && (!error.status || error.status >= 500)))
      throw new AppError(
        503,
        "Non riusciamo a verificare la sessione. Riprova tra poco.",
        15,
        "AUTH_UNAVAILABLE",
      );
    if (error || !data?.user)
      throw new AppError(401, "Sessione scaduta. Accedi nuovamente.");
    // Il ruolo vive nei metadati applicativi: solo il service role puo' scriverli,
    // quindi l'utente non puo' autoassegnarsi un piano.
    return { id: data.user.id, role: normalizeRole(data.user.app_metadata?.role) };
  }
  if (process.env.AI_ALLOW_GUEST !== "true" && production)
    throw new AppError(401, "Accedi per usare l'AI.");
  // Do not trust forwarded IPs: the future reverse proxy must be explicitly configured.
  return {
    id: createHash("sha256")
      .update(req.socket.remoteAddress || "guest")
      .digest("hex"),
    role: "free",
    guest: true,
  };
}
function throttle(req) {
  const ip = req.socket.remoteAddress || "";
  const now = Date.now();
  const previous = traffic.get(ip);
  const current =
    previous && previous.until > now ? previous : { n: 0, until: now + 60000 };
  current.n++;
  traffic.set(ip, current);
  if (traffic.size > 10000)
    for (const [key, entry] of traffic)
      if (entry.until <= now) traffic.delete(key);
  if (current.n > 60)
    throw new AppError(429, "Troppe richieste. Attendi un minuto.", 60);
}
function adminGuard(req) {
  if (!adminToken)
    throw new AppError(
      503,
      "La dashboard non e attiva: imposta ADMIN_TOKEN sul server.",
      0,
      "ADMIN_NOT_CONFIGURED",
    );
  const provided = Buffer.from(String(req.headers["x-admin-token"] || ""));
  const expected = Buffer.from(adminToken);
  if (
    provided.length !== expected.length ||
    !timingSafeEqual(provided, expected)
  )
    throw new AppError(
      401,
      "Token della dashboard non valido.",
      0,
      "ADMIN_UNAUTHORIZED",
    );
}
async function adminSettingsResponse() {
  const catalog = {};
  for (const phase of MODEL_PHASES)
    catalog[phase] = await router.listForAdmin(phase);
  return {
    settings,
    defaults: defaultSettings(envDefaults),
    catalog,
    quota: store.usage(),
    aiConfigured: !!router.key,
    usersConfigured: !!adminAuth,
  };
}
function adminUsersRequired() {
  if (!adminAuth)
    throw new AppError(
      503,
      "Elenco iscritti non disponibile: configura SUPABASE_SERVICE_ROLE_KEY sul server.",
      0,
      "ADMIN_USERS_UNAVAILABLE",
    );
}
async function adminUsersResponse() {
  adminUsersRequired();
  const { data, error } = await adminAuth.auth.admin.listUsers({
    page: 1,
    perPage: 200,
  });
  if (error)
    throw new AppError(
      502,
      "Supabase non ha restituito l elenco degli iscritti.",
      0,
      "ADMIN_USERS_FAILED",
    );
  const users = (data?.users || [])
    .map((user) => ({
      id: user.id,
      email: user.email || "",
      role: normalizeRole(user.app_metadata?.role),
      createdAt: user.created_at || "",
      lastSignInAt: user.last_sign_in_at || "",
      confirmed: !!user.email_confirmed_at,
    }))
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return { users, roles: Object.keys(settings.roles || {}) };
}
function applySettings(next) {
  settings = store.writeSettings(next);
  store.limits = { ...settings.limits };
  // Il router legge le impostazioni a ogni richiesta: basta aggiornare il riferimento.
  router.settings = settings;
  router.invalidate();
  return settings;
}
const mime = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".map": "application/json",
  ".txt": "text/plain",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".mp3": "audio/mpeg",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
};
// Nome file con hash del contenuto (es. index-a1b2c3d4.js): Vite lo genera a
// ogni build, quindi il file e' immutabile e si puo' mettere in cache a lungo.
const HASHED_ASSET = /-[A-Za-z0-9_-]{8,}\.[^./]+$/;

export const server = createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Cache-Control", "no-store");
  const controller = new AbortController();
  res.on("close", () => {
    if (!res.writableEnded) controller.abort();
  });
  try {
    const path = new URL(req.url, "http://localhost").pathname;
    if (path.startsWith("/api/")) {
      if (req.method === "GET" && path === "/api/health") {
        return send(res, 200, {
          ok: true,
          aiConfigured: !!router.key,
          authConfigured: !!auth,
          adminConfigured: !!adminToken,
          paidModels: settings.allowPaidModels,
          quota: store.usage(),
          speech: "OpenRouter configurato, lettura browser di riserva",
        });
      }
      throttle(req);
      if (path === "/api/admin/settings") {
        adminGuard(req);
        if (req.method === "GET")
          return send(res, 200, await adminSettingsResponse());
        if (req.method === "PUT") {
          const patch = await body(req);
          const next =
            patch?.reset === true
              ? defaultSettings(envDefaults)
              : normalizeSettings(patch, settings);
          applySettings(next);
          return send(res, 200, await adminSettingsResponse());
        }
        throw new AppError(405, "Metodo non consentito.");
      }
      if (path === "/api/admin/users" || path.startsWith("/api/admin/users/")) {
        adminGuard(req);
        if (req.method === "GET" && path === "/api/admin/users")
          return send(res, 200, await adminUsersResponse());
        if (req.method === "PUT" && path.startsWith("/api/admin/users/")) {
          adminUsersRequired();
          const id = decodeURIComponent(path.slice("/api/admin/users/".length));
          if (!id) throw new AppError(400, "Iscritto non valido.");
          const patch = await body(req);
          const role = String(patch?.role || "");
          if (!Object.prototype.hasOwnProperty.call(settings.roles || {}, role))
            throw new AppError(400, "Ruolo non valido.");
          const { error } = await adminAuth.auth.admin.updateUserById(id, {
            app_metadata: { role },
          });
          if (error)
            throw new AppError(
              502,
              "Impossibile aggiornare il ruolo su Supabase.",
              0,
              "ADMIN_USERS_FAILED",
            );
          return send(res, 200, { id, role });
        }
        throw new AppError(405, "Metodo non consentito.");
      }
      if (req.method === "GET" && path === "/api/me") {
        if (req.headers.origin && !origins.has(req.headers.origin))
          throw new AppError(403, "Origine non consentita.");
        const me = await actor(req);
        const limits = roleLimits(me);
        return send(res, 200, {
          role: me.role,
          maxPages: limits.maxPages,
          allowAudio: limits.allowAudio,
          perUser: limits.perUser,
          counts: settings.counts,
        });
      }
      if (req.method !== "POST")
        throw new AppError(404, "Endpoint non trovato.");
      if (req.headers.origin && !origins.has(req.headers.origin))
        throw new AppError(403, "Origine non consentita.");
      const user = await actor(req);
      const limits = roleLimits(user);
      if (path === "/api/speech" && limits.allowAudio !== true)
        throw new AppError(403, "La generazione audio non è attiva per il tuo piano.", 0, "AUDIO_DISABLED");
      const input = await body(req);
      if (path === "/api/study") {
        const parsed = studyRequest.parse(input);
        if (parsed.images.length > limits.maxPages)
          throw new AppError(
            400,
            `Puoi caricare al massimo ${limits.maxPages} pagine per volta con il tuo piano.`,
            0,
            "TOO_MANY_PAGES",
          );
        return send(
          res,
          200,
          await router.run(
            parsed.images.length ? "vision" : "text",
            parsed,
            user.id,
            controller.signal,
            { perUserLimit: limits.perUser },
          ),
        );
      }
      if (path === "/api/chat")
        return send(
          res,
          200,
          await router.run(
            "chat",
            chatRequest.parse(input),
            user.id,
            controller.signal,
            { perUserLimit: limits.perUser },
          ),
        );
      if (path === "/api/speech") {
        const result = await router.run(
          "speech",
          speechRequest.parse(input),
          user.id,
          controller.signal,
          { perUserLimit: limits.perUser },
        );
        res.writeHead(200, {
          "Content-Type": "audio/mpeg",
          "X-Aitino-Cache": result.cached ? "hit" : "miss",
          "X-Aitino-Model": result.model || "cache",
        });
        return res.end(result.audio);
      }
      throw new AppError(404, "Endpoint non trovato.");
    }
    if (req.method !== "GET" && req.method !== "HEAD")
      throw new AppError(405, "Metodo non consentito.");
    const dist = resolve(root, "dist");
    const decoded = decodeURIComponent(path);
    let file = resolve(dist, `.${decoded}`);
    if (file !== dist && !file.startsWith(dist + sep))
      throw new AppError(403, "Percorso non consentito.");
    if (decoded === "/" || !extname(decoded))
      file = resolve(dist, "index.html");
    let content;
    try {
      content = await readFile(file);
    } catch {
      throw new AppError(
        404,
        "Pagina non trovata. Esegui npm run build oppure usa npm run dev.",
      );
    }
    // Cache busting: gli asset con hash nel nome (generati da Vite in /assets/)
    // sono immutabili e restano in cache a lungo; l'HTML e i file senza hash
    // vengono sempre rivalidati, cosi' dopo un deploy il browser carica subito
    // la nuova interfaccia e i relativi asset.
    const immutable =
      decoded.startsWith("/assets/") && HASHED_ASSET.test(decoded);
    res.setHeader(
      "Cache-Control",
      immutable ? "public, max-age=31536000, immutable" : "no-cache",
    );
    res.writeHead(200, {
      "Content-Type": mime[extname(file)] || "application/octet-stream",
    });
    res.end(req.method === "HEAD" ? undefined : content);
  } catch (error) {
    if (res.destroyed) return;
    // Se la risposta e' gia' iniziata non si puo' riscrivere: si chiude e basta.
    if (res.headersSent) {
      res.end();
      return;
    }
    const status =
      error instanceof ZodError || error instanceof URIError
        ? 400
        : error instanceof AppError
          ? error.status
          : 500;
    const code =
      error instanceof AppError
        ? error.code
        : error instanceof ZodError
          ? "VALIDATION"
          : error instanceof URIError
            ? "BAD_REQUEST"
            : "INTERNAL";
    if (status === 413) res.setHeader("Connection", "close");
    if (error?.retryAfter)
      res.setHeader("Retry-After", String(error.retryAfter));
    send(res, status, {
      error:
        error instanceof ZodError
          ? req.url?.startsWith("/api/study")
            ? "Controlla che siano immagini JPEG, PNG o WebP e carica al massimo quattro pagine."
            : "Controlla il testo e la lunghezza del messaggio."
          : error instanceof URIError
            ? "Indirizzo non valido."
            : status === 500
              ? "Errore interno. Riprova tra poco."
              : error.message,
      code,
    });
    if (status === 500) console.error("[AiTino]", error?.name || error);
  }
});
server.requestTimeout = 120000;
server.headersTimeout = 15000;
server.listen(
  integer("PORT", 3001, 65535),
  production ? "0.0.0.0" : "127.0.0.1",
  () => {
    console.log("AiTino API pronta sulla porta", process.env.PORT || 3001);
  },
);
for (const event of ["SIGINT", "SIGTERM"])
  process.on(event, () =>
    server.close(() => {
      store.close();
      process.exit(0);
    }),
  );
