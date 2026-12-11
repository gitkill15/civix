import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AmbientBackdrop } from './components/AmbientBackdrop';
import { ArticlesView } from './components/ArticlesView';
import { BookmarksView } from './components/BookmarksView';
import { BottomNav } from './components/BottomNav';
import { DashboardView } from './components/DashboardView';
import { ProgressView } from './components/ProgressView';
import { PyqBankView } from './components/PyqBankView';
import { QuizRunner } from './components/QuizRunner';
import { SplashScreen } from './components/SplashScreen';
import { TopNav } from './components/TopNav';
import {
  auth,
  checkGoogleRedirectResult,
  formatAuthSyncError,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import {
  type AppProgressState,
  clearAttemptTopicsCache,
  cloudRecordSession,
  cloudResetProgress,
  cloudToggleBookmark,
  cloudUpdateBookmarkNote,
  computeUpdatedProgressAfterSession,
  createDefaultProfile,
  createEmptySubjectStats,
  loadCloudProgressState,
  loadLocalProgressState,
  mergeLocalProgressIntoCloud,
  saveAttemptTopicsToCache,
  saveLocalProgressState,
} from './services/persistenceService';
import type {
  ActiveQuizSession,
  AppView,
  DailyQuizConfig,
  MockQuizConfig,
  ParsedQuestion,
  QuestionOutcome,
  QuizAttemptRecord,
  SubjectSlug,
} from './types/pyq';
import { SUBJECT_LABELS, loadQuestionBank } from './utils/questionParser';
import {
  buildDailyQuizTitle,
  generateDailyQuizQuestions,
  getHourlyQuizKey,
  getLocalDateKey,
} from './utils/quizEngine';

const RAW_BASE = import.meta.env.BASE_URL || '/';
const NORMALIZED_BASE = RAW_BASE.endsWith('/') ? RAW_BASE : `${RAW_BASE}/`;
const LOGO_URL = `${NORMALIZED_BASE}assets/aistudio/civix_logo_1785577071764_e4c56fd8.jpg`;

function withTimeout<T>(promise: Promise<T>, ms: number, timeoutMessage: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error(timeoutMessage));
    }, ms);
    promise.then(
      (val) => {
        window.clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export default function App() {
  const [showSplash, setShowSplash] = useState(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return false;
    }
    return true;
  });

  const [questions, setQuestions] = useState<ParsedQuestion[]>([]);
  const [datasetLoading, setDatasetLoading] = useState(true);
  const [datasetError, setDatasetError] = useState<string | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  const [progress, setProgress] = useState<AppProgressState>(() => loadLocalProgressState());
  const [syncError, setSyncError] = useState<string | null>(null);

  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [activeSession, setActiveSession] = useState<ActiveQuizSession | null>(null);

  const [bankPreset, setBankPreset] = useState<{
    key: number;
    subject: SubjectSlug | 'all';
    status: 'all' | 'unattempted' | 'incorrect' | 'correct' | 'bookmarked';
  }>({ key: 0, subject: 'all', status: 'all' });

  const [dailyRefreshNonce, setDailyRefreshNonce] = useState<number>(() => {
    try {
      const saved = window.localStorage.getItem(`civix_daily_nonce_${getHourlyQuizKey()}`);
      const parsed = saved ? Number(saved) : 0;
      return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    } catch {
      return 0;
    }
  });

  // Splash intro timer
  useEffect(() => {
    if (!showSplash) return;
    const id = window.setTimeout(() => setShowSplash(false), 900);
    return () => window.clearTimeout(id);
  }, [showSplash]);

  // 1. Load PYQ JSON dataset
  useEffect(() => {
    let mounted = true;
    loadQuestionBank()
      .then((parsed) => {
        if (!mounted) return;
        setQuestions(parsed);
        setDatasetLoading(false);
      })
      .catch((err) => {
        if (!mounted) return;
        setDatasetError(err instanceof Error ? err.message : 'Unable to load PYQ dataset.');
        setDatasetLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const questionsById = useMemo(() => {
    const map = new Map<string, ParsedQuestion>();
    for (const q of questions) map.set(q.id, q);
    return map;
  }, [questions]);

  const questionsByYear = useMemo(() => {
    const map = new Map<number, ParsedQuestion[]>();
    for (const q of questions) {
      const arr = map.get(q.year);
      if (arr) arr.push(q);
      else map.set(q.year, [q]);
    }
    return map;
  }, [questions]);

  // 2. Handle mobile redirect sign-in result if returning from Google redirect
  useEffect(() => {
    void withTimeout(
      checkGoogleRedirectResult(),
      6000,
      'Google sign-in redirect timed out.'
    ).catch((err) => {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('timed out')) {
        setSyncError(formatAuthSyncError(err));
      }
    });
  }, []);

  // 3. Auth readiness gate + cloud progress loader & local-to-cloud merge
  useEffect(() => {
    const fallbackTimer = window.setTimeout(() => {
      setAuthReady(true);
    }, 3000);

    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      window.clearTimeout(fallbackTimer);
      setUser(nextUser);
      setAuthReady(true);

      if (nextUser) {
        setIsSyncing(true);
        try {
          setSyncError(null);
          const localSnapshot = loadLocalProgressState();
          const merged = await withTimeout(
            (async () => {
              const cloudState = await loadCloudProgressState(
                nextUser.uid,
                nextUser.displayName || nextUser.email || 'Aspirant'
              );
              return mergeLocalProgressIntoCloud(
                nextUser.uid,
                localSnapshot,
                cloudState,
                questionsByYear
              );
            })(),
            15000,
            'Cloud sync timed out. Check your connection and tap Sync again.'
          );
          setProgress(merged);
          saveLocalProgressState(merged);
        } catch (err) {
          setSyncError(formatAuthSyncError(err));
        } finally {
          setIsSyncing(false);
        }
      } else {
        setProgress(loadLocalProgressState());
      }
    });
    return () => {
      window.clearTimeout(fallbackTimer);
      unsub();
    };
  }, [questionsByYear]);

  function updateLocalAndPersist(nextState: AppProgressState) {
    setProgress(nextState);
    // Always mirror locally so mobile reloads/offline sessions keep progress intact
    saveLocalProgressState(nextState);
  }

  async function handleSignIn() {
    try {
      setSyncError(null);
      setIsSyncing(true);
      await withTimeout(
        signInWithGoogle(),
        35000,
        'Google Sign-In did not complete in time. Please allow pop-ups in iPhone Safari settings or tap Sync again.'
      );
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setSyncError(formatAuthSyncError(err));
      }
    } finally {
      setIsSyncing(false);
    }
  }

  async function handleManualSync() {
    if (!user) {
      await handleSignIn();
      return;
    }
    setIsSyncing(true);
    try {
      setSyncError(null);
      const localSnapshot = loadLocalProgressState();
      const merged = await withTimeout(
        (async () => {
          const cloudState = await loadCloudProgressState(
            user.uid,
            user.displayName || user.email || 'Aspirant'
          );
          return mergeLocalProgressIntoCloud(
            user.uid,
            localSnapshot,
            cloudState,
            questionsByYear
          );
        })(),
        15000,
        'Cloud sync timed out. Check your internet connection and tap Sync again.'
      );
      setProgress(merged);
      saveLocalProgressState(merged);
    } catch (err) {
      setSyncError(formatAuthSyncError(err));
    } finally {
      setIsSyncing(false);
    }
  }

  async function handleSignOut() {
    try {
      await signOutUser();
      setActiveSession(null);
    } catch (err) {
      setSyncError(formatAuthSyncError(err));
    }
  }

  async function handleToggleBookmark(question: ParsedQuestion) {
    const currentlyBookmarked = Boolean(progress.bookmarks[question.id]);

    const nextBookmarks = { ...progress.bookmarks };
    if (currentlyBookmarked) {
      delete nextBookmarks[question.id];
    } else {
      nextBookmarks[question.id] = {
        questionId: question.id,
        userId: user ? user.uid : 'local_guest',
        year: question.year,
        subject: question.subject.slice(0, 60),
        topic: question.topic.slice(0, 80),
        difficulty: question.difficulty,
        note: '',
        createdAtMs: Date.now(),
        updatedAtMs: Date.now(),
      };
    }
    updateLocalAndPersist({ ...progress, bookmarks: nextBookmarks });

    if (user) {
      try {
        await cloudToggleBookmark(user.uid, question, currentlyBookmarked);
      } catch (err) {
        setSyncError(formatAuthSyncError(err));
      }
    }
  }

  async function handleSaveBookmarkNote(questionId: string, note: string) {
    const existing = progress.bookmarks[questionId];
    if (!existing) return;
    const cleanNote = note.trim().slice(0, 500);
    const nextBookmarks = {
      ...progress.bookmarks,
      [questionId]: { ...existing, note: cleanNote, updatedAtMs: Date.now() },
    };
    updateLocalAndPersist({ ...progress, bookmarks: nextBookmarks });

    if (user) {
      try {
        await cloudUpdateBookmarkNote(user.uid, questionId, cleanNote);
      } catch (err) {
        setSyncError(formatAuthSyncError(err));
      }
    }
  }

  async function handleCompleteSession(
    attemptMeta: Omit<QuizAttemptRecord, 'id' | 'userId' | 'createdAtMs'>,
    results: Array<{ question: ParsedQuestion; outcome: QuestionOutcome }>
  ) {
    const uid = user ? user.uid : 'local_guest';
    const attemptId = `att_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const attempt: QuizAttemptRecord = {
      ...attemptMeta,
      id: attemptId,
      userId: uid,
      createdAtMs: Date.now(),
    };

    saveAttemptTopicsToCache(attemptId, attempt.topics);

    const { nextProfile, nextOutcomes, touchedYears } = computeUpdatedProgressAfterSession(
      progress,
      attempt,
      results
    );

    const nextState: AppProgressState = {
      ...progress,
      profile: nextProfile,
      attempts: [attempt, ...progress.attempts].slice(0, 100),
      outcomes: nextOutcomes,
    };
    updateLocalAndPersist(nextState);

    if (attempt.mode === 'daily' || attempt.mode === 'custom_daily') {
      setDailyRefreshNonce((prev) => {
        const next = prev + 1;
        try {
          window.localStorage.setItem(`civix_daily_nonce_${getHourlyQuizKey()}`, String(next));
        } catch {
          // ignore storage quota errors
        }
        return next;
      });
    }

    if (user) {
      try {
        await cloudRecordSession(
          user.uid,
          attempt,
          nextProfile,
          nextOutcomes,
          touchedYears,
          questionsByYear
        );
      } catch (err) {
        setSyncError(formatAuthSyncError(err));
      }
    }
  }

  async function handleResetProgress() {
    const prevSnapshot = progress;
    const resetProfile = user
      ? createDefaultProfile(user.uid, user.displayName || 'Aspirant')
      : createDefaultProfile('local_guest', 'Guest Learner');
    resetProfile.dailyGoal = progress.profile.dailyGoal;
    resetProfile.subjectStats = createEmptySubjectStats();

    clearAttemptTopicsCache();

    updateLocalAndPersist({
      ...progress,
      profile: resetProfile,
      attempts: [],
      outcomes: {},
    });

    if (user) {
      try {
        await cloudResetProgress(user.uid, prevSnapshot);
      } catch (err) {
        setSyncError(formatAuthSyncError(err));
      }
    }
  }

  function startDailySession(
    selected: ParsedQuestion[],
    config: DailyQuizConfig,
    isOfficialDaily: boolean
  ) {
    const dateKey = getLocalDateKey();
    setActiveSession({
      sessionId: `daily_${Date.now()}`,
      mode: isOfficialDaily ? 'daily' : 'custom_daily',
      title: buildDailyQuizTitle(config, isOfficialDaily),
      dateKey,
      questions: selected,
      timed: config.timed,
      durationSec: config.minutesLimit * 60,
      instantFeedback: config.instantFeedback,
      negativeMarking: false,
      isOfficialDaily,
    });
  }

  function startOfficialDailyShortcut() {
    const hourKey = getHourlyQuizKey();
    const defaultCfg: DailyQuizConfig = {
      questionCount: 10,
      subjectSlug: 'all',
      topic: 'all',
      difficulty: 'all',
      yearFrom: 1995,
      yearTo: 2025,
      timeBucket: 'all',
      timed: true,
      minutesLimit: 12,
      instantFeedback: true,
      onlyUnattempted: false,
    };
    const selected = generateDailyQuizQuestions(
      questions,
      defaultCfg,
      hourKey,
      progress.outcomes,
      dailyRefreshNonce
    );
    startDailySession(selected, defaultCfg, dailyRefreshNonce === 0);
  }

  function startMockSession(selected: ParsedQuestion[], config: MockQuizConfig) {
    setActiveSession({
      sessionId: `mock_${Date.now()}`,
      mode: 'mock',
      title: config.presetName.slice(0, 120),
      dateKey: getLocalDateKey(),
      questions: selected,
      timed: true,
      durationSec: config.durationMinutes * 60,
      instantFeedback: false,
      negativeMarking: config.negativeMarking,
      isOfficialDaily: false,
    });
  }

  function startBankOrBookmarkQuiz(selected: ParsedQuestion[], title: string) {
    setActiveSession({
      sessionId: `bank_${Date.now()}`,
      mode: 'bank',
      title: title.slice(0, 120),
      dateKey: getLocalDateKey(),
      questions: selected,
      timed: false,
      durationSec: 0,
      instantFeedback: true,
      negativeMarking: false,
      isOfficialDaily: false,
    });
  }

  function handleSelectNav(view: AppView) {
    if (activeSession) {
      setActiveSession(null);
    }
    if (view === 'bank') {
      setBankPreset({ key: Date.now(), subject: 'all', status: 'all' });
    }
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const bookmarkCount = Object.keys(progress.bookmarks).length;

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen flex flex-col bg-black text-[#F1F5F9] overflow-x-clip">
        <AmbientBackdrop />

        <AnimatePresence>{showSplash && <SplashScreen logoUrl={LOGO_URL} />}</AnimatePresence>

        <TopNav
          logoUrl={LOGO_URL}
          activeView={activeView}
          onSelectView={handleSelectNav}
          user={user}
          authReady={authReady}
          isSyncing={isSyncing}
          onSignIn={handleSignIn}
          onManualSync={handleManualSync}
          onSignOut={handleSignOut}
          sessionActive={Boolean(activeSession)}
        />

        {syncError && (
          <div className="relative z-10 max-w-5xl mx-auto w-full px-4 sm:px-6 pt-4">
            <div className="bg-gradient-to-r from-[#1E3A8A]/35 to-[#0C4A6E]/25 border border-[#3B82F6]/45 text-[#93C5FD] rounded-xl px-4 py-3 text-xs leading-relaxed flex items-center justify-between gap-4">
              <span>{syncError}</span>
              <button
                type="button"
                onClick={() => setSyncError(null)}
                className="min-h-[44px] px-2 font-semibold underline cursor-pointer shrink-0"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        <main className={`relative z-10 flex-1 ${activeSession ? '' : 'pb-nav-safe md:pb-10'}`}>
          {datasetLoading ? (
            <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
              <div className="h-8 w-48 bg-[#F5F2EB]/[0.06] rounded-xl animate-pulse" />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="h-64 civix-glass rounded-3xl animate-pulse" />
                <div className="h-64 civix-glass rounded-3xl animate-pulse" />
              </div>
            </div>
          ) : datasetError ? (
            <div className="max-w-xl mx-auto px-4 py-16">
              <div className="civix-glass rounded-2xl p-8 space-y-3">
                <h2 className="font-display text-xl font-bold text-[#F5F2EB]">
                  Could not load question bank
                </h2>
                <p className="text-sm text-[#A49F96]">{datasetError}</p>
              </div>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              {activeSession ? (
                <motion.div
                  key={activeSession.sessionId}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                >
                  <QuizRunner
                    session={activeSession}
                    bookmarks={progress.bookmarks}
                    onToggleBookmark={handleToggleBookmark}
                    onCompleteSession={handleCompleteSession}
                    onExit={() => setActiveSession(null)}
                  />
                </motion.div>
              ) : (
                <motion.div
                  key={activeView}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                >
                  {activeView === 'dashboard' ? (
                    <DashboardView
                      questions={questions}
                      profile={progress.profile}
                      attempts={progress.attempts}
                      outcomes={progress.outcomes}
                      dailyRefreshNonce={dailyRefreshNonce}
                      onStartDaily={startDailySession}
                      onStartMock={startMockSession}
                    />
                  ) : activeView === 'progress' ? (
                    <ProgressView
                      questions={questions}
                      profile={progress.profile}
                      attempts={progress.attempts}
                      outcomes={progress.outcomes}
                      bookmarkCount={bookmarkCount}
                      onNavigate={handleSelectNav}
                      onStartOfficialDaily={startOfficialDailyShortcut}
                      onPracticeSubject={(slug) => {
                        const subset = questions
                          .filter((q) => q.subjectSlug === slug && q.answerStatus !== 'dropped')
                          .slice(0, 20);
                        if (subset.length > 0) {
                          startBankOrBookmarkQuiz(subset, `${SUBJECT_LABELS[slug]} Drill (20 Qs)`);
                        } else {
                          setBankPreset({ key: Date.now(), subject: slug, status: 'all' });
                          setActiveView('bank');
                        }
                      }}
                      onPracticeIncorrect={() => {
                        const incorrectQs = questions
                          .filter(
                            (q) =>
                              progress.outcomes[q.id] === 'incorrect' &&
                              q.answerStatus !== 'dropped'
                          )
                          .slice(0, 30);
                        if (incorrectQs.length > 0) {
                          startBankOrBookmarkQuiz(incorrectQs, 'Incorrect PYQ Revision');
                        }
                      }}
                      onResetProgress={handleResetProgress}
                    />
                  ) : activeView === 'bank' ? (
                    <PyqBankView
                      key={bankPreset.key}
                      questions={questions}
                      bookmarks={progress.bookmarks}
                      outcomes={progress.outcomes}
                      initialSubjectFilter={bankPreset.subject}
                      initialStatusFilter={bankPreset.status}
                      onToggleBookmark={handleToggleBookmark}
                      onPracticeFiltered={startBankOrBookmarkQuiz}
                      onOpenBookmarks={() => handleSelectNav('bookmarks')}
                    />
                  ) : activeView === 'articles' ? (
                    <ArticlesView
                      onPracticePolity={() => {
                        setBankPreset({ key: Date.now(), subject: 'polity', status: 'all' });
                        setActiveView('bank');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    />
                  ) : (
                    <BookmarksView
                      questionsById={questionsById}
                      bookmarks={progress.bookmarks}
                      onToggleBookmark={handleToggleBookmark}
                      onSaveNote={handleSaveBookmarkNote}
                      onQuizBookmarks={(items) =>
                        startBankOrBookmarkQuiz(
                          items.filter((q) => q.answerStatus !== 'dropped').slice(0, 50),
                          'Bookmarked Questions Review'
                        )
                      }
                      onBrowseBank={() => handleSelectNav('bank')}
                      onBackToProgress={() => handleSelectNav('progress')}
                    />
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </main>

        {!activeSession && (
          <BottomNav activeView={activeView} onSelectView={handleSelectNav} />
        )}
      </div>
    </MotionConfig>
  );
}
