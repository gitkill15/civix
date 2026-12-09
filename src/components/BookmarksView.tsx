import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Check,
  CheckCircle2,
  Eye,
  Play,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { BookmarkItem, OptionKey, ParsedQuestion } from '../types/pyq';
import { SUBJECT_LABELS, SUBJECT_SLUGS } from '../utils/questionParser';

interface BookmarksViewProps {
  questionsById: Map<string, ParsedQuestion>;
  bookmarks: Record<string, BookmarkItem>;
  onToggleBookmark: (q: ParsedQuestion) => void;
  onSaveNote: (questionId: string, note: string) => void;
  onQuizBookmarks: (items: ParsedQuestion[]) => void;
  onBrowseBank: () => void;
  onBackToProgress: () => void;
}

const OPTION_KEYS: OptionKey[] = ['a', 'b', 'c', 'd'];

export function BookmarksView({
  questionsById,
  bookmarks,
  onToggleBookmark,
  onSaveNote,
  onQuizBookmarks,
  onBrowseBank,
  onBackToProgress,
}: BookmarksViewProps) {
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savedNoticeId, setSavedNoticeId] = useState<string | null>(null);
  const [inlineAnswers, setInlineAnswers] = useState<Record<string, OptionKey>>({});
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  const bookmarkedList = useMemo(() => {
    const items: Array<{ bookmark: BookmarkItem; question: ParsedQuestion }> = [];
    for (const bm of Object.values(bookmarks)) {
      const q = questionsById.get(bm.questionId);
      if (q) items.push({ bookmark: bm, question: q });
    }
    items.sort((a, b) => b.bookmark.createdAtMs - a.bookmark.createdAtMs);
    return items;
  }, [bookmarks, questionsById]);

  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    return bookmarkedList.filter(({ bookmark, question }) => {
      if (subjectFilter !== 'all' && question.subjectSlug !== subjectFilter) return false;
      if (s) {
        const hay =
          `${question.stem} ${question.topic} ${question.subject} ${bookmark.note}`.toLowerCase();
        if (!hay.includes(s)) return false;
      }
      return true;
    });
  }, [bookmarkedList, subjectFilter, search]);

  function handleSaveNote(questionId: string) {
    const draft = noteDrafts[questionId] ?? bookmarks[questionId]?.note ?? '';
    onSaveNote(questionId, draft);
    setSavedNoticeId(questionId);
    window.setTimeout(() => {
      setSavedNoticeId((curr) => (curr === questionId ? null : curr));
    }, 1800);
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={onBackToProgress}
            aria-label="Back to Progress"
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl bg-[#F5F2EB]/[0.05] border border-[#F5F2EB]/[0.1] text-[#F5F2EB] hover:bg-[#F5F2EB]/[0.09] cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </motion.button>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F2EB]">
              Bookmarked Questions
            </h1>
            <p className="text-xs font-mono-tabular text-[#DC4C4C]">
              {bookmarkedList.length} saved for revision
            </p>
          </div>
        </div>

        {filtered.length > 0 && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => onQuizBookmarks(filtered.map((item) => item.question))}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#B91C1C] text-white rounded-xl hover:bg-[#DC2626] shadow-[0_0_24px_-6px_rgba(185,28,28,0.48)] cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Quiz Bookmarked ({filtered.length})</span>
          </motion.button>
        )}
      </div>

      {bookmarkedList.length === 0 ? (
        <div className="civix-glass rounded-2xl p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#B91C1C]/15 border border-[#B91C1C]/40 flex items-center justify-center mx-auto">
            <Bookmark className="w-6 h-6 text-[#DC4C4C]" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-[#F5F2EB]">
              No saved questions yet
            </h2>
            <p className="text-sm text-[#A49F96] max-w-md mx-auto">
              Bookmark tricky questions during quizzes or from the PYQ Bank to attach revision notes.
            </p>
          </div>
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={onBrowseBank}
            className="min-h-[44px] px-5 py-2.5 text-sm font-semibold bg-[#B91C1C] text-white rounded-xl hover:bg-[#DC2626] cursor-pointer"
          >
            Explore PYQ Bank
          </motion.button>
        </div>
      ) : (
        <>
          <div className="civix-glass rounded-2xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-[#A49F96] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search saved questions or personal notes…"
                className="w-full pl-10 pr-3 py-2 rounded-xl civix-input civix-input-crimson placeholder:text-[#6D6961]"
              />
            </div>

            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="px-3 py-2 rounded-xl civix-input civix-input-crimson"
            >
              <option value="all">All Subjects</option>
              {SUBJECT_SLUGS.map((slug) => (
                <option key={slug} value={slug}>
                  {SUBJECT_LABELS[slug]}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-4">
            {filtered.map(({ bookmark, question }) => {
              const selected = inlineAnswers[question.id];
              const isRevealed = Boolean(revealedIds[question.id] || selected);
              const noteValue = noteDrafts[question.id] ?? bookmark.note;

              return (
                <article
                  key={question.id}
                  className="civix-glass rounded-2xl p-4 sm:p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="text-xs font-mono-tabular text-[#A49F96] leading-relaxed">
                      <span className="font-semibold text-[#DC4C4C]">{question.year}</span> · #
                      {question.questionNumber} · {question.subject} · {question.topic} ·{' '}
                      {question.difficulty} · ~{question.estimatedTimeSec}s
                    </div>

                    <div className="flex items-center gap-2">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.94 }}
                        onClick={() =>
                          setRevealedIds((prev) => ({
                            ...prev,
                            [question.id]: !prev[question.id],
                          }))
                        }
                        className="min-h-[44px] inline-flex items-center gap-1.5 px-3 text-xs font-medium bg-[#F5F2EB]/[0.05] border border-[#F5F2EB]/[0.1] rounded-xl text-[#A49F96] hover:text-[#F5F2EB] cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        {isRevealed ? 'Hide' : 'Key'}
                      </motion.button>

                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.94 }}
                        onClick={() => onToggleBookmark(question)}
                        className="min-h-[44px] inline-flex items-center gap-1.5 px-3 text-xs font-medium bg-[#B91C1C]/15 border border-[#B91C1C]/40 rounded-xl text-[#E57373] hover:bg-[#B91C1C]/25 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remove
                      </motion.button>
                    </div>
                  </div>

                  <div className="text-[17px] sm:text-[18.5px] leading-[1.68] font-medium text-[#F5F2EB] whitespace-pre-line">
                    {question.stem}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {OPTION_KEYS.map((key) => {
                      const isSelected = selected === key;
                      const isCorrectOpt = question.correctOptions.includes(key);

                      let optStyle =
                        'border-[#F5F2EB]/[0.1] bg-[#F5F2EB]/[0.025] hover:bg-[#F5F2EB]/[0.06] hover:border-[#B91C1C]/45 text-[#E6E2D8]';
                      if (isRevealed) {
                        if (isCorrectOpt) {
                          optStyle =
                            'border-emerald-400/55 bg-emerald-500/15 text-emerald-100 font-medium';
                        } else if (isSelected && !isCorrectOpt) {
                          optStyle = 'border-[#B91C1C]/65 bg-[#B91C1C]/18 text-[#F5D0D0]';
                        }
                      }

                      return (
                        <motion.button
                          key={key}
                          type="button"
                          whileTap={{ scale: 0.985 }}
                          onClick={() => {
                            setInlineAnswers((prev) => ({ ...prev, [question.id]: key }));
                            setRevealedIds((prev) => ({ ...prev, [question.id]: true }));
                          }}
                          className={`min-h-[52px] text-left p-4 rounded-xl border text-[15.5px] sm:text-[16.5px] leading-[1.5] flex items-start gap-3 transition-colors cursor-pointer ${optStyle}`}
                        >
                          <span className="font-mono-tabular text-[15px] sm:text-base font-bold uppercase shrink-0 mt-0.5 text-[#DC4C4C]">
                            ({key})
                          </span>
                          <span className="flex-1">{question.options[key]}</span>
                          {isRevealed && isCorrectOpt && (
                            <CheckCircle2 className="w-4 h-4 text-[#34D399] shrink-0 mt-1" />
                          )}
                          {isRevealed && isSelected && !isCorrectOpt && (
                            <XCircle className="w-4 h-4 text-[#DC4C4C] shrink-0 mt-1" />
                          )}
                        </motion.button>
                      );
                    })}
                  </div>

                  {/* Personal Revision Note */}
                  <div className="pt-3 border-t border-[#F5F2EB]/[0.08] space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-medium text-[#A49F96]">
                        Personal Revision Note ({noteValue.length}/500)
                      </label>
                      {savedNoticeId === question.id && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#34D399]">
                          <Check className="w-3.5 h-3.5" /> Saved
                        </span>
                      )}
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        maxLength={500}
                        value={noteValue}
                        onChange={(e) =>
                          setNoteDrafts((prev) => ({ ...prev, [question.id]: e.target.value }))
                        }
                        placeholder="Add key takeaway, elimination trick, or syllabus link…"
                        className="flex-1 px-3.5 py-2 rounded-xl civix-input civix-input-crimson placeholder:text-[#6D6961]"
                      />
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => handleSaveNote(question.id)}
                        className="min-h-[44px] px-4 text-xs font-semibold bg-[#B91C1C]/18 border border-[#B91C1C]/40 rounded-xl text-[#E57373] hover:bg-[#B91C1C]/28 shrink-0 cursor-pointer"
                      >
                        Save Note
                      </motion.button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
