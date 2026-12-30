# Portfolio Developer Mode — Firestore Security Spec

## 1. Data Invariants
- Public visitors may only read `/works/{workId}` records whose `status` equals `'published'`. Draft works (`status == 'draft'`) are readable only by verified admins.
- All writes (`create`, `update`, `delete`) to `/works/{workId}` require a verified admin identity (`request.auth.token.email_verified == true` matching the bootstrapped portfolio admin email or `/admins/{uid}`) plus strict server-side `httpOnly` cookie authorization in Express routes.
- `ownerId` and `createdAt` are immutable once created; `updatedAt` must equal `request.time` on updates.
- Every string and array field is bounded in length (`titleEn` 1..140, `descriptionEn` 1..4000, `images` 0..12, `deliverables` 0..10) to prevent resource exhaustion.
- `/admins/{adminUid}` cannot be created, updated, or deleted from client SDKs.

## 2. Adversarial "Dirty Dozen" Payloads (All Must Yield PERMISSION_DENIED)
1. Unauthenticated visitor creates `/works/new-work` -> denied (`!isAdmin()`).
2. Non-admin signed-in user creates `/works/new-work` with `status: 'published'` -> denied (`!isAdmin()`).
3. Unauthenticated visitor lists `/works` without `where('status', '==', 'published')` -> denied (`allow list` requires `resource.data.status == 'published'` or `isAdmin()`).
4. Unauthenticated visitor calls `getDoc` on a `draft` work -> denied (`existing().status == 'published' || isAdmin()`).
5. Admin creates work with an oversized `workId` (`> 128` chars or invalid characters like `../x`) -> denied (`!isValidId(workId)`).
6. Admin creates work with a shadow field `isFeaturedSuperAdmin: true` -> denied (`keys().hasOnly(...)`).
7. Admin creates work with invalid `category: 'Video'` -> denied (`category in [...]`).
8. Admin creates work with malformed `year: '2026abc'` -> denied (`!year.matches('^[0-9]{4}$')`).
9. Admin creates work with `images` array containing `13` items -> denied (`images.size() <= 12`).
10. Admin creates work with backdated `createdAt` not equal to `request.time` -> denied.
11. Admin updates existing work changing `ownerId` or `createdAt` -> denied (`incoming().ownerId == existing().ownerId`, `incoming().createdAt == existing().createdAt`).
12. Signed-in user attempts to write `/admins/{theirUid}` to escalate privileges -> denied (`allow write: if false`).
