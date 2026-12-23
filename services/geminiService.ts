// Servizio AI di AiTino.
// Tutte le chiamate passano dai proxy same-origin del server (/api/study, /api/chat),
// che gestiscono la chiave OpenRouter e i modelli gratuiti lato server.
import { supabase } from './supabaseClient';
import type { StudyContent } from '../types';

// Emoji di riserva: il modello gratuito non restituisce sempre un'emoji per carta.
const FALLBACK_EMOJIS = ['📘', '✨', '🔬', '🧠', '📐', '🌍', '🎨', '⚗️', '📜', '💡'];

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
  let response: Response;
  try {
    response = await fetch(path, {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error('Connessione ai server magici non disponibile. Controlla la rete e riprova.');
  }
  if (!response.ok) {
    const data = await response.json().catch(() => ({}) as { error?: string });
    throw new Error(data.error || 'Il servizio AI è momentaneamente non disponibile. Riprova tra poco.');
  }
  return response.json() as Promise<T>;
}

export const generateStudyAids = async (
  imagesBase64: string[],
): Promise<Omit<StudyContent, 'summaryHtml'>> => {
  const images = imagesBase64
    .filter(Boolean)
    .map((value) => (value.startsWith('data:') ? value : `data:image/jpeg;base64,${value}`));

  const { content } = await postJson<{ content: StudyContent }>('/api/study', {
    text: '',
    images,
  });

  const flashcards = (content.flashcards || []).map((card, index) => ({
    ...card,
    emoji: card.emoji || FALLBACK_EMOJIS[index % FALLBACK_EMOJIS.length],
  }));

  // Pre-genera l'audio del riassunto in background per migliorare l'esperienza utente.
  if (content.summary) {
    import('./voiceService')
      .then(({ voiceService }) => voiceService.generateAudioUrl(content.summary))
      .catch((error) => console.warn('[AiTino] Pre-generazione audio non riuscita:', error));
  }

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

export function startChatSession(systemInstruction: string): void {
  chatContext = systemInstruction;
  chatMessages = [];
}

export async function continueChatStream(message: string) {
  chatMessages.push({ role: 'user', content: message });

  async function* responseGenerator() {
    try {
      const { text } = await postJson<{ text: string }>('/api/chat', {
        context: chatContext.trim().slice(0, 30000),
        messages: chatMessages.slice(-12).map((m) => ({ ...m, content: m.content.slice(0, 2000) })),
      });
      chatMessages.push({ role: 'assistant', content: text.slice(0, 2000) });
      yield { text };
    } catch (error) {
      // Rimuove il messaggio utente così un nuovo tentativo riparte pulito.
      chatMessages.pop();
      const detail = error instanceof Error ? error.message : 'Errore sconosciuto.';
      yield {
        text: `\n\n**Il gattino mago è un po' occupato** 🚫\n\n${detail}\n\nProva di nuovo tra qualche istante.`,
      };
    }
  }

  return responseGenerator();
}

export function endChatSession(): void {
  chatContext = '';
  chatMessages = [];
}
