export type OptionKey = 'a' | 'b' | 'c' | 'd';

export type SubjectSlug =
  | 'polity'
  | 'economy'
  | 'history'
  | 'geography'
  | 'environment'
  | 'science'
  | 'current'
  | 'aptitude';

export type DifficultyLevel = 'Easy' | 'Medium' | 'Hard';

export type TimeBucket = 'quick' | 'standard' | 'deep';

export type AnswerStatus = 'valid' | 'dropped' | 'ambiguous' | 'clarified';

export interface RawQuestionItem {
  question_number: number;
  question: string;
  answer: string;
}

export interface ParsedQuestion {
  id: string; // e.g. q_2025_1
  index: number;
  year: number;
  questionNumber: number;
  stem: string;
  options: Record<OptionKey, string>;
  rawAnswer: string;
  correctOptions: OptionKey[];
  answerStatus: AnswerStatus;
  answerNote?: string;
  subjectSlug: SubjectSlug;
  subject: string;
  topic: string;
  difficulty: DifficultyLevel;
  estimatedTimeSec: number;
  timeBucket: TimeBucket;
}

export type AppView = 'dashboard' | 'progress' | 'bank' | 'articles' | 'bookmarks';

export type QuizMode = 'daily' | 'custom_daily' | 'mock' | 'bank';

export interface DailyQuizConfig {
  questionCount: number;
  subjectSlug: SubjectSlug | 'all';
  topic: string; // 'all' or specific topic
  difficulty: DifficultyLevel | 'all';
  yearFrom: number;
  yearTo: number;
  timeBucket: TimeBucket | 'all';
  timed: boolean;
  minutesLimit: number;
  instantFeedback: boolean;
  onlyUnattempted: boolean;
}

export interface MockQuizConfig {
  presetName: string;
  questionCount: number;
  durationMinutes: number;
  year: number | 'all';
  subjectSlug: SubjectSlug | 'all';
  difficulty: DifficultyLevel | 'all';
  negativeMarking: boolean; // +2 / -0.66
}

export interface SubjectStatBucket {
  attempted: number;
  correct: number;
}

export type SubjectStatsMap = Record<SubjectSlug, SubjectStatBucket>;

export interface UserProfileDoc {
  uid: string;
  displayName: string;
  totalAttempted: number;
  totalCorrect: number;
  totalTimeSpentSec: number;
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: string; // YYYY-MM-DD or ''
  dailyGoal: number;
  subjectStats: SubjectStatsMap;
}

export interface BookmarkItem {
  questionId: string;
  userId: string;
  year: number;
  subject: string;
  topic: string;
  difficulty: DifficultyLevel;
  note: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface QuizAttemptRecord {
  id: string;
  userId: string;
  mode: QuizMode;
  title: string;
  dateKey: string;
  score: number;
  maxScore: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  totalQuestions: number;
  timeSpentSec: number;
  negativeMarking: boolean;
  topics?: string[];
  createdAtMs: number;
}

export type QuestionOutcome = 'correct' | 'incorrect';

export type OutcomesByQuestionId = Record<string, QuestionOutcome>;

export interface ActiveQuizSession {
  sessionId: string;
  mode: QuizMode;
  title: string;
  dateKey: string;
  questions: ParsedQuestion[];
  timed: boolean;
  durationSec: number;
  instantFeedback: boolean;
  negativeMarking: boolean;
  isOfficialDaily: boolean;
}
