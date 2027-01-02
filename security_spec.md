# Portfolio Developer Mode — Firestore Security Spec

## 1. Data Invariants
- Public clients may only read `/works/{workId}` records whose `status` equals `'published'`. Draft works (`status == 'draft'`) are readable only by the server via `firebase-admin` after verifying the `httpOnly` developer session cookie.
- Public clients may only read `/settings/visibility` (`get` only, no collection `list`); all other `/settings/*` documents are denied.
- Zero client SDK writes (`create`, `update`, `delete`) are permitted on any collection in Firestore.
- All add, edit, delete, reorder, publish/draft, visibility toggle, and image signature operations execute exclusively on Express server routes protected by `httpOnly` developer session cookie + same-origin checks, writing to Firestore with `firebase-admin` (`FIREBASE_SERVICE_ACCOUNT`).
- Unspecified collections default to deny read and write (`allow read, write: if false;`).

## 2. Adversarial Verification (All Client Attempts Must Yield Expected Access)
1. Unauthenticated client creates `/works/new-work` -> denied (`allow create: if false`).
2. Signed-in or forged-token client creates/updates/deletes `/works/any` -> denied (`allow create, update, delete: if false`).
3. Client calls `list` on `/works` without `where('status', '==', 'published')` -> denied (`allow list: if resource.data.status == 'published'`).
4. Client calls `get` on a `draft` work document -> denied (`existing().status == 'published'`).
5. Client calls `get` with malformed document ID (`> 128` chars or invalid characters) -> denied (`!isValidId(workId)`).
6. Client calls `get` on `/settings/visibility` -> allowed (`settingId == 'visibility'`); client calls `list` on `/settings` or `get` on `/settings/other` or writes `/settings/visibility` -> denied.
7. Client attempts to read/write any other collection -> denied by global safety net (`match /{document=**}`).
