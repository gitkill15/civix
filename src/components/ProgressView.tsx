import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Layers,
  Play,
  RotateCcw,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ModalPortal } from './ModalPortal';
import type {
  AppView,
  OutcomesByQuestionId,
  ParsedQuestion,
  QuizAttemptRecord,
  SubjectSlug,
  UserProfileDoc,
} from '../types/pyq';
import { SUBJECT_LABELS, SUBJECT_SLUGS } from '../utils/questionParser';
import { formatDurationMMSS, getLocalDateKey } from '../utils/quizEngine';

interface ProgressViewProps {
  questions: ParsedQuestion[];
  profile: UserProfileDoc;
  attempts: QuizAttemptRecord[];
  outcomes: OutcomesByQuestionId;
  bookmarkCount: number;
  onNavigate: (view: AppView) => void;
  onStartOfficialDaily: () => void;
  onPracticeSubject: (slug: SubjectSlug) => void;
  onPracticeIncorrect: () => void;
  onResetProgress: () => void;
}

function useAnimatedNumber(target: number, durationMs = 650): number {
  const prefersReduced = useReducedMotion();
  const [display, setDisplay] = useState(() => (prefersReduced ? target : 0));

  useEffect(() => {
    if (prefersReduced) {
      setDisplay(target);
      return;
    }
    let rafId = 0;
    const startVal = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(startVal + (target - startVal) * eased));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [target, durationMs, prefersReduced]);

  return display;
}

interface StatRingProps {
  percent: number;
  color: string;
  size?: number;
  strokeWidth?: number;
}

function AnimatedProgressRing({
  percent,
  color,
  size = 44,
  strokeWidth = 3.5,
}: StatRingProps) {
  const prefersReduced = useReducedMotion();
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const targetOffset = circumference * (1 - clamped / 100);

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90 shrink-0">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="rgba(237,234,228,0.09)"
        strokeWidth={strokeWidth}
      />
      <motion.circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={circumference}
        initial={{ strokeDashoffset: prefersReduced ? targetOffset : circumference }}
        animate={{ strokeDashoffset: targetOffset }}
        transition={
          prefersReduced
            ? { duration: 0 }
            : { duration: 0.85, ease: [0.22, 1, 0.36, 1] }
        }
      />
    </svg>
  );
}

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function formatDateKey(year: number, monthZeroIdx: number, day: number): string {
  const m = String(monthZeroIdx + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

function formatReadableDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  return `${MONTH_NAMES[m - 1]} ${d}, ${y}`;
}

function getQuizModeLabel(mode: QuizAttemptRecord['mode']): string {
  switch (mode) {
    case 'daily':
      return 'Daily Quiz';
    case 'custom_daily':
      return 'Custom Daily';
    case 'mock':
      return 'Full Mock';
    case 'bank':
      return 'PYQ Practice';
    default:
      return 'Quiz Session';
  }
}

export function ProgressView({
  questions,
  profile,
  attempts,
  outcomes,
  bookmarkCount,
  onNavigate,
  onStartOfficialDaily,
  onPracticeSubject,
  onPracticeIncorrect,
  onResetProgress,
}: ProgressViewProps) {
  const prefersReduced = useReducedMotion();
  const todayKey = getLocalDateKey();
  const now = new Date();

  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth()); // 0-indexed
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [resetOpen, setResetOpen] = useState(false);

  const accuracyPct =
    profile.totalAttempted > 0
      ? Math.round((profile.totalCorrect / profile.totalAttempted) * 100)
      : 0;
  const totalMinutes = Math.floor(profile.totalTimeSpentSec / 60);

  const animatedQuizzes = useAnimatedNumber(attempts.length);
  const animatedAccuracy = useAnimatedNumber(accuracyPct);
  const animatedStreak = useAnimatedNumber(profile.currentStreak);
  const animatedMinutes = useAnimatedNumber(totalMinutes);

  const formattedTimeSpent = useMemo(() => {
    const h = Math.floor(animatedMinutes / 60);
    const m = animatedMinutes % 60;
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  }, [animatedMinutes]);

  // Group attempts by dateKey for calendar markers and day bottom sheet
  const attemptsByDate = useMemo(() => {
    const map = new Map<string, QuizAttemptRecord[]>();
    for (const att of attempts) {
      if (!att.dateKey) continue;
      const list = map.get(att.dateKey);
      if (list) list.push(att);
      else map.set(att.dateKey, [att]);
    }
    return map;
  }, [attempts]);

  // Calendar grid for calYear / calMonth
  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(calYear, calMonth, 1).getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const cells: Array<{ day: number | null; dateKey: string | null }> = [];
    for (let i = 0; i < firstWeekday; i++) {
      cells.push({ day: null, dateKey: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ day: d, dateKey: formatDateKey(calYear, calMonth, d) });
    }
    return cells;
  }, [calYear, calMonth]);

  const activeDaysInMonth = useMemo(() => {
    let count = 0;
    for (const cell of calendarCells) {
      if (cell.dateKey && (attemptsByDate.get(cell.dateKey)?.length || 0) > 0) {
        count += 1;
      }
    }
    return count;
  }, [calendarCells, attemptsByDate]);

  const incorrectCount = useMemo(
    () => Object.values(outcomes).filter((v) => v === 'incorrect').length,
    [outcomes]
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

  function prevMonth() {
    if (calMonth === 0) {
      setCalYear((y) => y - 1);
      setCalMonth(11);
    } else {
      setCalMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (calMonth === 11) {
      setCalYear((y) => y + 1);
      setCalMonth(0);
    } else {
      setCalMonth((m) => m + 1);
    }
  }

  const selectedDayAttempts = selectedDateKey ? attemptsByDate.get(selectedDateKey) || [] : [];

  const quizGoalRingPct = Math.min(100, Math.round((attempts.length / 30) * 100));
  const streakRingPct = Math.min(
    100,
    Math.round((profile.currentStreak / Math.max(7, profile.longestStreak || 7)) * 100)
  );
  const timeRingPct = Math.min(100, Math.round((totalMinutes / 300) * 100));

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 pb-6 space-y-6">
      {/* Section Heading */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F2EB] tracking-tight">
            Your Progress
          </h1>
          <p className="text-xs sm:text-sm text-[#A49F96] mt-1 font-mono-tabular">
            {Object.keys(outcomes).length.toLocaleString()} of {questions.length.toLocaleString()} PYQs explored
          </p>
        </div>

        {incorrectCount > 0 && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={onPracticeIncorrect}
            className="min-h-[44px] px-4 text-xs font-semibold bg-[#2563EB]/15 border border-[#2563EB]/40 text-[#93C5FD] rounded-xl hover:bg-[#2563EB]/25 transition-colors cursor-pointer"
          >
            Revise {incorrectCount} Incorrect
          </motion.button>
        )}
      </div>

      {/* 4 Animated Stats with Count-Ups & Rings */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="civix-glass rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <div className="text-xs font-medium text-[#A49F96]">Quizzes Taken</div>
            <div className="font-mono-tabular text-2xl sm:text-3xl font-bold text-[#F5F2EB] mt-1">
              {animatedQuizzes}
            </div>
          </div>
          <AnimatedProgressRing percent={quizGoalRingPct} color="#2563EB" />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.05 }}
          className="civix-glass rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <div className="text-xs font-medium text-[#A49F96]">Accuracy</div>
            <div className="font-mono-tabular text-2xl sm:text-3xl font-bold text-[#6EC8F5] mt-1">
              {animatedAccuracy}%
            </div>
          </div>
          <AnimatedProgressRing percent={accuracyPct} color="#6EC8F5" />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.1 }}
          className="civix-glass rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <div className="text-xs font-medium text-[#A49F96]">Streak</div>
            <div className="font-mono-tabular text-2xl sm:text-3xl font-bold text-[#F5F2EB] mt-1">
              {animatedStreak}
              <span className="text-xs font-normal text-[#A49F96] ml-1">d</span>
            </div>
          </div>
          <AnimatedProgressRing percent={streakRingPct} color="#34D399" />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.15 }}
          className="civix-glass rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <div className="text-xs font-medium text-[#A49F96]">Time Spent</div>
            <div className="font-mono-tabular text-2xl sm:text-3xl font-bold text-[#F5F2EB] mt-1">
              {formattedTimeSpent}
            </div>
          </div>
          <AnimatedProgressRing percent={timeRingPct} color="#2563EB" />
        </motion.div>
      </section>

      {/* Interactive Monthly Activity Calendar */}
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.12 }}
        className="civix-glass rounded-3xl p-5 sm:p-6 space-y-5"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CalendarIcon className="w-5 h-5 text-[#60A5FA]" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#F5F2EB]">
                {MONTH_NAMES[calMonth]} {calYear}
              </h2>
              <p className="text-xs text-[#A49F96] font-mono-tabular">
                {activeDaysInMonth} active {activeDaysInMonth === 1 ? 'day' : 'days'} · Tap any date for details
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={prevMonth}
              aria-label="Previous month"
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl bg-[#F5F2EB]/[0.05] border border-[#F5F2EB]/[0.1] text-[#F5F2EB] hover:bg-[#F5F2EB]/[0.09] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={nextMonth}
              aria-label="Next month"
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl bg-[#F5F2EB]/[0.05] border border-[#F5F2EB]/[0.1] text-[#F5F2EB] hover:bg-[#F5F2EB]/[0.09] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </motion.button>
          </div>
        </div>

        {/* Weekday Headers */}
        <div className="grid grid-cols-7 gap-1.5 text-center">
          {WEEKDAYS.map((day, i) => (
            <div
              key={`${day}-${i}`}
              className="text-[11px] font-mono-tabular font-medium text-[#6D6961] py-1"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Calendar Grid */}
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {calendarCells.map((cell, idx) => {
            if (!cell.day || !cell.dateKey) {
              return <div key={`empty-${idx}`} className="min-h-[44px]" />;
            }

            const dayAttempts = attemptsByDate.get(cell.dateKey) || [];
            const hasActivity = dayAttempts.length > 0;
            const isToday = cell.dateKey === todayKey;
            const isSelected = cell.dateKey === selectedDateKey;

            return (
              <motion.button
                key={cell.dateKey}
                type="button"
                initial={prefersReduced ? false : { opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={
                  prefersReduced
                    ? { duration: 0 }
                    : { duration: 0.2, delay: Math.min(0.35, idx * 0.008) }
                }
                whileTap={{ scale: 0.92 }}
                onClick={() => setSelectedDateKey(cell.dateKey)}
                aria-label={`${formatReadableDateKey(cell.dateKey)} (${dayAttempts.length} sessions)`}
                className={`relative min-h-[46px] sm:min-h-[52px] rounded-xl flex flex-col items-center justify-center font-mono-tabular text-xs sm:text-sm transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#2563EB] text-white font-bold shadow-[0_0_20px_-4px_rgba(37,99,235,0.6)]'
                    : hasActivity
                      ? 'bg-[#2563EB]/18 border border-[#2563EB]/42 text-[#F5F2EB] font-semibold hover:bg-[#2563EB]/28'
                      : isToday
                        ? 'bg-[#6EC8F5]/10 border border-[#6EC8F5]/45 text-[#F5F2EB] font-medium'
                        : 'bg-[#F5F2EB]/[0.025] border border-[#F5F2EB]/[0.06] text-[#A49F96] hover:bg-[#F5F2EB]/[0.06] hover:text-[#F5F2EB]'
                }`}
              >
                <span>{cell.day}</span>
                {hasActivity && (
                  <span
                    className={`mt-1 w-1.5 h-1.5 rounded-full ${
                      isSelected ? 'bg-white' : 'bg-[#60A5FA]'
                    }`}
                  />
                )}
              </motion.button>
            );
          })}
        </div>
      </motion.section>

      {/* Vault & Question Bank Access Rows */}
      <section className="civix-glass rounded-3xl divide-y divide-[#F5F2EB]/[0.08] overflow-hidden">
        <motion.button
          type="button"
          whileTap={{ scale: 0.99 }}
          onClick={() => onNavigate('bank')}
          className="w-full min-h-[64px] px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-[#F5F2EB]/[0.03] transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#6EC8F5]/12 border border-[#6EC8F5]/30 flex items-center justify-center text-[#6EC8F5] shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-display text-base font-semibold text-[#F5F2EB]">
                PYQ Bank
              </div>
              <div className="text-xs text-[#A49F96] truncate">
                {questions.length.toLocaleString()} questions · Filter by year, subject, topic, difficulty &amp; time
              </div>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-[#A49F96] shrink-0" />
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.99 }}
          onClick={() => onNavigate('bookmarks')}
          className="w-full min-h-[64px] px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-[#F5F2EB]/[0.03] transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#2563EB]/15 border border-[#2563EB]/35 flex items-center justify-center text-[#60A5FA] shrink-0">
              <Bookmark className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-display text-base font-semibold text-[#F5F2EB]">
                Bookmarked Questions
              </div>
              <div className="text-xs text-[#A49F96] font-mono-tabular truncate">
                {bookmarkCount} saved · Review personal notes &amp; quiz
              </div>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-[#A49F96] shrink-0" />
        </motion.button>
      </section>

      {/* Subject Mastery */}
      <section className="civix-glass rounded-3xl overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-[#F5F2EB]/[0.08] flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#F5F2EB]">
              Subject Mastery
            </h2>
            <p className="text-xs text-[#A49F96]">
              Accuracy across GS Prelims subjects
            </p>
          </div>
          {attempts.length > 0 && (
            <button
              type="button"
              onClick={() => setResetOpen(true)}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3 text-xs font-medium text-[#A49F96] hover:text-[#60A5FA] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>

        <div className="divide-y divide-[#F5F2EB]/[0.06]">
          {SUBJECT_SLUGS.map((slug) => {
            const stat = profile.subjectStats[slug];
            const acc =
              stat.attempted > 0 ? Math.round((stat.correct / stat.attempted) * 100) : 0;
            return (
              <div
                key={slug}
                className="px-5 sm:px-6 py-3.5 flex items-center justify-between gap-4"
              >
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[#F5F2EB] truncate">
                      {SUBJECT_LABELS[slug]}
                    </span>
                    <span className="font-mono-tabular text-xs text-[#A49F96] shrink-0">
                      {stat.attempted > 0 ? `${acc}% · ${stat.correct}/${stat.attempted}` : `${subjectTotals[slug]} Qs`}
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-[#F5F2EB]/[0.06] rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${stat.attempted > 0 ? acc : 0}%` }}
                      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                      className="h-full bg-gradient-to-r from-[#2563EB] to-[#6EC8F5] rounded-full"
                    />
                  </div>
                </div>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() => onPracticeSubject(slug)}
                  className="min-h-[44px] px-3.5 text-xs font-semibold bg-[#F5F2EB]/[0.05] border border-[#F5F2EB]/[0.11] text-[#F5F2EB] rounded-xl hover:border-[#2563EB]/50 shrink-0 cursor-pointer"
                >
                  Drill
                </motion.button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Date Activity Bottom Sheet */}
      <ModalPortal isOpen={Boolean(selectedDateKey)}>
        <AnimatePresence>
          {selectedDateKey && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setSelectedDateKey(null)}
              className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center pt-safe sm:p-4"
            >
              <motion.div
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ type: 'spring', stiffness: 360, damping: 34 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full sm:max-w-lg bg-[#0B0C10] border-t sm:border border-[#F5F2EB]/[0.14] rounded-t-3xl sm:rounded-3xl max-h-[82dvh] flex flex-col overflow-hidden shadow-[0_-18px_50px_rgba(0,0,0,0.85)]"
              >
                <div className="pt-3 pb-3 px-5 border-b border-[#F5F2EB]/[0.08] shrink-0">
                  <div className="w-10 h-1 bg-[#F5F2EB]/20 rounded-full mx-auto mb-3 sm:hidden" />
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-mono-tabular uppercase tracking-wider text-[#60A5FA]">
                        Activity Log
                      </div>
                      <h3 className="font-display text-lg font-bold text-[#F5F2EB]">
                        {formatReadableDateKey(selectedDateKey)}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedDateKey(null)}
                      aria-label="Close activity sheet"
                      className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-[#A49F96] hover:text-[#F5F2EB] cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                <div className="p-5 pb-sheet-safe flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-3">
                {selectedDayAttempts.length === 0 ? (
                  <div className="py-8 text-center space-y-4">
                    <div className="w-12 h-12 rounded-2xl bg-[#F5F2EB]/[0.05] border border-[#F5F2EB]/[0.1] flex items-center justify-center mx-auto text-[#A49F96]">
                      <CalendarIcon className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <div className="font-display text-base font-semibold text-[#F5F2EB]">
                        No activity on this day
                      </div>
                      <p className="text-xs text-[#A49F96] max-w-xs mx-auto leading-relaxed">
                        Complete a Daily Quiz or Full Mock to light up your calendar and track topics covered.
                      </p>
                    </div>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => {
                        setSelectedDateKey(null);
                        onStartOfficialDaily();
                      }}
                      className="min-h-[46px] inline-flex items-center justify-center gap-2 px-5 text-sm font-semibold bg-[#2563EB] text-white rounded-xl hover:bg-[#1D4ED8] cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>Start Today&apos;s Daily Quiz</span>
                    </motion.button>
                  </div>
                ) : (
                  selectedDayAttempts.map((att) => {
                    const attempted = att.correctCount + att.incorrectCount;
                    const acc =
                      attempted > 0
                        ? Math.round((att.correctCount / attempted) * 100)
                        : 0;
                    const topicsText =
                      att.topics && att.topics.length > 0
                        ? att.topics.slice(0, 4).join(' · ') +
                          (att.topics.length > 4 ? ` +${att.topics.length - 4} more` : '')
                        : att.title;

                    return (
                      <div
                        key={att.id}
                        className="p-4 rounded-2xl bg-[#F5F2EB]/[0.035] border border-[#F5F2EB]/[0.09] space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-xs font-mono-tabular text-[#6EC8F5]">
                              {getQuizModeLabel(att.mode)}
                            </div>
                            <div className="font-display text-base font-semibold text-[#F5F2EB] truncate mt-0.5">
                              {att.title}
                            </div>
                          </div>
                          <div className="text-right shrink-0 font-mono-tabular">
                            <div className="text-sm font-bold text-[#60A5FA]">
                              {acc}%
                            </div>
                            <div className="text-xs text-[#A49F96]">
                              {att.score}/{att.maxScore}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono-tabular text-[#A49F96] pt-1 border-t border-[#F5F2EB]/[0.06]">
                          <span>Time: {formatDurationMMSS(att.timeSpentSec)}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {att.correctCount}/{att.totalQuestions} correct
                          </span>
                        </div>

                        <div className="text-xs text-[#A49F96] leading-relaxed">
                          <span className="text-[#F5F2EB]/80 font-medium">Topics: </span>
                          {topicsText}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </ModalPortal>

      {/* Reset Progress Confirmation Modal */}
      <ModalPortal isOpen={resetOpen}>
        <AnimatePresence>
          {resetOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            >
              <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                className="civix-glass rounded-2xl max-w-md w-full p-6 space-y-4"
              >
                <h3 className="font-display text-lg font-bold text-[#F5F2EB]">
                  Reset all progress &amp; history?
                </h3>
                <p className="text-sm text-[#A49F96] leading-relaxed">
                  This clears your Civix streak, calendar activity, accuracy stats, and quiz history. Bookmarks remain saved.
                </p>
                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setResetOpen(false)}
                    className="min-h-[44px] px-4 text-sm font-medium border border-[#F5F2EB]/[0.14] rounded-xl text-[#F5F2EB] hover:bg-[#F5F2EB]/[0.06] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setResetOpen(false);
                      onResetProgress();
                    }}
                    className="min-h-[44px] px-4 text-sm font-semibold bg-[#2563EB] text-white rounded-xl hover:bg-[#1D4ED8] cursor-pointer"
                  >
                    Reset Stats
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </ModalPortal>
    </div>
  );
}
