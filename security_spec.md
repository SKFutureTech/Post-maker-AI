# VYAPARPOST AI — Security Specification

## 1. Data Invariants
1. **User Isolation & PII Protection**: Only the authenticated user (`request.auth.uid == userId`) or verified admin (`mrokfriend07@gmail.com` with `email_verified == true`) may read a user's `users/{userId}` document.
2. **No Self-Allocated Credits or Plans**: On `users/{userId}` creation, `plan` must equal `'free'` and `credits` must equal `25`. On updates by non-admins, `plan` cannot change and `credits` can never increase or drop below `0`.
3. **Immutable Audit Ledger**: `creditTransactions/{txId}` records are append-only (`update` and `delete` always denied). Non-admin users can only write negative debit entries (`-10 <= delta < 0`) or the exact initial `'signup_bonus'` (`delta == 25`).
4. **Owner-Scoped Resources**: `brands`, `designs`, and `generations` strictly enforce `ownerId == request.auth.uid` on create, read, list, update, and delete. `ownerId` and `createdAt` are immutable after creation.
5. **Temporal Integrity & Path Hardening**: Every `create` requires `createdAt == request.time`, every `update` requires `updatedAt == request.time`, and every document ID matches `^[a-zA-Z0-9_\-]+$` (`<= 128` chars).

## 2. Adversarial Payloads ("Dirty Dozen")
1. **Self-Assigned Pro Plan**: `{ uid: "u1", plan: "pro", credits: 25, ... }` on `users/u1` create -> **REJECTED** (`plan == 'free'`).
2. **Inflated Signup Credits**: `{ uid: "u1", plan: "free", credits: 99999, ... }` on `users/u1` create -> **REJECTED** (`credits == 25`).
3. **Client Credit Top-Up**: `updateDoc(users/u1, { credits: 500 })` -> **REJECTED** (`credits < existing.credits`).
4. **Negative Credit Balance**: `updateDoc(users/u1, { credits: -5 })` -> **REJECTED** (`credits >= 0`).
5. **Ghost Field Injection**: `create(brands/b1, { ..., isVerified: true })` -> **REJECTED** (`hasOnly` check).
6. **Cross-Tenant Brand Read**: User B calling `get(brands/brandOfUserA)` -> **REJECTED** (`ownerId == request.auth.uid`).
7. **Unscoped List Query**: User B calling `getDocs(collection(db, 'designs'))` without `where('ownerId', '==', 'uB')` -> **REJECTED** (`allow list` checks `resource.data.ownerId`).
8. **Positive Credit Transaction Forgery**: `create(creditTransactions/tx1, { type: 'ai_post', delta: 100 })` -> **REJECTED** (`delta < 0`).
9. **Transaction Ledger Tampering**: `updateDoc(creditTransactions/tx1, { delta: 0 })` -> **REJECTED** (`allow update: if false`).
10. **Owner Reassignment**: `updateDoc(designs/d1, { ownerId: 'victimUid' })` -> **REJECTED** (`incoming.ownerId == existing.ownerId`).
11. **Unverified Email Admin Spoof**: Token with `email: 'mrokfriend07@gmail.com'` and `email_verified: false` -> **REJECTED** (`email_verified == true`).
12. **ID Poisoning**: `create(designs/<2000-char-id>, ...)` -> **REJECTED** (`isValidId` length <= 128).
