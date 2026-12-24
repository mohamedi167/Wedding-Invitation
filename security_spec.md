# Security Specification — Wedding Invitation

## 1. Data Invariants
- No admin email or password is ever stored in source code, config, or security rules. Admin identity is determined solely by the presence of `/admins/{request.auth.uid}` created manually in Firebase Console.
- Guests (unauthenticated or non-admin signed-in users) may only perform `get` on `/weddings/{slug}` when `resource != null && resource.data.isActive == true`.
- Guests can NEVER `list`, `create`, `update`, or `delete` documents in `/weddings`.
- Clients can NEVER `list`, `create`, `update`, or `delete` documents in `/admins`. A signed-in user may only `get` their own `/admins/{request.auth.uid}` document to verify dashboard access.
- Every `slug` document ID must match `^[a-z0-9]+(?:-[a-z0-9]+)*$` (length 3–80) and match `data.slug` on create and remain immutable on update.
- `ownerUid` and `createdAt` are immutable after create; `createdAt` and `updatedAt` must equal `request.time`.
- All string fields enforce strict `.size()` bounds synchronized with `firebase-blueprint.json`.
- `mapUrl` and `musicUrl` must be empty `""` or start with `https://` / `http://`; `mapEmbedUrl` must be empty `""` or start with `https://`.
- Storage files under `/weddings/{slug}/{fileName}` allow guest `get` only when the matching Firestore wedding document has `isActive == true`; `list`, `write`, and `delete` are strictly restricted to `admins/{uid}` and audio MIME types (`audio/*`) under 20 MB.

## 2. The "Dirty Dozen" Attack Payloads
1. **Guest List Scrape**: Unauthenticated `list` on `/weddings` → must be `PERMISSION_DENIED`.
2. **Inactive Wedding Get**: Unauthenticated `get` on `/weddings/paused-event-a1b2` where `isActive: false` → must be `PERMISSION_DENIED`.
3. **Self-Admin Escalation**: Authenticated non-admin `setDoc('/admins/{myUid}', { role: 'admin' })` → must be `PERMISSION_DENIED`.
4. **Admin List Enumeration**: Signed-in non-admin `list` on `/admins` → must be `PERMISSION_DENIED`.
5. **Non-Admin Create Wedding**: Signed-in user not in `/admins` creates `/weddings/fake-pair-1234` → must be `PERMISSION_DENIED`.
6. **Shadow Field Injection**: Admin creates wedding with extra field `isVerified: true` → must be `PERMISSION_DENIED`.
7. **Slug Poisoning**: Admin creates `/weddings/bad..slug!!` or `slug` mismatch (`data.slug != docId`) → must be `PERMISSION_DENIED`.
8. **Immutable Owner Tamper**: Admin updates wedding changing `ownerUid` or `slug` or `createdAt` → must be `PERMISSION_DENIED`.
9. **Spoofed Client Timestamp**: Admin creates wedding with `createdAt: Timestamp(2020-01-01)` instead of `request.time` → must be `PERMISSION_DENIED`.
10. **Value Poisoning (Oversized String)**: Admin updates `loveText` with a 5,000-character string → must be `PERMISSION_DENIED`.
11. **Unsafe Scheme URL**: Admin updates `mapUrl` to `javascript:alert(1)` or `mapEmbedUrl` to `http://evil.example` → must be `PERMISSION_DENIED`.
12. **Storage Non-Admin Upload / Executable**: Non-admin uploads to `weddings/test-1234/song.mp3` or admin uploads `application/x-msdownload` over 20 MB → must be `PERMISSION_DENIED`.

## 3. Red Team Audit Matrix
- **Identity Spoofing**: Blocked (`ownerUid == request.auth.uid` on create, immutable on update, admin verified via `/admins/{uid}` existence).
- **Email Spoofing**: Blocked (rules never trust `request.auth.token.email`; UID lookup only).
- **Query Trust / Scraping**: Blocked (`allow list: if isAdmin();`).
- **Shadow Update / Value Poisoning**: Blocked (`isValidWedding(incoming())` + `keys().hasAll/hasOnly` on create + `affectedKeys().hasOnly` on update).
- **Resource Poisoning**: Blocked (`isValidSlug` + bounded `.size()` on every single string field + 20 MB audio upload cap in Storage).
