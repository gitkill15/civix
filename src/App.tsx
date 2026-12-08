import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AmbientBackdrop } from './components/AmbientBackdrop';
import { BookmarksView } from './components/BookmarksView';
import { BottomNav } from './components/BottomNav';
import { DailyQuizView } from './components/DailyQuizView';
import { DashboardView } from './components/DashboardView';
import { MockQuizView } from './components/MockQuizView';
import { PyqBankView } from './components/PyqBankView';
import { QuizRunner } from './components/QuizRunner';
import { TopNav } from './components/TopNav';
import { auth, signInWithGoogle, signOutUser } from './firebase';
import {
  type AppProgressState,
  cloudRecordSession,
  cloudResetProgress,
  cloudToggleBookmark,
  cloudUpdateBookmarkNote,
  cloudUpdateDailyGoal,
  computeUpdatedProgressAfterSession,
  createDefaultProfile,
  createEmptySubjectStats,
  loadCloudProgressState,
  loadLocalProgressState,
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
  getLocalDateKey,
} from './utils/quizEngine';

export default function App() {
  const [questions, setQuestions] = useState<ParsedQuestion[]>([]);
  const [datasetLoading, setDatasetLoading] = useState(true);
  const [datasetError, setDatasetError] = useState<string | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [progress, setProgress] = useState<AppProgressState>(() => loadLocalProgressState());
  const [syncError, setSyncError] = useState<string | null>(null);

  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [activeSession, setActiveSession] = useState<ActiveQuizSession | null>(null);

  const [bankPreset, setBankPreset] = useState<{
    key: number;
    subject: SubjectSlug | 'all';
    status: 'all' | 'unattempted' | 'incorrect' | 'correct' | 'bookmarked';
  }>({ key: 0, subject: 'all', status: 'all' });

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

  // 2. Auth readiness gate + cloud progress loader
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (nextUser) {
        try {
          setSyncError(null);
          const cloudState = await loadCloudProgressState(
            nextUser.uid,
            nextUser.displayName || nextUser.email || 'Aspirant'
          );
          setProgress(cloudState);
        } catch (err) {
          setSyncError(
            err instanceof Error ? err.message : 'Could not sync progress from database.'
          );
        }
      } else {
        setProgress(loadLocalProgressState());
      }
    });
    return () => unsub();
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

  function updateLocalAndPersist(nextState: AppProgressState) {
    setProgress(nextState);
    if (!user) {
      saveLocalProgressState(nextState);
    }
  }

  async function handleSignIn() {
    try {
      setSyncError(null);
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled.';
      if (!msg.includes('popup-closed-by-user')) {
        setSyncError(msg);
      }
    }
  }

  async function handleSignOut() {
    try {
      await signOutUser();
      setActiveSession(null);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Failed to sign out.');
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
        setSyncError(err instanceof Error ? err.message : 'Failed to update bookmark.');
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
        setSyncError(err instanceof Error ? err.message : 'Failed to save bookmark note.');
      }
    }
  }

  async function handleUpdateDailyGoal(goal: number) {
    const clamped = Math.min(100, Math.max(1, Math.floor(goal)));
    updateLocalAndPersist({
      ...progress,
      profile: { ...progress.profile, dailyGoal: clamped },
    });

    if (user) {
      try {
        await cloudUpdateDailyGoal(user.uid, clamped);
      } catch (err) {
        setSyncError(err instanceof Error ? err.message : 'Failed to update daily goal.');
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
        setSyncError(err instanceof Error ? err.message : 'Failed to save session to cloud.');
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
        setSyncError(err instanceof Error ? err.message : 'Failed to reset cloud progress.');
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
    const dateKey = getLocalDateKey();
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
      dateKey,
      progress.outcomes,
      0
    );
    startDailySession(selected, defaultCfg, true);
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
      <div className="relative min-h-screen flex flex-col bg-[#05070B] text-[#F4F7FB] overflow-x-hidden">
        <AmbientBackdrop />

        <TopNav
          activeView={activeView}
          onSelectView={handleSelectNav}
          bookmarkCount={bookmarkCount}
          user={user}
          authReady={authReady}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          sessionActive={Boolean(activeSession)}
        />

        {syncError && (
          <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 pt-4">
            <div className="bg-rose-500/15 border border-rose-400/40 text-rose-200 rounded-xl px-4 py-3 text-xs flex items-center justify-between gap-4">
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
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
              <div className="h-8 w-56 bg-white/[0.06] rounded-xl animate-pulse" />
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-28 civix-glass rounded-2xl animate-pulse"
                  />
                ))}
              </div>
              <div className="h-64 civix-glass rounded-2xl animate-pulse" />
            </div>
          ) : datasetError ? (
            <div className="max-w-xl mx-auto px-4 py-16">
              <div className="civix-glass rounded-2xl p-8 space-y-3">
                <h2 className="font-display text-xl font-bold text-[#F4F7FB]">
                  Could not load question bank
                </h2>
                <p className="text-sm text-[#94A3B8]">{datasetError}</p>
              </div>
            </div>
          ) : activeSession ? (
            <QuizRunner
              key={activeSession.sessionId}
              session={activeSession}
              bookmarks={progress.bookmarks}
              onToggleBookmark={handleToggleBookmark}
              onCompleteSession={handleCompleteSession}
              onExit={() => setActiveSession(null)}
            />
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeView}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
              >
                {activeView === 'dashboard' ? (
                  <DashboardView
                    questions={questions}
                    profile={progress.profile}
                    attempts={progress.attempts}
                    outcomes={progress.outcomes}
                    bookmarkCount={bookmarkCount}
                    isSignedIn={Boolean(user)}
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
                    onUpdateDailyGoal={handleUpdateDailyGoal}
                    onResetProgress={handleResetProgress}
                  />
                ) : activeView === 'daily' ? (
                  <DailyQuizView
                    questions={questions}
                    outcomes={progress.outcomes}
                    attempts={progress.attempts}
                    onStartDaily={startDailySession}
                  />
                ) : activeView === 'mock' ? (
                  <MockQuizView questions={questions} onStartMock={startMockSession} />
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
                  />
                )}
              </motion.div>
            </AnimatePresence>
          )}
        </main>

        {!activeSession && (
          <BottomNav
            activeView={activeView}
            onSelectView={handleSelectNav}
            bookmarkCount={bookmarkCount}
          />
        )}
      </div>
    </MotionConfig>
  );
}
