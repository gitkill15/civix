import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Clock,
  Eraser,
  Flag,
  Grid2x2,
  HelpCircle,
  X,
  XCircle,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { ModalPortal } from './ModalPortal';
import type {
  ActiveQuizSession,
  BookmarkItem,
  OptionKey,
  ParsedQuestion,
  QuestionOutcome,
  QuizAttemptRecord,
} from '../types/pyq';
import { SUBJECT_LABELS } from '../utils/questionParser';
import { formatDurationMMSS } from '../utils/quizEngine';

interface QuizRunnerProps {
  session: ActiveQuizSession;
  bookmarks: Record<string, BookmarkItem>;
  onToggleBookmark: (q: ParsedQuestion) => void;
  onCompleteSession: (
    attempt: Omit<QuizAttemptRecord, 'id' | 'userId' | 'createdAtMs'>,
    results: Array<{ question: ParsedQuestion; outcome: QuestionOutcome }>
  ) => void;
  onExit: () => void;
}

const OPTION_KEYS: OptionKey[] = ['a', 'b', 'c', 'd'];

export function QuizRunner({
  session,
  bookmarks,
  onToggleBookmark,
  onCompleteSession,
  onExit,
}: QuizRunnerProps) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, OptionKey>>({});
  const [markedForReview, setMarkedForReview] = useState<Record<string, boolean>>({});
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [elapsedSec, setElapsedSec] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [confirmExitOpen, setConfirmExitOpen] = useState(false);
  const [paletteSheetOpen, setPaletteSheetOpen] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<
    'all' | 'incorrect' | 'unanswered' | 'correct' | 'bookmarked'
  >('all');

  const questions = session.questions;
  const currentQ = questions[currentIdx];

  useEffect(() => {
    if (submitted) return;
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + 1;
        if (session.timed && next >= session.durationSec) {
          return session.durationSec;
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [submitted, session.timed, session.durationSec]);

  useEffect(() => {
    if (!submitted && session.timed && elapsedSec >= session.durationSec) {
      finalizeSubmission(session.durationSec);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elapsedSec, submitted, session.timed, session.durationSec]);

  function isCorrectSelection(q: ParsedQuestion, selected?: OptionKey): boolean {
    if (!selected) return false;
    return q.correctOptions.includes(selected);
  }

  function finalizeSubmission(finalElapsedSec: number) {
    if (submitted) return;
    setSubmitted(true);
    setConfirmSubmitOpen(false);
    setPaletteSheetOpen(false);

    let correctCount = 0;
    let incorrectCount = 0;
    let unansweredCount = 0;
    const questionResults: Array<{ question: ParsedQuestion; outcome: QuestionOutcome }> = [];

    for (const q of questions) {
      const chosen = answers[q.id];
      if (!chosen) {
        unansweredCount += 1;
      } else if (q.answerStatus === 'dropped') {
        correctCount += 1;
        questionResults.push({ question: q, outcome: 'correct' });
      } else if (isCorrectSelection(q, chosen)) {
        correctCount += 1;
        questionResults.push({ question: q, outcome: 'correct' });
      } else {
        incorrectCount += 1;
        questionResults.push({ question: q, outcome: 'incorrect' });
      }
    }

    const posMark = session.negativeMarking ? 2 : 1;
    const negMark = session.negativeMarking ? 2 / 3 : 0;
    const rawScore = correctCount * posMark - incorrectCount * negMark;
    const maxScore = questions.length * posMark;

    const topics = Array.from(new Set(questions.map((q) => q.topic))).slice(0, 12);

    onCompleteSession(
      {
        mode: session.mode,
        title: session.title,
        dateKey: session.dateKey,
        score: Number(rawScore.toFixed(2)),
        maxScore: Number(maxScore.toFixed(2)),
        correctCount,
        incorrectCount,
        unansweredCount,
        totalQuestions: questions.length,
        timeSpentSec: Math.max(1, finalElapsedSec),
        negativeMarking: session.negativeMarking,
        topics,
      },
      questionResults
    );
  }

  function handleSelectOption(opt: OptionKey) {
    if (submitted) return;
    if (session.instantFeedback && revealedIds[currentQ.id]) return;

    setAnswers((prev) => ({ ...prev, [currentQ.id]: opt }));
    if (session.instantFeedback) {
      setRevealedIds((prev) => ({ ...prev, [currentQ.id]: true }));
    }
  }

  function handleClearResponse() {
    if (submitted) return;
    if (session.instantFeedback && revealedIds[currentQ.id]) return;
    setAnswers((prev) => {
      const next = { ...prev };
      delete next[currentQ.id];
      return next;
    });
  }

  const summary = useMemo(() => {
    let answered = 0;
    let review = 0;
    let correct = 0;
    let incorrect = 0;
    let unanswered = 0;

    for (const q of questions) {
      const sel = answers[q.id];
      if (markedForReview[q.id]) review += 1;
      if (!sel) {
        unanswered += 1;
      } else {
        answered += 1;
        if (q.answerStatus === 'dropped' || isCorrectSelection(q, sel)) {
          correct += 1;
        } else {
          incorrect += 1;
        }
      }
    }
    const pos = session.negativeMarking ? 2 : 1;
    const neg = session.negativeMarking ? 2 / 3 : 0;
    const score = Number((correct * pos - incorrect * neg).toFixed(2));
    const maxScore = Number((questions.length * pos).toFixed(2));
    const accuracy = answered > 0 ? Math.round((correct / answered) * 100) : 0;

    return { answered, review, correct, incorrect, unanswered, score, maxScore, accuracy };
  }, [questions, answers, markedForReview, session.negativeMarking]);

  const subjectBreakdown = useMemo(() => {
    const map: Record<string, { label: string; total: number; correct: number; incorrect: number }> =
      {};
    for (const q of questions) {
      if (!map[q.subjectSlug]) {
        map[q.subjectSlug] = {
          label: SUBJECT_LABELS[q.subjectSlug],
          total: 0,
          correct: 0,
          incorrect: 0,
        };
      }
      map[q.subjectSlug].total += 1;
      const sel = answers[q.id];
      if (sel) {
        if (q.answerStatus === 'dropped' || isCorrectSelection(q, sel)) {
          map[q.subjectSlug].correct += 1;
        } else {
          map[q.subjectSlug].incorrect += 1;
        }
      }
    }
    return Object.values(map);
  }, [questions, answers]);

  const filteredReviewQuestions = useMemo(() => {
    return questions.filter((q) => {
      const sel = answers[q.id];
      const isRight = sel && (q.answerStatus === 'dropped' || isCorrectSelection(q, sel));
      if (reviewFilter === 'correct') return Boolean(isRight);
      if (reviewFilter === 'incorrect') return Boolean(sel && !isRight);
      if (reviewFilter === 'unanswered') return !sel;
      if (reviewFilter === 'bookmarked') return Boolean(bookmarks[q.id]);
      return true;
    });
  }, [questions, answers, reviewFilter, bookmarks]);

  if (!currentQ) {
    return (
      <div className="max-w-3xl mx-auto py-12 px-4">
        <div className="civix-glass rounded-2xl p-8 text-center space-y-4">
          <p className="text-sm text-[#A49F96]">No questions matched this configuration.</p>
          <button
            type="button"
            onClick={onExit}
            className="min-h-[44px] px-5 py-2.5 text-sm font-semibold bg-[#2563EB] text-white rounded-xl hover:bg-[#1D4ED8] cursor-pointer"
          >
            Back to Civix
          </button>
        </div>
      </div>
    );
  }

  // --- POST-QUIZ SCORECARD & FULL REVIEW ---
  if (submitted) {
    return (
      <motion.div
        key="quiz-results"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-nav-safe space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-mono-tabular uppercase tracking-wider text-[#60A5FA]">
              Session Complete · {session.dateKey}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F2EB] mt-1">
              {session.title}
            </h1>
          </div>
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={onExit}
            className="min-h-[44px] px-5 py-2.5 text-sm font-semibold bg-[#2563EB] text-white rounded-xl hover:bg-[#1D4ED8] shadow-[0_0_24px_-6px_rgba(37,99,235,0.48)] cursor-pointer"
          >
            Return to Civix
          </motion.button>
        </div>

        {/* Scorecard Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="civix-glass-blue rounded-2xl p-4 sm:p-5">
            <div className="text-xs font-medium text-[#A49F96]">Final Score</div>
            <div className="font-mono-tabular text-2xl font-bold text-[#F5F2EB] mt-1">
              {summary.score}{' '}
              <span className="text-sm font-normal text-[#A49F96]">/ {summary.maxScore}</span>
            </div>
            <div className="text-[11px] text-[#A49F96] mt-1">
              {session.negativeMarking ? '+2 / -0.66 marking' : '+1 / 0 marking'}
            </div>
          </div>

          <div className="civix-glass rounded-2xl p-4 sm:p-5">
            <div className="text-xs font-medium text-[#A49F96]">Accuracy</div>
            <div className="font-mono-tabular text-2xl font-bold text-[#6EC8F5] mt-1">
              {summary.accuracy}%
            </div>
            <div className="text-[11px] text-[#A49F96] mt-1">
              {summary.answered}/{questions.length} attempted
            </div>
          </div>

          <div className="civix-glass rounded-2xl p-4 sm:p-5">
            <div className="text-xs font-medium text-[#A49F96]">Correct</div>
            <div className="font-mono-tabular text-2xl font-bold text-[#34D399] mt-1">
              {summary.correct}
            </div>
            <div className="text-[11px] text-[#34D399]/80 mt-1">Verified keys</div>
          </div>

          <div className="civix-glass rounded-2xl p-4 sm:p-5">
            <div className="text-xs font-medium text-[#A49F96]">Incorrect</div>
            <div className="font-mono-tabular text-2xl font-bold text-[#60A5FA] mt-1">
              {summary.incorrect}
            </div>
            <div className="text-[11px] text-[#A49F96] mt-1">{summary.unanswered} skipped</div>
          </div>

          <div className="civix-glass rounded-2xl p-4 sm:p-5 col-span-2 sm:col-span-1">
            <div className="text-xs font-medium text-[#A49F96]">Time Taken</div>
            <div className="font-mono-tabular text-2xl font-bold text-[#F5F2EB] mt-1">
              {formatDurationMMSS(elapsedSec)}
            </div>
            <div className="text-[11px] text-[#A49F96] mt-1 font-mono-tabular">
              ~{Math.round(elapsedSec / Math.max(1, questions.length))}s / question
            </div>
          </div>
        </div>

        {/* Subject Breakdown */}
        <div className="civix-glass rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-white/[0.08]">
            <h2 className="font-display text-base font-bold text-[#F5F2EB]">
              Subject Performance Breakdown
            </h2>
          </div>

          {/* Mobile Stacked Rows */}
          <div className="divide-y divide-white/[0.06] sm:hidden">
            {subjectBreakdown.map((row) => {
              const att = row.correct + row.incorrect;
              const acc = att > 0 ? Math.round((row.correct / att) * 100) : 0;
              return (
                <div key={row.label} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#F5F2EB] truncate">{row.label}</div>
                    <div className="text-xs font-mono-tabular text-[#A49F96] mt-0.5">
                      {row.correct}✓ · {row.incorrect}✗ · {row.total} total
                    </div>
                  </div>
                  <div className="font-mono-tabular text-sm font-semibold text-[#6EC8F5] shrink-0">
                    {att > 0 ? `${acc}%` : '—'}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden sm:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/[0.08] bg-white/[0.02] text-left text-xs text-[#A49F96]">
                  <th className="py-3 px-5 font-medium">Subject</th>
                  <th className="py-3 px-4 font-medium text-right">Questions</th>
                  <th className="py-3 px-4 font-medium text-right">Correct</th>
                  <th className="py-3 px-4 font-medium text-right">Incorrect</th>
                  <th className="py-3 px-5 font-medium text-right">Accuracy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {subjectBreakdown.map((row) => {
                  const att = row.correct + row.incorrect;
                  const acc = att > 0 ? Math.round((row.correct / att) * 100) : 0;
                  return (
                    <tr key={row.label} className="hover:bg-white/[0.03]">
                      <td className="py-3 px-5 font-medium text-[#F5F2EB]">{row.label}</td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-[#A49F96]">
                        {row.total}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-[#34D399]">
                        {row.correct}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-[#60A5FA]">
                        {row.incorrect}
                      </td>
                      <td className="py-3 px-5 text-right font-mono-tabular font-semibold text-[#6EC8F5]">
                        {att > 0 ? `${acc}%` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Review Questions */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-[#F5F2EB]">
              Answer Key &amp; Question Review
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'all', label: `All (${questions.length})` },
                  { id: 'incorrect', label: `Incorrect (${summary.incorrect})` },
                  { id: 'unanswered', label: `Skipped (${summary.unanswered})` },
                  { id: 'correct', label: `Correct (${summary.correct})` },
                  { id: 'bookmarked', label: 'Bookmarked' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setReviewFilter(tab.id)}
                  className={`min-h-[44px] px-3.5 py-2 text-xs font-medium rounded-xl border transition-all cursor-pointer ${
                    reviewFilter === tab.id
                      ? 'bg-[#2563EB]/20 text-[#93C5FD] border-[#2563EB]/55'
                      : 'bg-white/[0.03] text-[#A49F96] border-white/[0.08] hover:text-[#F5F2EB]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            {filteredReviewQuestions.map((q) => {
              const idxInQuiz = questions.findIndex((item) => item.id === q.id);
              const selected = answers[q.id];
              const isBookmarked = Boolean(bookmarks[q.id]);
              const isRight =
                selected && (q.answerStatus === 'dropped' || isCorrectSelection(q, selected));

              return (
                <article
                  key={q.id}
                  className="civix-glass rounded-2xl p-5 sm:p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="text-xs font-mono-tabular text-[#A49F96] leading-relaxed">
                      <span className="text-[#60A5FA] font-semibold">Q{idxInQuiz + 1}</span> ·{' '}
                      {q.year} (#{q.questionNumber}) · {q.subject} · {q.topic} · {q.difficulty} ·
                      ~{q.estimatedTimeSec}s
                    </div>

                    <div className="flex items-center gap-3">
                      {selected ? (
                        isRight ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#34D399]">
                            <CheckCircle2 className="w-4 h-4" />
                            Correct
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#60A5FA]">
                            <XCircle className="w-4 h-4" />
                            Incorrect
                          </span>
                        )
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#A49F96]">
                          <HelpCircle className="w-4 h-4" />
                          Skipped
                        </span>
                      )}

                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.94 }}
                        onClick={() => onToggleBookmark(q)}
                        className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 text-xs font-medium rounded-xl border transition-colors cursor-pointer ${
                          isBookmarked
                            ? 'bg-[#2563EB]/18 text-[#93C5FD] border-[#2563EB]/45'
                            : 'bg-white/[0.04] text-[#A49F96] border-white/[0.09] hover:text-[#F5F2EB]'
                        }`}
                      >
                        <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
                        {isBookmarked ? 'Saved' : 'Bookmark'}
                      </motion.button>
                    </div>
                  </div>

                  <div className="text-[17px] sm:text-[18.5px] leading-[1.68] font-medium text-[#F5F2EB] whitespace-pre-line">
                    {q.stem}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {OPTION_KEYS.map((key) => {
                      const isCorrectOpt = q.correctOptions.includes(key);
                      const isSelectedOpt = selected === key;

                      let style = 'border-white/[0.09] bg-white/[0.025] text-[#E6E2D8]';
                      if (isCorrectOpt) {
                        style =
                          'border-emerald-400/50 bg-emerald-500/15 text-emerald-200 font-medium';
                      } else if (isSelectedOpt && !isCorrectOpt) {
                        style = 'border-[#2563EB]/65 bg-[#2563EB]/18 text-[#F5F2EB]';
                      }

                      return (
                        <div
                          key={key}
                          className={`p-4 rounded-xl border text-[15.5px] sm:text-[16.5px] leading-[1.5] flex gap-3 ${style}`}
                        >
                          <span className="font-mono-tabular text-[15px] sm:text-base font-bold uppercase shrink-0 mt-0.5 text-[#60A5FA]">
                            ({key})
                          </span>
                          <span>{q.options[key]}</span>
                        </div>
                      );
                    })}
                  </div>

                  {q.answerNote && (
                    <div className="text-[13px] text-[#93C5FD] bg-[#2563EB]/12 border border-[#2563EB]/35 rounded-xl px-3.5 py-2.5">
                      {q.answerNote}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      </motion.div>
    );
  }

  // --- ACTIVE QUIZ WORKSPACE ---
  const remainingSec = session.timed ? Math.max(0, session.durationSec - elapsedSec) : elapsedSec;
  const selectedForCurrent = answers[currentQ.id];
  const isRevealedCurrent = Boolean(session.instantFeedback && revealedIds[currentQ.id]);
  const isBookmarkedCurrent = Boolean(bookmarks[currentQ.id]);
  const isMarkedCurrent = Boolean(markedForReview[currentQ.id]);

  const paletteContent = (
    <>
      <div className="grid grid-cols-5 sm:grid-cols-8 lg:grid-cols-5 gap-2 max-h-[300px] overflow-y-auto pr-1">
        {questions.map((q, idx) => {
          const isCurrent = idx === currentIdx;
          const isAnswered = Boolean(answers[q.id]);
          const isReview = Boolean(markedForReview[q.id]);
          const isBookmarked = Boolean(bookmarks[q.id]);
          const isRevealed = Boolean(session.instantFeedback && revealedIds[q.id]);
          const isCorrect =
            isRevealed &&
            (q.answerStatus === 'dropped' || isCorrectSelection(q, answers[q.id]));

          let cellStyle = 'bg-white/[0.03] border-white/[0.1] text-[#A49F96]';
          if (isRevealed) {
            cellStyle = isCorrect
              ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
              : 'bg-[#2563EB]/20 border-[#2563EB]/60 text-[#93C5FD]';
          } else if (isReview) {
            cellStyle = 'bg-[#6EC8F5]/15 border-[#6EC8F5]/50 text-[#6EC8F5]';
          } else if (isAnswered) {
            cellStyle = 'bg-[#2563EB]/20 border-[#2563EB]/55 text-[#93C5FD]';
          }

          return (
            <button
              key={q.id}
              type="button"
              onClick={() => {
                setCurrentIdx(idx);
                setPaletteSheetOpen(false);
              }}
              className={`relative min-h-[44px] rounded-xl border font-mono-tabular text-xs font-semibold transition-all cursor-pointer ${cellStyle} ${
                isCurrent ? 'ring-2 ring-[#2563EB] ring-offset-1 ring-offset-black' : ''
              }`}
            >
              {idx + 1}
              {isBookmarked && (
                <span
                  aria-label="Bookmarked"
                  className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[#60A5FA]"
                />
              )}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-[#F5F2EB]/[0.08] text-xs text-[#A49F96]">
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded bg-[#2563EB]/25 border border-[#2563EB]/60" />
          <span>Answered ({summary.answered})</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded bg-[#6EC8F5]/20 border border-[#6EC8F5]/60" />
          <span>Review ({summary.review})</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded bg-[#F5F2EB]/[0.04] border border-[#F5F2EB]/[0.15]" />
          <span>Skipped ({summary.unanswered})</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#60A5FA]" />
          <span>Bookmarked</span>
        </div>
      </div>
    </>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-6 pb-nav-safe lg:pb-8">
      {/* Top Session Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-[#F5F2EB]/[0.08]">
        <div className="flex items-center gap-3 min-w-0">
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={() => setConfirmExitOpen(true)}
            aria-label="Exit session"
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl bg-[#F5F2EB]/[0.05] border border-[#F5F2EB]/[0.1] text-[#A49F96] hover:text-[#F5F2EB] cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </motion.button>
          <div className="min-w-0">
            <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#60A5FA]">
              Question {currentIdx + 1} / {questions.length}
            </div>
            <h1 className="font-display text-base sm:text-xl font-bold text-[#F5F2EB] truncate">
              {session.title}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="flex items-center gap-2 min-h-[44px] px-3 civix-glass rounded-xl">
            <Clock
              className={`w-4 h-4 ${
                session.timed && remainingSec < 120 ? 'text-[#60A5FA]' : 'text-[#6EC8F5]'
              }`}
            />
            <span className="font-mono-tabular text-sm font-semibold text-[#F5F2EB]">
              {formatDurationMMSS(remainingSec)}
            </span>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => setConfirmSubmitOpen(true)}
            className="min-h-[44px] px-4 text-xs sm:text-sm font-semibold bg-[#2563EB] text-white rounded-xl hover:bg-[#1D4ED8] shadow-[0_0_20px_-6px_rgba(37,99,235,0.5)] cursor-pointer"
          >
            Submit
          </motion.button>
        </div>
      </div>

      {/* Main Two-Zone Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Zone: Question Card */}
        <div className="lg:col-span-8 civix-glass rounded-2xl p-4 sm:p-7 space-y-5">
          {/* Metadata + Flag/Bookmark Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#F5F2EB]/[0.08]">
            <div className="text-xs font-mono-tabular text-[#A49F96] leading-relaxed">
              <span className="text-[#60A5FA] font-semibold">{currentQ.year}</span> · #
              {currentQ.questionNumber} · {currentQ.subject} · {currentQ.topic} ·{' '}
              {currentQ.difficulty} · ~{currentQ.estimatedTimeSec}s
            </div>

            <div className="flex items-center gap-2">
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() =>
                  setMarkedForReview((prev) => ({ ...prev, [currentQ.id]: !prev[currentQ.id] }))
                }
                className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 text-xs font-medium rounded-xl border transition-colors cursor-pointer ${
                  isMarkedCurrent
                    ? 'bg-[#6EC8F5]/15 text-[#6EC8F5] border-[#6EC8F5]/45'
                    : 'bg-[#F5F2EB]/[0.04] text-[#A49F96] border-[#F5F2EB]/[0.09] hover:text-[#F5F2EB]'
                }`}
              >
                <Flag className="w-3.5 h-3.5" />
                <span>{isMarkedCurrent ? 'Marked' : 'Review'}</span>
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => onToggleBookmark(currentQ)}
                className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 text-xs font-medium rounded-xl border transition-colors cursor-pointer ${
                  isBookmarkedCurrent
                    ? 'bg-[#2563EB]/18 text-[#93C5FD] border-[#2563EB]/45'
                    : 'bg-[#F5F2EB]/[0.04] text-[#A49F96] border-[#F5F2EB]/[0.09] hover:text-[#F5F2EB]'
                }`}
              >
                <Bookmark className={`w-3.5 h-3.5 ${isBookmarkedCurrent ? 'fill-current' : ''}`} />
                <span>{isBookmarkedCurrent ? 'Saved' : 'Save'}</span>
              </motion.button>
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={currentQ.id}
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.16 }}
              className="space-y-5"
            >
              <div className="text-[17px] sm:text-[18.5px] leading-[1.68] font-medium text-[#F5F2EB] whitespace-pre-line">
                {currentQ.stem}
              </div>

              <div className="space-y-3">
                {OPTION_KEYS.map((key) => {
                  const isSelected = selectedForCurrent === key;
                  const isCorrectOpt = currentQ.correctOptions.includes(key);

                  let cardStyle =
                    'border-[#F5F2EB]/[0.1] bg-[#F5F2EB]/[0.025] hover:bg-[#F5F2EB]/[0.06] hover:border-[#2563EB]/45 text-[#E6E2D8]';
                  if (isRevealedCurrent) {
                    if (isCorrectOpt) {
                      cardStyle =
                        'border-emerald-400/60 bg-emerald-500/15 text-emerald-100 font-medium shadow-[0_0_18px_-6px_rgba(52,211,153,0.4)]';
                    } else if (isSelected && !isCorrectOpt) {
                      cardStyle = 'border-[#2563EB]/65 bg-[#2563EB]/18 text-[#F5F2EB]';
                    } else {
                      cardStyle = 'border-[#F5F2EB]/[0.06] bg-[#F5F2EB]/[0.015] text-[#6D6961]';
                    }
                  } else if (isSelected) {
                    cardStyle =
                      'border-[#2563EB]/80 bg-[#2563EB]/18 text-[#F5F2EB] font-medium shadow-[0_0_22px_-6px_rgba(37,99,235,0.48)]';
                  }

                  return (
                    <motion.button
                      key={key}
                      type="button"
                      whileTap={isRevealedCurrent ? undefined : { scale: 0.985 }}
                      onClick={() => handleSelectOption(key)}
                      disabled={isRevealedCurrent}
                      className={`w-full min-h-[54px] text-left p-4 sm:p-4.5 rounded-xl border transition-colors flex items-start gap-3.5 cursor-pointer disabled:cursor-default ${cardStyle}`}
                    >
                      <span className="font-mono-tabular text-[15px] sm:text-base font-bold uppercase shrink-0 mt-0.5 text-[#60A5FA]">
                        ({key})
                      </span>
                      <span className="text-[15.5px] sm:text-[16.5px] leading-[1.5] flex-1">
                        {currentQ.options[key]}
                      </span>
                      {isRevealedCurrent && isCorrectOpt && (
                        <CheckCircle2 className="w-4 h-4 text-[#34D399] shrink-0 mt-1" />
                      )}
                      {isRevealedCurrent && isSelected && !isCorrectOpt && (
                        <XCircle className="w-4 h-4 text-[#60A5FA] shrink-0 mt-1" />
                      )}
                    </motion.button>
                  );
                })}
              </div>

              {isRevealedCurrent && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-4 rounded-xl bg-white/[0.04] border border-white/[0.1] text-sm space-y-1.5"
                >
                  <div className="font-medium text-[#F5F2EB]">
                    Official Key:{' '}
                    <span className="font-mono-tabular uppercase text-[#34D399]">
                      {currentQ.correctOptions.length > 0
                        ? currentQ.correctOptions.map((c) => `(${c})`).join(', ')
                        : 'Dropped / None'}
                    </span>
                  </div>
                  {currentQ.answerNote && (
                    <p className="text-[13px] text-[#93C5FD]">{currentQ.answerNote}</p>
                  )}
                </motion.div>
              )}
            </motion.div>
          </AnimatePresence>

          {/* Desktop Footer Navigation */}
          <div className="hidden lg:flex pt-4 border-t border-white/[0.08] items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                disabled={currentIdx === 0}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 text-sm font-medium bg-white/[0.04] border border-white/[0.1] rounded-xl text-[#F5F2EB] hover:bg-white/[0.08] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
              >
                <ArrowLeft className="w-4 h-4" />
                Previous
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={handleClearResponse}
                disabled={!selectedForCurrent || isRevealedCurrent}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 text-sm font-medium bg-white/[0.03] border border-white/[0.09] rounded-xl text-[#A49F96] hover:text-[#F5F2EB] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
              >
                <Eraser className="w-4 h-4" />
                Clear
              </motion.button>
            </div>

            {currentIdx < questions.length - 1 ? (
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-5 text-sm font-semibold bg-[#2563EB] text-white rounded-xl hover:bg-[#1D4ED8] shadow-[0_0_20px_-6px_rgba(37,99,235,0.48)] cursor-pointer"
              >
                Next Question
                <ArrowRight className="w-4 h-4" />
              </motion.button>
            ) : (
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => setConfirmSubmitOpen(true)}
                className="min-h-[44px] px-5 text-sm font-semibold bg-emerald-400 text-black rounded-xl hover:bg-emerald-300 cursor-pointer"
              >
                Finish &amp; Score
              </motion.button>
            )}
          </div>
        </div>

        {/* Desktop Right Palette */}
        <aside className="hidden lg:block lg:col-span-4 civix-glass rounded-2xl p-5 space-y-5 sticky top-24">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#F5F2EB]">
              Question Palette
            </h2>
            <span className="font-mono-tabular text-xs text-[#60A5FA]">
              {summary.answered}/{questions.length} answered
            </span>
          </div>
          {paletteContent}
        </aside>
      </div>

      {/* Mobile Sticky Thumb Navigation Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-30 lg:hidden bg-black/92 backdrop-blur-2xl border-t border-[#F5F2EB]/[0.1] pb-safe">
        <div className="max-w-lg mx-auto px-3 py-2.5 flex items-center justify-between gap-2">
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
            disabled={currentIdx === 0}
            aria-label="Previous question"
            className="min-h-[44px] min-w-[44px] px-3 inline-flex items-center justify-center gap-1 text-xs font-medium bg-[#F5F2EB]/[0.05] border border-[#F5F2EB]/[0.1] rounded-xl text-[#F5F2EB] disabled:opacity-35 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Prev</span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={handleClearResponse}
            disabled={!selectedForCurrent || isRevealedCurrent}
            aria-label="Clear selection"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-[#F5F2EB]/[0.04] border border-[#F5F2EB]/[0.09] text-[#A49F96] disabled:opacity-30 cursor-pointer"
          >
            <Eraser className="w-4 h-4" />
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={() => setPaletteSheetOpen(true)}
            className="min-h-[44px] px-3 inline-flex items-center gap-1.5 text-xs font-mono-tabular font-medium bg-[#F5F2EB]/[0.05] border border-[#F5F2EB]/[0.12] rounded-xl text-[#F5F2EB] cursor-pointer"
          >
            <Grid2x2 className="w-4 h-4 text-[#60A5FA]" />
            <span>
              {currentIdx + 1}/{questions.length}
            </span>
          </motion.button>

          {currentIdx < questions.length - 1 ? (
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
              className="min-h-[44px] flex-1 max-w-[140px] inline-flex items-center justify-center gap-1.5 px-4 text-xs font-semibold bg-[#2563EB] text-white rounded-xl hover:bg-[#1D4ED8] shadow-[0_0_16px_-4px_rgba(37,99,235,0.48)] cursor-pointer"
            >
              <span>Next</span>
              <ArrowRight className="w-4 h-4" />
            </motion.button>
          ) : (
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={() => setConfirmSubmitOpen(true)}
              className="min-h-[44px] flex-1 max-w-[140px] inline-flex items-center justify-center px-4 text-xs font-semibold bg-emerald-400 text-black rounded-xl cursor-pointer"
            >
              Finish
            </motion.button>
          )}
        </div>
      </div>

      {/* Mobile Palette Bottom Sheet */}
      <ModalPortal isOpen={paletteSheetOpen}>
        <AnimatePresence>
          {paletteSheetOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPaletteSheetOpen(false)}
              className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-end lg:hidden pt-safe"
            >
              <motion.div
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ type: 'spring', stiffness: 380, damping: 36 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full bg-[#0B0C10] border-t border-[#F5F2EB]/[0.14] rounded-t-3xl p-5 pb-sheet-safe max-h-[82dvh] overflow-y-auto overscroll-contain space-y-4"
              >
                <div className="w-10 h-1 bg-white/20 rounded-full mx-auto" />
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-bold text-[#F5F2EB]">
                    Question Navigator
                  </h2>
                  <button
                    type="button"
                    onClick={() => setPaletteSheetOpen(false)}
                    aria-label="Close navigator"
                    className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-[#A49F96] hover:text-[#F5F2EB] cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                {paletteContent}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </ModalPortal>

      {/* Submit Confirmation Modal */}
      <ModalPortal isOpen={confirmSubmitOpen}>
        <AnimatePresence>
          {confirmSubmitOpen && (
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
                className="civix-glass-blue rounded-2xl max-w-md w-full p-6 space-y-4"
              >
                <h3 className="font-display text-lg font-bold text-[#F5F2EB]">
                  Submit this quiz session?
                </h3>
                <p className="text-sm text-[#A49F96] leading-relaxed">
                  You have answered{' '}
                  <span className="font-mono-tabular font-semibold text-[#60A5FA]">
                    {summary.answered} of {questions.length}
                  </span>{' '}
                  questions ({summary.unanswered} unanswered, {summary.review} marked for review).
                </p>
                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setConfirmSubmitOpen(false)}
                    className="min-h-[44px] px-4 text-sm font-medium border border-[#F5F2EB]/[0.14] rounded-xl text-[#F5F2EB] hover:bg-[#F5F2EB]/[0.06] cursor-pointer"
                  >
                    Keep Solving
                  </button>
                  <button
                    type="button"
                    onClick={() => finalizeSubmission(elapsedSec)}
                    className="min-h-[44px] px-4 text-sm font-semibold bg-[#2563EB] text-white rounded-xl hover:bg-[#1D4ED8] cursor-pointer"
                  >
                    Confirm &amp; Score
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </ModalPortal>

      {/* Exit Confirmation Modal */}
      <ModalPortal isOpen={confirmExitOpen}>
        <AnimatePresence>
          {confirmExitOpen && (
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
                  Leave active session?
                </h3>
                <p className="text-sm text-[#A49F96] leading-relaxed">
                  Progress from this unfinished attempt will not be recorded to your Civix calendar until submitted.
                </p>
                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setConfirmExitOpen(false)}
                    className="min-h-[44px] px-4 text-sm font-medium border border-[#F5F2EB]/[0.14] rounded-xl text-[#F5F2EB] hover:bg-[#F5F2EB]/[0.06] cursor-pointer"
                  >
                    Resume Quiz
                  </button>
                  <button
                    type="button"
                    onClick={onExit}
                    className="min-h-[44px] px-4 text-sm font-semibold bg-[#2563EB] text-white rounded-xl hover:bg-[#1D4ED8] cursor-pointer"
                  >
                    Discard &amp; Exit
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
