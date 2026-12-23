// Google Tag Manager Analytics Service

// Estende l'interfaccia Window per includere dataLayer
declare global {
  interface Window {
    dataLayer: any[];
  }
}

// Inizializza dataLayer se non esiste
if (typeof window !== 'undefined' && !window.dataLayer) {
  window.dataLayer = [];
}

// Tipi per gli eventi di tracking
export interface TrackingEvent {
  event: string;
  [key: string]: any;
}

export interface PageViewEvent {
  event: 'page_view';
  page_title: string;
  page_location: string;
}

export interface UserInteractionEvent {
  event: 'user_interaction';
  interaction_type: string;
  element_name?: string;
  section?: string;
}

export interface GameEvent {
  event: 'game_action';
  action: 'start' | 'end' | 'score' | 'collision';
  score?: number;
  game_duration?: number;
}

export interface StudyEvent {
  event: 'study_action';
  action: 'quiz_start' | 'quiz_complete' | 'flashcard_view' | 'chat_message';
  subject?: string;
  difficulty?: string;
  score?: number;
}

// Classe principale per il tracking
class AnalyticsService {
  private isEnabled: boolean = true;

  constructor() {
    // Verifica se GTM è caricato
    this.checkGTMStatus();
  }

  private checkGTMStatus(): void {
    if (typeof window === 'undefined') {
      this.isEnabled = false;
      return;
    }

    // Verifica se dataLayer esiste
    if (!window.dataLayer) {
      console.warn('Google Tag Manager dataLayer not found');
      this.isEnabled = false;
    }
  }

  // Metodo generico per inviare eventi
  private pushEvent(event: TrackingEvent): void {
    if (!this.isEnabled || typeof window === 'undefined') {
      console.log('Analytics disabled or not in browser environment');
      return;
    }

    try {
      window.dataLayer.push({
        ...event,
        timestamp: new Date().toISOString(),
        user_agent: navigator.userAgent,
        screen_resolution: `${screen.width}x${screen.height}`
      });
      console.log('Analytics event sent:', event);
    } catch (error) {
      console.error('Error sending analytics event:', error);
    }
  }

  // Tracking delle pagine
  trackPageView(pageTitle: string, pageLocation?: string): void {
    this.pushEvent({
      event: 'page_view',
      page_title: pageTitle,
      page_location: pageLocation || window.location.href
    });
  }

  // Tracking delle interazioni utente
  trackUserInteraction(
    interactionType: string,
    elementName?: string | Record<string, unknown>,
    section?: string
  ): void {
    this.pushEvent({
      event: 'user_interaction',
      interaction_type: interactionType,
      ...(elementName && typeof elementName === 'object'
        ? elementName
        : { element_name: elementName }),
      section: section
    });
  }

  // Tracking del gioco
  trackGameStart(): void {
    this.pushEvent({
      event: 'game_action',
      action: 'start'
    });
  }

  trackGameEnd(score: number, duration: number): void {
    this.pushEvent({
      event: 'game_action',
      action: 'end',
      score: score,
      game_duration: duration
    });
  }

  trackGameScore(score: number): void {
    this.pushEvent({
      event: 'game_action',
      action: 'score',
      score: score
    });
  }

  trackGameCollision(obstacleType: string): void {
    this.pushEvent({
      event: 'game_action',
      action: 'collision',
      obstacle_type: obstacleType
    });
  }

  // Tracking dello studio
  trackQuizStart(questionCount?: number, subject?: string): void {
    this.pushEvent({
      event: 'study_action',
      action: 'quiz_start',
      question_count: questionCount,
      subject: subject
    });
  }

  trackQuizComplete(score: number, total?: number, subject?: string): void {
    this.pushEvent({
      event: 'study_action',
      action: 'quiz_complete',
      score: score,
      total_questions: total,
      subject: subject
    });
  }

  trackQuizAnswer(questionIndex: number, selectedAnswer: string, isCorrect: boolean, attempts: number): void {
    this.pushEvent({
      event: 'study_action',
      action: 'quiz_answer',
      question_index: questionIndex,
      selected_answer: selectedAnswer,
      is_correct: isCorrect,
      attempts: attempts
    });
  }

  trackFlashcardView(subject?: string): void {
    this.pushEvent({
      event: 'study_action',
      action: 'flashcard_view',
      subject: subject
    });
  }

  trackChatMessage(messageType: 'user' | 'ai', subject?: string): void {
    this.pushEvent({
      event: 'study_action',
      action: 'chat_message',
      message_type: messageType,
      subject: subject
    });
  }

  // Metodo generico per tracciare azioni di studio
  trackStudyAction(action: string, data?: any): void {
    this.pushEvent({
      event: 'study_action',
      action: action,
      ...data
    });
  }

  // Tracking di conversioni e obiettivi
  trackConversion(conversionType: string, value?: number): void {
    this.pushEvent({
      event: 'conversion',
      conversion_type: conversionType,
      value: value
    });
  }

  // Tracking di errori
  trackError(errorType: string, errorMessage: string, section?: string): void {
    this.pushEvent({
      event: 'error',
      error_type: errorType,
      error_message: errorMessage,
      section: section
    });
  }

  // Metodo per disabilitare/abilitare il tracking
  setEnabled(enabled: boolean): void {
    this.isEnabled = enabled;
  }

  // Metodo per verificare se il tracking è abilitato
  isTrackingEnabled(): boolean {
    return this.isEnabled;
  }
}

// Esporta un'istanza singleton
export const analytics = new AnalyticsService();

// Esporta anche la classe per eventuali usi avanzati
export default AnalyticsService;