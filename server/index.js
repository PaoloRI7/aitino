import "dotenv/config";
import { createServer } from "node:http";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
import { ZodError } from "zod";
import { Store, AppError } from "./store.js";
import { OpenRouter, DEFAULT_MODELS } from "./openrouter.js";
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
    minute: integer("AI_MINUTE_LIMIT", 15, 20),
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
      throw new Error("Sono consentiti solo ID :free.");
    return [kind, list];
  }),
);
const router = new OpenRouter({
  key: process.env.OPENROUTER_API_KEY,
  store,
  models: configuredModels,
  maxAttempts: integer("AI_MAX_ATTEMPTS", 2, 3),
});
const supabaseUrl = process.env.SUPABASE_URL;
const anonKey = process.env.SUPABASE_ANON_KEY;
const auth =
  supabaseUrl && anonKey
    ? createClient(supabaseUrl, anonKey, {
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
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 12 * 1024 * 1024)
      throw new AppError(413, "Carica al massimo quattro foto ridimensionate.");
    parts.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString());
  } catch {
    throw new AppError(400, "Dati della richiesta non validi.");
  }
}
async function actor(req) {
  const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
  if (token) {
    if (!auth)
      throw new AppError(503, "Autenticazione non configurata sul server.");
    const { data, error } = await auth.auth.getUser(token);
    if (error || !data.user)
      throw new AppError(401, "Sessione scaduta. Accedi nuovamente.");
    return data.user.id;
  }
  if (process.env.AI_ALLOW_GUEST !== "true" && production)
    throw new AppError(401, "Accedi per usare l AI.");
  // Do not trust forwarded IPs: the future reverse proxy must be explicitly configured.
  return createHash("sha256")
    .update(req.socket.remoteAddress || "guest")
    .digest("hex");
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
const mime = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
};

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
          quota: store.usage(),
          speech: "OpenRouter gratuito, lettura browser di riserva",
        });
      }
      throttle(req);
      if (req.method !== "POST")
        throw new AppError(404, "Endpoint non trovato.");
      if (req.headers.origin && !origins.has(req.headers.origin))
        throw new AppError(403, "Origine non consentita.");
      const user = await actor(req);
      const input = await body(req);
      if (path === "/api/study") {
        const parsed = studyRequest.parse(input);
        return send(
          res,
          200,
          await router.run(
            parsed.images.length ? "vision" : "text",
            parsed,
            user,
            controller.signal,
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
            user,
            controller.signal,
          ),
        );
      if (path === "/api/speech") {
        const result = await router.run(
          "speech",
          speechRequest.parse(input),
          user,
          controller.signal,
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
    let file = resolve(dist, `.${decodeURIComponent(path)}`);
    if (!file.startsWith(dist + sep))
      throw new AppError(403, "Percorso non consentito.");
    if (path === "/" || !extname(path)) file = resolve(dist, "index.html");
    let content;
    try {
      content = await readFile(file);
    } catch {
      throw new AppError(
        404,
        "Pagina non trovata. Esegui npm run build oppure usa npm run dev.",
      );
    }
    res.writeHead(200, {
      "Content-Type": mime[extname(file)] || "application/octet-stream",
    });
    res.end(req.method === "HEAD" ? undefined : content);
  } catch (error) {
    if (res.destroyed) return;
    const status = error instanceof ZodError ? 400 : error.status || 500;
    if (error.retryAfter)
      res.setHeader("Retry-After", String(error.retryAfter));
    send(res, status, {
      error:
        error instanceof ZodError
          ? "Controlla il testo, le immagini e la lunghezza dei messaggi."
          : status === 500
            ? "Errore interno. Riprova tra poco."
            : error.message,
    });
    if (status === 500) console.error("[AiTino]", error.name);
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
