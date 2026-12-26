// Client per la dashboard impostazioni di AiTino.
// Il token e' conservato solo in sessionStorage e viaggia in un header dedicato.

export type ModelPhase = 'text' | 'vision' | 'chat' | 'speech';

export type RoleName = 'free' | 'premium';

export interface ModelOption {
  id: string;
  name: string;
  free: boolean;
  context: number;
}

export interface RoleLimits {
  allowAudio: boolean;
  maxPages: number;
  perUser: number;
}

export interface AppSettings {
  models: Record<ModelPhase, string[]>;
  allowPaidModels: boolean;
  maxAttempts: number;
  limits: { daily: number; minute: number; perUser: number };
  prompts: { study: string; chat: string };
  counts: { quiz: number; flashcards: number; keyPoints: number };
  roles: Record<RoleName, RoleLimits>;
}

export interface SettingsPayload {
  settings: AppSettings;
  defaults: AppSettings;
  catalog: Record<ModelPhase, ModelOption[]>;
  quota: { used: number; limit: number; remaining: number; resetsAt: string };
  aiConfigured: boolean;
  usersConfigured: boolean;
}

export interface AdminUser {
  id: string;
  email: string;
  role: RoleName;
  createdAt: string;
  lastSignInAt: string;
  confirmed: boolean;
}

export interface AdminUsersPayload {
  users: AdminUser[];
  roles: RoleName[];
}

export class AdminError extends Error {
  constructor(message: string, public status = 0, public code?: string) {
    super(message);
  }
}

const TOKEN_KEY = 'aitino-admin-token';

export function getAdminToken(): string {
  try {
    return sessionStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setAdminToken(token: string): void {
  try {
    sessionStorage.setItem(TOKEN_KEY, token);
  } catch {
    /* storage non disponibile: il token resta solo in memoria */
  }
}

export function clearAdminToken(): void {
  try {
    sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    /* nulla da fare */
  }
}

async function request<T>(path: string, method: 'GET' | 'PUT', token: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers: {
        'X-Admin-Token': token,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new AdminError('Impossibile contattare il server. Controlla la connessione.');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new AdminError(
      (data && typeof data.error === 'string' && data.error) ||
        'La dashboard non ha risposto come previsto.',
      response.status,
      data?.code,
    );
  }
  if (!data || typeof data !== 'object')
    throw new AdminError('Risposta del server non valida.');
  return data as T;
}

export function fetchAdminSettings(token: string): Promise<SettingsPayload> {
  return request<SettingsPayload>('/api/admin/settings', 'GET', token);
}

export function saveAdminSettings(token: string, patch: Partial<AppSettings>): Promise<SettingsPayload> {
  return request<SettingsPayload>('/api/admin/settings', 'PUT', token, patch);
}

export function resetAdminSettings(token: string): Promise<SettingsPayload> {
  return request<SettingsPayload>('/api/admin/settings', 'PUT', token, { reset: true });
}

export function fetchAdminUsers(token: string): Promise<AdminUsersPayload> {
  return request<AdminUsersPayload>('/api/admin/users', 'GET', token);
}

export function saveAdminUserRole(token: string, id: string, role: RoleName): Promise<{ id: string; role: RoleName }> {
  return request<{ id: string; role: RoleName }>(
    `/api/admin/users/${encodeURIComponent(id)}`,
    'PUT',
    token,
    { role },
  );
}
