import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Calendar,
  Flame,
  Play,
  RotateCcw,
  Target,
  TrendingUp,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  AppView,
  OutcomesByQuestionId,
  ParsedQuestion,
  QuizAttemptRecord,
  SubjectSlug,
  UserProfileDoc,
} from '../types/pyq';
import { SUBJECT_LABELS, SUBJECT_SLUGS } from '../utils/questionParser';
import {
  formatCountdownHMS,
  formatDurationMMSS,
  getLocalDateKey,
  getMsUntilMidnight,
} from '../utils/quizEngine';

interface DashboardViewProps {
  questions: ParsedQuestion[];
  profile: UserProfileDoc;
  attempts: QuizAttemptRecord[];
  outcomes: OutcomesByQuestionId;
  bookmarkCount: number;
  isSignedIn: boolean;
  onNavigate: (view: AppView) => void;
  onStartOfficialDaily: () => void;
  onPracticeSubject: (slug: SubjectSlug) => void;
  onPracticeIncorrect: () => void;
  onUpdateDailyGoal: (goal: number) => void;
  onResetProgress: () => void;
}

const ERAS = [
  { label: '2021–2025', from: 2021, to: 2025 },
  { label: '2016–2020', from: 2016, to: 2020 },
  { label: '2011–2015', from: 2011, to: 2015 },
  { label: '2006–2010', from: 2006, to: 2010 },
  { label: '1995–2005', from: 1995, to: 2005 },
];

export function DashboardView({
  questions,
  profile,
  attempts,
  outcomes,
  bookmarkCount,
  isSignedIn,
  onNavigate,
  onStartOfficialDaily,
  onPracticeSubject,
  onPracticeIncorrect,
  onUpdateDailyGoal,
  onResetProgress,
}: DashboardViewProps) {
  const [msLeft, setMsLeft] = useState(() => getMsUntilMidnight());
  const [resetOpen, setResetOpen] = useState(false);
  const dateKey = getLocalDateKey();

  useEffect(() => {
    const id = window.setInterval(() => setMsLeft(getMsUntilMidnight()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const overallAccuracy =
    profile.totalAttempted > 0
      ? Math.round((profile.totalCorrect / profile.totalAttempted) * 100)
      : 0;

  const uniqueSolvedCount = Object.keys(outcomes).length;
  const incorrectCount = useMemo(
    () => Object.values(outcomes).filter((v) => v === 'incorrect').length,
    [outcomes]
  );

  const todayQuestionsSolved = useMemo(() => {
    return attempts
      .filter((a) => a.dateKey === dateKey)
      .reduce((sum, a) => sum + a.correctCount + a.incorrectCount, 0);
  }, [attempts, dateKey]);

  const todayDailyDone = useMemo(
    () => attempts.some((a) => a.mode === 'daily' && a.dateKey === dateKey),
    [attempts, dateKey]
  );

  const subjectTotals = useMemo(() => {
    const totals: Record<SubjectSlug, number> = {
      polity: 0,
      economy: 0,
      history: 0,
      geography: 0,
      environment: 0,
      science: 0,
      current: 0,
      aptitude: 0,
    };
    for (const q of questions) {
      totals[q.subjectSlug] += 1;
    }
    return totals;
  }, [questions]);

  const eraStats = useMemo(() => {
    return ERAS.map((era) => {
      let total = 0;
      let attempted = 0;
      let correct = 0;
      for (const q of questions) {
        if (q.year >= era.from && q.year <= era.to) {
          total += 1;
          const out = outcomes[q.id];
          if (out) {
            attempted += 1;
            if (out === 'correct') correct += 1;
          }
        }
      }
      return {
        ...era,
        total,
        attempted,
        correct,
        accuracy: attempted > 0 ? Math.round((correct / attempted) * 100) : 0,
      };
    });
  }, [questions, outcomes]);

  const studyHoursMinutes = useMemo(() => {
    const mins = Math.floor(profile.totalTimeSpentSec / 60);
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  }, [profile.totalTimeSpentSec]);

  const goalPct = Math.min(
    100,
    Math.round((todayQuestionsSolved / Math.max(1, profile.dailyGoal)) * 100)
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Header & Quick CTAs */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono-tabular uppercase tracking-wider text-[#22D3EE]">
            Civix Prelims Archive (1995–2025) · {isSignedIn ? 'Cloud Synced' : 'Local Session'}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F7FB] mt-1">
            Progress Hub
          </h1>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={onStartOfficialDaily}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold bg-gradient-to-r from-[#22D3EE] to-[#38BDF8] text-[#05070B] rounded-xl shadow-[0_0_24px_-6px_rgba(34,211,238,0.55)] hover:brightness-110 transition-all cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{todayDailyDone ? "Retake Today's Daily Quiz" : "Start Today's Daily Quiz"}</span>
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => onNavigate('bank')}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium bg-white/[0.04] border border-white/[0.11] text-[#F4F7FB] rounded-xl hover:bg-white/[0.08] transition-colors cursor-pointer"
          >
            <span>Browse PYQ Bank</span>
            <ArrowRight className="w-4 h-4 text-[#22D3EE]" />
          </motion.button>
        </div>
      </div>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="civix-glass-elevated rounded-2xl p-4 sm:p-5"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[#94A3B8]">
            <span>Accuracy</span>
            <TrendingUp className="w-3.5 h-3.5 text-[#22D3EE]" />
          </div>
          <div className="font-mono-tabular text-2xl font-bold text-[#F4F7FB] mt-1.5">
            {overallAccuracy}%
          </div>
          <div className="text-[11px] text-[#94A3B8] mt-1 font-mono-tabular">
            {profile.totalCorrect} / {profile.totalAttempted} correct
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, delay: 0.04 }}
          className="civix-glass rounded-2xl p-4 sm:p-5"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[#94A3B8]">
            <span>Coverage</span>
            <Target className="w-3.5 h-3.5 text-[#34D399]" />
          </div>
          <div className="font-mono-tabular text-2xl font-bold text-[#F4F7FB] mt-1.5">
            {uniqueSolvedCount}
            <span className="text-xs font-normal text-[#94A3B8]"> / {questions.length}</span>
          </div>
          <div className="text-[11px] text-[#94A3B8] mt-1 font-mono-tabular">
            {Math.round((uniqueSolvedCount / Math.max(1, questions.length)) * 100)}% explored
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, delay: 0.08 }}
          className="civix-glass rounded-2xl p-4 sm:p-5"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[#94A3B8]">
            <span>Streak</span>
            <Flame className="w-3.5 h-3.5 text-[#FBBF24]" />
          </div>
          <div className="font-mono-tabular text-2xl font-bold text-[#F4F7FB] mt-1.5">
            {profile.currentStreak} <span className="text-xs font-normal text-[#94A3B8]">days</span>
          </div>
          <div className="text-[11px] text-[#94A3B8] mt-1 font-mono-tabular">
            Best: {profile.longestStreak} days
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, delay: 0.12 }}
          className="civix-glass rounded-2xl p-4 sm:p-5"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[#94A3B8]">
            <span>Study Time</span>
            <Calendar className="w-3.5 h-3.5 text-[#A78BFA]" />
          </div>
          <div className="font-mono-tabular text-2xl font-bold text-[#F4F7FB] mt-1.5">
            {studyHoursMinutes}
          </div>
          <div className="text-[11px] text-[#94A3B8] mt-1 font-mono-tabular">
            {attempts.length} sessions logged
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, delay: 0.16 }}
          className="civix-glass rounded-2xl p-4 sm:p-5 col-span-2 lg:col-span-1 flex lg:block items-center justify-between"
        >
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-[#94A3B8]">
              <span>Saved Bookmarks</span>
              <Bookmark className="w-3.5 h-3.5 text-[#FBBF24]" />
            </div>
            <div className="font-mono-tabular text-2xl font-bold text-[#F4F7FB] mt-1">
              {bookmarkCount}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('bookmarks')}
            className="min-h-[44px] px-2 text-xs font-medium text-[#22D3EE] hover:text-[#67E8F9] cursor-pointer"
          >
            Open queue →
          </button>
        </motion.div>
      </section>

      {/* Daily Goal & Era Accuracy */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 civix-glass rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#F4F7FB]">
                Daily Practice Target ({dateKey})
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Next daily quiz refresh in{' '}
                <span className="font-mono-tabular font-semibold text-[#22D3EE]">
                  {formatCountdownHMS(msLeft)}
                </span>
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
              <span>Goal:</span>
              <select
                value={profile.dailyGoal}
                onChange={(e) => onUpdateDailyGoal(Number(e.target.value))}
                className="px-2.5 py-1.5 text-xs font-mono-tabular rounded-xl civix-input"
              >
                {[5, 10, 15, 20, 30, 50].map((g) => (
                  <option key={g} value={g}>
                    {g} Qs
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono-tabular">
              <span className="text-[#F4F7FB] font-medium">
                {todayQuestionsSolved} / {profile.dailyGoal} questions today
              </span>
              <span className="text-[#22D3EE] font-semibold">{goalPct}%</span>
            </div>
            <div className="h-2.5 w-full bg-white/[0.06] rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${goalPct}%` }}
                transition={{ duration: 0.5, ease: 'easeOut' }}
                className="h-full bg-gradient-to-r from-[#22D3EE] to-[#8B5CF6] rounded-full shadow-[0_0_12px_rgba(34,211,238,0.5)]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => onNavigate('daily')}
              className="min-h-[44px] px-4 text-xs font-medium bg-white/[0.04] border border-white/[0.1] rounded-xl text-[#F4F7FB] hover:bg-white/[0.08] cursor-pointer"
            >
              Customize Daily Quiz
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => onNavigate('mock')}
              className="min-h-[44px] px-4 text-xs font-medium bg-white/[0.04] border border-white/[0.1] rounded-xl text-[#F4F7FB] hover:bg-white/[0.08] cursor-pointer"
            >
              Take Timed Mock
            </motion.button>
            {incorrectCount > 0 && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={onPracticeIncorrect}
                className="min-h-[44px] px-4 text-xs font-medium bg-rose-500/15 border border-rose-400/40 rounded-xl text-rose-200 hover:bg-rose-500/25 cursor-pointer"
              >
                Re-practice {incorrectCount} Incorrect PYQs
              </motion.button>
            )}
          </div>
        </div>

        {/* Era-Wise Accuracy */}
        <div className="civix-glass rounded-2xl p-5 sm:p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#F4F7FB]">
            Era-Wise Accuracy
          </h2>
          <div className="space-y-3">
            {eraStats.map((era) => (
              <div key={era.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono-tabular font-medium text-[#F4F7FB]">
                    {era.label}
                  </span>
                  <span className="font-mono-tabular text-[#94A3B8]">
                    {era.attempted}/{era.total} ·{' '}
                    <span className="text-[#22D3EE] font-semibold">
                      {era.attempted > 0 ? `${era.accuracy}%` : '—'}
                    </span>
                  </span>
                </div>
                <div className="h-1.5 w-full bg-white/[0.06] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#34D399] to-[#22D3EE] rounded-full"
                    style={{ width: `${era.attempted > 0 ? era.accuracy : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Subject Mastery Breakdown */}
      <section className="civix-glass rounded-2xl overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-white/[0.08]">
          <h2 className="font-display text-lg font-bold text-[#F4F7FB]">
            Subject Mastery Breakdown
          </h2>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Track accuracy across every GS pillar and launch targeted drills.
          </p>
        </div>

        {/* Mobile Stacked List (zero horizontal scroll) */}
        <div className="divide-y divide-white/[0.06] sm:hidden">
          {SUBJECT_SLUGS.map((slug) => {
            const stat = profile.subjectStats[slug];
            const acc =
              stat.attempted > 0 ? Math.round((stat.correct / stat.attempted) * 100) : 0;
            return (
              <div key={slug} className="p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#F4F7FB] truncate">
                      {SUBJECT_LABELS[slug]}
                    </div>
                    <div className="text-xs font-mono-tabular text-[#94A3B8]">
                      {stat.correct}/{stat.attempted} solved · {subjectTotals[slug]} in bank
                    </div>
                  </div>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={() => onPracticeSubject(slug)}
                    className="min-h-[44px] px-3.5 text-xs font-semibold bg-[#22D3EE]/12 border border-[#22D3EE]/35 text-[#67E8F9] rounded-xl shrink-0 cursor-pointer"
                  >
                    Drill →
                  </motion.button>
                </div>
                <div className="flex items-center gap-2.5">
                  <div className="flex-1 h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#22D3EE] to-[#A78BFA] rounded-full"
                      style={{ width: `${stat.attempted > 0 ? acc : 0}%` }}
                    />
                  </div>
                  <span className="font-mono-tabular text-xs font-medium text-[#F4F7FB] w-9 text-right">
                    {stat.attempted > 0 ? `${acc}%` : '—'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Desktop Table */}
        <div className="hidden sm:block">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/[0.08] bg-white/[0.02] text-left text-xs text-[#94A3B8]">
                <th className="py-3 px-6 font-medium">Subject</th>
                <th className="py-3 px-4 font-medium text-right">Bank Size</th>
                <th className="py-3 px-4 font-medium text-right">Attempted</th>
                <th className="py-3 px-4 font-medium text-right">Correct</th>
                <th className="py-3 px-4 font-medium">Accuracy</th>
                <th className="py-3 px-6 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {SUBJECT_SLUGS.map((slug) => {
                const stat = profile.subjectStats[slug];
                const acc =
                  stat.attempted > 0 ? Math.round((stat.correct / stat.attempted) * 100) : 0;
                return (
                  <tr key={slug} className="hover:bg-white/[0.03] transition-colors">
                    <td className="py-3 px-6 font-medium text-[#F4F7FB]">
                      {SUBJECT_LABELS[slug]}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-[#94A3B8]">
                      {subjectTotals[slug]}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-[#F4F7FB]">
                      {stat.attempted}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-[#34D399]">
                      {stat.correct}
                    </td>
                    <td className="py-3 px-4 min-w-[160px]">
                      <div className="flex items-center gap-2.5">
                        <div className="flex-1 h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-[#22D3EE] to-[#8B5CF6] rounded-full"
                            style={{ width: `${stat.attempted > 0 ? acc : 0}%` }}
                          />
                        </div>
                        <span className="font-mono-tabular text-xs font-medium text-[#F4F7FB] w-9 text-right">
                          {stat.attempted > 0 ? `${acc}%` : '—'}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-6 text-right">
                      <button
                        type="button"
                        onClick={() => onPracticeSubject(slug)}
                        className="min-h-[44px] px-2 text-xs font-semibold text-[#22D3EE] hover:text-[#67E8F9] cursor-pointer"
                      >
                        Practice →
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Recent Quiz & Mock History */}
      <section className="civix-glass rounded-2xl overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#F4F7FB]">
              Recent Quiz &amp; Mock History
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Completed Civix sessions with score, accuracy, and duration.
            </p>
          </div>
          {attempts.length > 0 && (
            <button
              type="button"
              onClick={() => setResetOpen(true)}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 text-xs font-medium text-[#94A3B8] border border-white/[0.1] rounded-xl hover:text-[#FB7185] hover:border-rose-400/40 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Progress</span>
            </button>
          )}
        </div>

        {attempts.length === 0 ? (
          <div className="p-8 text-center space-y-4">
            <p className="text-sm text-[#94A3B8]">
              No completed sessions yet. Launch today&apos;s Daily Quiz to begin your Civix streak.
            </p>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={onStartOfficialDaily}
              className="min-h-[44px] px-5 py-2 text-sm font-semibold bg-[#22D3EE] text-[#05070B] rounded-xl cursor-pointer"
            >
              Start Daily Quiz
            </motion.button>
          </div>
        ) : (
          <>
            {/* Mobile Stacked History Rows */}
            <div className="divide-y divide-white/[0.06] sm:hidden">
              {attempts.slice(0, 20).map((att) => {
                const attempted = att.correctCount + att.incorrectCount;
                const acc =
                  attempted > 0 ? Math.round((att.correctCount / attempted) * 100) : 0;
                return (
                  <div key={att.id} className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#F4F7FB] truncate">
                        {att.title}
                      </div>
                      <div className="text-xs font-mono-tabular text-[#94A3B8] mt-0.5">
                        {att.dateKey} · {formatDurationMMSS(att.timeSpentSec)}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono-tabular text-sm font-semibold text-[#22D3EE]">
                        {acc}%
                      </div>
                      <div className="font-mono-tabular text-xs text-[#94A3B8]">
                        {att.score}/{att.maxScore}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden sm:block">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/[0.08] bg-white/[0.02] text-left text-xs text-[#94A3B8]">
                    <th className="py-3 px-6 font-medium">Date</th>
                    <th className="py-3 px-4 font-medium">Session</th>
                    <th className="py-3 px-4 font-medium">Mode</th>
                    <th className="py-3 px-4 font-medium text-right">Score</th>
                    <th className="py-3 px-4 font-medium text-right">Accuracy</th>
                    <th className="py-3 px-6 font-medium text-right">Duration</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {attempts.slice(0, 20).map((att) => {
                    const attempted = att.correctCount + att.incorrectCount;
                    const acc =
                      attempted > 0 ? Math.round((att.correctCount / attempted) * 100) : 0;
                    const modeLabel =
                      att.mode === 'daily'
                        ? 'Daily Quiz'
                        : att.mode === 'custom_daily'
                          ? 'Custom Daily'
                          : att.mode === 'mock'
                            ? 'Mock Test'
                            : 'PYQ Bank';
                    return (
                      <tr key={att.id} className="hover:bg-white/[0.03]">
                        <td className="py-3 px-6 font-mono-tabular text-xs text-[#94A3B8] whitespace-nowrap">
                          {att.dateKey}
                        </td>
                        <td className="py-3 px-4 font-medium text-[#F4F7FB]">{att.title}</td>
                        <td className="py-3 px-4 text-xs text-[#94A3B8] whitespace-nowrap">
                          {modeLabel}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular text-[#F4F7FB] whitespace-nowrap">
                          {att.score} / {att.maxScore}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-[#34D399]">
                          {acc}%
                        </td>
                        <td className="py-3 px-6 text-right font-mono-tabular text-[#94A3B8]">
                          {formatDurationMMSS(att.timeSpentSec)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Reset Confirmation Modal */}
      <AnimatePresence>
        {resetOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="civix-glass rounded-2xl max-w-md w-full p-6 space-y-4"
            >
              <h3 className="font-display text-lg font-bold text-[#F4F7FB]">
                Reset all progress &amp; history?
              </h3>
              <p className="text-sm text-[#94A3B8] leading-relaxed">
                This will clear your Civix streak, accuracy metrics, and quiz attempt history. Your saved bookmarks will be preserved.
              </p>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setResetOpen(false)}
                  className="min-h-[44px] px-4 text-sm font-medium border border-white/[0.12] rounded-xl text-[#F4F7FB] hover:bg-white/[0.06] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setResetOpen(false);
                    onResetProgress();
                  }}
                  className="min-h-[44px] px-4 text-sm font-semibold bg-rose-500 text-white rounded-xl hover:bg-rose-400 cursor-pointer"
                >
                  Reset Stats
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
