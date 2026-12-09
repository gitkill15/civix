import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  FileCheck2,
  Flame,
  Play,
  RefreshCw,
  SlidersHorizontal,
  X,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { ModalPortal } from './ModalPortal';
import type {
  DailyQuizConfig,
  MockQuizConfig,
  OutcomesByQuestionId,
  ParsedQuestion,
  QuizAttemptRecord,
  SubjectSlug,
  UserProfileDoc,
} from '../types/pyq';
import { SUBJECT_LABELS, SUBJECT_SLUGS } from '../utils/questionParser';
import {
  formatCountdownHMS,
  generateDailyQuizQuestions,
  generateMockQuizQuestions,
  getLocalDateKey,
  getMsUntilMidnight,
  isOfficialDailyDefaultConfig,
} from '../utils/quizEngine';

interface DashboardViewProps {
  questions: ParsedQuestion[];
  profile: UserProfileDoc;
  attempts: QuizAttemptRecord[];
  outcomes: OutcomesByQuestionId;
  onStartDaily: (
    selected: ParsedQuestion[],
    config: DailyQuizConfig,
    isOfficialDaily: boolean
  ) => void;
  onStartMock: (selected: ParsedQuestion[], config: MockQuizConfig) => void;
}

const DEFAULT_DAILY_CONFIG: DailyQuizConfig = {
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

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function DashboardView({
  questions,
  profile,
  attempts,
  outcomes,
  onStartDaily,
  onStartMock,
}: DashboardViewProps) {
  const [dateKey, setDateKey] = useState(() => getLocalDateKey());
  const [msLeft, setMsLeft] = useState(() => getMsUntilMidnight());

  const [dailySheetOpen, setDailySheetOpen] = useState(false);
  const [mockSheetOpen, setMockSheetOpen] = useState(false);

  // Daily customization state
  const [dailyConfig, setDailyConfig] = useState<DailyQuizConfig>(DEFAULT_DAILY_CONFIG);
  const [refreshNonce, setRefreshNonce] = useState(0);

  // Mock options state
  const [selectedYearPaper, setSelectedYearPaper] = useState<number>(2025);
  const [customMockConfig, setCustomMockConfig] = useState<MockQuizConfig>({
    presetName: 'Custom Mock Test',
    questionCount: 50,
    durationMinutes: 60,
    year: 'all',
    subjectSlug: 'all',
    difficulty: 'all',
    negativeMarking: true,
  });

  useEffect(() => {
    const id = window.setInterval(() => {
      const nextDate = getLocalDateKey();
      if (nextDate !== dateKey) {
        setDateKey(nextDate);
        setRefreshNonce(0);
      }
      setMsLeft(getMsUntilMidnight());
    }, 1000);
    return () => window.clearInterval(id);
  }, [dateKey]);

  const todayOfficialAttempt = useMemo(
    () => attempts.find((a) => a.mode === 'daily' && a.dateKey === dateKey),
    [attempts, dateKey]
  );

  const officialDailyQuestions = useMemo(
    () => generateDailyQuizQuestions(questions, DEFAULT_DAILY_CONFIG, dateKey, outcomes, 0),
    [questions, dateKey, outcomes]
  );

  const customDailyQuestions = useMemo(
    () => generateDailyQuizQuestions(questions, dailyConfig, dateKey, outcomes, refreshNonce),
    [questions, dailyConfig, dateKey, outcomes, refreshNonce]
  );

  const availableTopics = useMemo(() => {
    const set = new Set<string>();
    for (const q of questions) {
      if (dailyConfig.subjectSlug === 'all' || q.subjectSlug === dailyConfig.subjectSlug) {
        set.add(q.topic);
      }
    }
    return Array.from(set).sort();
  }, [questions, dailyConfig.subjectSlug]);

  const matchingDailyPoolCount = useMemo(() => {
    return questions.filter((q) => {
      if (q.answerStatus === 'dropped') return false;
      if (q.year < dailyConfig.yearFrom || q.year > dailyConfig.yearTo) return false;
      if (dailyConfig.subjectSlug !== 'all' && q.subjectSlug !== dailyConfig.subjectSlug) return false;
      if (dailyConfig.topic !== 'all' && q.topic !== dailyConfig.topic) return false;
      if (dailyConfig.difficulty !== 'all' && q.difficulty !== dailyConfig.difficulty) return false;
      if (dailyConfig.timeBucket !== 'all' && q.timeBucket !== dailyConfig.timeBucket) return false;
      if (dailyConfig.onlyUnattempted && outcomes[q.id]) return false;
      return true;
    }).length;
  }, [questions, dailyConfig, outcomes]);

  const yearCounts = useMemo(() => {
    const counts = new Map<number, number>();
    for (const q of questions) {
      counts.set(q.year, (counts.get(q.year) || 0) + 1);
    }
    return counts;
  }, [questions]);

  const matchingCustomMockCount = useMemo(() => {
    return questions.filter((q) => {
      if (q.answerStatus === 'dropped') return false;
      if (customMockConfig.year !== 'all' && q.year !== customMockConfig.year) return false;
      if (
        customMockConfig.subjectSlug !== 'all' &&
        q.subjectSlug !== customMockConfig.subjectSlug
      ) {
        return false;
      }
      if (customMockConfig.difficulty !== 'all' && q.difficulty !== customMockConfig.difficulty) {
        return false;
      }
      return true;
    }).length;
  }, [questions, customMockConfig]);

  function launchMockPreset(
    presetName: string,
    questionCount: number,
    durationMinutes: number,
    year: number | 'all' = 'all'
  ) {
    const cfg: MockQuizConfig = {
      presetName,
      questionCount,
      durationMinutes,
      year,
      subjectSlug: 'all',
      difficulty: 'all',
      negativeMarking: true,
    };
    const selected = generateMockQuizQuestions(questions, cfg, String(Date.now()));
    setMockSheetOpen(false);
    onStartMock(selected, cfg);
  }

  function launchCustomMock() {
    const selected = generateMockQuizQuestions(questions, customMockConfig, String(Date.now()));
    setMockSheetOpen(false);
    onStartMock(selected, customMockConfig);
  }

  const overallAccuracy =
    profile.totalAttempted > 0
      ? Math.round((profile.totalCorrect / profile.totalAttempted) * 100)
      : 0;

  const firstName =
    profile.displayName && profile.displayName !== 'Guest Learner'
      ? profile.displayName.split(' ')[0]
      : '';

  const isDailyDefault = isOfficialDailyDefaultConfig(dailyConfig) && refreshNonce === 0;
  const paperCount = yearCounts.get(selectedYearPaper) || 100;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 pb-6 space-y-6">
      {/* Uncluttered Greeting + Quiet Streak Chip */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="flex flex-wrap items-center justify-between gap-3"
      >
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F2EB] tracking-tight">
            {getTimeGreeting()}
            {firstName ? `, ${firstName}` : ''}
          </h1>
          <p className="text-xs sm:text-sm text-[#A49F96] mt-1 font-mono-tabular">
            Daily refresh in {formatCountdownHMS(msLeft)}
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#F5F2EB]/[0.05] border border-[#F5F2EB]/[0.1] text-xs font-mono-tabular text-[#F5F2EB]">
          <Flame className="w-3.5 h-3.5 text-[#60A5FA]" />
          <span>{profile.currentStreak}d streak</span>
          {profile.totalAttempted > 0 && (
            <>
              <span aria-hidden="true" className="text-[#6D6961]">
                ·
              </span>
              <span className="text-[#6EC8F5]">{overallAccuracy}% acc</span>
            </>
          )}
        </div>
      </motion.section>

      {/* Two Large, Clear Action Cards — Nothing Else Competes */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
        {/* Card 1: Daily Quiz */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
          className="civix-glass-blue rounded-3xl p-6 sm:p-7 flex flex-col justify-between min-h-[268px] sm:min-h-[300px] space-y-6"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="w-11 h-11 rounded-2xl bg-[#2563EB]/18 border border-[#2563EB]/38 flex items-center justify-center text-[#60A5FA]">
                <Zap className="w-5 h-5" />
              </div>
              {todayOfficialAttempt ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-mono-tabular text-[#34D399]">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    Done ({todayOfficialAttempt.correctCount}/{todayOfficialAttempt.totalQuestions})
                  </span>
                </span>
              ) : (
                <span className="text-xs font-mono-tabular text-[#60A5FA]">
                  10 PYQs · 12 min
                </span>
              )}
            </div>

            <h2 className="font-display text-2xl sm:text-[28px] font-bold text-[#F5F2EB] leading-tight">
              Daily Quiz
            </h2>
            <p className="text-sm text-[#A49F96] leading-relaxed">
              Today&apos;s refreshed 10-question UPSC Prelims set with instant answer keys.
            </p>
          </div>

          <div className="flex items-center gap-2.5 pt-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              onClick={() => onStartDaily(officialDailyQuestions, DEFAULT_DAILY_CONFIG, true)}
              disabled={officialDailyQuestions.length === 0}
              className="flex-1 min-h-[50px] inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold bg-[#2563EB] text-white rounded-2xl shadow-[0_0_26px_-6px_rgba(37,99,235,0.48)] hover:bg-[#1D4ED8] transition-all cursor-pointer disabled:opacity-40"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{todayOfficialAttempt ? 'Retake Daily' : 'Start Daily Quiz'}</span>
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              onClick={() => setDailySheetOpen(true)}
              aria-label="Customize Daily Quiz"
              className="min-h-[50px] min-w-[50px] px-3.5 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-[#F5F2EB] bg-[#F5F2EB]/[0.06] border border-[#F5F2EB]/[0.14] rounded-2xl hover:bg-[#F5F2EB]/[0.1] transition-colors cursor-pointer shrink-0"
            >
              <SlidersHorizontal className="w-4 h-4 text-[#60A5FA]" />
              <span className="hidden sm:inline">Customize</span>
            </motion.button>
          </div>
        </motion.div>

        {/* Card 2: Full Mock Quiz */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, delay: 0.13, ease: [0.22, 1, 0.36, 1] }}
          className="civix-glass-cyan rounded-3xl p-6 sm:p-7 flex flex-col justify-between min-h-[268px] sm:min-h-[300px] space-y-6"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="w-11 h-11 rounded-2xl bg-[#6EC8F5]/15 border border-[#6EC8F5]/30 flex items-center justify-center text-[#6EC8F5]">
                <Award className="w-5 h-5" />
              </div>
              <span className="text-xs font-mono-tabular text-[#6EC8F5]">
                100 Qs · 120 min
              </span>
            </div>

            <h2 className="font-display text-2xl sm:text-[28px] font-bold text-[#F5F2EB] leading-tight">
              Full Mock Quiz
            </h2>
            <p className="text-sm text-[#A49F96] leading-relaxed">
              Full GS Paper I simulation with official +2 / -0.66 negative marking.
            </p>
          </div>

          <div className="flex items-center gap-2.5 pt-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              onClick={() => launchMockPreset('Civix Full Mock (100Q)', 100, 120)}
              className="flex-1 min-h-[50px] inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold bg-[#6EC8F5] text-black rounded-2xl shadow-[0_0_26px_-6px_rgba(110,200,245,0.5)] hover:brightness-105 transition-all cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Start Full Mock</span>
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              onClick={() => setMockSheetOpen(true)}
              aria-label="Mock Quiz Options"
              className="min-h-[50px] min-w-[50px] px-3.5 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-[#F5F2EB] bg-[#F5F2EB]/[0.06] border border-[#F5F2EB]/[0.14] rounded-2xl hover:bg-[#F5F2EB]/[0.1] transition-colors cursor-pointer shrink-0"
            >
              <SlidersHorizontal className="w-4 h-4 text-[#6EC8F5]" />
              <span className="hidden sm:inline">Options</span>
            </motion.button>
          </div>
        </motion.div>
      </section>

      {/* Customize Daily Quiz Bottom Sheet */}
      <ModalPortal isOpen={dailySheetOpen}>
        <AnimatePresence>
          {dailySheetOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setDailySheetOpen(false)}
              className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center pt-safe sm:p-4"
            >
              <motion.div
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ type: 'spring', stiffness: 360, damping: 34 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full sm:max-w-2xl bg-[#0B0C10] border-t sm:border border-[#F5F2EB]/[0.14] rounded-t-3xl sm:rounded-3xl max-h-[86dvh] flex flex-col overflow-hidden shadow-[0_-18px_50px_rgba(0,0,0,0.85)]"
              >
                <div className="pt-3 pb-2.5 px-5 border-b border-[#F5F2EB]/[0.08] shrink-0">
                  <div className="w-10 h-1 bg-[#F5F2EB]/20 rounded-full mx-auto mb-3 sm:hidden" />
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-display text-lg font-bold text-[#F5F2EB]">
                        Customize Daily Quiz
                      </h3>
                      <p className="text-xs font-mono-tabular text-[#60A5FA]">
                        {matchingDailyPoolCount} matching PYQs · Refresh in {formatCountdownHMS(msLeft)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDailySheetOpen(false)}
                      aria-label="Close"
                      className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-[#A49F96] hover:text-[#F5F2EB] cursor-pointer shrink-0"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                <div className="p-5 flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-[#A49F96] mb-1.5">
                      Question Count
                    </label>
                    <select
                      value={dailyConfig.questionCount}
                      onChange={(e) => {
                        const count = Number(e.target.value);
                        setDailyConfig((prev) => ({
                          ...prev,
                          questionCount: count,
                          minutesLimit: Math.max(5, Math.round(count * 1.2)),
                        }));
                      }}
                      className="w-full px-3 py-2.5 rounded-xl civix-input"
                    >
                      {[5, 10, 15, 20, 25, 30, 50].map((n) => (
                        <option key={n} value={n}>
                          {n} Questions
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#A49F96] mb-1.5">
                      Subject
                    </label>
                    <select
                      value={dailyConfig.subjectSlug}
                      onChange={(e) =>
                        setDailyConfig((prev) => ({
                          ...prev,
                          subjectSlug: e.target.value as SubjectSlug | 'all',
                          topic: 'all',
                        }))
                      }
                      className="w-full px-3 py-2.5 rounded-xl civix-input"
                    >
                      <option value="all">All Subjects</option>
                      {SUBJECT_SLUGS.map((slug) => (
                        <option key={slug} value={slug}>
                          {SUBJECT_LABELS[slug]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#A49F96] mb-1.5">
                      Specific Topic
                    </label>
                    <select
                      value={dailyConfig.topic}
                      onChange={(e) =>
                        setDailyConfig((prev) => ({ ...prev, topic: e.target.value }))
                      }
                      className="w-full px-3 py-2.5 rounded-xl civix-input"
                    >
                      <option value="all">All Topics ({availableTopics.length})</option>
                      {availableTopics.map((topic) => (
                        <option key={topic} value={topic}>
                          {topic}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#A49F96] mb-1.5">
                      Difficulty
                    </label>
                    <select
                      value={dailyConfig.difficulty}
                      onChange={(e) =>
                        setDailyConfig((prev) => ({
                          ...prev,
                          difficulty: e.target.value as DailyQuizConfig['difficulty'],
                        }))
                      }
                      className="w-full px-3 py-2.5 rounded-xl civix-input"
                    >
                      <option value="all">All Difficulties</option>
                      <option value="Easy">Easy</option>
                      <option value="Medium">Medium</option>
                      <option value="Hard">Hard</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#A49F96] mb-1.5">
                      From Year
                    </label>
                    <select
                      value={dailyConfig.yearFrom}
                      onChange={(e) => {
                        const yf = Number(e.target.value);
                        setDailyConfig((prev) => ({
                          ...prev,
                          yearFrom: yf,
                          yearTo: Math.max(yf, prev.yearTo),
                        }));
                      }}
                      className="w-full px-3 py-2.5 font-mono-tabular rounded-xl civix-input"
                    >
                      {Array.from({ length: 31 }, (_, i) => 1995 + i).map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#A49F96] mb-1.5">
                      To Year
                    </label>
                    <select
                      value={dailyConfig.yearTo}
                      onChange={(e) => {
                        const yt = Number(e.target.value);
                        setDailyConfig((prev) => ({
                          ...prev,
                          yearTo: yt,
                          yearFrom: Math.min(yt, prev.yearFrom),
                        }));
                      }}
                      className="w-full px-3 py-2.5 font-mono-tabular rounded-xl civix-input"
                    >
                      {Array.from({ length: 31 }, (_, i) => 2025 - i).map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#A49F96] mb-1.5">
                      Question Pace
                    </label>
                    <select
                      value={dailyConfig.timeBucket}
                      onChange={(e) =>
                        setDailyConfig((prev) => ({
                          ...prev,
                          timeBucket: e.target.value as DailyQuizConfig['timeBucket'],
                        }))
                      }
                      className="w-full px-3 py-2.5 rounded-xl civix-input"
                    >
                      <option value="all">Any Pace</option>
                      <option value="quick">Quick (&lt;= 60s)</option>
                      <option value="standard">Standard (60–90s)</option>
                      <option value="deep">Deep Analysis (&gt; 90s)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#A49F96] mb-1.5">
                      Timer ({dailyConfig.timed ? `${dailyConfig.minutesLimit} min` : 'Untimed'})
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setDailyConfig((prev) => ({ ...prev, timed: !prev.timed }))
                        }
                        className={`min-h-[44px] px-3.5 text-xs font-semibold rounded-xl border cursor-pointer ${
                          dailyConfig.timed
                            ? 'bg-[#2563EB]/18 border-[#2563EB]/50 text-[#93C5FD]'
                            : 'bg-[#F5F2EB]/[0.04] border-[#F5F2EB]/[0.12] text-[#A49F96]'
                        }`}
                      >
                        {dailyConfig.timed ? 'Timed' : 'Untimed'}
                      </button>
                      {dailyConfig.timed && (
                        <input
                          type="number"
                          min={2}
                          max={180}
                          value={dailyConfig.minutesLimit}
                          onChange={(e) =>
                            setDailyConfig((prev) => ({
                              ...prev,
                              minutesLimit: Math.min(180, Math.max(2, Number(e.target.value) || 10)),
                            }))
                          }
                          className="w-24 px-3 py-2 font-mono-tabular rounded-xl civix-input"
                        />
                      )}
                    </div>
                  </div>
                </div>

                <div className="space-y-1 pt-1">
                  <label className="flex items-center gap-3 min-h-[44px] text-sm text-[#F5F2EB] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={dailyConfig.instantFeedback}
                      onChange={(e) =>
                        setDailyConfig((prev) => ({ ...prev, instantFeedback: e.target.checked }))
                      }
                      className="w-4 h-4 accent-[#2563EB] rounded"
                    />
                    <span>Reveal answer immediately after each selection</span>
                  </label>

                  <label className="flex items-center gap-3 min-h-[44px] text-sm text-[#F5F2EB] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={dailyConfig.onlyUnattempted}
                      onChange={(e) =>
                        setDailyConfig((prev) => ({ ...prev, onlyUnattempted: e.target.checked }))
                      }
                      className="w-4 h-4 accent-[#2563EB] rounded"
                    />
                    <span>Unattempted questions only</span>
                  </label>
                </div>
              </div>

              <div className="p-4 sm:p-5 pb-sheet-safe border-t border-[#F5F2EB]/[0.08] bg-[#0B0C10] flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => setRefreshNonce((n) => n + 1)}
                  className="min-h-[46px] inline-flex items-center justify-center gap-2 px-4 text-sm font-medium bg-[#F5F2EB]/[0.05] border border-[#F5F2EB]/[0.12] text-[#F5F2EB] rounded-xl hover:bg-[#F5F2EB]/[0.09] cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4 text-[#60A5FA]" />
                  <span>Shuffle Mix</span>
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => {
                    setDailySheetOpen(false);
                    onStartDaily(customDailyQuestions, dailyConfig, isDailyDefault);
                  }}
                  disabled={customDailyQuestions.length === 0}
                  className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 px-5 text-sm font-semibold bg-[#2563EB] text-white rounded-xl hover:bg-[#1D4ED8] shadow-[0_0_24px_-6px_rgba(37,99,235,0.45)] cursor-pointer disabled:opacity-40"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Start Quiz ({customDailyQuestions.length} Qs)</span>
                </motion.button>
              </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </ModalPortal>

      {/* Mock Options Bottom Sheet */}
      <ModalPortal isOpen={mockSheetOpen}>
        <AnimatePresence>
          {mockSheetOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setMockSheetOpen(false)}
              className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center pt-safe sm:p-4"
            >
              <motion.div
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ type: 'spring', stiffness: 360, damping: 34 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full sm:max-w-2xl bg-[#0B0C10] border-t sm:border border-[#F5F2EB]/[0.14] rounded-t-3xl sm:rounded-3xl max-h-[86dvh] flex flex-col overflow-hidden shadow-[0_-18px_50px_rgba(0,0,0,0.85)]"
              >
                <div className="pt-3 pb-2.5 px-5 border-b border-[#F5F2EB]/[0.08] shrink-0">
                  <div className="w-10 h-1 bg-[#F5F2EB]/20 rounded-full mx-auto mb-3 sm:hidden" />
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-display text-lg font-bold text-[#F5F2EB]">
                        Mock Exam Options
                      </h3>
                      <p className="text-xs font-mono-tabular text-[#6EC8F5]">
                        Half-length sprints, official past papers &amp; custom builder
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMockSheetOpen(false)}
                      aria-label="Close"
                      className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-[#A49F96] hover:text-[#F5F2EB] cursor-pointer shrink-0"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                <div className="p-5 pb-sheet-safe flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-5">
                {/* Quick Mock Presets */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={() => launchMockPreset('Half-Paper Sprint Mock (50Q)', 50, 60)}
                    className="text-left p-4 rounded-2xl bg-[#F5F2EB]/[0.04] border border-[#F5F2EB]/[0.1] hover:border-[#6EC8F5]/45 transition-colors space-y-2 cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-xs font-mono-tabular text-[#6EC8F5]">
                      <span>HALF-LENGTH SPRINT</span>
                      <Clock className="w-4 h-4" />
                    </div>
                    <div className="font-display text-base font-bold text-[#F5F2EB]">
                      50 Questions · 60 min
                    </div>
                    <div className="text-xs text-[#A49F96] flex items-center gap-1">
                      <span>Launch immediately</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </motion.button>

                  <div className="p-4 rounded-2xl bg-[#F5F2EB]/[0.04] border border-[#F5F2EB]/[0.1] space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-mono-tabular text-[#60A5FA]">
                      <span>OFFICIAL YEAR PAPER</span>
                      <FileCheck2 className="w-4 h-4" />
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={selectedYearPaper}
                        onChange={(e) => setSelectedYearPaper(Number(e.target.value))}
                        className="flex-1 px-2.5 py-2 font-mono-tabular rounded-xl civix-input"
                      >
                        {Array.from({ length: 31 }, (_, i) => 2025 - i).map((yr) => (
                          <option key={yr} value={yr}>
                            {yr} ({yearCounts.get(yr) || 100} Qs)
                          </option>
                        ))}
                      </select>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        onClick={() =>
                          launchMockPreset(
                            `UPSC Prelims ${selectedYearPaper} Paper`,
                            paperCount,
                            120,
                            selectedYearPaper
                          )
                        }
                        className="min-h-[44px] px-3.5 text-xs font-semibold bg-[#2563EB] text-white rounded-xl hover:bg-[#1D4ED8] cursor-pointer shrink-0"
                      >
                        Start
                      </motion.button>
                    </div>
                  </div>
                </div>

                {/* Custom Mock Builder */}
                <div className="pt-4 border-t border-[#F5F2EB]/[0.08] space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="font-display text-base font-bold text-[#F5F2EB]">
                      Custom Mock Builder
                    </h4>
                    <span className="font-mono-tabular text-xs text-[#6EC8F5]">
                      {matchingCustomMockCount} eligible PYQs
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#A49F96] mb-1">
                        Subject
                      </label>
                      <select
                        value={customMockConfig.subjectSlug}
                        onChange={(e) =>
                          setCustomMockConfig((prev) => ({
                            ...prev,
                            subjectSlug: e.target.value as SubjectSlug | 'all',
                          }))
                        }
                        className="w-full px-3 py-2 rounded-xl civix-input"
                      >
                        <option value="all">All Subjects</option>
                        {SUBJECT_SLUGS.map((slug) => (
                          <option key={slug} value={slug}>
                            {SUBJECT_LABELS[slug]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#A49F96] mb-1">
                        Year
                      </label>
                      <select
                        value={customMockConfig.year}
                        onChange={(e) =>
                          setCustomMockConfig((prev) => ({
                            ...prev,
                            year: e.target.value === 'all' ? 'all' : Number(e.target.value),
                          }))
                        }
                        className="w-full px-3 py-2 rounded-xl civix-input"
                      >
                        <option value="all">All Years (1995–2025)</option>
                        {Array.from({ length: 31 }, (_, i) => 2025 - i).map((yr) => (
                          <option key={yr} value={yr}>
                            {yr}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#A49F96] mb-1">
                        Difficulty
                      </label>
                      <select
                        value={customMockConfig.difficulty}
                        onChange={(e) =>
                          setCustomMockConfig((prev) => ({
                            ...prev,
                            difficulty: e.target.value as MockQuizConfig['difficulty'],
                          }))
                        }
                        className="w-full px-3 py-2 rounded-xl civix-input"
                      >
                        <option value="all">Mixed Difficulty</option>
                        <option value="Easy">Easy</option>
                        <option value="Medium">Medium</option>
                        <option value="Hard">Hard</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#A49F96] mb-1">
                        Questions ({Math.min(customMockConfig.questionCount, matchingCustomMockCount)})
                      </label>
                      <select
                        value={customMockConfig.questionCount}
                        onChange={(e) => {
                          const count = Number(e.target.value);
                          setCustomMockConfig((prev) => ({
                            ...prev,
                            questionCount: count,
                            durationMinutes: Math.round(count * 1.2),
                          }));
                        }}
                        className="w-full px-3 py-2 font-mono-tabular rounded-xl civix-input"
                      >
                        {[15, 25, 40, 50, 75, 100].map((n) => (
                          <option key={n} value={n}>
                            {n} Questions
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <label className="flex items-center gap-3 min-h-[44px] text-sm text-[#F5F2EB] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={customMockConfig.negativeMarking}
                      onChange={(e) =>
                        setCustomMockConfig((prev) => ({
                          ...prev,
                          negativeMarking: e.target.checked,
                        }))
                      }
                      className="w-4 h-4 accent-[#6EC8F5] rounded"
                    />
                    <span>Enable negative marking (+2 / -0.66)</span>
                  </label>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={launchCustomMock}
                    disabled={matchingCustomMockCount === 0}
                    className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 text-sm font-semibold bg-[#6EC8F5] text-black rounded-xl shadow-[0_0_24px_-6px_rgba(110,200,245,0.45)] cursor-pointer disabled:opacity-40"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Start Custom Mock ({customMockConfig.durationMinutes}m)</span>
                  </motion.button>
                </div>
              </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </ModalPortal>
    </div>
  );
}
