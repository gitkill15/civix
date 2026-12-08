import { useMemo, useState } from 'react';
import {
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
}

const OPTION_KEYS: OptionKey[] = ['a', 'b', 'c', 'd'];

export function BookmarksView({
  questionsById,
  bookmarks,
  onToggleBookmark,
  onSaveNote,
  onQuizBookmarks,
  onBrowseBank,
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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono-tabular uppercase tracking-wider text-[#FBBF24]">
            Civix Revision Vault · {bookmarkedList.length} Saved
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F7FB] mt-1">
            Bookmarked Questions
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Revisit high-yield PYQs, attach revision notes, and quiz your saved set.
          </p>
        </div>

        {filtered.length > 0 && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => onQuizBookmarks(filtered.map((item) => item.question))}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold bg-gradient-to-r from-[#22D3EE] to-[#38BDF8] text-[#05070B] rounded-xl shadow-[0_0_24px_-6px_rgba(34,211,238,0.5)] cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Quiz Bookmarked ({filtered.length})</span>
          </motion.button>
        )}
      </div>

      {bookmarkedList.length === 0 ? (
        <div className="civix-glass rounded-2xl p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-center mx-auto">
            <Bookmark className="w-6 h-6 text-[#FBBF24]" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-[#F4F7FB]">
              Your Civix revision vault is empty
            </h2>
            <p className="text-sm text-[#94A3B8] max-w-md mx-auto">
              Save tricky questions during Daily Quiz, Mock Tests, or while browsing the PYQ Bank to build your revision notebook.
            </p>
          </div>
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={onBrowseBank}
            className="min-h-[44px] px-5 py-2.5 text-sm font-semibold bg-[#22D3EE] text-[#05070B] rounded-xl cursor-pointer"
          >
            Explore PYQ Bank
          </motion.button>
        </div>
      ) : (
        <>
          <div className="civix-glass rounded-2xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search saved questions or personal notes…"
                className="w-full pl-10 pr-3 py-2 text-sm rounded-xl civix-input placeholder:text-[#64748B]"
              />
            </div>

            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="px-3 py-2 text-sm rounded-xl civix-input"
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
                    <div className="text-xs font-mono-tabular text-[#94A3B8] leading-relaxed">
                      <span className="font-semibold text-[#22D3EE]">{question.year}</span> · #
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
                        className="min-h-[44px] inline-flex items-center gap-1.5 px-3 text-xs font-medium bg-white/[0.04] border border-white/[0.09] rounded-xl text-[#94A3B8] hover:text-[#F4F7FB] cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        {isRevealed ? 'Hide' : 'Key'}
                      </motion.button>

                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.94 }}
                        onClick={() => onToggleBookmark(question)}
                        className="min-h-[44px] inline-flex items-center gap-1.5 px-3 text-xs font-medium bg-rose-500/12 border border-rose-400/35 rounded-xl text-rose-200 hover:bg-rose-500/20 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remove
                      </motion.button>
                    </div>
                  </div>

                  <div className="text-sm sm:text-[15px] leading-relaxed text-[#F4F7FB] whitespace-pre-line">
                    {question.stem}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {OPTION_KEYS.map((key) => {
                      const isSelected = selected === key;
                      const isCorrectOpt = question.correctOptions.includes(key);

                      let optStyle =
                        'border-white/[0.08] bg-white/[0.025] hover:bg-white/[0.06] text-[#CBD5E1]';
                      if (isRevealed) {
                        if (isCorrectOpt) {
                          optStyle =
                            'border-emerald-400/55 bg-emerald-500/15 text-emerald-100 font-medium';
                        } else if (isSelected && !isCorrectOpt) {
                          optStyle = 'border-rose-400/55 bg-rose-500/15 text-rose-100';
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
                          className={`min-h-[48px] text-left p-3.5 rounded-xl border text-sm flex items-start gap-2.5 transition-colors cursor-pointer ${optStyle}`}
                        >
                          <span className="font-mono-tabular font-semibold uppercase shrink-0 text-[#22D3EE]">
                            ({key})
                          </span>
                          <span className="flex-1">{question.options[key]}</span>
                          {isRevealed && isCorrectOpt && (
                            <CheckCircle2 className="w-4 h-4 text-[#34D399] shrink-0 mt-0.5" />
                          )}
                          {isRevealed && isSelected && !isCorrectOpt && (
                            <XCircle className="w-4 h-4 text-[#FB7185] shrink-0 mt-0.5" />
                          )}
                        </motion.button>
                      );
                    })}
                  </div>

                  {/* Personal Revision Note */}
                  <div className="pt-3 border-t border-white/[0.08] space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-medium text-[#94A3B8]">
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
                        className="flex-1 px-3.5 py-2 text-sm rounded-xl civix-input placeholder:text-[#64748B]"
                      />
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => handleSaveNote(question.id)}
                        className="min-h-[44px] px-4 text-xs font-semibold bg-white/[0.06] border border-white/[0.12] rounded-xl text-[#F4F7FB] hover:bg-white/[0.1] shrink-0 cursor-pointer"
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
