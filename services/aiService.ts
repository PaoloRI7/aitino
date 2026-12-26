// Servizio AI di AiTino.
// Tutte le chiamate passano dai proxy same-origin del server (/api/study, /api/chat),
// che gestiscono la chiave OpenRouter e i modelli gratuiti lato server.
import { supabase } from './supabaseClient';
import type { ChatMessage, StudyContent } from '../types';

// Emoji di riserva: il modello gratuito non restituisce sempre un'emoji per carta.
const FALLBACK_EMOJIS = ['📘', '✨', '🔬', '🧠', '📐', '🌍', '🎨', '⚗️', '📜', '💡'];

// Valore di riserva: il limite effettivo dipende dal ruolo e arriva da /api/me.
export const DEFAULT_STUDY_PAGES = 4;
const MAX_STUDY_IMAGE_LENGTH = 2_800_000;

export async function fetchStudyPermissions(accessToken?: string, signal?: AbortSignal) {
  try {
    const timeout = AbortSignal.timeout(8_000);
    const response = await fetch('/api/me', {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
    if (!response.ok) return null;
    const data = await response.json();
    return Number.isInteger(data?.maxPages) && data.maxPages >= 1 && data.maxPages <= 10
      ? { maxPages: Number(data.maxPages), allowAudio: data.allowAudio === true } : null;
  } catch {
    return null;
  }
}

export class AiRequestError extends Error {
  constructor(message: string, public status = 0, public retryAt = 0, public code?: string) {
    super(message);
  }
}

async function authHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function postJson<T>(path: string, payload: unknown): Promise<T> {
  const signal = AbortSignal.timeout(115_000);
  let response: Response;
  let data: ({ error?: string; code?: string } & T) | null;
  try {
    response = await fetch(path, {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify(payload),
      signal,
    });
    data = await response.json().catch(() => null);
  } catch {
    throw new AiRequestError(signal.aborted
      ? 'La richiesta ha impiegato troppo tempo. Riprova.'
      : 'Connessione non disponibile. Controlla la rete e riprova.');
  }
  if (signal.aborted) throw new AiRequestError('La richiesta ha impiegato troppo tempo. Riprova.');
  if (!response.ok) {
    const now = Date.now();
    const header = response.headers.get('Retry-After');
    const seconds = Number(header);
    const retryAt = header
      ? (/^\d+$/.test(header) ? now + Math.min(seconds, 86_400) * 1000 : Date.parse(header))
      : response.status === 429 ? now + 10_000 : 0;
    const message = typeof data?.error === 'string' ? data.error : ({
      401: 'Accedi per usare l’AI.',
      413: 'Le immagini inviate sono troppo grandi. Carica meno pagine o usa foto più piccole.',
      429: 'Troppe richieste. Attendi prima di riprovare.',
    } as Record<number, string>)[response.status];
    throw new AiRequestError(message || 'Il servizio AI è momentaneamente non disponibile.',
      response.status, retryAt > now ? retryAt : 0, data?.code);
  }
  if (!data || typeof data !== 'object') throw new AiRequestError('Il server ha restituito una risposta non valida.');
  return data;
}

export const generateStudyAids = async (
  imagesBase64: string[],
): Promise<Omit<StudyContent, 'summaryHtml'>> => {
  const images = imagesBase64
    .filter(Boolean)
    .map((value) => (value.startsWith('data:') ? value : `data:image/jpeg;base64,${value}`));

  if (!images.length)
    throw new AiRequestError('Carica almeno una pagina per studiare.', 400);
  if (images.some((image) => image.length > MAX_STUDY_IMAGE_LENGTH))
    throw new AiRequestError('Una foto è troppo grande. Rimuovila e caricane una più piccola.', 413);

  const { content } = await postJson<{ content: StudyContent }>('/api/study', {
    text: '',
    images,
  });

  if (!content || typeof content.summary !== 'string' || typeof content.fullText !== 'string'
      || !Array.isArray(content.flashcards) || !Array.isArray(content.quiz) || !Array.isArray(content.keyPoints))
    throw new AiRequestError('Il server ha restituito materiale incompleto. Riprova.');

  const flashcards = content.flashcards.map((card, index) => ({
    ...card,
    emoji: card.emoji || FALLBACK_EMOJIS[index % FALLBACK_EMOJIS.length],
  }));

  return {
    title: content.title,
    fullText: content.fullText,
    summary: content.summary,
    keyPoints: content.keyPoints,
    flashcards,
    quiz: content.quiz,
  };
};

// === Sessione di chat ========================================================
// Il backend aggiunge le proprie istruzioni e usa questo testo come materiale
// di contesto. Qui conserviamo la cronologia della conversazione lato client.

let chatContext = '';
let chatMessages: { role: 'user' | 'assistant'; content: string }[] = [];

export function startChatSession(context: string, history: ChatMessage[] = []): void {
  chatContext = context;
  chatMessages = history.flatMap(({ role, text }) =>
    role === 'system' || !text.trim() ? [] : [{
      role: role === 'model' ? 'assistant' : 'user',
      content: text.trim().slice(0, 2000),
    }],
  );
}

export async function sendChatMessage(message: string) {
  const history = chatMessages;
  const question = { role: 'user' as const, content: message.trim().slice(0, 2000) };
  const { text } = await postJson<{ text: string }>('/api/chat', {
    context: chatContext.trim().slice(0, 30000),
    messages: [...history.slice(-10), question],
  });
  if (typeof text !== 'string' || !text.trim())
    throw new AiRequestError('La risposta del tutor è vuota. Riprova.');
  history.push(question, { role: 'assistant', content: text.slice(0, 2000) });
  return text;
}

export function endChatSession(): void {
  chatContext = '';
  chatMessages = [];
}
