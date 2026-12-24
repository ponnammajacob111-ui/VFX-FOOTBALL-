# VFX Football Security Spec & Invariants

## 1. Data Invariants
1. **Private User Profile (`users/{userId}`)**: Contains user `email` (PII). Strictly readable and writable only by `request.auth.uid == userId`. `userId` and `createdAt` are immutable.
2. **Cloud Save (`users/{userId}/save/{saveId}`)**: Strictly owned by `userId`. Only `saveId == 'fc27'` (valid ID) is allowed. Currencies/arrays are type- and size-bounded (`ownedCardIds.size() <= 250`, `lineupCardIds.size() <= 11`, `redeemedPromoCodes.size() <= 50`, `quests.size() <= 40`). `ownerId` is immutable.
3. **Friend Codes (`friendCodes/{code}`)**: Public non-PII lookup doc (`userId`, `code`, `displayName`, `teamName`, `ovr`). No `list` allowed (lookup by exact 6–10 char code only). Only the owner (`userId == request.auth.uid`) may create or update.
4. **Friends List (`users/{userId}/friends/{friendId}`)**: Strictly owner-scoped (`ownerId == request.auth.uid` and path `{userId} == request.auth.uid`).
5. **Friend Chat (`conversations/{convId}` & `messages/{messageId}`)**: Strictly restricted to `participantA` and `participantB`. Creating a message checks the parent conversation via `get()` (Master Gate) and forces `senderId == request.auth.uid`. Messages are immutable (no update/delete).
6. **Global Lobby Chat (`globalChat/{messageId}`)**: Signed-in users can read/list bounded messages and create their own (`senderId == request.auth.uid`). Messages are immutable (no update/delete).

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated write to `/users/u1/save/fc27`
2. User `u1` reading `/users/u2` (PII leak)
3. User `u1` modifying `ownerId` on `/users/u1/save/fc27` to `u2`
4. Shadow field injection `{ isAdmin: true }` on `/users/u1`
5. Oversized `ownedCardIds` (> 250 elements) on `/users/u1/save/fc27`
6. Spoofed `senderId: "u2"` when `u1` creates a chat message
7. User `u3` reading `/conversations/u1_u2` or its messages
8. Forged client `createdAt` timestamp (`!= request.time`) on message creation
9. Editing an already-sent message inside `/globalChat/{id}`
10. Blank/oversized (> 400 chars) chat message text
11. Poisoned document ID (`"a".repeat(200)` or `"bad/id$!"`) on any single-doc op
12. Blanket `list` scraping of `/users` or `/friendCodes`
