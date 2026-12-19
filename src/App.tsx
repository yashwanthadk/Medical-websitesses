/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { Info } from 'lucide-react';
import { FeedbackModal } from './components/FeedbackModal.tsx';
import { Footer } from './components/Footer.tsx';
import { Header } from './components/Header.tsx';
import { InactivityModal } from './components/InactivityModal.tsx';
import { PrivacyNoticeModal } from './components/PrivacyNoticeModal.tsx';
import { fetchAppConfig } from './lib/api.ts';
import {
  INACTIVITY_TIMEOUT_MS,
  INACTIVITY_WARNING_MS,
  clearSession,
  deleteAccountAndData,
  readSession,
  restoreActiveSession,
  touchSessionActivity,
} from './lib/auth.ts';
import {
  deleteAllUserData,
  fetchUserConsent,
  fetchUserFeedback,
  fetchUserReports,
  markUserReportReviewed,
  persistUserConsent,
  persistUserFeedback,
  persistUserReport,
  removeUserReport,
} from './lib/repository.ts';
import { SAFETY_COPY } from './lib/safety.ts';
import { ConsentPage } from './pages/ConsentPage.tsx';
import { HistoryPage } from './pages/HistoryPage.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { LoginPage } from './pages/LoginPage.tsx';
import { ResultPage } from './pages/ResultPage.tsx';
import { ReviewPage } from './pages/ReviewPage.tsx';
import { ReviewerPage } from './pages/ReviewerPage.tsx';
import { UploadPage } from './pages/UploadPage.tsx';
import type {
  ActiveUploadDraft,
  AppRoute,
  ConsentRecord,
  FeedbackCategory,
  FeedbackEntry,
  Modality,
  SavedReport,
  UserSession,
} from './types/medical.ts';

const PROTECTED_ROUTES = new Set<AppRoute>([
  '/consent',
  '/upload',
  '/review',
  '/result',
  '/history',
  '/reviewer',
]);

function normalizePath(pathname: string): AppRoute {
  const valid: AppRoute[] = [
    '/',
    '/login',
    '/consent',
    '/upload',
    '/review',
    '/result',
    '/history',
    '/reviewer',
  ];
  return (valid.includes(pathname as AppRoute) ? pathname : '/') as AppRoute;
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== 'undefined' ? normalizePath(window.location.pathname) : '/',
  );
  const [mockMode, setMockMode] = useState<boolean>(true);
  const [supabaseEnabled, setSupabaseEnabled] = useState<boolean>(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [session, setSession] = useState<UserSession | null>(() => readSession());
  const [consent, setConsent] = useState<ConsentRecord | null>(null);
  const [reports, setReports] = useState<SavedReport[]>([]);
  const [feedbackEntries, setFeedbackEntries] = useState<FeedbackEntry[]>([]);
  const [preferredModality, setPreferredModality] = useState<Modality>('blood');
  const [pendingRouteAfterAuth, setPendingRouteAfterAuth] = useState<AppRoute | null>(
    null,
  );
  const [activeDraft, setActiveDraft] = useState<ActiveUploadDraft | null>(null);
  const [activeReportId, setActiveReportId] = useState<string | null>(null);
  const [reviewerMode, setReviewerMode] = useState(false);

  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);
  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false);
  const [feedbackReportId, setFeedbackReportId] = useState<string | null>(null);
  const [inactivityWarningOpen, setInactivityWarningOpen] = useState(false);

  // Sync server config (mockMode + public Supabase client config)
  useEffect(() => {
    void fetchAppConfig().then(async (cfg) => {
      setMockMode(cfg.mockMode);
      setSupabaseEnabled(cfg.supabaseEnabled);
      if (cfg.supabaseEnabled) {
        const restored = await restoreActiveSession();
        if (restored) {
          setSession(restored);
        }
      }
    });
  }, []);

  // Load user-isolated data whenever active user changes
  useEffect(() => {
    if (!session) {
      setConsent(null);
      setReports([]);
      setFeedbackEntries([]);
      setActiveDraft(null);
      setActiveReportId(null);
      setSyncNotice(null);
      return;
    }
    let cancelled = false;
    void (async () => {
      const [consentRes, reportsRes, feedbackRes] = await Promise.all([
        fetchUserConsent(session),
        fetchUserReports(session),
        fetchUserFeedback(session),
      ]);
      if (cancelled) return;
      setConsent(consentRes.data);
      setReports(reportsRes.data);
      setFeedbackEntries(feedbackRes.data);
      setSyncNotice(consentRes.error || reportsRes.error || feedbackRes.error || null);
    })();
    return () => {
      cancelled = true;
    };
  }, [session?.userId, supabaseEnabled]);

  const navigate = useCallback((target: AppRoute, replace = false) => {
    if (typeof window !== 'undefined' && window.location.pathname !== target) {
      if (replace) {
        window.history.replaceState({}, '', target);
      } else {
        window.history.pushState({}, '', target);
      }
    }
    setRoute(target);
    setReviewerMode(target === '/reviewer');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  // Handle browser back/forward
  useEffect(() => {
    const onPopState = () => {
      const next = normalizePath(window.location.pathname);
      setRoute(next);
      setReviewerMode(next === '/reviewer');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Route guard: redirect unauthenticated users away from protected routes
  useEffect(() => {
    if (!session && PROTECTED_ROUTES.has(route)) {
      setPendingRouteAfterAuth(route);
      navigate('/login', true);
      return;
    }
    if (session && route === '/upload' && !consent) {
      navigate('/consent', true);
      return;
    }
    if (session && route === '/review' && !activeDraft) {
      navigate(consent ? '/upload' : '/consent', true);
      return;
    }
    if (session && route === '/result') {
      const found = reports.some((r) => r.id === activeReportId);
      if (!found && reports.length > 0 && !activeReportId) {
        setActiveReportId(reports[0].id);
      } else if (!found) {
        navigate('/history', true);
      }
    }
  }, [session, route, consent, activeDraft, activeReportId, reports, navigate]);

  const handleSignOut = useCallback(() => {
    clearSession();
    setSession(null);
    setInactivityWarningOpen(false);
    setPendingRouteAfterAuth(null);
    navigate('/');
  }, [navigate]);

  // 30-minute inactivity timeout with warning modal at 28 minutes
  useEffect(() => {
    if (!session) return;

    let lastTouch = Date.now();
    const recordActivity = () => {
      const now = Date.now();
      if (inactivityWarningOpen) return; // Require explicit click on Continue when warned
      if (now - lastTouch > 15_000) {
        lastTouch = now;
        const updated = touchSessionActivity(session);
        setSession(updated);
      }
    };

    const events = ['mousedown', 'keydown', 'scroll', 'touchstart'] as const;
    events.forEach((evt) => window.addEventListener(evt, recordActivity, { passive: true }));

    const interval = window.setInterval(() => {
      const elapsed = Date.now() - new Date(session.lastActivityAt).getTime();
      if (elapsed >= INACTIVITY_TIMEOUT_MS) {
        handleSignOut();
      } else if (elapsed >= INACTIVITY_WARNING_MS && !inactivityWarningOpen) {
        setInactivityWarningOpen(true);
      }
    }, 10_000);

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, recordActivity));
      window.clearInterval(interval);
    };
  }, [session, inactivityWarningOpen, handleSignOut]);

  const handleContinueSession = () => {
    if (!session) return;
    const updated = touchSessionActivity(session);
    setSession(updated);
    setInactivityWarningOpen(false);
  };

  const handleStartModality = async (modality: Modality) => {
    setPreferredModality(modality);
    if (!session) {
      setPendingRouteAfterAuth('/upload');
      navigate('/login');
      return;
    }
    const { data: userConsent } = await fetchUserConsent(session);
    if (!userConsent) {
      navigate('/consent');
    } else {
      setConsent(userConsent);
      navigate('/upload');
    }
  };

  const handleAuthenticated = async (
    newSession: UserSession,
    mode: 'signin' | 'signup' | 'guest' | 'demo',
  ) => {
    setSession(newSession);
    const [consentRes, reportsRes, feedbackRes] = await Promise.all([
      fetchUserConsent(newSession),
      fetchUserReports(newSession),
      fetchUserFeedback(newSession),
    ]);
    setConsent(consentRes.data);
    setReports(reportsRes.data);
    setFeedbackEntries(feedbackRes.data);
    setSyncNotice(consentRes.error || reportsRes.error || feedbackRes.error || null);

    // Per spec: account creation always routes through consent before first upload
    if (mode === 'signup' || !consentRes.data) {
      navigate('/consent');
      return;
    }
    const target =
      pendingRouteAfterAuth &&
      pendingRouteAfterAuth !== '/review' &&
      pendingRouteAfterAuth !== '/result'
        ? pendingRouteAfterAuth
        : '/upload';
    setPendingRouteAfterAuth(null);
    navigate(target);
  };

  const handleConsentAccepted = async (record: ConsentRecord) => {
    if (!session) {
      navigate('/login');
      return;
    }
    const res = await persistUserConsent(session, record);
    setSyncNotice(res.error);
    setConsent(record);
    navigate('/upload');
  };

  const handleExtracted = (draft: ActiveUploadDraft) => {
    setActiveDraft(draft);
    navigate('/review');
  };

  const handleReportCompleted = async (report: SavedReport) => {
    if (!session) return;
    const res = await persistUserReport(session, report);
    setReports(res.reports);
    setSyncNotice(res.error);
    setActiveDraft(null);
    setActiveReportId(report.id);
    navigate('/result');
  };

  const handleDeleteReport = async (reportId: string) => {
    if (!session) return;
    const res = await removeUserReport(session, reportId);
    setReports(res.reports);
    setSyncNotice(res.error);
    if (activeReportId === reportId) {
      setActiveReportId(null);
      navigate('/history');
    }
  };

  const handleViewReport = (report: SavedReport) => {
    setActiveReportId(report.id);
    navigate('/result');
  };

  const handleMarkReviewed = async (reportId: string) => {
    if (!session) return;
    const res = await markUserReportReviewed(session, reportId);
    setReports(res.reports);
    setSyncNotice(res.error);
  };

  const handleOpenFeedback = (reportId: string | null) => {
    if (!session) {
      setPendingRouteAfterAuth(route);
      navigate('/login');
      return;
    }
    setFeedbackReportId(reportId);
    setFeedbackModalOpen(true);
  };

  const handleSubmitFeedback = async (payload: {
    reportId: string | null;
    category: FeedbackCategory;
    message: string;
  }) => {
    if (!session) return;
    const entry: FeedbackEntry = {
      id: `fb_${Date.now()}`,
      reportId: payload.reportId,
      category: payload.category,
      message: payload.message,
      createdAt: new Date().toISOString(),
    };
    const res = await persistUserFeedback(session, entry);
    setFeedbackEntries(res.entries);
    setSyncNotice(res.error);
  };

  const handleToggleReviewer = () => {
    if (!session) {
      setPendingRouteAfterAuth('/reviewer');
      navigate('/login');
      return;
    }
    if (route === '/reviewer') {
      navigate('/history');
    } else {
      navigate('/reviewer');
    }
  };

  const handleDeleteAccount = async () => {
    if (!session) return;
    const res = await deleteAllUserData(session);
    deleteAccountAndData(session.userId);
    setSyncNotice(res.error);
    setSession(null);
    setPendingRouteAfterAuth(null);
    navigate('/');
  };

  const activeReport = reports.find((r) => r.id === activeReportId) ?? null;

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      <Header
        route={route}
        session={session}
        reviewerMode={reviewerMode}
        onNavigate={(target) => navigate(target)}
        onToggleReviewer={handleToggleReviewer}
        onSignOut={handleSignOut}
      />

      {/* Guest mode banner */}
      {session?.isGuest && (
        <div className="bg-teal-soft border-b border-teal-border no-print">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm text-ink-secondary">
            <p className="flex items-center gap-2">
              <Info className="w-4 h-4 text-teal shrink-0" aria-hidden="true" />
              <span>{SAFETY_COPY.guestBanner}</span>
            </p>
            <button
              type="button"
              onClick={() => {
                clearSession();
                setSession(null);
                navigate('/login');
              }}
              className="text-teal font-medium underline underline-offset-4 hover:text-teal-hover self-start sm:self-auto whitespace-nowrap cursor-pointer"
            >
              {SAFETY_COPY.guestSoftPrompt}
            </button>
          </div>
        </div>
      )}

      {/* Supabase sync notice if database returns an error */}
      {syncNotice && (
        <div
          role="alert"
          className="bg-amber-soft border-b border-amber-border no-print"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm text-ink">
            <p>{syncNotice}</p>
            <button
              type="button"
              onClick={() => setSyncNotice(null)}
              className="text-xs font-medium text-amber underline underline-offset-4 whitespace-nowrap cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {route === '/' && (
          <LandingPage onStartModality={(m) => void handleStartModality(m)} />
        )}

        {route === '/login' && (
          <LoginPage
            mockMode={mockMode}
            supabaseEnabled={supabaseEnabled}
            onAuthenticated={(s, mode) => void handleAuthenticated(s, mode)}
            onOpenPrivacy={() => setPrivacyModalOpen(true)}
          />
        )}

        {route === '/consent' && session && (
          <ConsentPage
            existingConsent={consent}
            onAccept={(rec) => void handleConsentAccepted(rec)}
          />
        )}

        {route === '/upload' && session && consent && (
          <UploadPage
            initialModality={preferredModality}
            mockMode={mockMode}
            onExtracted={handleExtracted}
          />
        )}

        {route === '/review' && session && activeDraft && (
          <ReviewPage
            draft={activeDraft}
            ownerId={session.userId}
            onBack={() => navigate('/upload')}
            onCompleted={(rpt) => void handleReportCompleted(rpt)}
          />
        )}

        {route === '/result' && session && activeReport && (
          <ResultPage
            report={activeReport}
            onOpenFeedback={(id) => handleOpenFeedback(id)}
            onDeleteReport={(id) => void handleDeleteReport(id)}
          />
        )}

        {route === '/history' && session && (
          <HistoryPage
            session={session}
            reports={reports}
            onViewReport={handleViewReport}
            onDeleteReport={(id) => void handleDeleteReport(id)}
            onStartNew={() => void handleStartModality('blood')}
            onDeleteAccount={() => void handleDeleteAccount()}
          />
        )}

        {route === '/reviewer' && session && (
          <ReviewerPage
            reports={reports}
            feedbackEntries={feedbackEntries}
            onMarkReviewed={(id) => void handleMarkReviewed(id)}
            onViewReport={handleViewReport}
          />
        )}
      </main>

      <Footer
        onOpenPrivacy={() => setPrivacyModalOpen(true)}
        onOpenFeedback={() => handleOpenFeedback(activeReport?.id ?? null)}
      />

      <PrivacyNoticeModal
        open={privacyModalOpen}
        onClose={() => setPrivacyModalOpen(false)}
      />

      <FeedbackModal
        open={feedbackModalOpen}
        reportId={feedbackReportId}
        onClose={() => setFeedbackModalOpen(false)}
        onSubmit={handleSubmitFeedback}
      />

      <InactivityModal
        open={inactivityWarningOpen}
        onContinue={handleContinueSession}
        onSignOut={handleSignOut}
      />
    </div>
  );
}
