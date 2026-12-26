import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AdminError,
  AdminUser,
  AppSettings,
  ModelPhase,
  RoleName,
  SettingsPayload,
  clearAdminToken,
  fetchAdminSettings,
  fetchAdminUsers,
  getAdminToken,
  resetAdminSettings,
  saveAdminSettings,
  saveAdminUserRole,
  setAdminToken,
} from '../services/adminService';
import { ChevronLeftIcon, CheckIcon, Trash2Icon } from './IconComponents';

interface AdminViewProps {
  onClose: () => void;
}

interface PhaseMeta {
  key: ModelPhase;
  label: string;
  emoji: string;
  hint: string;
}

// Ordine di presentazione: prima cio' che l'utente incontra di piu'.
const PHASES: PhaseMeta[] = [
  { key: 'vision', label: 'Visione / OCR', emoji: '📷', hint: 'Analizza le foto delle pagine caricate.' },
  { key: 'text', label: 'Testo', emoji: '📝', hint: 'Usato quando studi del testo senza immagini.' },
  { key: 'chat', label: 'Chat tutor', emoji: '💬', hint: 'Risponde alle domande in "Domande e Risposte".' },
  { key: 'speech', label: 'Voce / TTS', emoji: '🔊', hint: 'Lettura ad alta voce dei contenuti.' },
];

const ROLE_NAMES: RoleName[] = ['free', 'premium'];
const ROLE_LABELS: Record<RoleName, string> = {
  free: 'Gratuito',
  premium: 'Premium',
};
const COUNTS: { key: 'quiz' | 'flashcards' | 'keyPoints'; label: string; hint: string; min: number; max: number }[] = [
  { key: 'quiz', label: 'Domande del quiz', hint: 'Quante domande genera il quiz (3-10).', min: 3, max: 10 },
  { key: 'flashcards', label: 'Flashcard', hint: 'Quante flashcard creare (3-12).', min: 3, max: 12 },
  { key: 'keyPoints', label: 'Punti chiave', hint: 'Quanti concetti chiave estrarre (2-8).', min: 2, max: 8 },
];

const HTTP_HINT_401 = 'Token errato. Controlla il valore di ADMIN_TOKEN configurato sul server.';

function clone(settings: AppSettings): AppSettings {
  return JSON.parse(JSON.stringify(settings)) as AppSettings;
}

function validate(settings: AppSettings): string | null {
  for (const phase of PHASES)
    if (!settings.models[phase.key]?.length)
      return `Aggiungi almeno un modello per "${phase.label}".`;
  if (!settings.prompts.study.trim()) return 'Il prompt di studio non puo essere vuoto.';
  if (!settings.prompts.chat.trim()) return 'Il prompt della chat non puo essere vuoto.';
  for (const count of COUNTS)
    if (!Number.isInteger(settings.counts[count.key]) || settings.counts[count.key] < count.min || settings.counts[count.key] > count.max)
      return `Il numero di "${count.label}" deve essere tra ${count.min} e ${count.max}.`;
  for (const role of ROLE_NAMES) {
    const limits = settings.roles[role];
    if (!Number.isInteger(limits.maxPages) || limits.maxPages < 1 || limits.maxPages > 10)
      return `Le pagine per ${ROLE_LABELS[role]} devono essere tra 1 e 10.`;
    if (!Number.isInteger(limits.perUser) || limits.perUser < 1 || limits.perUser > 1000)
      return `Le richieste per ${ROLE_LABELS[role]} devono essere tra 1 e 1000.`;
  }
  if (!Number.isInteger(settings.maxAttempts) || settings.maxAttempts < 1 || settings.maxAttempts > 8)
    return 'I tentativi per richiesta devono essere tra 1 e 8.';
  const { daily, minute, perUser } = settings.limits;
  if (!Number.isInteger(daily) || daily < 1 || daily > 1000)
    return 'Il limite giornaliero deve essere tra 1 e 1000.';
  if (!Number.isInteger(minute) || minute < 1 || minute > 60)
    return 'Il limite al minuto deve essere tra 1 e 60.';
  if (!Number.isInteger(perUser) || perUser < 1 || perUser > 1000)
    return 'Il limite per utente deve essere tra 1 e 1000.';
  if (!settings.allowPaidModels)
    for (const phase of PHASES)
      if (settings.models[phase.key].some((id) => !id.endsWith(':free')))
        return 'Attiva i modelli a pagamento oppure rimuovi i modelli non gratuiti.';
  return null;
}

export const AdminView: React.FC<AdminViewProps> = ({ onClose }) => {
  const [token, setToken] = useState(getAdminToken());
  const [tokenInput, setTokenInput] = useState('');
  const [payload, setPayload] = useState<SettingsPayload | null>(null);
  const [draft, setDraft] = useState<AppSettings | null>(null);
  const [busy, setBusy] = useState<'idle' | 'loading' | 'saving' | 'resetting'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [tab, setTab] = useState<'settings' | 'users'>('settings');
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [usersBusy, setUsersBusy] = useState(false);
  const [savingUserId, setSavingUserId] = useState<string | null>(null);

  const apply = useCallback((next: SettingsPayload) => {
    setPayload(next);
    setDraft(clone(next.settings));
  }, []);

  const fail = useCallback((message: string, status = 0) => {
    setError(message);
    setErrorStatus(status);
    setNotice(null);
  }, []);

  const load = useCallback(
    async (activeToken: string) => {
      setBusy('loading');
      setError(null);
      try {
        apply(await fetchAdminSettings(activeToken));
      } catch (e) {
        const failure = e as AdminError;
        if (failure.status === 401) clearAdminToken();
        setPayload(null);
        fail(failure.message || 'Impossibile caricare le impostazioni.', failure.status);
      } finally {
        setBusy('idle');
      }
    },
    [apply, fail],
  );

  useEffect(() => {
    if (token) void load(token);
  }, [token, load]);

  const loadUsers = useCallback(
    async (activeToken: string) => {
      setUsersBusy(true);
      setError(null);
      try {
        const result = await fetchAdminUsers(activeToken);
        setUsers(result.users);
      } catch (e) {
        const failure = e as AdminError;
        if (failure.status === 401) clearAdminToken();
        setUsers(null);
        fail(failure.message || 'Impossibile caricare gli iscritti.', failure.status);
      } finally {
        setUsersBusy(false);
      }
    },
    [fail],
  );

  const selectTab = (value: typeof tab) => {
    setTab(value);
    if (value === 'users' && payload?.usersConfigured && token && users === null && !usersBusy)
      void loadUsers(token);
  };

  const dirty = useMemo(
    () => !!(draft && payload && JSON.stringify(draft) !== JSON.stringify(payload.settings)),
    [draft, payload],
  );

  const login = (event: React.FormEvent) => {
    event.preventDefault();
    const value = tokenInput.trim();
    if (!value) {
      fail('Inserisci il token della dashboard.');
      return;
    }
    setAdminToken(value);
    setToken(value);
    setTokenInput('');
  };

  const logout = () => {
    clearAdminToken();
    setToken('');
    setPayload(null);
    setDraft(null);
    setUsers(null);
    setTab('settings');
    setError(null);
    setErrorStatus(0);
    setNotice(null);
  };

  const save = async () => {
    if (!draft) return;
    const problem = validate(draft);
    if (problem) {
      fail(problem);
      return;
    }
    setBusy('saving');
    setError(null);
    setNotice(null);
    try {
      apply(await saveAdminSettings(token, draft));
      setNotice('Impostazioni salvate e attive subito.');
    } catch (e) {
      const failure = e as AdminError;
      if (failure.status === 401) clearAdminToken();
      fail(failure.message || 'Salvataggio non riuscito.', failure.status);
    } finally {
      setBusy('idle');
    }
  };

  const reset = async () => {
    setBusy('resetting');
    setError(null);
    setNotice(null);
    try {
      apply(await resetAdminSettings(token));
      setNotice('Impostazioni ripristinate ai valori predefiniti.');
    } catch (e) {
      const failure = e as AdminError;
      if (failure.status === 401) clearAdminToken();
      fail(failure.message || 'Ripristino non riuscito.', failure.status);
    } finally {
      setBusy('idle');
    }
  };

  const changeRole = async (user: AdminUser, role: RoleName) => {
    if (user.role === role) return;
    setSavingUserId(user.id);
    setError(null);
    setNotice(null);
    try {
      await saveAdminUserRole(token, user.id, role);
      setUsers((prev) => prev?.map((item) => (item.id === user.id ? { ...item, role } : item)) ?? prev);
      setNotice(`Ruolo di ${user.email || user.id} aggiornato a ${ROLE_LABELS[role]}.`);
    } catch (e) {
      const failure = e as AdminError;
      if (failure.status === 401) clearAdminToken();
      fail(failure.message || 'Aggiornamento del ruolo non riuscito.', failure.status);
    } finally {
      setSavingUserId(null);
    }
  };

  const patchModel = (phase: ModelPhase, updater: (ids: string[]) => string[]) => {
    setDraft((prev) => (prev ? { ...prev, models: { ...prev.models, [phase]: updater([...prev.models[phase]]) } } : prev));
  };

  const moveModel = (phase: ModelPhase, index: number, direction: -1 | 1) =>
    patchModel(phase, (ids) => {
      const target = index + direction;
      if (target < 0 || target >= ids.length) return ids;
      [ids[index], ids[target]] = [ids[target], ids[index]];
      return ids;
    });

  const removeModel = (phase: ModelPhase, id: string) =>
    patchModel(phase, (ids) => ids.filter((value) => value !== id));

  const addModel = (phase: ModelPhase) => {
    const id = picks[phase];
    if (!id) return;
    patchModel(phase, (ids) => (ids.includes(id) ? ids : [...ids, id]));
    setPicks((prev) => ({ ...prev, [phase]: '' }));
  };

  const togglePaid = () => {
    setDraft((prev) => {
      if (!prev) return prev;
      const allowPaidModels = !prev.allowPaidModels;
      const models = { ...prev.models };
      if (!allowPaidModels)
        for (const phase of PHASES) models[phase.key] = models[phase.key].filter((id) => id.endsWith(':free'));
      return { ...prev, allowPaidModels, models };
    });
  };

  const loading = busy === 'loading';

  return (
    <div className="animate-fade-in">
      <div className="flex items-center gap-3 mb-4">
        <button
          onClick={onClose}
          aria-label="Torna indietro"
          className="p-2 text-slate-600 hover:text-slate-800 transition-colors rounded-full hover:bg-slate-100"
        >
          <ChevronLeftIcon className="w-6 h-6" />
        </button>
        <div>
          <h2 className="text-2xl font-extrabold text-slate-800">Impostazioni</h2>
          <p className="text-sm text-slate-500">Modelli, prompt, iscritti e limiti di utilizzo.</p>
        </div>
      </div>

      {error && (
        <div role="alert" className="text-red-800 bg-red-50 p-4 rounded-lg mb-4">
          <p>{error}</p>
        </div>
      )}
      {notice && (
        <div role="status" className="flex items-center gap-2 text-green-800 bg-green-50 p-4 rounded-lg mb-4">
          <CheckIcon className="w-5 h-5" />
          <span>{notice}</span>
        </div>
      )}

      {!token || !payload ? (
        <form onSubmit={login} className="max-w-md mx-auto bg-white rounded-2xl shadow-lg p-6 text-left">
          <h3 className="text-lg font-bold text-slate-800 mb-1">Accesso alla dashboard</h3>
          <p className="text-sm text-slate-500 mb-4">
            Inserisci il token <code className="bg-slate-100 px-1 rounded">ADMIN_TOKEN</code> configurato sul server.
          </p>
          <input
            type="password"
            autoComplete="off"
            value={tokenInput}
            onChange={(e) => setTokenInput(e.target.value)}
            placeholder="Token di amministrazione"
            className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-400 focus:border-teal-400 outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="mt-4 w-full px-4 py-3 bg-teal-500 hover:bg-teal-600 text-white font-semibold rounded-lg transition-colors disabled:opacity-60"
          >
            {loading ? 'Verifica in corso...' : 'Accedi'}
          </button>
          {errorStatus === 401 && <p className="mt-3 text-xs text-red-700">{HTTP_HINT_401}</p>}
          {payload === null && token && (
            <button type="button" onClick={logout} className="mt-2 w-full text-sm text-slate-500 hover:text-slate-700">
              Cancella token salvato
            </button>
          )}
        </form>
      ) : (
        <div className="space-y-5 text-left">
          <div className="flex gap-2" role="tablist">
            {(['settings', 'users'] as const).map((value) => (
              <button
                key={value}
                role="tab"
                aria-selected={tab === value}
                onClick={() => selectTab(value)}
                className={`px-4 py-2 rounded-full text-sm font-semibold transition-colors ${
                  tab === value ? 'bg-slate-800 text-white' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                {value === 'settings' ? 'Impostazioni' : 'Iscritti'}
              </button>
            ))}
          </div>

          {tab === 'settings' ? (
            <>
              {/* Quota e stato */}
              <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Stat label="Richieste oggi" value={`${payload.quota.used}/${payload.quota.limit}`} />
                <Stat label="Rimanenti" value={String(payload.quota.remaining)} />
                <Stat
                  label="Ripristino quota"
                  value={new Date(payload.quota.resetsAt).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}
                />
                <Stat label="Stato AI" value={payload.aiConfigured ? 'Connessa' : 'Non configurata'} />
              </section>

              {!payload.aiConfigured && (
                <p className="text-amber-800 bg-amber-50 p-3 rounded-lg text-sm">
                  La chiave OpenRouter non e configurata sul server: l'AI restera inattiva finche non imposti
                  <code className="bg-amber-100 px-1 rounded mx-1">OPENROUTER_API_KEY</code>.
                </p>
              )}

              {/* Modelli a pagamento */}
              <section className="bg-white rounded-2xl shadow p-4 sm:p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="font-bold text-slate-800">Modelli a pagamento</h3>
                    <p className="text-sm text-slate-500">
                      Consente di selezionare anche modelli non gratuiti, utili per evitare i limiti dei pool condivisi.
                      Con l'opzione disattivata AiTino non spende mai credito.
                    </p>
                  </div>
                  <button
                    role="switch"
                    aria-checked={draft?.allowPaidModels}
                    onClick={togglePaid}
                    className={`relative flex-shrink-0 w-14 h-8 rounded-full transition-colors ${
                      draft?.allowPaidModels ? 'bg-teal-500' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`absolute top-1 left-1 w-6 h-6 bg-white rounded-full shadow transition-transform ${
                        draft?.allowPaidModels ? 'translate-x-6' : ''
                      }`}
                    />
                  </button>
                </div>
              </section>

              {/* Prompt */}
              <section className="bg-white rounded-2xl shadow p-4 sm:p-5 space-y-4">
                <div>
                  <h3 className="font-bold text-slate-800">Prompt AI</h3>
                  <p className="text-sm text-slate-500">
                    Testi inviati ai modelli. Nel prompt di studio puoi usare i segnaposto{' '}
                    <code className="bg-slate-100 px-1 rounded">{'{{quiz}}'}</code>,{' '}
                    <code className="bg-slate-100 px-1 rounded">{'{{flashcards}}'}</code> e{' '}
                    <code className="bg-slate-100 px-1 rounded">{'{{keyPoints}}'}</code>: vengono sostituiti con i conteggi qui sotto.
                  </p>
                </div>
                <label className="block">
                  <span className="text-sm font-semibold text-slate-700">Prompt di studio</span>
                  <textarea
                    rows={8}
                    value={draft?.prompts.study ?? ''}
                    onChange={(e) => setDraft((prev) => (prev ? { ...prev, prompts: { ...prev.prompts, study: e.target.value } } : prev))}
                    className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-xs leading-relaxed focus:ring-2 focus:ring-teal-400 outline-none"
                  />
                </label>
                <label className="block">
                  <span className="text-sm font-semibold text-slate-700">Prompt della chat tutor</span>
                  <textarea
                    rows={4}
                    value={draft?.prompts.chat ?? ''}
                    onChange={(e) => setDraft((prev) => (prev ? { ...prev, prompts: { ...prev.prompts, chat: e.target.value } } : prev))}
                    className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-xs leading-relaxed focus:ring-2 focus:ring-teal-400 outline-none"
                  />
                </label>
              </section>

              {/* Conteggi contenuti */}
              <section className="bg-white rounded-2xl shadow p-4 sm:p-5 space-y-4">
                <div>
                  <h3 className="font-bold text-slate-800">Contenuti generati</h3>
                  <p className="text-sm text-slate-500">Quanti elementi deve produrre AiTino per ogni materiale.</p>
                </div>
                <div className="grid sm:grid-cols-3 gap-4">
                  {COUNTS.map((count) => (
                    <NumberField
                      key={count.key}
                      label={count.label}
                      hint={count.hint}
                      value={draft?.counts[count.key] ?? count.min}
                      min={count.min}
                      max={count.max}
                      onChange={(value) =>
                        setDraft((prev) => (prev ? { ...prev, counts: { ...prev.counts, [count.key]: value } } : prev))
                      }
                    />
                  ))}
                </div>
              </section>

              {/* Ruoli */}
              <section className="bg-white rounded-2xl shadow p-4 sm:p-5 space-y-4">
                <div>
                  <h3 className="font-bold text-slate-800">Piani e ruoli</h3>
                  <p className="text-sm text-slate-500">
                    Limiti applicati a ogni iscritto in base al ruolo assegnato nella scheda "Iscritti".
                  </p>
                </div>
                {ROLE_NAMES.map((role) => (
                  <div key={role} className="grid sm:grid-cols-2 gap-4 border-t border-slate-100 pt-4 first:border-t-0 first:pt-0">
                    <p className="sm:col-span-2 font-semibold text-slate-700">{ROLE_LABELS[role]}</p>
                    <label className="sm:col-span-2 flex items-center gap-3 py-2">
                      <input type="checkbox" checked={draft?.roles[role].allowAudio === true}
                        onChange={e => {
                          const allowAudio = e.currentTarget.checked;
                          setDraft(prev => prev ? { ...prev, roles: { ...prev.roles, [role]: { ...prev.roles[role], allowAudio } } } : prev);
                        }} />
                      Consenti la generazione audio · {ROLE_LABELS[role]}
                    </label>
                    <NumberField
                      label="Pagine per caricamento"
                      hint="Numero massimo di pagine per singolo studio (1-10)."
                      value={draft?.roles[role].maxPages ?? 1}
                      min={1}
                      max={10}
                      onChange={(value) =>
                        setDraft((prev) =>
                          prev ? { ...prev, roles: { ...prev.roles, [role]: { ...prev.roles[role], maxPages: value } } } : prev,
                        )
                      }
                    />
                    <NumberField
                      label="Richieste AI al giorno"
                      hint="Budget giornaliero per questo ruolo (1-1000)."
                      value={draft?.roles[role].perUser ?? 1}
                      min={1}
                      max={1000}
                      onChange={(value) =>
                        setDraft((prev) =>
                          prev ? { ...prev, roles: { ...prev.roles, [role]: { ...prev.roles[role], perUser: value } } } : prev,
                        )
                      }
                    />
                  </div>
                ))}
              </section>

              {/* Modelli per fase */}
              {PHASES.map((phase) => {
                const catalog = payload.catalog[phase.key] || [];
                const selected = draft?.models[phase.key] || [];
                const available = catalog.filter((option) => !selected.includes(option.id));
                return (
                  <section key={phase.key} className="bg-white rounded-2xl shadow p-4 sm:p-5">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xl">{phase.emoji}</span>
                      <h3 className="font-bold text-slate-800">{phase.label}</h3>
                    </div>
                    <p className="text-sm text-slate-500 mb-3">{phase.hint}</p>

                    <ol className="space-y-2">
                      {selected.map((id, index) => {
                        const info = catalog.find((option) => option.id === id);
                        const free = info ? info.free : id.endsWith(':free');
                        return (
                          <li
                            key={id}
                            className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2"
                          >
                            <span className="text-xs font-bold text-slate-400 w-4">{index + 1}</span>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-slate-800 truncate">{info?.name || id}</p>
                              <p className="text-xs text-slate-400 truncate">{id}</p>
                            </div>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                free ? 'bg-green-100 text-green-700' : 'bg-purple-100 text-purple-700'
                              }`}
                            >
                              {free ? 'FREE' : 'PAGO'}
                            </span>
                            <div className="flex items-center">
                              <button
                                onClick={() => moveModel(phase.key, index, -1)}
                                disabled={index === 0}
                                aria-label="Sposta su"
                                className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                              >
                                <ChevronLeftIcon className="w-4 h-4 rotate-90" />
                              </button>
                              <button
                                onClick={() => moveModel(phase.key, index, 1)}
                                disabled={index === selected.length - 1}
                                aria-label="Sposta giu"
                                className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                              >
                                <ChevronLeftIcon className="w-4 h-4 -rotate-90" />
                              </button>
                              <button
                                onClick={() => removeModel(phase.key, id)}
                                disabled={selected.length === 1}
                                aria-label="Rimuovi modello"
                                className="p-1 text-red-400 hover:text-red-600 disabled:opacity-30"
                              >
                                <Trash2Icon className="w-4 h-4" />
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ol>

                    <div className="flex gap-2 mt-3">
                      <select
                        value={picks[phase.key] || ''}
                        onChange={(e) => setPicks((prev) => ({ ...prev, [phase.key]: e.target.value }))}
                        className="flex-1 min-w-0 px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-teal-400 outline-none"
                      >
                        <option value="">
                          {available.length ? 'Aggiungi un modello...' : 'Nessun altro modello disponibile'}
                        </option>
                        {available.map((option) => (
                          <option key={option.id} value={option.id}>
                            {option.free ? '🟢' : '🟣'} {option.name || option.id}
                          </option>
                        ))}
                      </select>
                      <button
                        onClick={() => addModel(phase.key)}
                        disabled={!picks[phase.key]}
                        className="px-4 py-2 bg-slate-800 text-white text-sm font-semibold rounded-lg hover:bg-slate-700 disabled:opacity-40"
                      >
                        Aggiungi
                      </button>
                    </div>
                    {!draft?.allowPaidModels && available.some((option) => !option.free) && (
                      <p className="text-xs text-slate-400 mt-2">
                        Attiva i modelli a pagamento per poter aggiungere quelli contrassegnati in viola.
                      </p>
                    )}
                  </section>
                );
              })}

              {/* Parametri avanzati */}
              <section className="bg-white rounded-2xl shadow p-4 sm:p-5 space-y-4">
                <h3 className="font-bold text-slate-800">Parametri avanzati</h3>
                <div className="grid sm:grid-cols-2 gap-4">
                  <NumberField
                    label="Tentativi per richiesta"
                    hint="Quanti modelli provare in sequenza prima di arrendersi (1-8)."
                    value={draft?.maxAttempts ?? 4}
                    min={1}
                    max={8}
                    onChange={(value) => setDraft((prev) => (prev ? { ...prev, maxAttempts: value } : prev))}
                  />
                  <NumberField
                    label="Limite giornaliero (totale)"
                    hint="Richieste AI consentite al giorno, per tutti gli utenti."
                    value={draft?.limits.daily ?? 45}
                    min={1}
                    max={1000}
                    onChange={(value) =>
                      setDraft((prev) => (prev ? { ...prev, limits: { ...prev.limits, daily: value } } : prev))
                    }
                  />
                  <NumberField
                    label="Limite al minuto"
                    hint="Richieste AI consentite ogni minuto."
                    value={draft?.limits.minute ?? 15}
                    min={1}
                    max={60}
                    onChange={(value) =>
                      setDraft((prev) => (prev ? { ...prev, limits: { ...prev.limits, minute: value } } : prev))
                    }
                  />
                  <NumberField
                    label="Limite ospiti (senza account)"
                    hint="Richieste AI al giorno per utenti anonimi."
                    value={draft?.limits.perUser ?? 12}
                    min={1}
                    max={1000}
                    onChange={(value) =>
                      setDraft((prev) => (prev ? { ...prev, limits: { ...prev.limits, perUser: value } } : prev))
                    }
                  />
                </div>
              </section>

              {/* Azioni */}
              <div className="flex flex-wrap items-center gap-3 pb-6">
                <button
                  onClick={save}
                  disabled={busy !== 'idle' || !dirty}
                  className="px-6 py-3 bg-teal-500 hover:bg-teal-600 text-white font-semibold rounded-full shadow-md transition-colors disabled:opacity-50"
                >
                  {busy === 'saving' ? 'Salvataggio...' : dirty ? 'Salva impostazioni' : 'Nessuna modifica'}
                </button>
                <button
                  onClick={reset}
                  disabled={busy !== 'idle'}
                  className="px-6 py-3 bg-white border border-slate-300 text-slate-700 font-semibold rounded-full hover:bg-slate-50 transition-colors disabled:opacity-50"
                >
                  {busy === 'resetting' ? 'Ripristino...' : 'Ripristina predefiniti'}
                </button>
                <button onClick={logout} className="ml-auto text-sm text-slate-500 hover:text-slate-700">
                  Esci dalla dashboard
                </button>
              </div>
            </>
          ) : (
            <UsersPanel
              users={users}
              busy={usersBusy}
              savingUserId={savingUserId}
              configured={payload.usersConfigured}
              onChangeRole={changeRole}
              onReload={() => void loadUsers(token)}
              onLogout={logout}
            />
          )}
        </div>
      )}
    </div>
  );
};

const UsersPanel: React.FC<{
  users: AdminUser[] | null;
  busy: boolean;
  savingUserId: string | null;
  configured: boolean;
  onChangeRole: (user: AdminUser, role: RoleName) => void;
  onReload: () => void;
  onLogout: () => void;
}> = ({ users, busy, savingUserId, configured, onChangeRole, onReload, onLogout }) => {
  if (!configured)
    return (
      <p className="text-amber-800 bg-amber-50 p-4 rounded-lg text-sm">
        Elenco iscritti non disponibile: imposta
        <code className="bg-amber-100 px-1 rounded mx-1">SUPABASE_SERVICE_ROLE_KEY</code>
        sul server per elencare e gestire gli utenti.
      </p>
    );
  return (
    <section className="bg-white rounded-2xl shadow p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3 mb-3">
        <div>
          <h3 className="font-bold text-slate-800">Iscritti</h3>
          <p className="text-sm text-slate-500">
            {users ? `${users.length} utenti` : 'Elenco utenti registrati'} · assegna il ruolo per applicare i limiti del piano.
          </p>
        </div>
        <button
          onClick={onReload}
          disabled={busy}
          className="px-4 py-2 bg-white border border-slate-300 text-slate-700 text-sm font-semibold rounded-lg hover:bg-slate-50 disabled:opacity-50"
        >
          {busy ? 'Aggiornamento...' : 'Aggiorna'}
        </button>
      </div>
      {busy && !users ? (
        <p className="text-sm text-slate-500">Caricamento iscritti...</p>
      ) : !users || !users.length ? (
        <p className="text-sm text-slate-500">Nessun iscritto da mostrare.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase text-slate-400 border-b border-slate-200">
                <th className="py-2 pr-3">Email</th>
                <th className="py-2 pr-3">Registrato</th>
                <th className="py-2 pr-3">Ultimo accesso</th>
                <th className="py-2 pr-3">Stato</th>
                <th className="py-2">Ruolo</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id} className="border-b border-slate-100">
                  <td className="py-2 pr-3">
                    <span className="font-medium text-slate-800">{user.email || '(senza email)'}</span>
                    <span className="block text-xs text-slate-400 truncate max-w-[16rem]">{user.id}</span>
                  </td>
                  <td className="py-2 pr-3 text-slate-600">{formatDate(user.createdAt)}</td>
                  <td className="py-2 pr-3 text-slate-600">{formatDate(user.lastSignInAt)}</td>
                  <td className="py-2 pr-3">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        user.confirmed ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
                      }`}
                    >
                      {user.confirmed ? 'CONFERMATO' : 'NON CONFERMATO'}
                    </span>
                  </td>
                  <td className="py-2">
                    <select
                      value={user.role}
                      disabled={savingUserId === user.id}
                      onChange={(e) => onChangeRole(user, e.target.value as RoleName)}
                      className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-teal-400 outline-none disabled:opacity-50"
                    >
                      {ROLE_NAMES.map((role) => (
                        <option key={role} value={role}>
                          {ROLE_LABELS[role]}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <button onClick={onLogout} className="mt-4 text-sm text-slate-500 hover:text-slate-700">
        Esci dalla dashboard
      </button>
    </section>
  );
};

function formatDate(value: string): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('it-IT', { day: '2-digit', month: 'short', year: 'numeric' });
}

const Stat: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="bg-white rounded-2xl shadow p-3 text-center">
    <p className="text-xs text-slate-500">{label}</p>
    <p className="text-lg font-bold text-slate-800">{value}</p>
  </div>
);

const NumberField: React.FC<{
  label: string;
  hint: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}> = ({ label, hint, value, min, max, onChange }) => (
  <label className="block">
    <span className="text-sm font-semibold text-slate-700">{label}</span>
    <input
      type="number"
      min={min}
      max={max}
      value={value}
      onChange={(e) => {
        const next = Number(e.target.value);
        onChange(Number.isFinite(next) ? next : min);
      }}
      className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-400 outline-none"
    />
    <span className="text-xs text-slate-400">{hint}</span>
  </label>
);
