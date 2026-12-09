import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { db } from '../firebase';
import type {
  BookmarkItem,
  OutcomesByQuestionId,
  ParsedQuestion,
  QuestionOutcome,
  QuizAttemptRecord,
  SubjectSlug,
  SubjectStatsMap,
  UserProfileDoc,
} from '../types/pyq';
import { OperationType, handleFirestoreError } from '../utils/firestoreErrors';
import { SUBJECT_SLUGS } from '../utils/questionParser';
import { getLocalDateKey, getYesterdayDateKey } from '../utils/quizEngine';

const LOCAL_STORAGE_KEY = 'civix_pyq_local_state_v1';
const LEGACY_LOCAL_STORAGE_KEY = 'sankalp_pyq_local_state_v1';
const LOCAL_TOPICS_CACHE_KEY = 'civix_attempt_topics_v1';

export interface AppProgressState {
  profile: UserProfileDoc;
  bookmarks: Record<string, BookmarkItem>;
  attempts: QuizAttemptRecord[];
  outcomes: OutcomesByQuestionId;
}

export function loadAttemptTopicsCache(): Record<string, string[]> {
  try {
    const raw = localStorage.getItem(LOCAL_TOPICS_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const out: Record<string, string[]> = {};
    for (const [id, list] of Object.entries(parsed)) {
      if (Array.isArray(list)) {
        out[id] = list.filter((t): t is string => typeof t === 'string' && t.trim().length > 0);
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function saveAttemptTopicsToCache(attemptId: string, topics?: string[]): void {
  if (!topics || topics.length === 0) return;
  try {
    const existing = loadAttemptTopicsCache();
    existing[attemptId] = topics.slice(0, 12);
    localStorage.setItem(LOCAL_TOPICS_CACHE_KEY, JSON.stringify(existing));
  } catch {
    // ignore storage quota errors
  }
}

export function clearAttemptTopicsCache(): void {
  try {
    localStorage.removeItem(LOCAL_TOPICS_CACHE_KEY);
  } catch {
    // ignore
  }
}

export function createEmptySubjectStats(): SubjectStatsMap {
  return {
    polity: { attempted: 0, correct: 0 },
    economy: { attempted: 0, correct: 0 },
    history: { attempted: 0, correct: 0 },
    geography: { attempted: 0, correct: 0 },
    environment: { attempted: 0, correct: 0 },
    science: { attempted: 0, correct: 0 },
    current: { attempted: 0, correct: 0 },
    aptitude: { attempted: 0, correct: 0 },
  };
}

export function createDefaultProfile(uid: string, displayName: string): UserProfileDoc {
  const safeName = (displayName || 'Aspirant').trim().slice(0, 100) || 'Aspirant';
  return {
    uid,
    displayName: safeName,
    totalAttempted: 0,
    totalCorrect: 0,
    totalTimeSpentSec: 0,
    currentStreak: 0,
    longestStreak: 0,
    lastActiveDate: '',
    dailyGoal: 10,
    subjectStats: createEmptySubjectStats(),
  };
}

function normalizeSubjectStats(raw: unknown): SubjectStatsMap {
  const base = createEmptySubjectStats();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, { attempted?: unknown; correct?: unknown }>;
  for (const slug of SUBJECT_SLUGS) {
    const entry = obj[slug];
    if (entry && typeof entry === 'object') {
      const attempted = Math.max(0, Math.floor(Number(entry.attempted) || 0));
      const correct = Math.min(attempted, Math.max(0, Math.floor(Number(entry.correct) || 0)));
      base[slug] = { attempted, correct };
    }
  }
  return base;
}

function timestampToMs(val: unknown): number {
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  if (typeof val === 'number') return val;
  return Date.now();
}

export function loadLocalProgressState(): AppProgressState {
  try {
    const raw =
      localStorage.getItem(LOCAL_STORAGE_KEY) || localStorage.getItem(LEGACY_LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppProgressState>;
      const topicsCache = loadAttemptTopicsCache();
      const attempts = Array.isArray(parsed.attempts)
        ? parsed.attempts.map((a) => ({
            ...a,
            topics: a.topics && a.topics.length > 0 ? a.topics : topicsCache[a.id],
          }))
        : [];
      return {
        profile: parsed.profile
          ? {
              ...createDefaultProfile('local_guest', 'Guest Learner'),
              ...parsed.profile,
              subjectStats: normalizeSubjectStats(parsed.profile.subjectStats),
            }
          : createDefaultProfile('local_guest', 'Guest Learner'),
        bookmarks: parsed.bookmarks || {},
        attempts,
        outcomes: parsed.outcomes || {},
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    profile: createDefaultProfile('local_guest', 'Guest Learner'),
    bookmarks: {},
    attempts: [],
    outcomes: {},
  };
}

export function saveLocalProgressState(state: AppProgressState): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export async function loadCloudProgressState(
  uid: string,
  displayName: string
): Promise<AppProgressState> {
  const userPath = `users/${uid}`;
  let profile = createDefaultProfile(uid, displayName);

  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (snap.exists()) {
      const data = snap.data();
      profile = {
        uid,
        displayName: String(data.displayName || displayName || 'Aspirant').slice(0, 100),
        totalAttempted: Math.max(0, Math.floor(Number(data.totalAttempted) || 0)),
        totalCorrect: Math.max(0, Math.floor(Number(data.totalCorrect) || 0)),
        totalTimeSpentSec: Math.max(0, Math.floor(Number(data.totalTimeSpentSec) || 0)),
        currentStreak: Math.max(0, Math.floor(Number(data.currentStreak) || 0)),
        longestStreak: Math.max(0, Math.floor(Number(data.longestStreak) || 0)),
        lastActiveDate: String(data.lastActiveDate || '').slice(0, 10),
        dailyGoal: Math.min(100, Math.max(1, Math.floor(Number(data.dailyGoal) || 10))),
        subjectStats: normalizeSubjectStats(data.subjectStats),
      };
    } else {
      await setDoc(doc(db, 'users', uid), {
        uid: profile.uid,
        displayName: profile.displayName,
        totalAttempted: 0,
        totalCorrect: 0,
        totalTimeSpentSec: 0,
        currentStreak: 0,
        longestStreak: 0,
        lastActiveDate: '',
        dailyGoal: 10,
        subjectStats: profile.subjectStats,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  const bookmarks: Record<string, BookmarkItem> = {};
  const bookmarksPath = `users/${uid}/bookmarks`;
  try {
    const bq = query(collection(db, 'users', uid, 'bookmarks'), where('userId', '==', uid), limit(500));
    const bSnap = await getDocs(bq);
    bSnap.forEach((docSnap) => {
      const d = docSnap.data();
      bookmarks[docSnap.id] = {
        questionId: String(d.questionId || docSnap.id),
        userId: String(d.userId || uid),
        year: Number(d.year) || 2025,
        subject: String(d.subject || ''),
        topic: String(d.topic || ''),
        difficulty: (d.difficulty as BookmarkItem['difficulty']) || 'Medium',
        note: String(d.note || ''),
        createdAtMs: timestampToMs(d.createdAt),
        updatedAtMs: timestampToMs(d.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, bookmarksPath);
  }

  const topicsCache = loadAttemptTopicsCache();
  const attempts: QuizAttemptRecord[] = [];
  const attemptsPath = `users/${uid}/quizAttempts`;
  try {
    const aq = query(collection(db, 'users', uid, 'quizAttempts'), where('userId', '==', uid), limit(100));
    const aSnap = await getDocs(aq);
    aSnap.forEach((docSnap) => {
      const d = docSnap.data();
      const attId = String(d.id || docSnap.id);
      attempts.push({
        id: attId,
        userId: String(d.userId || uid),
        mode: (d.mode as QuizAttemptRecord['mode']) || 'daily',
        title: String(d.title || 'Practice Quiz'),
        dateKey: String(d.dateKey || ''),
        score: Number(d.score) || 0,
        maxScore: Number(d.maxScore) || 0,
        correctCount: Number(d.correctCount) || 0,
        incorrectCount: Number(d.incorrectCount) || 0,
        unansweredCount: Number(d.unansweredCount) || 0,
        totalQuestions: Number(d.totalQuestions) || 1,
        timeSpentSec: Number(d.timeSpentSec) || 0,
        negativeMarking: Boolean(d.negativeMarking),
        topics: topicsCache[attId],
        createdAtMs: timestampToMs(d.createdAt),
      });
    });
    attempts.sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, attemptsPath);
  }

  const outcomes: OutcomesByQuestionId = {};
  const yearPath = `users/${uid}/yearProgress`;
  try {
    const yq = query(collection(db, 'users', uid, 'yearProgress'), where('userId', '==', uid), limit(35));
    const ySnap = await getDocs(yq);
    ySnap.forEach((docSnap) => {
      const d = docSnap.data();
      if (d.outcomes && typeof d.outcomes === 'object') {
        const map = d.outcomes as Record<string, string>;
        for (const [qId, status] of Object.entries(map)) {
          if (status === 'correct' || status === 'incorrect') {
            outcomes[qId] = status;
          }
        }
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, yearPath);
  }

  return { profile, bookmarks, attempts, outcomes };
}

export async function cloudToggleBookmark(
  uid: string,
  question: ParsedQuestion,
  currentlyBookmarked: boolean
): Promise<BookmarkItem | null> {
  const path = `users/${uid}/bookmarks/${question.id}`;
  const ref = doc(db, 'users', uid, 'bookmarks', question.id);

  if (currentlyBookmarked) {
    try {
      await deleteDoc(ref);
      return null;
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  } else {
    const item: BookmarkItem = {
      questionId: question.id,
      userId: uid,
      year: question.year,
      subject: question.subject.slice(0, 60),
      topic: question.topic.slice(0, 80),
      difficulty: question.difficulty,
      note: '',
      createdAtMs: Date.now(),
      updatedAtMs: Date.now(),
    };
    try {
      await setDoc(ref, {
        questionId: item.questionId,
        userId: item.userId,
        year: item.year,
        subject: item.subject,
        topic: item.topic,
        difficulty: item.difficulty,
        note: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return item;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }
}

export async function cloudUpdateBookmarkNote(
  uid: string,
  questionId: string,
  note: string
): Promise<string> {
  const cleanNote = note.trim().slice(0, 500);
  const path = `users/${uid}/bookmarks/${questionId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'bookmarks', questionId), {
      note: cleanNote,
      updatedAt: serverTimestamp(),
    });
    return cleanNote;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cloudUpdateDailyGoal(uid: string, dailyGoal: number): Promise<number> {
  const clamped = Math.min(100, Math.max(1, Math.floor(dailyGoal)));
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      dailyGoal: clamped,
      updatedAt: serverTimestamp(),
    });
    return clamped;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function computeUpdatedProgressAfterSession(
  currentState: AppProgressState,
  attempt: QuizAttemptRecord,
  questionResults: Array<{ question: ParsedQuestion; outcome: QuestionOutcome }>
): {
  nextProfile: UserProfileDoc;
  nextOutcomes: OutcomesByQuestionId;
  touchedYears: number[];
} {
  const prev = currentState.profile;
  const today = getLocalDateKey();
  const yesterday = getYesterdayDateKey();

  let nextStreak = prev.currentStreak;
  if (prev.lastActiveDate === today) {
    nextStreak = Math.max(1, prev.currentStreak);
  } else if (prev.lastActiveDate === yesterday) {
    nextStreak = prev.currentStreak + 1;
  } else {
    nextStreak = 1;
  }
  const nextLongest = Math.max(prev.longestStreak, nextStreak);

  const nextSubjectStats: SubjectStatsMap = {
    polity: { ...prev.subjectStats.polity },
    economy: { ...prev.subjectStats.economy },
    history: { ...prev.subjectStats.history },
    geography: { ...prev.subjectStats.geography },
    environment: { ...prev.subjectStats.environment },
    science: { ...prev.subjectStats.science },
    current: { ...prev.subjectStats.current },
    aptitude: { ...prev.subjectStats.aptitude },
  };

  let deltaAttempted = 0;
  let deltaCorrect = 0;
  const nextOutcomes = { ...currentState.outcomes };
  const touchedYearsSet = new Set<number>();

  for (const { question, outcome } of questionResults) {
    deltaAttempted += 1;
    if (outcome === 'correct') deltaCorrect += 1;
    const slug: SubjectSlug = question.subjectSlug;
    nextSubjectStats[slug].attempted += 1;
    if (outcome === 'correct') {
      nextSubjectStats[slug].correct += 1;
    }
    nextOutcomes[question.id] = outcome;
    touchedYearsSet.add(question.year);
  }

  const nextProfile: UserProfileDoc = {
    ...prev,
    totalAttempted: prev.totalAttempted + deltaAttempted,
    totalCorrect: Math.min(
      prev.totalAttempted + deltaAttempted,
      prev.totalCorrect + deltaCorrect
    ),
    totalTimeSpentSec: prev.totalTimeSpentSec + Math.max(0, Math.floor(attempt.timeSpentSec)),
    currentStreak: nextStreak,
    longestStreak: nextLongest,
    lastActiveDate: today,
    subjectStats: nextSubjectStats,
  };

  return {
    nextProfile,
    nextOutcomes,
    touchedYears: Array.from(touchedYearsSet),
  };
}

export async function cloudRecordSession(
  uid: string,
  attempt: QuizAttemptRecord,
  nextProfile: UserProfileDoc,
  nextOutcomes: OutcomesByQuestionId,
  touchedYears: number[],
  allQuestionsByYear: Map<number, ParsedQuestion[]>
): Promise<void> {
  const batch = writeBatch(db);

  // 1. Update aggregate user profile
  const userRef = doc(db, 'users', uid);
  batch.update(userRef, {
    totalAttempted: nextProfile.totalAttempted,
    totalCorrect: nextProfile.totalCorrect,
    totalTimeSpentSec: nextProfile.totalTimeSpentSec,
    currentStreak: nextProfile.currentStreak,
    longestStreak: nextProfile.longestStreak,
    lastActiveDate: nextProfile.lastActiveDate,
    subjectStats: nextProfile.subjectStats,
    updatedAt: serverTimestamp(),
  });

  // 2. Create immutable quizAttempt record
  const attemptRef = doc(db, 'users', uid, 'quizAttempts', attempt.id);
  batch.set(attemptRef, {
    id: attempt.id,
    userId: uid,
    mode: attempt.mode,
    title: attempt.title.slice(0, 120),
    dateKey: attempt.dateKey,
    score: Number(attempt.score.toFixed(2)),
    maxScore: Number(attempt.maxScore.toFixed(2)),
    correctCount: attempt.correctCount,
    incorrectCount: attempt.incorrectCount,
    unansweredCount: attempt.unansweredCount,
    totalQuestions: attempt.totalQuestions,
    timeSpentSec: attempt.timeSpentSec,
    negativeMarking: attempt.negativeMarking,
    createdAt: serverTimestamp(),
  });

  // 3. Upsert affected yearProgress buckets (max 31 docs lifetime)
  for (const year of touchedYears) {
    const yearQuestions = allQuestionsByYear.get(year) || [];
    const yearOutcomes: Record<string, QuestionOutcome> = {};
    for (const q of yearQuestions) {
      const status = nextOutcomes[q.id];
      if (status) {
        yearOutcomes[q.id] = status;
      }
    }
    const yearRef = doc(db, 'users', uid, 'yearProgress', String(year));
    batch.set(yearRef, {
      year,
      userId: uid,
      outcomes: yearOutcomes,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/batchSession`);
  }
}

export async function cloudResetProgress(uid: string, currentState: AppProgressState): Promise<void> {
  const emptyStats = createEmptySubjectStats();
  const userRef = doc(db, 'users', uid);

  try {
    const batch = writeBatch(db);
    batch.update(userRef, {
      totalAttempted: 0,
      totalCorrect: 0,
      totalTimeSpentSec: 0,
      currentStreak: 0,
      longestStreak: 0,
      lastActiveDate: '',
      subjectStats: emptyStats,
      updatedAt: serverTimestamp(),
    });

    // Delete attempts and yearProgress docs (chunked if needed, max 100+31 = 131 < 500 batch limit)
    for (const att of currentState.attempts.slice(0, 200)) {
      batch.delete(doc(db, 'users', uid, 'quizAttempts', att.id));
    }
    const yearsToClear = new Set<number>();
    for (const qId of Object.keys(currentState.outcomes)) {
      const yr = Number(qId.slice(2, 6));
      if (yr >= 1995 && yr <= 2025) yearsToClear.add(yr);
    }
    for (const yr of yearsToClear) {
      batch.delete(doc(db, 'users', uid, 'yearProgress', String(yr)));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/reset`);
  }
}
