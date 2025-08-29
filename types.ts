

export interface Flashcard {
  term: string;
  definition: string;
  emoji: string;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  answer: string;
  explanation: string; // Spiegazione dettagliata della risposta corretta
}

export interface ProcessedPage {
  id: string; // client-side ID
  processedUrl: string; // Data URL for display and upload
  base64: string; // Kept in-memory for AI call
  publicUrl?: string; // Supabase storage URL, available after saving
}

export interface StudyContent {
  title?: string; // Titolo generato dall'AI per la sessione
  fullText: string; // Complete extracted text for chat context
  summary: string; // Plain text for audio player
  summaryHtml?: string; // HTML with highlights for display
  flashcards: Flashcard[];
  quiz: QuizQuestion[];
  keyPoints: string[];
  audioUrl?: string; // URL dell'audio del riassunto salvato
}

export interface ChatMessage {
  role: 'user' | 'model' | 'system';
  text: string;
}

export interface Point {
  x: number;
  y: number;
}

export interface StudySession {
  id: string; // Database-generated UUID
  user_id: string;
  title: string;
  created_at: string; // ISO date string from database
  pages: { publicUrl: string }[]; // Store only essential info (mantenuto per compatibilità)
  content: StudyContent;
  is_public?: boolean; // Campo per sessioni condivise pubblicamente
  audioUrl?: string; // URL dell'audio del riassunto (deprecato, ora in content.audioUrl)
}


export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      study_sessions: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          created_at: string;
          pages: Json; // Stored as JSONB
          content: Json; // Stored as JSONB
          is_public: boolean;
        };
        Insert: {
          id?: string;
          user_id: string;
          title: string;
          created_at?: string;
          pages: Json;
          content: Json;
          is_public?: boolean;
        };
        Update: {
          id?: string;
          user_id?: string;
          title?: string;
          created_at?: string;
          pages?: Json;
          content?: Json;
          is_public?: boolean;
        };
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}