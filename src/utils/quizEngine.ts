import type {
  DailyQuizConfig,
  MockQuizConfig,
  OutcomesByQuestionId,
  ParsedQuestion,
  SubjectSlug,
} from '../types/pyq';
import { SUBJECT_LABELS } from './questionParser';

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getYesterdayDateKey(date: Date = new Date()): string {
  const prev = new Date(date);
  prev.setDate(prev.getDate() - 1);
  return getLocalDateKey(prev);
}

export const ONE_HOUR_MS = 60 * 60 * 1000;

export function getHourlyQuizKey(nowMs: number = Date.now()): string {
  return String(Math.floor(nowMs / ONE_HOUR_MS));
}

export function getMsUntilNextHour(nowMs: number = Date.now()): number {
  const nextHourStart = (Math.floor(nowMs / ONE_HOUR_MS) + 1) * ONE_HOUR_MS;
  return Math.max(0, nextHourStart - nowMs);
}

export function getMsUntilMidnight(): number {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  return Math.max(0, midnight.getTime() - now.getTime());
}

export function formatCountdownMS(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatCountdownHMS(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatDurationMMSS(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = clamped % 60;
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// Deterministic Mulberry32 PRNG for daily-refreshing reproducible quiz sets
function hashStringToSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededShuffle<T>(items: T[], seedStr: string): T[] {
  const arr = [...items];
  const rand = mulberry32(hashStringToSeed(seedStr));
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function isOfficialDailyDefaultConfig(config: DailyQuizConfig): boolean {
  return (
    config.questionCount === 10 &&
    config.subjectSlug === 'all' &&
    config.topic === 'all' &&
    config.difficulty === 'all' &&
    config.yearFrom === 1995 &&
    config.yearTo === 2025 &&
    config.timeBucket === 'all' &&
    !config.onlyUnattempted
  );
}

export function generateDailyQuizQuestions(
  allQuestions: ParsedQuestion[],
  config: DailyQuizConfig,
  dateKey: string,
  outcomes: OutcomesByQuestionId,
  refreshNonce: number = 0
): ParsedQuestion[] {
  const usable = allQuestions.filter((q) => {
    if (q.answerStatus === 'dropped') return false;
    if (q.year < config.yearFrom || q.year > config.yearTo) return false;
    if (config.subjectSlug !== 'all' && q.subjectSlug !== config.subjectSlug) return false;
    if (config.topic !== 'all' && q.topic !== config.topic) return false;
    if (config.difficulty !== 'all' && q.difficulty !== config.difficulty) return false;
    if (config.timeBucket !== 'all' && q.timeBucket !== config.timeBucket) return false;
    if (config.onlyUnattempted && outcomes[q.id]) return false;
    return true;
  });

  // For the official daily default, ensure balanced representation across GS subjects
  if (isOfficialDailyDefaultConfig(config) && refreshNonce === 0) {
    const gsSubjects: SubjectSlug[] = ['polity', 'economy', 'history', 'geography', 'environment', 'science', 'current'];
    const pickedIds = new Set<string>();
    const result: ParsedQuestion[] = [];
    const recentPool = usable.filter((q) => q.year >= 2013);

    for (const slug of gsSubjects) {
      const candidates = seededShuffle(
        recentPool.filter((q) => q.subjectSlug === slug),
        `daily-${dateKey}-${slug}`
      );
      if (candidates.length > 0) {
        result.push(candidates[0]);
        pickedIds.add(candidates[0].id);
      }
    }

    const remainderPool = seededShuffle(
      recentPool.filter((q) => !pickedIds.has(q.id)),
      `daily-${dateKey}-extra`
    );
    for (const q of remainderPool) {
      if (result.length >= config.questionCount) break;
      result.push(q);
    }
    return result;
  }

  const seed = `daily-${dateKey}-n${refreshNonce}-${config.subjectSlug}-${config.topic}-${config.difficulty}-${config.yearFrom}-${config.yearTo}-${config.timeBucket}`;
  return seededShuffle(usable, seed).slice(0, config.questionCount);
}

export function generateMockQuizQuestions(
  allQuestions: ParsedQuestion[],
  config: MockQuizConfig,
  seedSuffix: string
): ParsedQuestion[] {
  let pool = allQuestions.filter((q) => {
    if (config.year !== 'all' && q.year !== config.year) return false;
    if (config.subjectSlug !== 'all' && q.subjectSlug !== config.subjectSlug) return false;
    if (config.difficulty !== 'all' && q.difficulty !== config.difficulty) return false;
    return true;
  });

  // If picking a specific full year paper, keep official question order
  if (config.year !== 'all' && config.subjectSlug === 'all' && config.difficulty === 'all') {
    return pool.slice(0, config.questionCount);
  }

  // Filter out dropped questions for mixed mocks
  pool = pool.filter((q) => q.answerStatus !== 'dropped');
  return seededShuffle(pool, `mock-${config.presetName}-${seedSuffix}`).slice(0, config.questionCount);
}

export function buildDailyQuizTitle(config: DailyQuizConfig, isOfficial: boolean): string {
  if (isOfficial) return 'Daily Prelims Challenge';
  const parts: string[] = [];
  if (config.subjectSlug !== 'all') parts.push(SUBJECT_LABELS[config.subjectSlug]);
  if (config.difficulty !== 'all') parts.push(config.difficulty);
  parts.push(`${config.questionCount}Q Custom Daily`);
  return parts.join(' · ').slice(0, 120);
}
