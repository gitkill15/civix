import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Landmark,
  Layers,
  Play,
  RotateCcw,
  Scale,
  Search,
  Sparkles,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  type ConstitutionArticle,
  type ConstitutionHandbook,
  formatMinutesSeconds,
  getCurrentHourBucket,
  getMsUntilNextHour,
  loadConstitutionHandbook,
  pickHourlyArticle,
} from '../utils/constitutionParser';

interface ArticlesViewProps {
  onPracticePolity: () => void;
}

const PAGE_SIZE = 20;

function renderFormattedText(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((segment, idx) => {
    if (segment.startsWith('**') && segment.endsWith('**') && segment.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#F5F2EB]">
          {segment.slice(2, -2)}
        </strong>
      );
    }
    if (segment.startsWith('*') && segment.endsWith('*') && segment.length > 2) {
      return (
        <em key={idx} className="italic text-[#93C5FD] not-italic font-medium">
          {segment.slice(1, -1)}
        </em>
      );
    }
    return <span key={idx}>{segment}</span>;
  });
}

export function ArticlesView({ onPracticePolity }: ArticlesViewProps) {
  const [handbook, setHandbook] = useState<ConstitutionHandbook | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [hourBucket, setHourBucket] = useState(() => getCurrentHourBucket());
  const [msUntilRefresh, setMsUntilRefresh] = useState(() => getMsUntilNextHour());
  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(null);

  const [subTab, setSubTab] = useState<'articles' | 'amendments' | 'doctrines'>('articles');
  const [searchQuery, setSearchQuery] = useState('');
  const [partFilter, setPartFilter] = useState<string>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  // Load Constitution notes markdown once
  useEffect(() => {
    let mounted = true;
    loadConstitutionHandbook()
      .then((data) => {
        if (!mounted) return;
        setHandbook(data);
        setLoading(false);
      })
      .catch((err) => {
        if (!mounted) return;
        setLoadError(
          err instanceof Error ? err.message : 'Unable to load Constitution article notes.'
        );
        setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Live 1-hour timer; automatically switches featured article on every hour boundary
  useEffect(() => {
    const id = window.setInterval(() => {
      const now = Date.now();
      const nextBucket = getCurrentHourBucket(now);
      setMsUntilRefresh(getMsUntilNextHour(now));
      setHourBucket((prev) => {
        if (prev !== nextBucket) {
          setSelectedArticleId(null);
          return nextBucket;
        }
        return prev;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const hourlyArticle = useMemo(() => {
    if (!handbook) return null;
    return pickHourlyArticle(handbook.articles, hourBucket, 0);
  }, [handbook, hourBucket]);

  const featuredArticle: ConstitutionArticle | null = useMemo(() => {
    if (!handbook) return null;
    if (selectedArticleId) {
      const found = handbook.articles.find((a) => a.id === selectedArticleId);
      if (found) return found;
    }
    return hourlyArticle;
  }, [handbook, selectedArticleId, hourlyArticle]);

  const isViewingHourly = Boolean(
    featuredArticle && hourlyArticle && featuredArticle.id === hourlyArticle.id
  );

  const filteredArticles = useMemo(() => {
    if (!handbook) return [];
    const q = searchQuery.trim().toLowerCase();
    return handbook.articles.filter((art) => {
      if (partFilter !== 'all' && art.partId !== partFilter) return false;
      if (!q) return true;
      const hay = `${art.articleCode} ${art.title} ${art.partTitle} ${art.substance} ${art.amendments || ''} ${art.notes || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [handbook, searchQuery, partFilter]);

  const filteredAmendments = useMemo(() => {
    if (!handbook) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return handbook.keyAmendments;
    return handbook.keyAmendments.filter((row) =>
      `${row.amendment} ${row.year} ${row.summary}`.toLowerCase().includes(q)
    );
  }, [handbook, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredArticles.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageArticles = filteredArticles.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5">
        <div className="h-8 w-56 bg-[#F5F2EB]/[0.06] rounded-xl animate-pulse" />
        <div className="h-72 civix-glass rounded-3xl animate-pulse" />
        <div className="h-44 civix-glass rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (loadError || !handbook) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12">
        <div className="civix-glass rounded-2xl p-7 space-y-3">
          <h1 className="font-display text-xl font-bold text-[#F5F2EB]">
            Could not load Constitution Notes
          </h1>
          <p className="text-sm text-[#A49F96]">
            {loadError || 'Constitution notes file could not be read.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-6">
      {/* Page Title & Live Hourly Refresh Indicator */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F2EB] tracking-tight">
            Constitution Articles
          </h1>
          <p className="text-xs sm:text-sm text-[#A49F96] mt-1 font-mono-tabular">
            {handbook.articles.length} Articles · Refreshes every 1 hour with a new topic
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#2563EB]/15 border border-[#2563EB]/40 text-xs font-mono-tabular text-[#93C5FD]">
          <Clock className="w-3.5 h-3.5 text-[#60A5FA]" />
          <span>New topic in {formatMinutesSeconds(msUntilRefresh)}</span>
        </div>
      </div>

      {/* Hourly Spotlight Card */}
      {featuredArticle && (
        <motion.section
          key={featuredArticle.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="civix-glass-blue rounded-3xl p-5 sm:p-7 space-y-5"
        >
          {/* Meta Header */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#2563EB]/25 border border-[#2563EB]/45 text-[11px] font-mono-tabular uppercase tracking-wider text-[#93C5FD]">
                <Sparkles className="w-3 h-3 text-[#60A5FA]" />
                {isViewingHourly ? 'Hourly Topic Spotlight' : 'Selected Article'}
              </span>
              <span className="text-xs font-mono-tabular text-[#6EC8F5]">
                {featuredArticle.partTitle}
              </span>
            </div>

            {!isViewingHourly && hourlyArticle && (
              <button
                type="button"
                onClick={() => setSelectedArticleId(null)}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3 text-xs font-medium text-[#93C5FD] bg-[#2563EB]/15 border border-[#2563EB]/40 rounded-xl hover:bg-[#2563EB]/25 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Back to Hourly Topic</span>
              </button>
            )}
          </div>

          {/* Article Code & Title */}
          <div className="space-y-2">
            <div className="inline-block font-mono-tabular text-xs font-semibold uppercase tracking-widest text-[#60A5FA]">
              {featuredArticle.articleCode}
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#F5F2EB] leading-snug">
              {featuredArticle.title}
            </h2>
          </div>

          {/* Core Provision / Detailed Substance */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#0B0C10]/85 border border-[#F5F2EB]/[0.09] space-y-2">
            <div className="flex items-center gap-2 text-xs font-mono-tabular uppercase tracking-wider text-[#A49F96]">
              <FileText className="w-3.5 h-3.5 text-[#60A5FA]" />
              <span>Provision &amp; Substance</span>
            </div>
            <p className="text-[16px] sm:text-[17px] leading-[1.72] text-[#F5F2EB]">
              {renderFormattedText(featuredArticle.substance)}
            </p>
          </div>

          {/* Detailed Breakdown Cards: Amendments + Landmark Notes */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {featuredArticle.amendments && (
              <div className="p-4 rounded-2xl bg-[#2563EB]/12 border border-[#2563EB]/35 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-mono-tabular uppercase tracking-wider text-[#93C5FD]">
                  <Scale className="w-3.5 h-3.5 text-[#60A5FA]" />
                  <span>Constitutional Amendments</span>
                </div>
                <p className="text-sm sm:text-[15px] leading-[1.65] text-[#E6E2D8]">
                  {renderFormattedText(featuredArticle.amendments)}
                </p>
              </div>
            )}

            {featuredArticle.notes && (
              <div
                className={`p-4 rounded-2xl bg-[#6EC8F5]/10 border border-[#6EC8F5]/30 space-y-1.5 ${
                  featuredArticle.amendments ? '' : 'md:col-span-2'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-mono-tabular uppercase tracking-wider text-[#6EC8F5]">
                  <Landmark className="w-3.5 h-3.5 text-[#6EC8F5]" />
                  <span>Landmark Cases &amp; Exam Notes</span>
                </div>
                <p className="text-sm sm:text-[15px] leading-[1.65] text-[#E6E2D8]">
                  {renderFormattedText(featuredArticle.notes)}
                </p>
              </div>
            )}
          </div>

          {featuredArticle.partOverview && (
            <div className="p-4 rounded-2xl bg-[#F5F2EB]/[0.03] border border-[#F5F2EB]/[0.08] space-y-1">
              <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#A49F96]">
                Part Overview
              </div>
              <p className="text-xs sm:text-sm leading-relaxed text-[#A49F96]">
                {renderFormattedText(featuredArticle.partOverview)}
              </p>
            </div>
          )}

          {/* Action Bar */}
          <div className="pt-2 border-t border-[#F5F2EB]/[0.08] flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs font-mono-tabular text-[#A49F96]">
              Auto-rotates hourly across all {handbook.articles.length} articles
            </div>

            <div className="flex items-center gap-2.5">
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={onPracticePolity}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 text-xs sm:text-sm font-semibold bg-[#2563EB] text-white rounded-xl hover:bg-[#1D4ED8] shadow-[0_0_22px_-6px_rgba(37,99,235,0.48)] cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Practice Polity PYQs</span>
              </motion.button>
            </div>
          </div>
        </motion.section>
      )}

      {/* Full Handbook Explorer */}
      <section className="civix-glass rounded-3xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-[#60A5FA]" />
            <h2 className="font-display text-lg font-bold text-[#F5F2EB]">
              Complete Constitution Reference
            </h2>
          </div>

          <div className="grid grid-cols-3 gap-1.5 bg-[#0B0C10] p-1 rounded-xl border border-[#F5F2EB]/[0.1]">
            {(
              [
                { id: 'articles', label: `Articles (${handbook.articles.length})` },
                { id: 'amendments', label: `CAAs (${handbook.keyAmendments.length})` },
                { id: 'doctrines', label: 'Doctrines' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setSubTab(tab.id);
                  setPage(1);
                }}
                className={`min-h-[40px] px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  subTab === tab.id
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#A49F96] hover:text-[#F5F2EB]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {subTab !== 'doctrines' && (
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-[#A49F96] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder={
                  subTab === 'articles'
                    ? 'Search article no., case name (Kesavananda), or keyword…'
                    : 'Search amendment number, year, or topic…'
                }
                className="w-full pl-10 pr-4 py-2 rounded-xl civix-input civix-input-blue placeholder:text-[#6D6961]"
              />
            </div>

            {subTab === 'articles' && (
              <select
                value={partFilter}
                onChange={(e) => {
                  setPartFilter(e.target.value);
                  setPage(1);
                }}
                className="sm:max-w-[280px] px-3 py-2 rounded-xl civix-input civix-input-blue"
              >
                <option value="all">All Parts ({handbook.parts.length})</option>
                {handbook.parts.map((part) => (
                  <option key={part.id} value={part.id}>
                    {part.title} ({part.articleCount})
                  </option>
                ))}
              </select>
            )}
          </div>
        )}

        {subTab === 'doctrines' ? (
          <div className="space-y-3 pt-1">
            {handbook.introNotes.map((para, i) => (
              <div
                key={i}
                className="p-4 rounded-2xl bg-[#F5F2EB]/[0.03] border border-[#F5F2EB]/[0.08] text-sm sm:text-[15.5px] leading-[1.7] text-[#E6E2D8]"
              >
                {renderFormattedText(para)}
              </div>
            ))}
          </div>
        ) : subTab === 'amendments' ? (
          <div className="divide-y divide-[#F5F2EB]/[0.07] border border-[#F5F2EB]/[0.08] rounded-2xl overflow-hidden">
            {filteredAmendments.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#A49F96]">
                No matching amendments found.
              </div>
            ) : (
              filteredAmendments.map((row) => (
                <div
                  key={`${row.amendment}-${row.year}`}
                  className="p-4 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 bg-[#0B0C10]/60"
                >
                  <div className="flex items-center gap-2.5 sm:w-44 shrink-0">
                    <span className="px-2.5 py-1 rounded-lg bg-[#2563EB]/20 border border-[#2563EB]/45 font-mono-tabular text-xs font-bold text-[#93C5FD]">
                      {row.amendment} CAA
                    </span>
                    <span className="font-mono-tabular text-xs text-[#6EC8F5]">{row.year}</span>
                  </div>
                  <p className="text-sm text-[#E6E2D8] leading-relaxed">{row.summary}</p>
                </div>
              ))
            )}
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between text-xs font-mono-tabular text-[#A49F96]">
              <span>
                Showing{' '}
                <span className="text-[#F5F2EB] font-semibold">
                  {filteredArticles.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
                  {Math.min(safePage * PAGE_SIZE, filteredArticles.length)}
                </span>{' '}
                of <span className="text-[#60A5FA] font-semibold">{filteredArticles.length}</span>
              </span>
              {(searchQuery || partFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setPartFilter('all');
                    setPage(1);
                  }}
                  className="min-h-[40px] px-2 text-[#60A5FA] font-medium cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>

            {pageArticles.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#A49F96]">
                No Constitution articles matched your search.
              </div>
            ) : (
              <div className="space-y-3">
                {pageArticles.map((art) => {
                  const isExpanded = expandedId === art.id;
                  const isCurrentlyFeatured = featuredArticle?.id === art.id;

                  return (
                    <article
                      key={art.id}
                      className={`rounded-2xl border transition-colors ${
                        isCurrentlyFeatured
                          ? 'bg-[#2563EB]/12 border-[#2563EB]/45'
                          : 'bg-[#F5F2EB]/[0.025] border-[#F5F2EB]/[0.09]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : art.id)}
                        className="w-full min-h-[60px] p-4 flex items-center justify-between gap-3 text-left cursor-pointer"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular">
                            <span className="font-bold text-[#60A5FA]">{art.articleCode}</span>
                            <span className="text-[#6D6961]">·</span>
                            <span className="text-[#A49F96] truncate">{art.partTitle}</span>
                          </div>
                          <div className="font-display text-base font-semibold text-[#F5F2EB]">
                            {art.title}
                          </div>
                        </div>

                        <ChevronDown
                          className={`w-4 h-4 text-[#A49F96] shrink-0 transition-transform ${
                            isExpanded ? 'rotate-180 text-[#60A5FA]' : ''
                          }`}
                        />
                      </button>

                      <AnimatePresence initial={false}>
                        {isExpanded && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            className="overflow-hidden"
                          >
                            <div className="px-4 pb-4 pt-1 border-t border-[#F5F2EB]/[0.07] space-y-3">
                              <p className="text-sm sm:text-[15.5px] leading-[1.68] text-[#E6E2D8]">
                                {renderFormattedText(art.substance)}
                              </p>

                              {art.amendments && (
                                <div className="p-3 rounded-xl bg-[#2563EB]/12 border border-[#2563EB]/30 text-xs sm:text-sm leading-relaxed text-[#93C5FD]">
                                  <span className="font-mono-tabular font-semibold uppercase tracking-wider mr-1.5 text-[#60A5FA]">
                                    Amendments:
                                  </span>
                                  {renderFormattedText(art.amendments)}
                                </div>
                              )}

                              {art.notes && (
                                <div className="p-3 rounded-xl bg-[#6EC8F5]/10 border border-[#6EC8F5]/28 text-xs sm:text-sm leading-relaxed text-[#E6E2D8]">
                                  <span className="font-mono-tabular font-semibold uppercase tracking-wider mr-1.5 text-[#6EC8F5]">
                                    Notes:
                                  </span>
                                  {renderFormattedText(art.notes)}
                                </div>
                              )}

                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedArticleId(art.id);
                                    window.scrollTo({ top: 0, behavior: 'smooth' });
                                  }}
                                  className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 text-xs font-semibold text-[#93C5FD] bg-[#2563EB]/18 border border-[#2563EB]/40 rounded-xl hover:bg-[#2563EB]/28 cursor-pointer"
                                >
                                  <Layers className="w-3.5 h-3.5" />
                                  <span>Focus in Top Reader</span>
                                </button>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </article>
                  );
                })}
              </div>
            )}

            {totalPages > 1 && (
              <div className="flex items-center justify-between pt-2">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-4 text-sm font-medium bg-[#F5F2EB]/[0.05] border border-[#F5F2EB]/[0.1] rounded-xl text-[#F5F2EB] hover:bg-[#F5F2EB]/[0.08] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Prev
                </motion.button>

                <span className="font-mono-tabular text-xs text-[#A49F96]">
                  Page <span className="text-[#F5F2EB] font-semibold">{safePage}</span> of{' '}
                  {totalPages}
                </span>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-4 text-sm font-medium bg-[#F5F2EB]/[0.05] border border-[#F5F2EB]/[0.1] rounded-xl text-[#F5F2EB] hover:bg-[#F5F2EB]/[0.08] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                >
                  Next
                  <ChevronRight className="w-4 h-4" />
                </motion.button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
