import { useMemo, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Play,
  RotateCcw,
  Search,
  SlidersHorizontal,
  XCircle,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  BookmarkItem,
  DifficultyLevel,
  OptionKey,
  OutcomesByQuestionId,
  ParsedQuestion,
  SubjectSlug,
  TimeBucket,
} from '../types/pyq';
import { SUBJECT_LABELS, SUBJECT_SLUGS } from '../utils/questionParser';

interface PyqBankViewProps {
  questions: ParsedQuestion[];
  bookmarks: Record<string, BookmarkItem>;
  outcomes: OutcomesByQuestionId;
  initialSubjectFilter?: SubjectSlug | 'all';
  initialStatusFilter?: 'all' | 'unattempted' | 'incorrect' | 'correct' | 'bookmarked';
  onToggleBookmark: (q: ParsedQuestion) => void;
  onPracticeFiltered: (filtered: ParsedQuestion[], label: string) => void;
  onOpenBookmarks: () => void;
}

const OPTION_KEYS: OptionKey[] = ['a', 'b', 'c', 'd'];
const PAGE_SIZE = 20;

export function PyqBankView({
  questions,
  bookmarks,
  outcomes,
  initialSubjectFilter = 'all',
  initialStatusFilter = 'all',
  onToggleBookmark,
  onPracticeFiltered,
  onOpenBookmarks,
}: PyqBankViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [yearFilter, setYearFilter] = useState<number | 'all'>('all');
  const [subjectFilter, setSubjectFilter] = useState<SubjectSlug | 'all'>(initialSubjectFilter);
  const [topicFilter, setTopicFilter] = useState<string>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<DifficultyLevel | 'all'>('all');
  const [timeFilter, setTimeFilter] = useState<TimeBucket | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'unattempted' | 'incorrect' | 'correct' | 'bookmarked'
  >(initialStatusFilter);
  const [filtersExpanded, setFiltersExpanded] = useState(true);
  const [page, setPage] = useState(1);

  const [inlineAnswers, setInlineAnswers] = useState<Record<string, OptionKey>>({});
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  const availableTopics = useMemo(() => {
    const set = new Set<string>();
    for (const q of questions) {
      if (subjectFilter === 'all' || q.subjectSlug === subjectFilter) {
        set.add(q.topic);
      }
    }
    return Array.from(set).sort();
  }, [questions, subjectFilter]);

  const filteredQuestions = useMemo(() => {
    const qLower = searchQuery.trim().toLowerCase();
    return questions.filter((q) => {
      if (yearFilter !== 'all' && q.year !== yearFilter) return false;
      if (subjectFilter !== 'all' && q.subjectSlug !== subjectFilter) return false;
      if (topicFilter !== 'all' && q.topic !== topicFilter) return false;
      if (difficultyFilter !== 'all' && q.difficulty !== difficultyFilter) return false;
      if (timeFilter !== 'all' && q.timeBucket !== timeFilter) return false;

      if (statusFilter === 'bookmarked' && !bookmarks[q.id]) return false;
      if (statusFilter === 'unattempted' && outcomes[q.id]) return false;
      if (statusFilter === 'incorrect' && outcomes[q.id] !== 'incorrect') return false;
      if (statusFilter === 'correct' && outcomes[q.id] !== 'correct') return false;

      if (qLower) {
        const hay =
          `${q.stem} ${q.options.a} ${q.options.b} ${q.options.c} ${q.options.d} ${q.topic} ${q.subject}`.toLowerCase();
        if (!hay.includes(qLower)) return false;
      }
      return true;
    });
  }, [
    questions,
    searchQuery,
    yearFilter,
    subjectFilter,
    topicFilter,
    difficultyFilter,
    timeFilter,
    statusFilter,
    bookmarks,
    outcomes,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredQuestions.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filteredQuestions.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  function resetAllFilters() {
    setSearchQuery('');
    setYearFilter('all');
    setSubjectFilter('all');
    setTopicFilter('all');
    setDifficultyFilter('all');
    setTimeFilter('all');
    setStatusFilter('all');
    setPage(1);
  }

  function handleLaunchQuiz() {
    const usable = filteredQuestions.filter((q) => q.answerStatus !== 'dropped').slice(0, 50);
    if (usable.length === 0) return;
    const parts: string[] = [];
    if (subjectFilter !== 'all') parts.push(SUBJECT_LABELS[subjectFilter]);
    if (yearFilter !== 'all') parts.push(String(yearFilter));
    if (difficultyFilter !== 'all') parts.push(difficultyFilter);
    const label = parts.length > 0 ? `PYQ Bank · ${parts.join(' · ')}` : 'Filtered PYQ Quiz';
    onPracticeFiltered(usable, label);
  }

  const activeFilterCount =
    (yearFilter !== 'all' ? 1 : 0) +
    (subjectFilter !== 'all' ? 1 : 0) +
    (topicFilter !== 'all' ? 1 : 0) +
    (difficultyFilter !== 'all' ? 1 : 0) +
    (timeFilter !== 'all' ? 1 : 0) +
    (statusFilter !== 'all' ? 1 : 0);

  const bookmarkCount = Object.keys(bookmarks).length;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F2EB] tracking-tight">
            PYQ Bank
          </h1>
          <p className="text-xs font-mono-tabular text-[#A49F96] mt-1">
            {questions.length.toLocaleString()} Questions · Filter by year, subject, topic, difficulty &amp; time
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={onOpenBookmarks}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 px-4 text-xs sm:text-sm font-medium bg-[#F5F2EB]/[0.05] border border-[#F5F2EB]/[0.12] text-[#F5F2EB] rounded-xl hover:border-[#B91C1C]/45 transition-colors cursor-pointer"
          >
            <Bookmark className="w-4 h-4 text-[#DC4C4C]" />
            <span>Saved ({bookmarkCount})</span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={handleLaunchQuiz}
            disabled={filteredQuestions.filter((q) => q.answerStatus !== 'dropped').length === 0}
            className="flex-1 sm:flex-initial min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#B91C1C] text-white rounded-xl hover:bg-[#DC2626] shadow-[0_0_24px_-6px_rgba(185,28,28,0.48)] cursor-pointer disabled:opacity-40"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>
              Practice (
              {Math.min(50, filteredQuestions.filter((q) => q.answerStatus !== 'dropped').length)} Qs)
            </span>
          </motion.button>
        </div>
      </div>

      {/* Multi-Faceted Filter Bar */}
      <section className="civix-glass rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[#A49F96] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search keywords, articles, schemes, places…"
              className="w-full pl-10 pr-4 py-2 rounded-xl civix-input civix-input-crimson placeholder:text-[#6D6961]"
            />
          </div>

          <button
            type="button"
            onClick={() => setFiltersExpanded((v) => !v)}
            className="sm:hidden min-h-[44px] min-w-[44px] px-3 inline-flex items-center justify-center gap-1.5 text-xs font-medium bg-[#F5F2EB]/[0.05] border border-[#F5F2EB]/[0.11] rounded-xl text-[#F5F2EB] shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#DC4C4C]" />
            {activeFilterCount > 0 && (
              <span className="font-mono-tabular text-[#DC4C4C]">({activeFilterCount})</span>
            )}
          </button>
        </div>

        <AnimatePresence initial={false}>
          {filtersExpanded && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="grid grid-cols-2 lg:grid-cols-6 gap-3 overflow-hidden"
            >
              <div>
                <label className="block text-[11px] font-medium text-[#A49F96] mb-1">Year</label>
                <select
                  value={yearFilter}
                  onChange={(e) => {
                    setYearFilter(e.target.value === 'all' ? 'all' : Number(e.target.value));
                    setPage(1);
                  }}
                  className="w-full px-2.5 py-2 font-mono-tabular rounded-xl civix-input civix-input-crimson"
                >
                  <option value="all">All Years</option>
                  {Array.from({ length: 31 }, (_, i) => 2025 - i).map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#A49F96] mb-1">
                  Subject
                </label>
                <select
                  value={subjectFilter}
                  onChange={(e) => {
                    setSubjectFilter(e.target.value as SubjectSlug | 'all');
                    setTopicFilter('all');
                    setPage(1);
                  }}
                  className="w-full px-2.5 py-2 rounded-xl civix-input civix-input-crimson"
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
                <label className="block text-[11px] font-medium text-[#A49F96] mb-1">Topic</label>
                <select
                  value={topicFilter}
                  onChange={(e) => {
                    setTopicFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full px-2.5 py-2 rounded-xl civix-input civix-input-crimson"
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
                <label className="block text-[11px] font-medium text-[#A49F96] mb-1">
                  Difficulty
                </label>
                <select
                  value={difficultyFilter}
                  onChange={(e) => {
                    setDifficultyFilter(e.target.value as DifficultyLevel | 'all');
                    setPage(1);
                  }}
                  className="w-full px-2.5 py-2 rounded-xl civix-input civix-input-crimson"
                >
                  <option value="all">All Levels</option>
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#A49F96] mb-1">
                  Est. Time
                </label>
                <select
                  value={timeFilter}
                  onChange={(e) => {
                    setTimeFilter(e.target.value as TimeBucket | 'all');
                    setPage(1);
                  }}
                  className="w-full px-2.5 py-2 rounded-xl civix-input civix-input-crimson"
                >
                  <option value="all">Any Time</option>
                  <option value="quick">Quick (&lt;= 60s)</option>
                  <option value="standard">Standard (60–90s)</option>
                  <option value="deep">Deep (&gt; 90s)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#A49F96] mb-1">
                  Status
                </label>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value as typeof statusFilter);
                    setPage(1);
                  }}
                  className="w-full px-2.5 py-2 rounded-xl civix-input civix-input-crimson"
                >
                  <option value="all">All Questions</option>
                  <option value="unattempted">Unattempted</option>
                  <option value="incorrect">Incorrect</option>
                  <option value="correct">Correct</option>
                  <option value="bookmarked">Bookmarked</option>
                </select>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#F5F2EB]/[0.08] text-xs">
          <span className="font-mono-tabular text-[#A49F96]">
            Showing{' '}
            <span className="text-[#F5F2EB] font-semibold">
              {filteredQuestions.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
              {Math.min(safePage * PAGE_SIZE, filteredQuestions.length)}
            </span>{' '}
            of{' '}
            <span className="text-[#DC4C4C] font-semibold">
              {filteredQuestions.length.toLocaleString()}
            </span>
          </span>

          <button
            type="button"
            onClick={resetAllFilters}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-2 text-[#DC4C4C] font-medium hover:brightness-110 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Filters
          </button>
        </div>
      </section>

      {/* Question Cards */}
      {pageItems.length === 0 ? (
        <div className="civix-glass rounded-2xl p-10 text-center space-y-4">
          <p className="text-sm text-[#A49F96]">No questions match your selected filters.</p>
          <button
            type="button"
            onClick={resetAllFilters}
            className="min-h-[44px] px-5 py-2 text-sm font-semibold bg-[#B91C1C] text-white rounded-xl hover:bg-[#DC2626] cursor-pointer"
          >
            Clear All Filters
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {pageItems.map((q) => {
            const isBookmarked = Boolean(bookmarks[q.id]);
            const selected = inlineAnswers[q.id];
            const isRevealed = Boolean(revealedIds[q.id] || selected);
            const pastOutcome = outcomes[q.id];

            return (
              <article
                key={q.id}
                className="civix-glass rounded-2xl p-4 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="text-xs font-mono-tabular text-[#A49F96] leading-relaxed">
                    <span className="font-semibold text-[#DC4C4C]">{q.year}</span> · #
                    {q.questionNumber} · {q.subject} · {q.topic} · {q.difficulty} · ~
                    {q.estimatedTimeSec}s
                    {pastOutcome && (
                      <span
                        className={`ml-2 font-semibold ${
                          pastOutcome === 'correct' ? 'text-[#34D399]' : 'text-[#DC4C4C]'
                        }`}
                      >
                        · Past: {pastOutcome === 'correct' ? 'Correct' : 'Incorrect'}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      onClick={() =>
                        setRevealedIds((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                      }
                      className="min-h-[44px] inline-flex items-center gap-1.5 px-3 text-xs font-medium bg-[#F5F2EB]/[0.05] border border-[#F5F2EB]/[0.1] rounded-xl text-[#A49F96] hover:text-[#F5F2EB] cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      {isRevealed ? 'Hide' : 'Key'}
                    </motion.button>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      onClick={() => onToggleBookmark(q)}
                      className={`min-h-[44px] inline-flex items-center gap-1.5 px-3 text-xs font-medium rounded-xl border transition-colors cursor-pointer ${
                        isBookmarked
                          ? 'bg-[#B91C1C]/18 text-[#E57373] border-[#B91C1C]/45'
                          : 'bg-[#F5F2EB]/[0.05] text-[#A49F96] border-[#F5F2EB]/[0.1] hover:text-[#F5F2EB]'
                      }`}
                    >
                      <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
                      {isBookmarked ? 'Saved' : 'Save'}
                    </motion.button>
                  </div>
                </div>

                <div className="text-[17px] sm:text-[18.5px] leading-[1.68] font-medium text-[#F5F2EB] whitespace-pre-line">
                  {q.stem}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {OPTION_KEYS.map((key) => {
                    const isSelected = selected === key;
                    const isCorrectOpt = q.correctOptions.includes(key);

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
                          setInlineAnswers((prev) => ({ ...prev, [q.id]: key }));
                          setRevealedIds((prev) => ({ ...prev, [q.id]: true }));
                        }}
                        className={`min-h-[52px] text-left p-4 rounded-xl border text-[15.5px] sm:text-[16.5px] leading-[1.5] flex items-start gap-3 transition-colors cursor-pointer ${optStyle}`}
                      >
                        <span className="font-mono-tabular text-[15px] sm:text-base font-bold uppercase shrink-0 mt-0.5 text-[#DC4C4C]">
                          ({key})
                        </span>
                        <span className="flex-1">{q.options[key]}</span>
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

                {isRevealed && (
                  <div className="text-[13px] text-[#A49F96] pt-1 flex flex-wrap items-center gap-2">
                    <span className="font-medium text-[#F5F2EB]">
                      Official Answer:{' '}
                      <span className="font-mono-tabular uppercase text-[#34D399]">
                        {q.correctOptions.length > 0
                          ? q.correctOptions.map((c) => `(${c})`).join(', ')
                          : 'Dropped / None'}
                      </span>
                    </span>
                    {q.answerNote && <span className="text-[#E57373]">· {q.answerNote}</span>}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            disabled={safePage <= 1}
            onClick={() => {
              setPage((p) => Math.max(1, p - 1));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-4 text-sm font-medium bg-[#F5F2EB]/[0.05] border border-[#F5F2EB]/[0.1] rounded-xl text-[#F5F2EB] hover:bg-[#F5F2EB]/[0.08] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-4 h-4" />
            Prev
          </motion.button>

          <span className="font-mono-tabular text-xs text-[#A49F96]">
            Page <span className="text-[#F5F2EB] font-semibold">{safePage}</span> of {totalPages}
          </span>

          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            disabled={safePage >= totalPages}
            onClick={() => {
              setPage((p) => Math.min(totalPages, p + 1));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-4 text-sm font-medium bg-[#F5F2EB]/[0.05] border border-[#F5F2EB]/[0.1] rounded-xl text-[#F5F2EB] hover:bg-[#F5F2EB]/[0.08] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
          >
            Next
            <ChevronRight className="w-4 h-4" />
          </motion.button>
        </div>
      )}
    </div>
  );
}
