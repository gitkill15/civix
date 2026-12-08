// Security rules verification test specification covering the Dirty Dozen adversarial payloads.
// Intended for execution with @firebase/rules-unit-testing when a Firestore Emulator is running.

export interface RulesTestCase {
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'ALLOW' | 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: RulesTestCase[] = [
  {
    name: '1. Cross-user profile read denied',
    operation: 'get',
    path: '/users/victim_uid',
    auth: { uid: 'attacker_uid', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '2. Cross-user bookmark create denied',
    operation: 'create',
    path: '/users/victim_uid/bookmarks/q_2025_1',
    auth: { uid: 'attacker_uid', email_verified: true },
    payload: { questionId: 'q_2025_1', userId: 'attacker_uid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Identity spoofing in bookmark payload denied',
    operation: 'create',
    path: '/users/attacker_uid/bookmarks/q_2025_1',
    auth: { uid: 'attacker_uid', email_verified: true },
    payload: { questionId: 'q_2025_1', userId: 'victim_uid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '4. Ghost field injection (isAdmin) denied',
    operation: 'create',
    path: '/users/attacker_uid',
    auth: { uid: 'attacker_uid', email_verified: true },
    payload: { uid: 'attacker_uid', displayName: 'Test', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '5. Unverified email write denied',
    operation: 'create',
    path: '/users/attacker_uid',
    auth: { uid: 'attacker_uid', email_verified: false },
    payload: { uid: 'attacker_uid', displayName: 'Unverified' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '6. Client timestamp spoofing on quizAttempt denied',
    operation: 'create',
    path: '/users/attacker_uid/quizAttempts/att_1',
    auth: { uid: 'attacker_uid', email_verified: true },
    payload: { id: 'att_1', userId: 'attacker_uid', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '7. ID poisoning on bookmark document ID denied',
    operation: 'create',
    path: `/users/attacker_uid/bookmarks/${'a'.repeat(200)}`,
    auth: { uid: 'attacker_uid', email_verified: true },
    payload: { questionId: 'q_2025_1', userId: 'attacker_uid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. Immutable field tampering (uid) on profile update denied',
    operation: 'update',
    path: '/users/attacker_uid',
    auth: { uid: 'attacker_uid', email_verified: true },
    payload: { uid: 'other_uid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '9. Immutable quizAttempt score tampering denied',
    operation: 'update',
    path: '/users/attacker_uid/quizAttempts/att_1',
    auth: { uid: 'attacker_uid', email_verified: true },
    payload: { score: 200 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Blanket users collection list denied',
    operation: 'list',
    path: '/users',
    auth: { uid: 'attacker_uid', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Out-of-range year bucket (1800) denied',
    operation: 'create',
    path: '/users/attacker_uid/yearProgress/1800',
    auth: { uid: 'attacker_uid', email_verified: true },
    payload: { year: 1800, userId: 'attacker_uid', outcomes: {} },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Note size exhaustion (>500 chars) denied',
    operation: 'update',
    path: '/users/attacker_uid/bookmarks/q_2025_1',
    auth: { uid: 'attacker_uid', email_verified: true },
    payload: { note: 'x'.repeat(2000) },
    expected: 'PERMISSION_DENIED',
  },
];
