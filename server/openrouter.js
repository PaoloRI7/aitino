import { createHash } from "node:crypto";
import { AppError } from "./store.js";
import {
  parseStudy,
  renderStudyPrompt,
  STUDY_PROMPT,
  CHAT_PROMPT,
} from "./schemas.js";

const API = "https://openrouter.ai/api/v1";
const ATTEMPT_TIMEOUT_MS = 40_000;
const OPERATION_TIMEOUT_MS = 105_000;
const CATALOG_TTL_MS = 3_600_000;
// Etichette delle fasi usate nei messaggi d'errore, per indicare quale elenco
// di modelli va ampliato dalla dashboard.
const PHASE_LABELS = {
  text: "Testo",
  vision: "Visione / OCR",
  chat: "Chat tutor",
  speech: "Voce / TTS",
};
export const DEFAULT_MODELS = {
  // Free pools are shared and often rate-limited upstream: the most reliable
  // families go first, and the retry loop falls through the rest when needed.
  text: [
    "nvidia/nemotron-3-ultra-550b-a55b:free",
    "nvidia/nemotron-3.5-lightning:free",
    "prime-intellect/intellect-4:free",
    "z-ai/glm-5.3:free",
    "google/gemma-4-31b-it:free",
    "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
    "recursive/flint-v1.1:free",
    "liquid/lfm-3-1.7b:free",
  ],
  vision: [
    "nvidia/nemotron-3.5-super-vl:free",
    "particle-ai/particle-1:free",
    "google/gemma-4-31b-it:free",
    "google/gemma-4-26b-a4b-it:free",
  ],
  speech: ["fish-audio/s3-pro:free", "fish-audio/s2.1-pro-free:free"],
};
export function freeTextModel(model, vision = false) {
  const pricing = model?.pricing;
  return (
    typeof model?.id === "string" &&
    model.id.endsWith(":free") &&
    pricing &&
    pricing.prompt !== undefined &&
    pricing.completion !== undefined &&
    Object.values(pricing).every((v) => v == null || Number(v) === 0) &&
    model.architecture?.output_modalities?.includes("text") &&
    (!vision || model.architecture?.input_modalities?.includes("image"))
  );
}

// Un modello a pagamento e' accettato solo se il titolare lo abilita dalla
// dashboard. I metadati di modalita' mancanti non escludono il modello.
export function paidTextModel(model, vision = false) {
  if (typeof model?.id !== "string" || !model.id) return false;
  const output = model.architecture?.output_modalities;
  if (Array.isArray(output) && !output.includes("text")) return false;
  if (vision) {
    const input = model.architecture?.input_modalities;
    if (Array.isArray(input) && !input.includes("image")) return false;
  }
  return true;
}

export function freeSpeechModel(model) {
  return (
    typeof model?.id === "string" &&
    model.id.endsWith(":free") &&
    model.output_modalities?.some(
      (o) =>
        o.type === "speech" &&
        o.supported_parameters?.response_format?.values?.includes("mp3"),
    )
  );
}

export function paidSpeechModel(model) {
  return (
    typeof model?.id === "string" &&
    model.id.length > 0 &&
    model.output_modalities?.some(
      (o) =>
        o.type === "speech" &&
        o.supported_parameters?.response_format?.values?.includes("mp3"),
    )
  );
}

function modelName(model) {
  return model?.name || model?.id || "";
}

function orderModels(models, preferred) {
  return [...models].sort((a, b) => {
    const ai = preferred.indexOf(a.id),
      bi = preferred.indexOf(b.id);
    return (
      (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi) || a.id.localeCompare(b.id)
    );
  });
}

// Con i modelli a pagamento attivi riserva l'ultimo tentativo disponibile a un
// modello a pagamento configurato. Il pool gratuito condiviso e' spesso saturo:
// senza questa riserva il budget di tentativi si esaurirebbe sui gratuiti e i
// modelli a pagamento aggiunti dalla dashboard non verrebbero mai provati.
// L'ordine scelto dall'operatore resta intatto per tutti gli altri tentativi.
function reservePaidSlot(candidates, maxAttempts) {
  const paidIndex = candidates.findIndex((m) => !m.id.endsWith(":free"));
  if (candidates.length <= maxAttempts || paidIndex < 0) return candidates;
  if (paidIndex < maxAttempts) return candidates;
  const ordered = candidates.slice();
  const [paid] = ordered.splice(paidIndex, 1);
  ordered.splice(maxAttempts - 1, 0, paid);
  return ordered;
}

export class OpenRouter {
  constructor({
    key,
    store,
    fetcher = fetch,
    models = DEFAULT_MODELS,
    maxAttempts = 4,
    settings = null,
  }) {
    this.key = key;
    this.store = store;
    this.fetcher = fetcher;
    this.models = models;
    this.maxAttempts = maxAttempts;
    // Riferimento vivo alle impostazioni della dashboard: viene mutato sul posto.
    this.settings = settings;
    this.catalogs = new Map();
    this.raw = new Map();
    this.pending = new Map();
    this.cooldowns = new Map();
    this.active = 0;
  }

  baseKind(kind) {
    return kind === "chat" ? "text" : kind;
  }

  preferred(kind) {
    const configured = this.settings?.models?.[kind];
    if (Array.isArray(configured) && configured.length) return configured;
    return this.models?.[kind] || [];
  }

  allowPaid() {
    return this.settings?.allowPaidModels === true;
  }

  attemptLimit() {
    const value = Number(this.settings?.maxAttempts);
    return Number.isInteger(value) && value > 0 ? value : this.maxAttempts;
  }

  // Prompt di studio con i conteggi configurati sostituiti ai segnaposto.
  studyPrompt() {
    const template = this.settings?.prompts?.study;
    const source =
      typeof template === "string" && template.trim() ? template : STUDY_PROMPT;
    return renderStudyPrompt(source, this.settings?.counts);
  }

  // Istruzioni del tutor in chat.
  chatPrompt() {
    const prompt = this.settings?.prompts?.chat;
    return typeof prompt === "string" && prompt.trim() ? prompt : CHAT_PROMPT;
  }

  // Svuota le cache per riflettere subito le nuove impostazioni.
  invalidate() {
    this.catalogs.clear();
    this.raw.clear();
    this.cooldowns.clear();
  }

  async rawCatalog(base) {
    const cached = this.raw.get(base);
    if (cached && cached.expires > Date.now()) return cached.data;
    const url =
      base === "speech" ? `${API}/audio/speech/models` : `${API}/models`;
    try {
      const response = await this.fetcher(url, {
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok) throw new Error("Catalogo non disponibile");
      const { data } = JSON.parse(
        (await boundedBytes(response, 8 * 1024 * 1024)).toString(),
      );
      if (!Array.isArray(data)) throw new Error("Catalogo non valido");
      this.raw.set(base, { data, expires: Date.now() + CATALOG_TTL_MS });
      return data;
    } catch (error) {
      if (cached?.data?.length) return cached.data;
      throw error;
    }
  }

  compatible(base, model) {
    if (base === "speech")
      return this.allowPaid()
        ? paidSpeechModel(model)
        : freeSpeechModel(model);
    return this.allowPaid()
      ? paidTextModel(model, base === "vision")
      : freeTextModel(model, base === "vision");
  }

  async catalog(kind) {
    const base = this.baseKind(kind);
    const allowPaid = this.allowPaid();
    const cached = this.catalogs.get(base);
    if (
      cached &&
      cached.expires > Date.now() &&
      cached.allowPaid === allowPaid
    )
      return orderModels(cached.models, this.preferred(kind));
    let data;
    try {
      data = await this.rawCatalog(base);
    } catch {
      if (cached?.models?.length)
        return orderModels(cached.models, this.preferred(kind));
      throw new AppError(
        503,
        "L'elenco dei modelli non e disponibile. Riprova tra poco.",
        30,
        "CATALOG_UNAVAILABLE",
      );
    }
    const models = data.filter((m) => this.compatible(base, m));
    this.catalogs.set(base, {
      models,
      expires: Date.now() + CATALOG_TTL_MS,
      allowPaid,
    });
    return orderModels(models, this.preferred(kind));
  }

  // Elenco completo (gratuiti e a pagamento) per la dashboard.
  async listForAdmin(kind) {
    const base = this.baseKind(kind);
    let data;
    try {
      data = await this.rawCatalog(base);
    } catch {
      return [];
    }
    const list = [];
    for (const model of data) {
      const free =
        base === "speech"
          ? freeSpeechModel(model)
          : freeTextModel(model, base === "vision");
      // La dashboard mostra anche i modelli a pagamento, cosi' si vede subito
      // cosa si puo' aggiungere attivando l'opzione dedicata.
      const usable =
        base === "speech"
          ? free || paidSpeechModel(model)
          : free || paidTextModel(model, base === "vision");
      if (!usable) continue;
      list.push({
        id: model.id,
        name: modelName(model),
        free,
        context: Number(model.context_length) || 0,
      });
    }
    list.sort(
      (a, b) => (a.free === b.free ? 0 : a.free ? -1 : 1) ||
        a.id.localeCompare(b.id),
    );
    return list;
  }

  async run(kind, payload, actor, signal, options = {}) {
    if (!this.key)
      throw new AppError(
        503,
        "OpenRouter non configurato. Puoi esplorare la demo senza consumare quote.",
        0,
        "AI_NOT_CONFIGURED",
      );
    const key = createHash("sha256")
      .update(
        JSON.stringify({
          version: 4,
          kind,
          payload,
          models: this.preferred(kind),
          allowPaid: this.allowPaid(),
          // Prompt e conteggi entrano nella chiave: modificarli dalla dashboard
          // invalida di fatto i risultati generati in precedenza.
          prompts: this.settings?.prompts,
          counts: this.settings?.counts,
          actor,
        }),
      )
      .digest("hex");
    const cached = this.store.get(key);
    if (cached)
      return kind === "speech"
        ? { audio: cached, cached: true }
        : { ...JSON.parse(cached.toString()), cached: true };
    if (this.pending.has(key)) return this.pending.get(key);
    if (this.active >= 2)
      throw new AppError(
        429,
        "AiTino sta gia elaborando due richieste. Riprova tra poco.",
        10,
        "AI_BUSY",
      );
    this.active++;
    const work = this.generate(kind, payload, actor, signal, options.perUserLimit)
      .then((result) => {
        this.store.put(
          key,
          kind === "speech"
            ? result.audio
            : Buffer.from(JSON.stringify(result)),
        );
        return result;
      })
      .finally(() => {
        this.active--;
        this.pending.delete(key);
      });
    this.pending.set(key, work);
    return work;
  }

  async generate(kind, payload, actor, signal, perUserLimit) {
    const deadline = AbortSignal.timeout(OPERATION_TIMEOUT_MS);
    const operation = signal ? AbortSignal.any([signal, deadline]) : deadline;
    const requiredContext =
      kind === "speech"
        ? 0
        : Math.ceil(
            JSON.stringify(payload).replace(/data:image[^"]+/g, "").length / 2,
          ) + 8000;
    const compatible = (await this.catalog(kind)).filter(
      (m) =>
        kind === "speech" ||
        !m.context_length ||
        Number(m.context_length) >= requiredContext,
    );
    if (!compatible.length)
      throw new AppError(
        503,
        "Nessun modello compatibile con questo materiale. Prova con meno pagine o aggiungine uno nella dashboard.",
        0,
        "NO_COMPATIBLE_MODEL",
      );
    const available = compatible.filter(
      (m) => (this.cooldowns.get(m.id) || 0) <= Date.now(),
    );
    // Una richiesta consuma una sola unita' di quota anche se il retry interno
    // prova piu' modelli: altrimenti un singolo "Studia" brucerebbe tante
    // richieste quanti sono i fallback. Se nessun modello e' disponibile non
    // si addebita nulla.
    if (available.length)
      this.store.reserve(actor, Date.now(), perUserLimit);
    const maxAttempts = this.attemptLimit();
    // Con i modelli a pagamento attivi assicura che almeno uno venga provato
    // entro il budget di tentativi (vedi reservePaidSlot).
    const candidates = this.allowPaid()
      ? reservePaidSlot(available, maxAttempts)
      : available;
    const failures = [];
    let attempted = 0;
    for (const model of candidates) {
      if (attempted >= maxAttempts || operation.aborted) break;
      const body =
        kind === "speech"
          ? this.speechBody(model, payload)
          : this.textBody(model, kind, payload);
      attempted++;
      const attempt = AbortSignal.any([
        operation,
        AbortSignal.timeout(ATTEMPT_TIMEOUT_MS),
      ]);
      try {
        const response = await this.fetcher(
          `${API}/${kind === "speech" ? "audio/speech" : "chat/completions"}`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${this.key}`,
              "Content-Type": "application/json",
              "X-OpenRouter-Title": "AiTino",
            },
            body: JSON.stringify(body),
            signal: attempt,
          },
        );
        if (!response.ok) {
          const retry = Math.min(
            3600,
            Math.max(30, Number(response.headers.get("retry-after")) || 60),
          );
          const detail =
            response.status === 429
              ? (
                  await boundedBytes(response, 64 * 1024).catch(() =>
                    Buffer.alloc(0),
                  )
                ).toString()
              : "";
          if (response.status !== 429)
            await response.body?.cancel().catch(() => {});
          if ([401, 402, 403].includes(response.status)) {
            console.warn("[AiTino] OpenRouter", {
              kind,
              status: response.status,
            });
            throw new AppError(
              503,
              "OpenRouter ha rifiutato la chiave o i permessi. Controlla la configurazione sul server.",
              0,
              "AI_PROVIDER_CONFIGURATION",
            );
          }
          if (
            response.status === 429 &&
            !/upstream_provider_shared_pool/.test(detail) &&
            /free-models-per-day|daily[_ -](?:limit|quota)|(?:daily|per.day) request limit/i.test(
              detail,
            )
          ) {
            throw new AppError(
              429,
              "Quota gratuita OpenRouter esaurita. Cambiare modello non la ripristina.",
              retry,
              "AI_PROVIDER_DAILY_LIMIT",
            );
          }
          this.cooldowns.set(model.id, Date.now() + retry * 1000);
          failures.push({ model: model.id, reason: `http_${response.status}` });
          continue;
        }
        if (kind === "speech") {
          if (
            !/audio\/|application\/octet-stream/i.test(
              response.headers.get("content-type") || "",
            )
          ) {
            await response.body?.cancel().catch(() => {});
            throw new Error("Formato audio non valido");
          }
          const audio = await boundedBytes(response, 16 * 1024 * 1024);
          if (audio.length < 100) throw new Error("Audio incompleto");
          return { audio, model: model.id, cached: false };
        }
        const result = JSON.parse(
          (await boundedBytes(response, 1024 * 1024)).toString(),
        );
        if (result.error) throw new Error("Provider error");
        const choice = result.choices?.[0];
        if (choice?.finish_reason === "length")
          throw new Error("Truncated output");
        const raw = choice?.message?.content;
        if (typeof raw !== "string" || !raw.trim())
          throw new Error("Empty output");
        const content = kind === "chat" ? null : parseStudy(raw);
        if (content && kind === "text") content.fullText = payload.text;
        return {
          ...(kind === "chat" ? { text: raw } : { content }),
          model: result.model || model.id,
          cached: false,
        };
      } catch (error) {
        if (
          error instanceof AppError &&
          ["AI_PROVIDER_CONFIGURATION", "AI_PROVIDER_DAILY_LIMIT"].includes(
            error.code,
          )
        )
          throw error;
        if (signal?.aborted) break;
        failures.push({
          model: model.id,
          reason: attempt.aborted
            ? "timeout"
            : error instanceof TypeError
              ? "connection"
              : "invalid_response",
        });
        this.cooldowns.set(model.id, Date.now() + 60000);
      }
    }
    if (signal?.aborted) throw new AppError(499, "Richiesta annullata.");
    if (failures.length)
      console.warn("[AiTino] Tentativi OpenRouter non riusciti", {
        kind,
        failures,
      });
    if (deadline.aborted)
      throw new AppError(
        504,
        "L'elaborazione ha impiegato troppo tempo. Riprova con meno pagine.",
        0,
        "AI_TIMEOUT",
      );
    const now = Date.now();
    const waiting = compatible
      .map((m) => this.cooldowns.get(m.id) || 0)
      .filter((v) => v > now);
    const retry = waiting.length
      ? Math.max(0, Math.ceil((Math.min(...waiting) - now) / 1000))
      : 30;
    const incomplete = failures.some(
      ({ reason }) => reason === "invalid_response",
    );
    const phase = PHASE_LABELS[kind] || kind;
    throw new AppError(
      503,
      incomplete
        ? "L'AI non ha prodotto un risultato completo. Riprova o usa meno pagine per volta."
        : `I modelli configurati per "${phase}" sono momentaneamente occupati o non raggiungibili. Riprova tra poco o aggiungine altri per questa fase nella dashboard.`,
      retry,
      incomplete ? "AI_INCOMPLETE" : "AI_UNAVAILABLE",
    );
  }

  textBody(model, kind, payload) {
    const messages =
      kind === "chat"
        ? [
            {
              role: "system",
              content: `${this.chatPrompt()}\nMATERIALE:\n${payload.context}`,
            },
            ...payload.messages,
          ]
        : [
            {
              role: "system",
              content:
                this.studyPrompt() +
                (kind === "text"
                  ? '\nIl testo originale e gia disponibile. Per risparmiare token, imposta fullText a "Fonte fornita" senza ricopiarlo.'
                  : ""),
            },
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: `Crea i materiali di studio da queste fonti:\n${payload.text}`,
                },
                ...payload.images.map((url) => ({
                  type: "image_url",
                  image_url: { url },
                })),
              ],
            },
          ];
    return {
      model: model.id,
      messages,
      max_tokens: kind === "chat" ? 1500 : 7000,
      temperature: 0.3,
      stream: false,
      provider: {
        allow_fallbacks: false,
        // Senza modelli a pagamento non e' mai consentito spendere credito.
        ...(this.allowPaid()
          ? {}
          : { max_price: { prompt: 0, completion: 0 } }),
      },
    };
  }

  speechBody(model, payload) {
    const params = model.output_modalities.find(
      (o) => o.type === "speech",
    )?.supported_parameters;
    const values = params?.voice?.values;
    const configured = process.env.OPENROUTER_SPEECH_VOICE;
    return {
      model: model.id,
      input: payload.text,
      response_format: "mp3",
      ...(configured
        ? { voice: configured }
        : values?.length
          ? { voice: values[0] }
          : {}),
      provider: { allow_fallbacks: false },
    };
  }
}

export async function boundedBytes(response, max) {
  if (!response.body) return Buffer.alloc(0);
  const reader = response.body.getReader();
  const parts = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > max)
        throw new AppError(502, "Risposta del provider troppo grande.");
      parts.push(Buffer.from(value));
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  return Buffer.concat(parts);
}
