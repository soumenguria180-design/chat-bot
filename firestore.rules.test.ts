/**
 * Security Rule Verification Matrix for Barta Firestore Rules
 *
 * Verifies the "Dirty Dozen" adversarial payloads defined in security_spec.md
 * against firestore.rules when running with @firebase/rules-unit-testing.
 */

export interface AdversarialCase {
  id: number;
  name: string;
  actorUid: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const dirtyDozenCases: AdversarialCase[] = [
  {
    id: 1,
    name: 'Cross-User Profile Hijack',
    actorUid: 'alice',
    operation: 'update',
    path: 'users/bob',
    payload: { displayName: 'Hacked Bob' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'PII / Shadow Field Injection on User',
    actorUid: 'alice',
    operation: 'create',
    path: 'users/alice',
    payload: {
      uid: 'alice',
      username: 'alice_1',
      displayName: 'Alice',
      displayNameLower: 'alice',
      photoURL: '',
      about: 'Hi',
      isOnline: true,
      email: 'alice@example.com',
      role: 'admin',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Username Theft',
    actorUid: 'alice',
    operation: 'create',
    path: 'usernames/bob_handle',
    payload: { uid: 'bob', username: 'bob_handle' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Oversized ID Poisoning',
    actorUid: 'alice',
    operation: 'get',
    path: `chats/${'a'.repeat(150)}`,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Third-Party Chat Snooping (Read)',
    actorUid: 'charlie',
    operation: 'list',
    path: 'chats/alice__bob/messages',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Non-Deterministic / Spoofed Chat Creation',
    actorUid: 'charlie',
    operation: 'create',
    path: 'chats/alice__bob',
    payload: {
      chatId: 'alice__bob',
      participants: ['alice', 'bob'],
      lastMessageText: 'hi',
      lastMessageType: 'text',
      lastMessageSenderId: 'charlie',
      lastMessageStatus: 'sent',
      unreadFor: 'bob',
      unreadCount: 1,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Chat Participant Mutation',
    actorUid: 'alice',
    operation: 'update',
    path: 'chats/alice__bob',
    payload: { participants: ['alice', 'bob', 'charlie'] },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Sender Spoofing in Messages',
    actorUid: 'alice',
    operation: 'create',
    path: 'chats/alice__bob/messages/msg_1',
    payload: {
      senderId: 'bob',
      type: 'text',
      text: 'Spoofed!',
      attachmentId: '',
      status: 'sent',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Message Tampering After Send',
    actorUid: 'alice',
    operation: 'update',
    path: 'chats/alice__bob/messages/msg_1',
    payload: { text: 'Edited text' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Self-Marking Message as Seen',
    actorUid: 'alice',
    operation: 'update',
    path: 'chats/alice__bob/messages/msg_1',
    payload: { status: 'seen' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Status Regression (seen -> sent)',
    actorUid: 'bob',
    operation: 'update',
    path: 'chats/alice__bob/messages/msg_2',
    payload: { status: 'sent' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Client Timestamp Forgery & Oversized Attachment',
    actorUid: 'alice',
    operation: 'create',
    path: 'chats/alice__bob/attachments/att_1',
    payload: {
      senderId: 'alice',
      mimeType: 'image/webp',
      dataUrl: 'data:image/webp;base64,' + 'A'.repeat(460000),
      width: 800,
      height: 600,
    },
    expected: 'PERMISSION_DENIED',
  },
];
