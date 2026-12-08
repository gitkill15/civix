import { useEffect, useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Play, RefreshCw, SlidersHorizontal, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import type {
  DailyQuizConfig,
  OutcomesByQuestionId,
  ParsedQuestion,
  QuizAttemptRecord,
  SubjectSlug,
} from '../types/pyq';
import { SUBJECT_LABELS, SUBJECT_SLUGS } from '../utils/questionParser';
import {
  formatCountdownHMS,
  generateDailyQuizQuestions,
  getLocalDateKey,
  getMsUntilMidnight,
  isOfficialDailyDefaultConfig,
} from '../utils/quizEngine';

interface DailyQuizViewProps {
  questions: ParsedQuestion[];
  outcomes: OutcomesByQuestionId;
  attempts: QuizAttemptRecord[];
  onStartDaily: (
    selected: ParsedQuestion[],
    config: DailyQuizConfig,
    isOfficialDaily: boolean
  ) => void;
}

const DEFAULT_CONFIG: DailyQuizConfig = {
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

export function DailyQuizView({
  questions,
  outcomes,
  attempts,
  onStartDaily,
}: DailyQuizViewProps) {
  const [config, setConfig] = useState<DailyQuizConfig>(DEFAULT_CONFIG);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [msLeft, setMsLeft] = useState(() => getMsUntilMidnight());
  const [dateKey, setDateKey] = useState(() => getLocalDateKey());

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
    () => generateDailyQuizQuestions(questions, DEFAULT_CONFIG, dateKey, outcomes, 0),
    [questions, dateKey, outcomes]
  );

  const availableTopics = useMemo(() => {
    const set = new Set<string>();
    for (const q of questions) {
      if (config.subjectSlug === 'all' || q.subjectSlug === config.subjectSlug) {
        set.add(q.topic);
      }
    }
    return Array.from(set).sort();
  }, [questions, config.subjectSlug]);

  const matchingPoolCount = useMemo(() => {
    return questions.filter((q) => {
      if (q.answerStatus === 'dropped') return false;
      if (q.year < config.yearFrom || q.year > config.yearTo) return false;
      if (config.subjectSlug !== 'all' && q.subjectSlug !== config.subjectSlug) return false;
      if (config.topic !== 'all' && q.topic !== config.topic) return false;
      if (config.difficulty !== 'all' && q.difficulty !== config.difficulty) return false;
      if (config.timeBucket !== 'all' && q.timeBucket !== config.timeBucket) return false;
      if (config.onlyUnattempted && outcomes[q.id]) return false;
      return true;
    }).length;
  }, [questions, config, outcomes]);

  const customPreviewQuestions = useMemo(
    () => generateDailyQuizQuestions(questions, config, dateKey, outcomes, refreshNonce),
    [questions, config, dateKey, outcomes, refreshNonce]
  );

  const isDefault = isOfficialDailyDefaultConfig(config) && refreshNonce === 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono-tabular uppercase tracking-wider text-[#22D3EE]">
            Civix Daily Engine · {dateKey}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F7FB] mt-1">
            Daily Prelims Quiz
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Refreshes automatically at midnight, or customize your own topic &amp; difficulty sprint.
          </p>
        </div>

        <div className="civix-glass rounded-xl px-4 py-2.5 flex items-center gap-3 min-h-[44px]">
          <Calendar className="w-4 h-4 text-[#22D3EE]" />
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[#94A3B8]">
              Next Daily Refresh
            </div>
            <div className="font-mono-tabular text-sm font-semibold text-[#F4F7FB]">
              {formatCountdownHMS(msLeft)}
            </div>
          </div>
        </div>
      </div>

      {/* Today's Official Daily Quiz Banner */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="civix-glass-elevated rounded-2xl p-5 sm:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6"
      >
        <div className="space-y-2 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular text-[#67E8F9] font-medium">
            <span className="inline-flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              TODAY&apos;S FEATURED SET · {dateKey}
            </span>
            {todayOfficialAttempt && (
              <span className="inline-flex items-center gap-1 text-[#34D399]">
                · <CheckCircle2 className="w-3.5 h-3.5" /> Completed (
                {todayOfficialAttempt.correctCount}/{todayOfficialAttempt.totalQuestions})
              </span>
            )}
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#F4F7FB]">
            Civix Daily Challenge — 10 Balanced PYQs
          </h2>
          <p className="text-sm text-[#94A3B8] leading-relaxed">
            Seeded deterministically for {dateKey} across Polity, Economy, History, Geography,
            Environment, Science &amp; Tech, and Current Affairs (2013–2025).
          </p>
          <div className="text-xs font-mono-tabular text-[#94A3B8] pt-1">
            10 Questions · 12 Minutes · Instant Answer Reveal · +1 / 0 Scoring
          </div>
        </div>

        <div className="shrink-0">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => onStartDaily(officialDailyQuestions, DEFAULT_CONFIG, true)}
            disabled={officialDailyQuestions.length === 0}
            className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold bg-gradient-to-r from-[#22D3EE] to-[#38BDF8] text-[#05070B] rounded-xl shadow-[0_0_24px_-4px_rgba(34,211,238,0.55)] hover:brightness-110 transition-all cursor-pointer disabled:opacity-45"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>
              {todayOfficialAttempt ? "Retake Today's Daily Quiz" : "Start Today's Daily Quiz"}
            </span>
          </motion.button>
        </div>
      </motion.section>

      {/* Customize Daily Quiz Deck */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, delay: 0.05 }}
        className="civix-glass rounded-2xl p-5 sm:p-8 space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="w-5 h-5 text-[#A78BFA]" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#F4F7FB]">
                Customize Your Daily Quiz
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Tailor subject, topic, year span, difficulty, estimated solve pace, and timer.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono-tabular text-xs text-[#22D3EE]">
              {matchingPoolCount} matching PYQs
            </span>
            <button
              type="button"
              onClick={() => {
                setConfig(DEFAULT_CONFIG);
                setRefreshNonce((n) => n + 1);
              }}
              className="min-h-[44px] px-2 text-xs font-medium text-[#A78BFA] hover:text-[#C4B5FD] cursor-pointer"
            >
              Reset
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Questions Count
            </label>
            <select
              value={config.questionCount}
              onChange={(e) => {
                const count = Number(e.target.value);
                setConfig((prev) => ({
                  ...prev,
                  questionCount: count,
                  minutesLimit: Math.max(5, Math.round(count * 1.2)),
                }));
              }}
              className="w-full px-3 py-2 text-sm rounded-xl civix-input"
            >
              {[5, 10, 15, 20, 25, 30, 50].map((n) => (
                <option key={n} value={n}>
                  {n} Questions
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Subject</label>
            <select
              value={config.subjectSlug}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  subjectSlug: e.target.value as SubjectSlug | 'all',
                  topic: 'all',
                }))
              }
              className="w-full px-3 py-2 text-sm rounded-xl civix-input"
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
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Specific Topic
            </label>
            <select
              value={config.topic}
              onChange={(e) => setConfig((prev) => ({ ...prev, topic: e.target.value }))}
              className="w-full px-3 py-2 text-sm rounded-xl civix-input"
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
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Difficulty Level
            </label>
            <select
              value={config.difficulty}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  difficulty: e.target.value as DailyQuizConfig['difficulty'],
                }))
              }
              className="w-full px-3 py-2 text-sm rounded-xl civix-input"
            >
              <option value="all">All Difficulties</option>
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
              <option value="Hard">Hard</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">From Year</label>
            <select
              value={config.yearFrom}
              onChange={(e) => {
                const yf = Number(e.target.value);
                setConfig((prev) => ({
                  ...prev,
                  yearFrom: yf,
                  yearTo: Math.max(yf, prev.yearTo),
                }));
              }}
              className="w-full px-3 py-2 text-sm font-mono-tabular rounded-xl civix-input"
            >
              {Array.from({ length: 31 }, (_, i) => 1995 + i).map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">To Year</label>
            <select
              value={config.yearTo}
              onChange={(e) => {
                const yt = Number(e.target.value);
                setConfig((prev) => ({
                  ...prev,
                  yearTo: yt,
                  yearFrom: Math.min(yt, prev.yearFrom),
                }));
              }}
              className="w-full px-3 py-2 text-sm font-mono-tabular rounded-xl civix-input"
            >
              {Array.from({ length: 31 }, (_, i) => 2025 - i).map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Question Pace (Est. Time)
            </label>
            <select
              value={config.timeBucket}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  timeBucket: e.target.value as DailyQuizConfig['timeBucket'],
                }))
              }
              className="w-full px-3 py-2 text-sm rounded-xl civix-input"
            >
              <option value="all">Any Pace</option>
              <option value="quick">Quick (&lt;= 60s)</option>
              <option value="standard">Standard (60–90s)</option>
              <option value="deep">Deep Analysis (&gt; 90s)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Quiz Timer ({config.timed ? `${config.minutesLimit} min` : 'Untimed'})
            </label>
            <div className="flex items-center gap-2">
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => setConfig((prev) => ({ ...prev, timed: !prev.timed }))}
                className={`min-h-[44px] px-3.5 text-xs font-semibold rounded-xl border cursor-pointer ${
                  config.timed
                    ? 'bg-[#22D3EE]/15 border-[#22D3EE]/50 text-[#67E8F9]'
                    : 'bg-white/[0.04] border-white/[0.1] text-[#94A3B8]'
                }`}
              >
                {config.timed ? 'Timed' : 'Untimed'}
              </motion.button>
              {config.timed && (
                <input
                  type="number"
                  min={2}
                  max={180}
                  value={config.minutesLimit}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      minutesLimit: Math.min(180, Math.max(2, Number(e.target.value) || 10)),
                    }))
                  }
                  className="w-20 px-3 py-2 text-sm font-mono-tabular rounded-xl civix-input"
                />
              )}
            </div>
          </div>
        </div>

        {/* Toggles */}
        <div className="flex flex-wrap items-center gap-4 pt-1">
          <label className="inline-flex items-center gap-2.5 min-h-[44px] text-sm text-[#E2E8F0] cursor-pointer">
            <input
              type="checkbox"
              checked={config.instantFeedback}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, instantFeedback: e.target.checked }))
              }
              className="w-4 h-4 accent-[#22D3EE] rounded"
            />
            <span>Reveal answer immediately after each selection</span>
          </label>

          <label className="inline-flex items-center gap-2.5 min-h-[44px] text-sm text-[#E2E8F0] cursor-pointer">
            <input
              type="checkbox"
              checked={config.onlyUnattempted}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, onlyUnattempted: e.target.checked }))
              }
              className="w-4 h-4 accent-[#22D3EE] rounded"
            />
            <span>Unattempted questions only</span>
          </label>
        </div>

        <div className="pt-4 border-t border-white/[0.08] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => setRefreshNonce((n) => n + 1)}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-white/[0.04] border border-white/[0.11] text-[#F4F7FB] rounded-xl hover:bg-white/[0.08] transition-colors cursor-pointer"
          >
            <RefreshCw className="w-4 h-4 text-[#22D3EE]" />
            <span>Refresh Question Mix</span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => onStartDaily(customPreviewQuestions, config, isDefault)}
            disabled={customPreviewQuestions.length === 0}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold bg-gradient-to-r from-[#8B5CF6] to-[#22D3EE] text-[#05070B] rounded-xl shadow-[0_0_24px_-6px_rgba(139,92,246,0.5)] hover:brightness-110 transition-all cursor-pointer disabled:opacity-40"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Launch Custom Quiz ({customPreviewQuestions.length} Qs)</span>
          </motion.button>
        </div>
      </motion.section>
    </div>
  );
}
