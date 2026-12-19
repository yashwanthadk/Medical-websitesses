import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { AppRoute, UserSession } from '../types/medical.ts';

interface HeaderProps {
  route: AppRoute;
  session: UserSession | null;
  reviewerMode: boolean;
  onNavigate: (route: AppRoute) => void;
  onToggleReviewer: () => void;
  onSignOut: () => void;
}

export function Header({
  route,
  session,
  reviewerMode,
  onNavigate,
  onToggleReviewer,
  onSignOut,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (target: AppRoute) => {
    setMobileOpen(false);
    onNavigate(target);
  };

  const linkClass = (active: boolean) =>
    `whitespace-nowrap shrink-0 text-sm font-medium py-1 border-b-2 transition-colors ${
      active
        ? 'text-teal border-teal'
        : 'text-ink-secondary border-transparent hover:text-ink hover:border-line-strong'
    }`;

  return (
    <header className="sticky top-0 z-30 bg-canvas/95 backdrop-blur-sm border-b border-line no-print">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => handleNav('/')}
          className="font-display text-lg sm:text-xl font-semibold tracking-tight text-ink whitespace-nowrap shrink-0 hover:text-teal transition-colors cursor-pointer"
          aria-label="Medical Report Analyzer home"
        >
          Medical Report Analyzer
        </button>

        {/* Zone 2: Clean single-line navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6"
        >
          <button
            type="button"
            onClick={() => handleNav('/')}
            className={`${linkClass(route === '/')} cursor-pointer`}
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => handleNav('/upload')}
            className={`${linkClass(route === '/upload' || route === '/consent' || route === '/review' || route === '/result')} cursor-pointer`}
          >
            Analyze
          </button>
          <button
            type="button"
            onClick={() => handleNav('/history')}
            className={`${linkClass(route === '/history')} cursor-pointer`}
          >
            History
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onToggleReviewer();
            }}
            aria-pressed={reviewerMode}
            className={`${linkClass(reviewerMode || route === '/reviewer')} cursor-pointer`}
          >
            Reviewer
          </button>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="hidden md:flex items-center gap-3 shrink-0">
          {session ? (
            <button
              type="button"
              onClick={onSignOut}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-line-strong bg-surface text-ink hover:bg-surface-muted transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign out
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleNav('/login')}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-teal text-white hover:bg-teal-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign in
            </button>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-controls="mobile-nav"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg text-ink hover:bg-surface-muted transition-colors shrink-0 cursor-pointer"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <nav
          id="mobile-nav"
          aria-label="Mobile navigation"
          className="md:hidden border-t border-line bg-surface px-4 py-3 flex flex-col gap-1"
        >
          <button
            type="button"
            onClick={() => handleNav('/')}
            className={`text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
              route === '/' ? 'bg-teal-soft text-teal' : 'text-ink-secondary hover:bg-surface-muted'
            }`}
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => handleNav('/upload')}
            className={`text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
              route === '/upload' || route === '/consent' || route === '/review' || route === '/result'
                ? 'bg-teal-soft text-teal'
                : 'text-ink-secondary hover:bg-surface-muted'
            }`}
          >
            Analyze
          </button>
          <button
            type="button"
            onClick={() => handleNav('/history')}
            className={`text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
              route === '/history' ? 'bg-teal-soft text-teal' : 'text-ink-secondary hover:bg-surface-muted'
            }`}
          >
            History
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onToggleReviewer();
            }}
            aria-pressed={reviewerMode}
            className={`text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
              reviewerMode || route === '/reviewer'
                ? 'bg-teal-soft text-teal'
                : 'text-ink-secondary hover:bg-surface-muted'
            }`}
          >
            Reviewer
          </button>
          <div className="pt-2 mt-1 border-t border-line">
            {session ? (
              <div className="flex flex-col gap-2">
                <p className="px-3 text-xs text-ink-muted truncate">{session.email}</p>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onSignOut();
                  }}
                  className="w-full px-4 py-2.5 rounded-lg border border-line-strong bg-surface text-sm font-medium text-ink hover:bg-surface-muted"
                >
                  Sign out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleNav('/login')}
                className="w-full px-4 py-2.5 rounded-lg bg-teal text-white text-sm font-medium hover:bg-teal-hover"
              >
                Sign in
              </button>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
