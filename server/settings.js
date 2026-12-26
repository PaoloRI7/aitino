import { AppError } from "./store.js";
import { DEFAULT_MODELS } from "./openrouter.js";
import { STUDY_PROMPT, CHAT_PROMPT } from "./schemas.js";

// Fasi configurabili dalla dashboard. "chat" resta separato da "text" perche'
// il tutor puo' usare un modello diverso da quello dei riassunti.
export const MODEL_PHASES = ["text", "vision", "chat", "speech"];

// Ruoli supportati. I limiti (pagine per caricamento e richieste AI al giorno
// per utente) si configurano dalla dashboard.
export const ROLE_NAMES = ["free", "premium"];

const LIMITS = { daily: [1, 1000], minute: [1, 60], perUser: [1, 1000] };
const ROLE_LIMITS = { maxPages: [1, 10], perUser: [1, 1000] };
// Intervalli dei contenuti generati. I minimi combaciano con CONTENT_BOUNDS
// in schemas.js: non alzare i minimi senza aggiornare anche lo schema zod.
const COUNT_RANGES = { quiz: [3, 10], flashcards: [3, 12], keyPoints: [2, 8] };
const PROMPT_MAX = 8000;

export function defaultSettings(overrides = {}) {
  const base = {
    models: {
      text: [...DEFAULT_MODELS.text],
      vision: [...DEFAULT_MODELS.vision],
      chat: [...DEFAULT_MODELS.text],
      speech: [...DEFAULT_MODELS.speech],
    },
    allowPaidModels: false,
    maxAttempts: 4,
    limits: { daily: 45, minute: 15, perUser: 12 },
    prompts: { study: STUDY_PROMPT, chat: CHAT_PROMPT },
    counts: { quiz: 5, flashcards: 6, keyPoints: 4 },
    roles: {
      free: { maxPages: 4, perUser: 12, allowAudio: true },
      premium: { maxPages: 8, perUser: 60, allowAudio: true },
    },
  };
  return {
    models: { ...base.models, ...(overrides.models || {}) },
    allowPaidModels: overrides.allowPaidModels ?? base.allowPaidModels,
    maxAttempts: overrides.maxAttempts ?? base.maxAttempts,
    limits: { ...base.limits, ...(overrides.limits || {}) },
    prompts: { ...base.prompts, ...(overrides.prompts || {}) },
    counts: { ...base.counts, ...(overrides.counts || {}) },
    roles: {
      free: { ...base.roles.free, ...(overrides.roles?.free || {}) },
      premium: { ...base.roles.premium, ...(overrides.roles?.premium || {}) },
    },
  };
}

function modelList(phase, value) {
  if (!Array.isArray(value))
    throw new AppError(400, `La lista dei modelli per "${phase}" non e valida.`);
  const list = [...new Set(value.map((v) => String(v ?? "").trim()).filter(Boolean))];
  if (!list.length)
    throw new AppError(400, `Serve almeno un modello per "${phase}".`);
  if (list.length > 40)
    throw new AppError(400, `Troppi modelli per "${phase}": massimo 40.`);
  return list;
}

function boundedInteger(label, value, [min, max]) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max)
    throw new AppError(
      400,
      `"${label}" deve essere un numero intero tra ${min} e ${max}.`,
    );
  return number;
}

function promptText(label, value) {
  if (typeof value !== "string" || !value.trim())
    throw new AppError(400, `Il prompt "${label}" non puo essere vuoto.`);
  const trimmed = value.trim();
  if (trimmed.length > PROMPT_MAX)
    throw new AppError(
      400,
      `Il prompt "${label}" e troppo lungo (massimo ${PROMPT_MAX} caratteri).`,
    );
  return trimmed;
}

// Valida un aggiornamento parziale e restituisce le impostazioni complete.
export function normalizeSettings(patch, base = defaultSettings()) {
  const source = patch && typeof patch === "object" ? patch : {};
  const allowPaidModels =
    source.allowPaidModels === undefined
      ? base.allowPaidModels === true
      : source.allowPaidModels === true;

  const models = {};
  for (const phase of MODEL_PHASES)
    models[phase] =
      source.models?.[phase] === undefined
        ? [...(base.models[phase] || [])]
        : modelList(phase, source.models[phase]);

  if (!allowPaidModels)
    for (const phase of MODEL_PHASES)
      if (models[phase].some((id) => !id.endsWith(":free")))
        throw new AppError(
          400,
          "Attiva l'uso dei modelli a pagamento prima di configurarne uno.",
        );

  const attempts = Number(source.maxAttempts ?? base.maxAttempts);
  if (!Number.isInteger(attempts) || attempts < 1 || attempts > 8)
    throw new AppError(400, "I tentativi per richiesta devono essere tra 1 e 8.");

  const limits = {};
  for (const [key, range] of Object.entries(LIMITS))
    limits[key] = boundedInteger(
      `limite "${key}"`,
      source.limits?.[key] ?? base.limits?.[key],
      range,
    );

  const prompts = {};
  for (const key of ["study", "chat"])
    prompts[key] =
      source.prompts?.[key] === undefined
        ? base.prompts?.[key] ?? defaultSettings().prompts[key]
        : promptText(key, source.prompts[key]);

  const counts = {};
  for (const [key, range] of Object.entries(COUNT_RANGES))
    counts[key] = boundedInteger(
      `numero di "${key}"`,
      source.counts?.[key] ?? base.counts?.[key],
      range,
    );

  const roles = {};
  for (const role of ROLE_NAMES) {
    roles[role] = {};
    const audio = source.roles?.[role]?.allowAudio;
    if (audio !== undefined && typeof audio !== "boolean")
      throw new AppError(400, `Permesso audio non valido per ${role}.`);
    roles[role].allowAudio = audio ?? base.roles[role].allowAudio;
    for (const [key, range] of Object.entries(ROLE_LIMITS))
      roles[role][key] = boundedInteger(
        `${role}.${key}`,
        source.roles?.[role]?.[key] ?? base.roles[role][key],
        range,
      );
  }

  return { models, allowPaidModels, maxAttempts: attempts, limits, prompts, counts, roles };
}
