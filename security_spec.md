# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every document under `/users/{userId}` and its subcollections (`bookmarks`, `quizAttempts`, `yearProgress`) is strictly readable and writable ONLY by the verified authenticated user whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. **Master Gate Parent Existence**: No `Bookmark`, `QuizAttempt`, or `YearProgress` document can exist unless its parent `/users/{userId}` document exists (or is atomically created in the same batch via `existsAfter`).
3. **Immutable Identity & Creation Timestamps**: `uid`, `userId`, `questionId`, `id`, `year`, and `createdAt` cannot be modified after creation. `QuizAttempt` records are strictly immutable once created (cannot be updated).
4. **Strict Key & Size Boundaries**: Every write validates `keys().hasAll(...) && keys().hasOnly(...)` to block shadow fields, enforces `.size()` limits on all strings and maps, and checks numeric bounds (`1995 <= year <= 2025`, `1 <= dailyGoal <= 100`, `0 <= totalQuestions <= 150`).
5. **Temporal Integrity**: `createdAt` on create and `updatedAt` on create/update must strictly equal `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Cross-User Read (`GET /users/victimUid`)**: Authenticated user `attackerUid` attempts to read `victimUid`'s profile.
2. **Cross-User Bookmark Write (`CREATE /users/victimUid/bookmarks/q_2025_1`)**: Authenticated user creates a bookmark under another user's path.
3. **Identity Spoofing in Payload (`CREATE /users/attackerUid/bookmarks/q_2025_1` with `userId: "victimUid"`)**: Payload `userId` mismatches auth UID.
4. **Ghost / Shadow Field Injection (`CREATE /users/attackerUid` with `isAdmin: true`)**: Extra undocumented field added to payload.
5. **Unverified Email Bypass (`CREATE /users/attackerUid` with `email_verified: false`)**: Unverified auth token attempts write.
6. **Client Timestamp Spoofing (`CREATE /users/attackerUid/quizAttempts/att1` with backdated `createdAt`)**: `createdAt != request.time`.
7. **ID Poisoning (`CREATE /users/attackerUid/bookmarks/<1500-char-id>`)**: Document ID fails regex/length guard.
8. **Immutable Field Tampering (`UPDATE /users/attackerUid` changing `uid` or `createdAt`)**: Attempts to mutate immutable field.
9. **Attempt Tampering (`UPDATE /users/attackerUid/quizAttempts/att1` changing `score`)**: Attempts to alter immutable quiz score.
10. **Blanket Collection Listing (`LIST /users`)**: Authenticated user attempts to list all users.
11. **Year Bucket Overflow (`CREATE /users/attackerUid/yearProgress/2025` with > 155 outcomes or invalid year `1800`)**: Violates year range or map bound.
12. **Note Size Exhaustion (`UPDATE /users/attackerUid/bookmarks/q_2025_1` with 2000-char `note`)**: Violates `note.size() <= 500`.
