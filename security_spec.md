# Security Specification — Barta Real-Time Chat

## 1. Data Invariants

1. **User Identity Isolation**: A user can only create or modify their own `/users/{userId}` document (`request.auth.uid == userId`), and `/users/{userId}` contains zero PII (no `email`, `phone`, `address`).
2. **Username Ownership**: A `/usernames/{username}` document can only be claimed (`create`) or released (`delete`) by the authenticated user whose UID matches `uid`.
3. **Strict 1-to-1 Chat Membership**: A `/chats/{chatId}` document has a deterministic `chatId` (`uidA__uidB` sorted) and exactly 2 distinct participants. Only those 2 participants can read (`get`, `list`), create, or update that chat.
4. **Master Gate on Messages & Attachments**: Reads and writes on `/chats/{chatId}/messages/{messageId}` and `/chats/{chatId}/attachments/{attachmentId}` require `exists` + `request.auth.uid in get(/databases/$(database)/documents/chats/$(chatId)).data.participants`.
5. **Immutable Message Content**: Once created, a message's `senderId`, `type`, `text`, `attachmentId`, and `createdAt` can never be modified. Only the *other* participant (the recipient) may update `status` (`sent` -> `delivered` -> `seen`) and `updatedAt`.
6. **Atomic Chat Metadata Sync**: Creating a message in `/chats/{chatId}/messages/{messageId}` requires atomically updating `/chats/{chatId}` in the same write batch (`getAfter(...).data.lastMessageAt == request.time`).
7. **Temporal & Size Bounds**: All timestamps must equal `request.time`. All strings and lists are strictly size-bounded.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Cross-User Profile Hijack**: Authenticated as `alice`, attempt to `create` or `update` `/users/bob` (`uid != request.auth.uid`). -> Expect `PERMISSION_DENIED`.
2. **PII / Shadow Field Injection on User**: Authenticated as `alice`, attempt to create `/users/alice` with an extra `email: "a@b.com"` or `role: "admin"` field. -> Expect `PERMISSION_DENIED` (`hasOnly` rejection).
3. **Username Theft**: Authenticated as `alice`, attempt to `create` `/usernames/bob_handle` with `{ uid: "bob" }` or `delete` `/usernames/bob_handle` owned by `bob`. -> Expect `PERMISSION_DENIED`.
4. **Oversized ID Poisoning**: Attempt to `get` or `create` `/chats/a...150chars` or `/users/bad$id!`. -> Expect `PERMISSION_DENIED` (`isValidId` rejection).
5. **Third-Party Chat Snooping (Read)**: Authenticated as `charlie`, attempt `get` or `list` on `/chats/alice__bob` or `/chats/alice__bob/messages/msg1`. -> Expect `PERMISSION_DENIED`.
6. **Non-Deterministic / Spoofed Chat Creation**: Authenticated as `charlie`, attempt to `create` `/chats/alice__bob` with `participants: ["alice", "bob"]`. -> Expect `PERMISSION_DENIED`.
7. **Chat Participant Mutation**: Authenticated as `alice`, attempt to `update` `/chats/alice__bob` to add `charlie` to `participants`. -> Expect `PERMISSION_DENIED` (immutable `participants`).
8. **Sender Spoofing in Messages**: Authenticated as `alice` in `alice__bob`, attempt to `create` a message with `senderId: "bob"`. -> Expect `PERMISSION_DENIED`.
9. **Message Tampering After Send**: Authenticated as `alice`, attempt to `update` `text` on an already-sent message. -> Expect `PERMISSION_DENIED`.
10. **Self-Marking Message as Seen**: Authenticated as `alice` (the sender), attempt to `update` `status: "seen"` on her own message. -> Expect `PERMISSION_DENIED`.
11. **Status Regression**: Authenticated as `bob` (the recipient), attempt to `update` a `'seen'` message back to `'sent'`. -> Expect `PERMISSION_DENIED`.
12. **Client Timestamp Forgery & Oversized Payload**: Attempt to `create` a message with a backdated `createdAt` (`!= request.time`) or an attachment exceeding 450KB. -> Expect `PERMISSION_DENIED`.
