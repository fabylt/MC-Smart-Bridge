import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  EyeOff,
  HelpCircle,
  KeyRound,
  Loader2,
  RefreshCw,
  Save,
  Upload,
  Zap,
} from 'lucide-react';
import type { AppSettingsView } from '../shared/types';
import { api } from '../lib/api';
import { useLanguage } from '../lib/i18n';

interface SettingsViewProps {
  settings: AppSettingsView | null;
  onSettingsUpdated: (next: AppSettingsView) => void;
  onNotify: (message: string, tone: 'success' | 'info' | 'error') => void;
}

export function SettingsView({ settings, onSettingsUpdated, onNotify }: SettingsViewProps) {
  const { lang, dateLocale } = useLanguage();
  const isEn = lang === 'en';

  const [appPassword, setAppPassword] = useState('');
  const [geminiApiKey, setGeminiApiKey] = useState('');
  const [mcEmail, setMcEmail] = useState(settings?.mcEmail || '');
  const [mcPassword, setMcPassword] = useState('');
  const [defaultMultiplier, setDefaultMultiplier] = useState(
    String(settings?.defaultMultiplier ?? 1.5)
  );
  const [mcBaseUrl, setMcBaseUrl] = useState(
    settings?.mcBaseUrl || 'https://www.monsieur-cuisine.com'
  );
  const [mcLocale, setMcLocale] = useState(settings?.mcLocale || 'it-IT');

  const [reveal, setReveal] = useState({
    appPassword: false,
    geminiApiKey: false,
    mcPassword: false,
  });

  const [savingEnv, setSavingEnv] = useState(false);
  const [testingAi, setTestingAi] = useState(false);
  const [aiResult, setAiResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [loggingInMc, setLoggingInMc] = useState(false);
  const [verifyingMc, setVerifyingMc] = useState(false);
  const [mcLoginFeedback, setMcLoginFeedback] = useState<{ ok: boolean; message: string } | null>(
    null
  );
  const [showAuthGuide, setShowAuthGuide] = useState(true);

  const [cookieJson, setCookieJson] = useState('');
  const [importingCookies, setImportingCookies] = useState(false);
  const cookieFileRef = useRef<HTMLInputElement | null>(null);

  async function handleSaveEnv(e: React.FormEvent) {
    e.preventDefault();
    setSavingEnv(true);
    try {
      const res = await api.updateSettings({
        appPassword: appPassword.trim() || undefined,
        geminiApiKey: geminiApiKey.trim() || undefined,
        mcEmail: mcEmail.trim(),
        mcPassword: mcPassword.trim() || undefined,
        defaultMultiplier: Number(defaultMultiplier),
        mcBaseUrl: mcBaseUrl.trim(),
        mcLocale: mcLocale.trim(),
      });
      onSettingsUpdated(res.settings);
      setAppPassword('');
      setGeminiApiKey('');
      setMcPassword('');
      onNotify(
        isEn ? 'Configuration saved to .env and hot-reloaded in memory.' : res.message,
        'success'
      );
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Error saving .env file.'
            : 'Errore nel salvataggio .env.',
        'error'
      );
    } finally {
      setSavingEnv(false);
    }
  }

  async function handleTestAi() {
    setTestingAi(true);
    setAiResult(null);
    try {
      const res = await api.testAiConnection();
      setAiResult({ ok: res.ok, message: res.message });
    } catch (err) {
      setAiResult({
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : isEn
              ? 'AI connection test failed.'
              : 'Test connessione AI fallito.',
      });
    } finally {
      setTestingAi(false);
    }
  }

  async function handleForceMcLogin() {
    setLoggingInMc(true);
    setMcLoginFeedback(null);
    try {
      const res = await api.mcDirectLogin({
        email: mcEmail.trim() || undefined,
        password: mcPassword.trim() || undefined,
      });
      setMcLoginFeedback({ ok: res.ok, message: res.message });
      const refreshed = await api.getSettings();
      onSettingsUpdated(refreshed);
    } catch (err) {
      setMcLoginFeedback({
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : isEn
              ? 'Monsieur Cuisine login failed.'
              : 'Login Monsieur Cuisine non riuscito.',
      });
      const refreshed = await api.getSettings().catch(() => null);
      if (refreshed) onSettingsUpdated(refreshed);
    } finally {
      setLoggingInMc(false);
    }
  }

  async function handleVerifyMcSession() {
    setVerifyingMc(true);
    setMcLoginFeedback(null);
    try {
      const res = await api.mcVerifySession();
      setMcLoginFeedback({ ok: res.ok, message: res.message });
      const refreshed = await api.getSettings();
      onSettingsUpdated(refreshed);
    } catch (err) {
      setMcLoginFeedback({
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : isEn
              ? 'Monsieur Cuisine session check failed.'
              : 'Verifica sessione Monsieur Cuisine fallita.',
      });
      const refreshed = await api.getSettings().catch(() => null);
      if (refreshed) onSettingsUpdated(refreshed);
    } finally {
      setVerifyingMc(false);
    }
  }

  async function handleImportCookies(e: React.FormEvent) {
    e.preventDefault();
    if (!cookieJson.trim()) {
      onNotify(
        isEn
          ? 'Paste your cookies (JSON or Cookie header string) or upload a file first.'
          : 'Incolla i cookie (JSON o stringa header Cookie) o carica un file prima di importare.',
        'error'
      );
      return;
    }
    setImportingCookies(true);
    try {
      const res = await api.mcImportCookies(cookieJson, mcEmail.trim() || undefined);
      setCookieJson('');
      setMcLoginFeedback({ ok: res.ok, message: res.message });
      const refreshed = await api.getSettings();
      onSettingsUpdated(refreshed);
      onNotify(res.message, res.ok ? 'success' : 'error');
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Error importing cookies.'
            : 'Errore importazione cookie.',
        'error'
      );
    } finally {
      setImportingCookies(false);
    }
  }

  function handleCookieFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCookieJson(reader.result);
      }
    };
    reader.readAsText(file);
    if (cookieFileRef.current) cookieFileRef.current.value = '';
  }

  const mcSession = settings?.mcSession;
  const sessionStatus: 'none' | 'expired' | 'active' =
    !mcSession || mcSession.cookieCount === 0
      ? 'none'
      : mcSession.expired
        ? 'expired'
        : 'active';

  const sessionLabel =
    sessionStatus === 'active'
      ? isEn
        ? 'Active'
        : 'Attiva'
      : sessionStatus === 'expired'
        ? isEn
          ? 'Expired'
          : 'Scaduta'
        : isEn
          ? 'Not connected'
          : 'Non connessa';

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          {isEn
            ? 'Online Settings & Configuration (.env)'
            : 'Impostazioni e Configurazione Online (.env)'}
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          {isEn ? (
            <>
              Update the <span className="font-mono text-xs">.env</span> file on disk with live
              in-memory hot reload (no manual server restart required) and manage your persistent{' '}
              <span className="font-mono text-xs">monsieur-cuisine.com</span> session.
            </>
          ) : (
            <>
              Aggiorna il file <span className="font-mono text-xs">.env</span> su disco con
              ricaricamento a caldo in memoria (nessun riavvio manuale del server) e gestisci la
              sessione persistente di{' '}
              <span className="font-mono text-xs">monsieur-cuisine.com</span>.
            </>
          )}
        </p>
      </div>

      {/* Section 1: Online .env Form */}
      <form
        onSubmit={handleSaveEnv}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {isEn ? 'Environment Variables (.env)' : 'Variabili d’ambiente (.env)'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isEn
                ? 'Secret fields are write-only: leave them empty to keep the values currently stored on the server.'
                : 'I campi segreti sono write-only: lasciali vuoti per mantenere i valori già salvati sul server.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleTestAi}
            disabled={testingAi}
            className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap"
          >
            {testingAi ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Zap className="w-3.5 h-3.5 text-[#166534]" />
            )}
            <span>
              {testingAi
                ? isEn
                  ? 'Testing AI...'
                  : 'Verifica AI...'
                : isEn
                  ? 'Test AI Connection'
                  : 'Testa connessione AI'}
            </span>
          </button>
        </div>

        {aiResult && (
          <div
            role="status"
            className={`text-xs rounded-lg px-4 py-3 border ${
              aiResult.ok
                ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            {aiResult.message}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* APP_PASSWORD */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="env-app-pass" className="text-xs font-medium text-slate-700">
                APP_PASSWORD ({isEn ? 'Web login' : 'Login web'})
              </label>
              <span className="text-xs text-slate-500">
                {settings?.hasAppPassword
                  ? isEn
                    ? 'Configured'
                    : 'Configurata'
                  : isEn
                    ? 'Not set'
                    : 'Non impostata'}
              </span>
            </div>
            <div className="relative">
              <input
                id="env-app-pass"
                type={reveal.appPassword ? 'text' : 'password'}
                value={appPassword}
                onChange={(e) => setAppPassword(e.target.value)}
                placeholder={
                  isEn ? 'Leave blank to keep current' : 'Lascia vuoto per mantenere attuale'
                }
                className="w-full h-10 pl-3 pr-10 text-sm text-slate-900 border border-slate-300 rounded-lg focus:border-[#166534]"
              />
              <button
                type="button"
                onClick={() => setReveal((r) => ({ ...r, appPassword: !r.appPassword }))}
                aria-label={
                  reveal.appPassword
                    ? isEn
                      ? 'Hide APP_PASSWORD'
                      : 'Nascondi APP_PASSWORD'
                    : isEn
                      ? 'Show APP_PASSWORD'
                      : 'Mostra APP_PASSWORD'
                }
                className="absolute right-1.5 top-1/2 -translate-y-1/2 h-7 w-7 inline-flex items-center justify-center rounded text-slate-500 hover:text-slate-800"
              >
                {reveal.appPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* GEMINI_API_KEY */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="env-gemini-key" className="text-xs font-medium text-slate-700">
                GEMINI_API_KEY ({isEn ? 'Google Gemini API' : 'Chiave API Gemini'})
              </label>
              <span
                className={`text-xs font-medium ${
                  settings?.hasGeminiKey ? 'text-[#166534]' : 'text-amber-700'
                }`}
              >
                {settings?.hasGeminiKey
                  ? isEn
                    ? 'Active on server'
                    : 'Attiva lato server'
                  : isEn
                    ? 'Missing'
                    : 'Mancante'}
              </span>
            </div>
            <div className="relative">
              <input
                id="env-gemini-key"
                type={reveal.geminiApiKey ? 'text' : 'password'}
                value={geminiApiKey}
                onChange={(e) => setGeminiApiKey(e.target.value)}
                placeholder={
                  isEn ? 'Leave blank to keep current' : 'Lascia vuoto per mantenere attuale'
                }
                className="w-full h-10 pl-3 pr-10 text-sm font-mono text-slate-900 border border-slate-300 rounded-lg focus:border-[#166534]"
              />
              <button
                type="button"
                onClick={() => setReveal((r) => ({ ...r, geminiApiKey: !r.geminiApiKey }))}
                aria-label={
                  reveal.geminiApiKey
                    ? isEn
                      ? 'Hide GEMINI_API_KEY'
                      : 'Nascondi GEMINI_API_KEY'
                    : isEn
                      ? 'Show GEMINI_API_KEY'
                      : 'Mostra GEMINI_API_KEY'
                }
                className="absolute right-1.5 top-1/2 -translate-y-1/2 h-7 w-7 inline-flex items-center justify-center rounded text-slate-500 hover:text-slate-800"
              >
                {reveal.geminiApiKey ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {/* MC_EMAIL */}
          <div>
            <label htmlFor="env-mc-email" className="block text-xs font-medium text-slate-700 mb-1.5">
              MC_EMAIL ({isEn ? 'Lidl / Monsieur Cuisine account' : 'Account Lidl / monsieur-cuisine.com'})
            </label>
            <input
              id="env-mc-email"
              type="email"
              value={mcEmail}
              onChange={(e) => setMcEmail(e.target.value)}
              placeholder={isEn ? 'name@example.com' : 'nome@esempio.it'}
              className="w-full h-10 px-3 text-sm text-slate-900 border border-slate-300 rounded-lg focus:border-[#166534]"
            />
          </div>

          {/* MC_PASSWORD */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="env-mc-pass" className="text-xs font-medium text-slate-700">
                MC_PASSWORD ({isEn ? 'Lidl / MC password' : 'Password Lidl / MC'})
              </label>
              <span className="text-xs text-slate-500">
                {settings?.hasMcPassword
                  ? isEn
                    ? 'Saved'
                    : 'Salvata'
                  : isEn
                    ? 'Not set'
                    : 'Non impostata'}
              </span>
            </div>
            <div className="relative">
              <input
                id="env-mc-pass"
                type={reveal.mcPassword ? 'text' : 'password'}
                value={mcPassword}
                onChange={(e) => setMcPassword(e.target.value)}
                placeholder={
                  isEn ? 'Leave blank to keep current' : 'Lascia vuoto per mantenere attuale'
                }
                className="w-full h-10 pl-3 pr-10 text-sm text-slate-900 border border-slate-300 rounded-lg focus:border-[#166534]"
              />
              <button
                type="button"
                onClick={() => setReveal((r) => ({ ...r, mcPassword: !r.mcPassword }))}
                aria-label={
                  reveal.mcPassword
                    ? isEn
                      ? 'Hide MC_PASSWORD'
                      : 'Nascondi MC_PASSWORD'
                    : isEn
                      ? 'Show MC_PASSWORD'
                      : 'Mostra MC_PASSWORD'
                }
                className="absolute right-1.5 top-1/2 -translate-y-1/2 h-7 w-7 inline-flex items-center justify-center rounded text-slate-500 hover:text-slate-800"
              >
                {reveal.mcPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* DEFAULT_MULTIPLIER */}
          <div>
            <label
              htmlFor="env-multiplier"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              DEFAULT_MULTIPLIER ({isEn ? 'Default scale' : 'Moltiplicatore default'})
            </label>
            <input
              id="env-multiplier"
              type="number"
              step="0.05"
              min="0.5"
              max="3.0"
              value={defaultMultiplier}
              onChange={(e) => setDefaultMultiplier(e.target.value)}
              className="w-full h-10 px-3 text-sm font-mono tabular-nums text-slate-900 border border-slate-300 rounded-lg focus:border-[#166534]"
            />
          </div>

          {/* MC_BASE_URL & LOCALE */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="col-span-2">
              <label htmlFor="env-mc-url" className="block text-xs font-medium text-slate-700 mb-1.5">
                MC_BASE_URL
              </label>
              <input
                id="env-mc-url"
                type="url"
                value={mcBaseUrl}
                onChange={(e) => setMcBaseUrl(e.target.value)}
                className="w-full h-10 px-3 text-xs font-mono text-slate-900 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label
                htmlFor="env-mc-locale"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Locale
              </label>
              <select
                id="env-mc-locale"
                value={mcLocale}
                onChange={(e) => setMcLocale(e.target.value)}
                className="w-full h-10 px-2 text-xs font-mono text-slate-900 bg-white border border-slate-300 rounded-lg"
              >
                <option value="it-IT">it-IT</option>
                <option value="en-US">en-US</option>
                <option value="de-DE">de-DE</option>
                <option value="fr-FR">fr-FR</option>
                <option value="pl-PL">pl-PL</option>
                <option value="cs-CZ">cs-CZ</option>
              </select>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end pt-2 border-t border-slate-100">
          <button
            type="submit"
            disabled={savingEnv}
            className="h-10 px-5 inline-flex items-center gap-2 text-sm font-medium text-white bg-[#166534] hover:bg-[#14532D] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
          >
            <Save className="w-4 h-4" />
            <span>
              {savingEnv
                ? isEn
                  ? 'Saving...'
                  : 'Salvataggio...'
                : isEn
                  ? 'Save .env & Hot Reload'
                  : 'Salva .env e ricarica a caldo'}
            </span>
          </button>
        </div>
      </form>

      {/* Section 2: Direct Monsieur Cuisine Login & Persistent Cookie Backup */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {isEn
                ? 'Monsieur Cuisine Cloud Session & Cookie Backup'
                : 'Sessione Cloud Monsieur Cuisine e Backup Cookie'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isEn ? (
                <>
                  Session cookies are persisted locally in{' '}
                  <span className="font-mono">data/mc_session.json</span> (permissions 0600) so they
                  survive server and Docker container restarts.
                </>
              ) : (
                <>
                  I cookie vengono salvati su disco in{' '}
                  <span className="font-mono">data/mc_session.json</span> (permessi 0600) per
                  sopravvivere ai riavvii del server o del container Docker.
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleForceMcLogin}
              disabled={loggingInMc}
              className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium text-white bg-[#166534] hover:bg-[#14532D] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loggingInMc ? 'animate-spin' : ''}`} />
              <span>
                {loggingInMc
                  ? isEn
                    ? 'Signing in...'
                    : 'Accesso in corso...'
                  : isEn
                    ? 'Force MC Login Renewal'
                    : 'Forza Rinnovo Login MC'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleVerifyMcSession}
              disabled={verifyingMc}
              className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
            >
              <CheckCircle2
                className={`w-3.5 h-3.5 text-[#166534] ${verifyingMc ? 'animate-pulse' : ''}`}
              />
              <span>
                {verifyingMc
                  ? isEn
                    ? 'Checking...'
                    : 'Verifica...'
                  : isEn
                    ? 'Verify MC Session'
                    : 'Testa sessione MC'}
              </span>
            </button>

            <button
              type="button"
              onClick={async () => {
                if (!mcSession || mcSession.cookieCount === 0) {
                  onNotify(
                    isEn
                      ? 'No saved cookies to export yet.'
                      : 'Nessun cookie salvato da esportare.',
                    'info'
                  );
                  return;
                }
                try {
                  await api.exportMcCookies();
                } catch (err) {
                  onNotify(
                    err instanceof Error
                      ? err.message
                      : isEn
                        ? 'Error exporting cookies.'
                        : 'Errore durante l’esportazione cookie.',
                    'error'
                  );
                }
              }}
              className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isEn ? 'Export Cookie JSON' : 'Esporta Cookie JSON'}</span>
            </button>
          </div>
        </div>

        {/* Status Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-2 text-sm">
          <div>
            <div className="text-xs text-slate-500">
              {isEn ? 'Session status' : 'Stato sessione'}
            </div>
            <div
              className={`font-semibold mt-0.5 flex items-center gap-1.5 ${
                sessionStatus === 'active'
                  ? 'text-[#166534]'
                  : sessionStatus === 'expired'
                    ? 'text-red-700'
                    : 'text-slate-700'
              }`}
            >
              {sessionStatus === 'active' && <CheckCircle2 className="w-4 h-4" />}
              <span>{sessionLabel}</span>
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">
              {isEn ? 'Saved cookies' : 'Cookie salvati'}
            </div>
            <div className="font-mono font-medium text-slate-900 tabular-nums mt-0.5">
              {mcSession?.cookieCount ?? 0}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">{isEn ? 'Source' : 'Origine'}</div>
            <div className="font-medium text-slate-800 mt-0.5">
              {mcSession?.source === 'direct_login'
                ? isEn
                  ? 'Direct login'
                  : 'Login diretto'
                : mcSession?.source === 'imported_json'
                  ? isEn
                    ? 'JSON / Cookie import'
                    : 'Backup JSON / Cookie'
                  : isEn
                    ? 'None'
                    : 'Nessuna'}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">
              {isEn ? 'Estimated expiry' : 'Scadenza stimata'}
            </div>
            <div className="font-mono text-xs text-slate-700 tabular-nums mt-1">
              {mcSession?.expiresAt
                ? new Date(mcSession.expiresAt).toLocaleDateString(dateLocale)
                : '—'}
            </div>
          </div>
        </div>

        {(mcLoginFeedback || mcSession?.lastError) && (
          <div
            role="status"
            className={`text-xs rounded-lg px-4 py-3 border leading-relaxed ${
              mcLoginFeedback?.ok
                ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                : 'bg-amber-50 border-amber-200 text-amber-950'
            }`}
          >
            {mcLoginFeedback ? mcLoginFeedback.message : mcSession?.lastError}
          </div>
        )}

        {/* Step-by-step guide: How to retrieve Monsieur Cuisine account credentials / cookies */}
        <div className="border border-slate-200 rounded-xl bg-slate-50/70 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowAuthGuide((v) => !v)}
            aria-expanded={showAuthGuide}
            className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-slate-100/70 transition-colors"
          >
            <span className="text-xs font-semibold text-slate-900 inline-flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-[#166534]" />
              <span>
                {isEn
                  ? 'How to get your Monsieur Cuisine account credentials & session cookies'
                  : 'Come recuperare i dati di accesso e i cookie dell’account Monsieur Cuisine'}
              </span>
            </span>
            {showAuthGuide ? (
              <ChevronUp className="w-4 h-4 text-slate-500" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-500" />
            )}
          </button>

          {showAuthGuide && (
            <div className="px-4 pb-4 pt-1 text-xs text-slate-700 space-y-3 border-t border-slate-200 leading-relaxed">
              {isEn ? (
                <>
                  <div>
                    <p className="font-semibold text-slate-900">
                      1. Which account to use (Email & Password)
                    </p>
                    <p className="mt-0.5">
                      Use the exact <strong>Lidl / Monsieur Cuisine</strong> email and password you
                      use to sign in on <span className="font-mono">www.monsieur-cuisine.com</span>{' '}
                      and on your Monsieur Cuisine Smart screen. Enter them in{' '}
                      <span className="font-mono">MC_EMAIL</span> and{' '}
                      <span className="font-mono">MC_PASSWORD</span> above, save{' '}
                      <span className="font-mono">.env</span>, then click{' '}
                      <strong>Force MC Login Renewal</strong>.
                    </p>
                  </div>

                  <div>
                    <p className="font-semibold text-slate-900">
                      2. If direct server login is blocked (Akamai anti-bot, CAPTCHA, or 2FA) —
                      Recommended Cookie Export
                    </p>
                    <p className="mt-0.5 text-slate-600">
                      Lidl’s login portal often blocks automated requests from servers or requires a
                      browser CAPTCHA. Exporting your browser cookies takes 30 seconds and stays
                      valid for weeks:
                    </p>
                    <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-1">
                        <p className="font-semibold text-slate-900">
                          Option A — Cookie-Editor extension (easiest)
                        </p>
                        <ol className="list-decimal list-inside space-y-1 text-slate-600">
                          <li>
                            Install <strong>Cookie-Editor</strong> on Chrome, Edge, Brave, or
                            Firefox.
                          </li>
                          <li>
                            Open <span className="font-mono">https://www.monsieur-cuisine.com</span>{' '}
                            and log in normally until you see your profile / <em>My recipes</em>.
                          </li>
                          <li>
                            Click the <strong>Cookie-Editor</strong> icon → <strong>Export</strong>{' '}
                            → <strong>Export as JSON</strong> (copied to clipboard).
                          </li>
                          <li>
                            Paste the JSON in the box below and click{' '}
                            <strong>Save & Verify MC Cookies</strong>.
                          </li>
                        </ol>
                      </div>
                      <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-1">
                        <p className="font-semibold text-slate-900">
                          Option B — Browser DevTools (no extensions)
                        </p>
                        <ol className="list-decimal list-inside space-y-1 text-slate-600">
                          <li>
                            Log in to <span className="font-mono">https://www.monsieur-cuisine.com</span>{' '}
                            and press <span className="font-mono">F12</span> →{' '}
                            <strong>Network</strong> tab.
                          </li>
                          <li>
                            Reload the page (<span className="font-mono">F5</span>) and click the
                            first document request to{' '}
                            <span className="font-mono">www.monsieur-cuisine.com</span>.
                          </li>
                          <li>
                            Under <strong>Request Headers</strong>, copy the entire value of{' '}
                            <span className="font-mono">Cookie:</span> (must contain{' '}
                            <span className="font-mono">wordpress_logged_in_*</span> and{' '}
                            <span className="font-mono">lidl_sso_id_token</span>).
                          </li>
                          <li>
                            Paste it into the box below and click{' '}
                            <strong>Save & Verify MC Cookies</strong>.
                          </li>
                        </ol>
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <p className="font-semibold text-slate-900">
                      1. Quali credenziali usare (Email e Password)
                    </p>
                    <p className="mt-0.5">
                      Usa la stessa email e password dell’account{' '}
                      <strong>Lidl / Monsieur Cuisine</strong> con cui accedi su{' '}
                      <span className="font-mono">www.monsieur-cuisine.com</span> e sullo schermo
                      del robot. Inseriscile in <span className="font-mono">MC_EMAIL</span> e{' '}
                      <span className="font-mono">MC_PASSWORD</span> qui sopra, salva il{' '}
                      <span className="font-mono">.env</span> e premi{' '}
                      <strong>Forza Rinnovo Login MC</strong>.
                    </p>
                  </div>

                  <div>
                    <p className="font-semibold text-slate-900">
                      2. Se il login automatico viene bloccato (anti-bot Akamai, CAPTCHA o 2FA) —
                      Esportazione Cookie dal browser (consigliata)
                    </p>
                    <p className="mt-0.5 text-slate-600">
                      Il portale Lidl blocca spesso i login automatici da server/Docker. Esportare i
                      cookie dal browser richiede 30 secondi e la sessione resta valida a lungo:
                    </p>
                    <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-1">
                        <p className="font-semibold text-slate-900">
                          Opzione A — Estensione Cookie-Editor (più semplice)
                        </p>
                        <ol className="list-decimal list-inside space-y-1 text-slate-600">
                          <li>
                            Installa l’estensione <strong>Cookie-Editor</strong> su Chrome, Edge,
                            Brave o Firefox.
                          </li>
                          <li>
                            Apri <span className="font-mono">https://www.monsieur-cuisine.com</span>{' '}
                            ed effettua il login fino a vedere il tuo profilo /{' '}
                            <em>Le mie ricette</em>.
                          </li>
                          <li>
                            Clicca l’icona <strong>Cookie-Editor</strong> → <strong>Export</strong>{' '}
                            → <strong>Export as JSON</strong> (copia negli appunti).
                          </li>
                          <li>
                            Incolla il JSON nel campo qui sotto e clicca{' '}
                            <strong>Salva e verifica Cookie MC</strong>.
                          </li>
                        </ol>
                      </div>
                      <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-1">
                        <p className="font-semibold text-slate-900">
                          Opzione B — DevTools del browser (senza estensioni)
                        </p>
                        <ol className="list-decimal list-inside space-y-1 text-slate-600">
                          <li>
                            Accedi su{' '}
                            <span className="font-mono">https://www.monsieur-cuisine.com</span> e
                            premi <span className="font-mono">F12</span> → scheda{' '}
                            <strong>Network / Rete</strong>.
                          </li>
                          <li>
                            Ricarica la pagina (<span className="font-mono">F5</span>) e seleziona
                            la prima richiesta verso{' '}
                            <span className="font-mono">www.monsieur-cuisine.com</span>.
                          </li>
                          <li>
                            In <strong>Request Headers</strong> copia tutto il valore della riga{' '}
                            <span className="font-mono">Cookie:</span> (deve contenere{' '}
                            <span className="font-mono">wordpress_logged_in_*</span> e{' '}
                            <span className="font-mono">lidl_sso_id_token</span>).
                          </li>
                          <li>
                            Incollalo nel campo qui sotto e clicca{' '}
                            <strong>Salva e verifica Cookie MC</strong>.
                          </li>
                        </ol>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Cookie JSON or Raw Header Import */}
        <form onSubmit={handleImportCookies} className="pt-4 border-t border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                <KeyRound className="w-4 h-4 text-slate-500" />
                <span>
                  {isEn
                    ? 'Import Session Cookies (JSON or raw Cookie header)'
                    : 'Importa Cookie di sessione (JSON o stringa Header Cookie)'}
                </span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                {isEn
                  ? 'Accepts Cookie-Editor JSON, Playwright storage_state JSON, or a raw Cookie header string.'
                  : 'Supporta JSON di Cookie-Editor, storage_state di Playwright o la stringa completa dell’header Cookie.'}
              </p>
            </div>

            <div>
              <input
                ref={cookieFileRef}
                type="file"
                accept="application/json,.json,.txt"
                onChange={handleCookieFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => cookieFileRef.current?.click()}
                className="h-8 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-300 rounded-md whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{isEn ? 'Load .json file' : 'Carica file .json'}</span>
              </button>
            </div>
          </div>

          <label htmlFor="cookie-json-input" className="sr-only">
            {isEn
              ? 'Monsieur Cuisine session cookies (JSON or Cookie header string)'
              : 'Cookie di sessione Monsieur Cuisine (JSON o stringa Cookie)'}
          </label>
          <textarea
            id="cookie-json-input"
            rows={4}
            value={cookieJson}
            onChange={(e) => setCookieJson(e.target.value)}
            placeholder={
              isEn
                ? 'Paste Cookie-Editor JSON ([{"name":"wordpress_logged_in_...","value":"..."}]) or raw Cookie header: wordpress_logged_in_...=...; lidl_sso_id_token=...'
                : 'Incolla JSON da Cookie-Editor ([{"name":"wordpress_logged_in_...","value":"..."}]) oppure stringa header: wordpress_logged_in_...=...; lidl_sso_id_token=...'
            }
            className="w-full p-3 text-xs font-mono text-slate-800 border border-slate-300 rounded-lg focus:outline-none focus:border-[#166534]"
          />

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={importingCookies}
              className="h-9 px-4 inline-flex items-center gap-1.5 text-xs font-medium text-slate-900 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap"
            >
              <span>
                {importingCookies
                  ? isEn
                    ? 'Importing & verifying...'
                    : 'Importazione e verifica...'
                  : isEn
                    ? 'Save & Verify MC Cookies'
                    : 'Salva e verifica Cookie MC'}
              </span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
