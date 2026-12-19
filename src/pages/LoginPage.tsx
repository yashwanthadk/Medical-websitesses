import { useState } from 'react';
import { Eye, EyeOff, Info, ShieldAlert } from 'lucide-react';
import {
  createAccount,
  isValidEmail,
  signInWithEmail,
  startDemoSession,
  startGuestSession,
} from '../lib/auth.ts';
import { SAFETY_COPY } from '../lib/safety.ts';
import type { UserSession } from '../types/medical.ts';

interface LoginPageProps {
  mockMode: boolean;
  supabaseEnabled?: boolean;
  onAuthenticated: (session: UserSession, mode: 'signin' | 'signup' | 'guest' | 'demo') => void;
  onOpenPrivacy: () => void;
}

export function LoginPage({
  mockMode,
  supabaseEnabled = false,
  onAuthenticated,
  onOpenPrivacy,
}: LoginPageProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const resetMessages = () => {
    setError('');
    setInfoMessage('');
  };

  const switchMode = (next: 'signin' | 'signup') => {
    setMode(next);
    setPassword('');
    setConfirmPassword('');
    setPrivacyAccepted(false);
    resetMessages();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'signin') {
        const result = await signInWithEmail({ email, password });
        if (!result.ok) {
          setError(result.error);
          return;
        }
        onAuthenticated(result.session, 'signin');
      } else {
        const result = await createAccount({
          email,
          password,
          confirmPassword,
          privacyAccepted,
        });
        if (!result.ok) {
          if (result.infoOnly) {
            setInfoMessage(result.error);
            setMode('signin');
            setPassword('');
            setConfirmPassword('');
          } else {
            setError(result.error);
          }
          return;
        }
        onAuthenticated(result.session, 'signup');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGuest = () => {
    resetMessages();
    const session = startGuestSession();
    onAuthenticated(session, 'guest');
  };

  const handleDemo = () => {
    resetMessages();
    const session = startDemoSession();
    onAuthenticated(session, 'demo');
  };

  return (
    <div className="max-w-lg mx-auto px-4 sm:px-6 py-10 sm:py-16 animate-panel">
      {/* Top branding + short safety line */}
      <div className="text-center mb-6">
        <h1 className="font-display text-3xl font-medium text-ink mb-2">
          Medical Report Analyzer
        </h1>
        <p className="text-xs sm:text-sm text-ink-secondary max-w-md mx-auto">
          Informational education only — not a diagnostic tool, medical advice, or
          emergency service.
        </p>
        {supabaseEnabled && (
          <p className="text-xs text-teal mt-2 font-medium">
            Connected to Supabase Auth &amp; database sync
          </p>
        )}
      </div>

      {/* Centered Card */}
      <div className="bg-surface rounded-2xl border border-line shadow-card p-6 sm:p-8">
        {mockMode && (
          <div className="mb-5 rounded-xl border border-teal-border bg-teal-soft px-4 py-3 flex items-start gap-2.5 text-xs text-ink-secondary">
            <Info className="w-4 h-4 text-teal shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-2 flex-1">
              <p className="font-medium text-ink">{SAFETY_COPY.mockAuthLabel}</p>
              <button
                type="button"
                onClick={handleDemo}
                className="text-teal font-medium underline underline-offset-4 hover:text-teal-hover cursor-pointer"
              >
                Use one-click demo account (demo@example.com)
              </button>
            </div>
          </div>
        )}

        {/* Mode Tabs */}
        <div
          role="tablist"
          aria-label="Account access mode"
          className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-surface-muted mb-6"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signin'}
            onClick={() => switchMode('signin')}
            className={`py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
              mode === 'signin'
                ? 'bg-surface text-ink shadow-sm'
                : 'text-ink-secondary hover:text-ink'
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            onClick={() => switchMode('signup')}
            className={`py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
              mode === 'signup'
                ? 'bg-surface text-ink shadow-sm'
                : 'text-ink-secondary hover:text-ink'
            }`}
          >
            Create an account
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="auth-email"
              className="block text-sm font-medium text-ink mb-1.5"
            >
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError('');
              }}
              placeholder="you@example.com"
              className="w-full rounded-lg border border-line-strong bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted"
              required
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="auth-password"
                className="block text-sm font-medium text-ink"
              >
                Password
              </label>
              {mode === 'signin' && (
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setInfoMessage(SAFETY_COPY.forgotPassword);
                  }}
                  className="text-xs font-medium text-teal hover:underline underline-offset-4 cursor-pointer"
                >
                  Forgot password?
                </button>
              )}
            </div>
            <div className="relative">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError('');
                }}
                placeholder="At least 8 characters"
                className="w-full rounded-lg border border-line-strong bg-surface px-3.5 py-2.5 pr-11 text-sm text-ink placeholder:text-ink-muted"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((p) => !p)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-ink-muted hover:text-ink cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {mode === 'signup' && (
            <>
              <div>
                <label
                  htmlFor="auth-confirm-password"
                  className="block text-sm font-medium text-ink mb-1.5"
                >
                  Confirm password
                </label>
                <div className="relative">
                  <input
                    id="auth-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="Re-enter password"
                    className="w-full rounded-lg border border-line-strong bg-surface px-3.5 py-2.5 pr-11 text-sm text-ink placeholder:text-ink-muted"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((p) => !p)}
                    aria-label={
                      showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                    }
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-ink-muted hover:text-ink cursor-pointer"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <label className="flex items-start gap-2.5 text-sm text-ink-secondary pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={privacyAccepted}
                  onChange={(e) => {
                    setPrivacyAccepted(e.target.checked);
                    if (error) setError('');
                  }}
                  className="mt-1 w-4 h-4 accent-teal rounded"
                />
                <span>
                  I agree to the{' '}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      onOpenPrivacy();
                    }}
                    className="text-teal font-medium underline underline-offset-4 hover:text-teal-hover cursor-pointer"
                  >
                    privacy notice
                  </button>
                  .
                </span>
              </label>
              <p className="text-xs text-ink-muted">
                We collect only an email and password verifier for this local prototype—no
                name, phone number, date of birth, or address.
              </p>
            </>
          )}

          {/* ARIA live feedback region */}
          <div role="alert" aria-live="polite" className="min-h-[1.25rem]">
            {error && (
              <p className="text-sm text-emergency flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </p>
            )}
            {!error && infoMessage && (
              <p className="text-sm text-teal flex items-start gap-2">
                <Info className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{infoMessage}</span>
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-teal text-white text-sm font-medium hover:bg-teal-hover disabled:opacity-60 transition-colors cursor-pointer"
          >
            {submitting
              ? 'Please wait...'
              : mode === 'signin'
                ? 'Sign in.'
                : 'Create account'}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-line flex flex-col items-center gap-3 text-sm">
          {mode === 'signin' ? (
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className="text-teal font-medium hover:underline underline-offset-4 cursor-pointer"
            >
              Create an account.
            </button>
          ) : (
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className="text-teal font-medium hover:underline underline-offset-4 cursor-pointer"
            >
              Already have an account? Sign in
            </button>
          )}

          <button
            type="button"
            onClick={handleGuest}
            className="text-ink-secondary hover:text-ink text-sm font-medium py-1.5 px-3 rounded-lg hover:bg-surface-muted transition-colors cursor-pointer"
          >
            Continue as guest.
          </button>
        </div>
      </div>

      <p className="text-xs text-ink-muted text-center mt-6 leading-relaxed">
        Prototype limit: Authentication runs locally in your browser without a backend
        server. Never store real sensitive passwords or production patient records here.
      </p>
    </div>
  );
}
