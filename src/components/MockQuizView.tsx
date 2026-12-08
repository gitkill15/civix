import { useMemo, useState } from 'react';
import { Award, Clock, FileCheck2, Play } from 'lucide-react';
import { motion } from 'motion/react';
import type { MockQuizConfig, ParsedQuestion, SubjectSlug } from '../types/pyq';
import { SUBJECT_LABELS, SUBJECT_SLUGS } from '../utils/questionParser';
import { generateMockQuizQuestions } from '../utils/quizEngine';

interface MockQuizViewProps {
  questions: ParsedQuestion[];
  onStartMock: (selected: ParsedQuestion[], config: MockQuizConfig) => void;
}

export function MockQuizView({ questions, onStartMock }: MockQuizViewProps) {
  const [selectedYearPaper, setSelectedYearPaper] = useState<number>(2025);
  const [customConfig, setCustomConfig] = useState<MockQuizConfig>({
    presetName: 'Custom Mock Test',
    questionCount: 50,
    durationMinutes: 60,
    year: 'all',
    subjectSlug: 'all',
    difficulty: 'all',
    negativeMarking: true,
  });

  const yearCounts = useMemo(() => {
    const counts = new Map<number, number>();
    for (const q of questions) {
      counts.set(q.year, (counts.get(q.year) || 0) + 1);
    }
    return counts;
  }, [questions]);

  const matchingCustomCount = useMemo(() => {
    return questions.filter((q) => {
      if (q.answerStatus === 'dropped') return false;
      if (customConfig.year !== 'all' && q.year !== customConfig.year) return false;
      if (customConfig.subjectSlug !== 'all' && q.subjectSlug !== customConfig.subjectSlug) return false;
      if (customConfig.difficulty !== 'all' && q.difficulty !== customConfig.difficulty) return false;
      return true;
    }).length;
  }, [questions, customConfig]);

  function launchPreset(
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
    onStartMock(selected, cfg);
  }

  function launchCustomMock() {
    const selected = generateMockQuizQuestions(questions, customConfig, String(Date.now()));
    onStartMock(selected, customConfig);
  }

  const paperCount = yearCounts.get(selectedYearPaper) || 100;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div>
        <p className="text-xs font-mono-tabular uppercase tracking-wider text-[#A78BFA]">
          Civix Exam Simulator · +2 / -0.66 UPSC Scoring
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F7FB] mt-1">
          Mock Test Studio
        </h1>
        <p className="text-sm text-[#94A3B8] mt-1">
          Simulate full-length GS Paper I exams, official past papers (1995–2025), or custom timed mocks.
        </p>
      </div>

      {/* Standard Mock Presets */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="civix-glass-elevated rounded-2xl p-6 flex flex-col justify-between space-y-5"
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono-tabular text-[#22D3EE]">
              <span>FULL GS SIMULATION</span>
              <Award className="w-4 h-4" />
            </div>
            <h2 className="font-display text-xl font-bold text-[#F4F7FB]">
              Prelims Full Mock (100 Qs)
            </h2>
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              Full 2-hour exam cadence drawn from the 1995–2025 PYQ archive with UPSC negative marking.
            </p>
            <div className="text-xs font-mono-tabular text-[#94A3B8] pt-1">
              100 Questions · 120 Minutes · Max 200 Marks
            </div>
          </div>
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => launchPreset('Civix Full Mock (100Q)', 100, 120)}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold bg-gradient-to-r from-[#22D3EE] to-[#38BDF8] text-[#05070B] rounded-xl shadow-[0_0_22px_-6px_rgba(34,211,238,0.5)] cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Start Full Mock</span>
          </motion.button>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.05 }}
          className="civix-glass rounded-2xl p-6 flex flex-col justify-between space-y-5"
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono-tabular text-[#A78BFA]">
              <span>HALF-LENGTH SPRINT</span>
              <Clock className="w-4 h-4" />
            </div>
            <h2 className="font-display text-xl font-bold text-[#F4F7FB]">
              Half-Paper Mock (50 Qs)
            </h2>
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              Focused 60-minute assessment to sharpen elimination speed and time allocation under pressure.
            </p>
            <div className="text-xs font-mono-tabular text-[#94A3B8] pt-1">
              50 Questions · 60 Minutes · Max 100 Marks
            </div>
          </div>
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => launchPreset('Half-Paper Sprint Mock (50Q)', 50, 60)}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold bg-white/[0.06] border border-white/[0.14] text-[#F4F7FB] rounded-xl hover:bg-white/[0.1] hover:border-[#A78BFA]/50 transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4 text-[#A78BFA]" />
            <span>Start 50Q Mock</span>
          </motion.button>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.1 }}
          className="civix-glass rounded-2xl p-6 flex flex-col justify-between space-y-5"
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono-tabular text-[#22D3EE]">
              <span>OFFICIAL ARCHIVE PAPER</span>
              <FileCheck2 className="w-4 h-4" />
            </div>
            <h2 className="font-display text-xl font-bold text-[#F4F7FB]">
              Year-Wise Official Paper
            </h2>
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              Attempt any exact UPSC Prelims GS Paper I from 1995 to 2025 in its original sequence.
            </p>
            <div className="pt-1">
              <select
                value={selectedYearPaper}
                onChange={(e) => setSelectedYearPaper(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono-tabular rounded-xl civix-input"
              >
                {Array.from({ length: 31 }, (_, i) => 2025 - i).map((yr) => (
                  <option key={yr} value={yr}>
                    UPSC Prelims {yr} ({yearCounts.get(yr) || 100} Questions)
                  </option>
                ))}
              </select>
            </div>
          </div>
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() =>
              launchPreset(
                `UPSC Prelims ${selectedYearPaper} Official Paper`,
                paperCount,
                120,
                selectedYearPaper
              )
            }
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold bg-white/[0.06] border border-white/[0.14] text-[#F4F7FB] rounded-xl hover:bg-white/[0.1] hover:border-[#22D3EE]/50 transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4 text-[#22D3EE]" />
            <span>Attempt {selectedYearPaper} Paper</span>
          </motion.button>
        </motion.div>
      </section>

      {/* Custom Mock Builder */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, delay: 0.14 }}
        className="civix-glass rounded-2xl p-5 sm:p-8 space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
          <div>
            <h2 className="font-display text-lg font-bold text-[#F4F7FB]">
              Custom Mock Builder
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Assemble a targeted timed mock by subject, year, difficulty, and marking scheme.
            </p>
          </div>
          <span className="font-mono-tabular text-xs text-[#22D3EE]">
            {matchingCustomCount} eligible PYQs
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Subject Focus
            </label>
            <select
              value={customConfig.subjectSlug}
              onChange={(e) =>
                setCustomConfig((prev) => ({
                  ...prev,
                  subjectSlug: e.target.value as SubjectSlug | 'all',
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
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Year</label>
            <select
              value={customConfig.year}
              onChange={(e) =>
                setCustomConfig((prev) => ({
                  ...prev,
                  year: e.target.value === 'all' ? 'all' : Number(e.target.value),
                }))
              }
              className="w-full px-3 py-2 text-sm rounded-xl civix-input"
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
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Difficulty</label>
            <select
              value={customConfig.difficulty}
              onChange={(e) =>
                setCustomConfig((prev) => ({
                  ...prev,
                  difficulty: e.target.value as MockQuizConfig['difficulty'],
                }))
              }
              className="w-full px-3 py-2 text-sm rounded-xl civix-input"
            >
              <option value="all">Mixed Difficulty</option>
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
              <option value="Hard">Hard</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Questions ({Math.min(customConfig.questionCount, matchingCustomCount)})
            </label>
            <select
              value={customConfig.questionCount}
              onChange={(e) => {
                const count = Number(e.target.value);
                setCustomConfig((prev) => ({
                  ...prev,
                  questionCount: count,
                  durationMinutes: Math.round(count * 1.2),
                }));
              }}
              className="w-full px-3 py-2 text-sm font-mono-tabular rounded-xl civix-input"
            >
              {[15, 25, 40, 50, 75, 100].map((n) => (
                <option key={n} value={n}>
                  {n} Questions
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Duration (minutes)
            </label>
            <input
              type="number"
              min={5}
              max={180}
              value={customConfig.durationMinutes}
              onChange={(e) =>
                setCustomConfig((prev) => ({
                  ...prev,
                  durationMinutes: Math.min(180, Math.max(5, Number(e.target.value) || 30)),
                }))
              }
              className="w-full px-3 py-2 text-sm font-mono-tabular rounded-xl civix-input"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-white/[0.08]">
          <label className="inline-flex items-center gap-2.5 min-h-[44px] text-sm text-[#E2E8F0] cursor-pointer">
            <input
              type="checkbox"
              checked={customConfig.negativeMarking}
              onChange={(e) =>
                setCustomConfig((prev) => ({ ...prev, negativeMarking: e.target.checked }))
              }
              className="w-4 h-4 accent-[#22D3EE] rounded"
            />
            <span>Enable UPSC Prelims negative marking (+2 correct, -0.66 incorrect)</span>
          </label>

          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={launchCustomMock}
            disabled={matchingCustomCount === 0}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold bg-gradient-to-r from-[#8B5CF6] to-[#22D3EE] text-[#05070B] rounded-xl shadow-[0_0_24px_-6px_rgba(34,211,238,0.45)] cursor-pointer disabled:opacity-40"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Start Custom Mock</span>
          </motion.button>
        </div>
      </motion.section>
    </div>
  );
}
