import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Cloud,
  CloudDownload,
  CloudUpload,
  Copy,
  Download,
  Eye,
  EyeOff,
  LogOut,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import type { CloudUserProfile } from '../game/firebase';
import {
  exportFC27Json,
  importFC27Json,
  type FC27State,
} from '../game/fc27Store';

interface AccountCloudModalProps {
  fc27: FC27State;
  cloudProfile: CloudUserProfile | null;
  cloudStatus: 'idle' | 'saving' | 'saved' | 'loading' | 'error';
  lastCloudSyncMs: number | null;
  cloudError: string | null;
  onSignInEmail: (email: string, password: string) => Promise<void>;
  onSignUpEmail: (displayName: string, email: string, password: string) => Promise<void>;
  onResetPassword: (email: string) => Promise<void>;
  onSignInGoogle: () => Promise<void>;
  onSignOutAll: () => Promise<void>;
  onSaveToCloud: () => Promise<void>;
  onLoadFromCloud: () => Promise<void>;
  onImportState: (next: FC27State) => void;
  onClose: () => void;
}

function formatAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('operation-not-allowed')) {
    return 'Enable Email/Password sign-in in Firebase Console (Authentication → Sign-in method → Email/Password) to activate custom accounts.';
  }
  if (raw.includes('email-already-in-use')) {
    return 'An account with this email already exists. Switch to Sign In instead.';
  }
  if (raw.includes('invalid-credential') || raw.includes('wrong-password') || raw.includes('user-not-found')) {
    return 'Incorrect email or password. Double-check and try again.';
  }
  if (raw.includes('weak-password')) {
    return 'Password must be at least 6 characters long.';
  }
  if (raw.includes('invalid-email')) {
    return 'Please enter a valid email address.';
  }
  if (raw.includes('too-many-requests')) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  if (raw.includes('popup-closed')) {
    return 'Sign-in popup closed.';
  }
  return raw.replace(/^Firebase:\s*/i, '').replace(/\s*\(auth\/[^)]+\)\.?$/i, '') || 'Authentication failed.';
}

export function AccountCloudModal({
  fc27,
  cloudProfile,
  cloudStatus,
  lastCloudSyncMs,
  cloudError,
  onSignInEmail,
  onSignUpEmail,
  onResetPassword,
  onSignInGoogle,
  onSignOutAll,
  onSaveToCloud,
  onLoadFromCloud,
  onImportState,
  onClose,
}: AccountCloudModalProps) {
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busyAction, setBusyAction] = useState<'email' | 'reset' | 'google' | null>(null);
  const [localMsg, setLocalMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setLocalMsg({ ok: false, text: 'Enter your email and password.' });
      return;
    }
    if (authMode === 'signup') {
      const cleanName = displayName.trim();
      if (cleanName.length < 2) {
        setLocalMsg({ ok: false, text: 'Enter a player name (at least 2 characters).' });
        return;
      }
      if (password.length < 6) {
        setLocalMsg({ ok: false, text: 'Password must be at least 6 characters long.' });
        return;
      }
    }

    setBusyAction('email');
    setLocalMsg(null);
    try {
      if (authMode === 'signup') {
        await onSignUpEmail(displayName.trim(), cleanEmail, password);
        setLocalMsg({ ok: true, text: 'Account created! Cloud Save & Friend Chat unlocked.' });
      } else {
        await onSignInEmail(cleanEmail, password);
        setLocalMsg({ ok: true, text: 'Welcome back! Syncing your cloud progress.' });
      }
      setPassword('');
    } catch (err) {
      setLocalMsg({ ok: false, text: formatAuthError(err) });
    } finally {
      setBusyAction(null);
    }
  };

  const handleForgotPassword = async () => {
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setLocalMsg({ ok: false, text: 'Enter your email above first, then click Forgot password.' });
      return;
    }
    setBusyAction('reset');
    setLocalMsg(null);
    try {
      await onResetPassword(cleanEmail);
      setLocalMsg({ ok: true, text: `Password reset link sent to ${cleanEmail}.` });
    } catch (err) {
      setLocalMsg({ ok: false, text: formatAuthError(err) });
    } finally {
      setBusyAction(null);
    }
  };

  const handleGoogle = async () => {
    setBusyAction('google');
    setLocalMsg(null);
    try {
      await onSignInGoogle();
      setLocalMsg({ ok: true, text: 'Connected with Google! Cloud Save & Friend Chat unlocked.' });
    } catch (err) {
      setLocalMsg({ ok: false, text: formatAuthError(err) });
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopyCode = async () => {
    if (!cloudProfile?.friendCode) return;
    try {
      await navigator.clipboard.writeText(cloudProfile.friendCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  const handleExportJson = () => {
    const content = exportFC27Json(fc27);
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vfx-football-save-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setLocalMsg({ ok: true, text: 'Downloaded local JSON backup file.' });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importFC27Json(text);
    setLocalMsg({ ok: res.ok, text: res.message });
    if (res.ok && res.state) {
      onImportState(res.state);
    }
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="VFX Football Account and Cloud Save"
        className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-md border border-emerald-400/40 bg-[#0b1215] shadow-2xl"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-[#0b1215] px-5 py-3.5 sm:px-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
            <h2 className="font-display text-2xl font-extrabold text-white leading-none">
              VFX Football Account
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1 rounded-sm border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-white/30 hover:bg-white/12 hover:text-white transition-colors"
            aria-label="Close account modal"
          >
            <X className="h-4 w-4" />
            <span>Close</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6">

        {/* Active Signed-In Profile */}
        {cloudProfile ? (
          <div className="mt-4 rounded-sm border border-emerald-500/35 bg-[#0c1a16] p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-400">
                  {cloudProfile.provider === 'google' ? 'Signed in with Google' : 'VFX Football Account'}
                </div>
                <div className="font-display text-2xl font-bold text-white leading-tight">
                  {cloudProfile.displayName}
                </div>
                {cloudProfile.email && (
                  <div className="text-xs text-slate-400">{cloudProfile.email}</div>
                )}
              </div>
              <button
                onClick={() => void onSignOutAll()}
                className="flex items-center gap-1 rounded-sm border border-rose-500/40 bg-rose-500/12 px-2.5 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>

            {cloudProfile.friendCode && (
              <div className="flex items-center justify-between rounded-sm border border-white/10 bg-[#081210] px-3 py-2">
                <div>
                  <div className="text-[10px] font-mono text-slate-400">YOUR FRIEND CODE</div>
                  <div className="font-mono text-lg font-extrabold tracking-[0.2em] text-amber-300">
                    {cloudProfile.friendCode}
                  </div>
                </div>
                <button
                  onClick={() => void handleCopyCode()}
                  className="flex items-center gap-1 rounded-sm border border-amber-400/45 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-4 space-y-3.5">
            <p className="text-xs text-slate-300">
              Sign in or create your VFX Football account to save your squad, coins, objectives, and unlock Friend Chat across devices.
            </p>

            {/* Sign In / Create Account Switch */}
            <div className="grid grid-cols-2 gap-1 rounded-sm border border-white/10 bg-[#080e11] p-1">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('signin');
                  setLocalMsg(null);
                }}
                className={`rounded-sm py-1.5 text-xs font-bold transition-colors ${
                  authMode === 'signin'
                    ? 'bg-emerald-500 text-[#04120c]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('signup');
                  setLocalMsg(null);
                }}
                className={`rounded-sm py-1.5 text-xs font-bold transition-colors ${
                  authMode === 'signup'
                    ? 'bg-emerald-500 text-[#04120c]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Create Account
              </button>
            </div>

            {/* Our Own Email & Password Login Form */}
            <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-2.5">
              {authMode === 'signup' && (
                <div>
                  <label className="mb-1 block text-[10px] font-mono uppercase tracking-wider text-slate-400">
                    Player Name
                  </label>
                  <input
                    type="text"
                    maxLength={30}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your in-game name"
                    autoComplete="nickname"
                    className="w-full rounded-sm border border-white/15 bg-[#0f171b] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-[10px] font-mono uppercase tracking-wider text-slate-400">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  className="w-full rounded-sm border border-white/15 bg-[#0f171b] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                    Password
                  </label>
                  {authMode === 'signin' && (
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void handleForgotPassword()}
                      className="text-[11px] font-medium text-emerald-400 hover:text-emerald-300 disabled:opacity-50"
                    >
                      {busyAction === 'reset' ? 'Sending...' : 'Forgot password?'}
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={authMode === 'signup' ? 'At least 6 characters' : 'Enter password'}
                    autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                    className="w-full rounded-sm border border-white/15 bg-[#0f171b] px-3 py-2 pr-10 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={busyAction !== null}
                className="w-full rounded-sm bg-emerald-500 py-2.5 text-sm font-bold text-[#04120c] hover:bg-emerald-400 disabled:opacity-50 transition-colors"
              >
                {busyAction === 'email'
                  ? authMode === 'signup'
                    ? 'Creating Account...'
                    : 'Signing In...'
                  : authMode === 'signup'
                    ? 'Create VFX Account'
                    : 'Sign In'}
              </button>
            </form>

            {/* Compact Google One-Tap Divider */}
            <div className="flex items-center gap-3 py-0.5">
              <div className="h-px flex-1 bg-white/10" />
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500">or</span>
              <div className="h-px flex-1 bg-white/10" />
            </div>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void handleGoogle()}
              className="flex w-full items-center justify-center gap-2.5 rounded-sm border border-white/20 bg-white px-4 py-2 text-sm font-bold text-[#111827] hover:bg-slate-100 disabled:opacity-50 transition-colors"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
                <path fill="#FBBC05" d="M5.27 14.29a7.17 7.17 0 0 1 0-4.58V6.62H1.29a11.99 11.99 0 0 0 0 10.76l3.98-3.09z" />
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
              </svg>
              <span>{busyAction === 'google' ? 'Connecting Google...' : 'Continue with Google'}</span>
            </button>
          </div>
        )}

        {/* Cloud Save Controls */}
        <div className="mt-5 rounded-sm border border-white/12 bg-[#0f171b] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
              <Cloud className="h-4 w-4 text-cyan-300" />
              <span>Cloud Save &amp; Backup</span>
            </div>
            <span className="font-mono text-[10px] text-slate-400">
              {cloudStatus === 'saving'
                ? 'Saving...'
                : cloudStatus === 'loading'
                  ? 'Loading...'
                  : lastCloudSyncMs
                    ? `Synced ${new Date(lastCloudSyncMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                    : cloudProfile
                      ? 'Ready to sync'
                      : 'Local save active'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center font-mono text-[11px]">
            <div className="rounded-sm bg-[#091014] py-1.5 border border-white/8">
              <div className="text-amber-300 font-bold">{fc27.coins.toLocaleString()}</div>
              <div className="text-[9px] text-slate-400">COINS</div>
            </div>
            <div className="rounded-sm bg-[#091014] py-1.5 border border-white/8">
              <div className="text-cyan-300 font-bold">{fc27.ownedCardIds.length}</div>
              <div className="text-[9px] text-slate-400">CARDS</div>
            </div>
            <div className="rounded-sm bg-[#091014] py-1.5 border border-white/8">
              <div className="text-emerald-300 font-bold">{fc27.rivalsRating}</div>
              <div className="text-[9px] text-slate-400">RATING</div>
            </div>
          </div>

          {cloudProfile && (
            <div className="grid grid-cols-2 gap-2">
              <button
                disabled={cloudStatus === 'saving' || cloudStatus === 'loading'}
                onClick={() => void onSaveToCloud()}
                className="flex items-center justify-center gap-1.5 rounded-sm bg-emerald-500 py-2 text-xs font-bold text-[#04120c] hover:bg-emerald-400 disabled:opacity-50"
              >
                <CloudUpload className="h-3.5 w-3.5" />
                <span>Save to Cloud</span>
              </button>
              <button
                disabled={cloudStatus === 'saving' || cloudStatus === 'loading'}
                onClick={() => void onLoadFromCloud()}
                className="flex items-center justify-center gap-1.5 rounded-sm border border-cyan-400/50 bg-cyan-500/15 py-2 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50"
              >
                <CloudDownload className="h-3.5 w-3.5" />
                <span>Restore Cloud</span>
              </button>
            </div>
          )}

          {/* Offline JSON Backup */}
          <div className="grid grid-cols-2 gap-2 border-t border-white/10 pt-3">
            <button
              onClick={handleExportJson}
              className="flex items-center justify-center gap-1.5 rounded-sm border border-white/15 bg-[#152026] py-2 text-xs font-medium text-slate-200 hover:bg-[#1e2d36]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export Backup</span>
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center justify-center gap-1.5 rounded-sm border border-white/15 bg-[#152026] py-2 text-xs font-medium text-slate-200 hover:bg-[#1e2d36]"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Import Backup</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => void handleImportFile(e)}
            />
          </div>
        </div>

        {(localMsg || cloudError) && (
          <div
            className={`mt-3 rounded-sm border px-3 py-2 text-xs ${
              (localMsg?.ok ?? false) && !cloudError
                ? 'border-emerald-400/45 bg-emerald-500/12 text-emerald-200'
                : 'border-rose-400/45 bg-rose-500/12 text-rose-200'
            }`}
          >
            {cloudError || localMsg?.text}
          </div>
        )}
        </div>

        <div className="shrink-0 border-t border-white/10 bg-[#091013] px-5 py-3 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-sm border border-white/15 bg-[#152026] py-2 text-xs font-bold text-slate-100 hover:border-white/30 hover:bg-[#1e2d36] transition-colors"
          >
            Close Cloud Saving
          </button>
        </div>
      </div>
    </div>
  );
}
