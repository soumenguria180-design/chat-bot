import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  limitToLast,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError } from '../lib/firebase';
import {
  clampLastMessagePreview,
  MAX_MESSAGE_LENGTH,
  normalizeUsername,
} from '../lib/validation';
import {
  type ChatAttachment,
  type ChatMessage,
  type ChatThread,
  type MessageType,
  OperationType,
  type UserProfile,
} from '../types/chat';
import type { CompressedImage } from '../lib/imageUtils';

const attachmentCache = new Map<string, ChatAttachment>();

export async function searchUsers(
  searchText: string,
  currentUid: string
): Promise<UserProfile[]> {
  const trimmed = searchText.trim();
  const qLower = trimmed.toLowerCase();
  const qUsername = normalizeUsername(qLower);

  try {
    if (!trimmed) {
      const snap = await getDocs(query(collection(db, 'users'), limit(30)));
      const list = snap.docs
        .map((d) => d.data() as UserProfile)
        .filter((u) => u.uid !== currentUid);
      list.sort((a, b) => {
        if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
        return a.displayName.localeCompare(b.displayName);
      });
      return list;
    }

    const queries = [
      getDocs(
        query(
          collection(db, 'users'),
          where('displayNameLower', '>=', qLower),
          where('displayNameLower', '<=', qLower + '\uf8ff'),
          limit(20)
        )
      ),
    ];

    if (qUsername.length > 0) {
      queries.push(
        getDocs(
          query(
            collection(db, 'users'),
            where('username', '>=', qUsername),
            where('username', '<=', qUsername + '\uf8ff'),
            limit(20)
          )
        )
      );
    }

    const snaps = await Promise.all(queries);
    const merged = new Map<string, UserProfile>();

    for (const s of snaps) {
      for (const d of s.docs) {
        const u = d.data() as UserProfile;
        if (u.uid !== currentUid) {
          merged.set(u.uid, u);
        }
      }
    }

    // Fallback substring match on up to 40 users if prefix queries returned few results
    if (merged.size < 5) {
      const broadSnap = await getDocs(query(collection(db, 'users'), limit(40)));
      for (const d of broadSnap.docs) {
        const u = d.data() as UserProfile;
        if (
          u.uid !== currentUid &&
          (u.displayNameLower.includes(qLower) || u.username.includes(qLower))
        ) {
          merged.set(u.uid, u);
        }
      }
    }

    return Array.from(merged.values()).sort((a, b) =>
      a.displayName.localeCompare(b.displayName)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export function subscribeToUser(
  uid: string,
  onData: (user: UserProfile | null) => void
): Unsubscribe {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      onData(snap.exists() ? (snap.data() as UserProfile) : null);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeToUserChats(
  uid: string,
  onChats: (chats: ChatThread[]) => void
): Unsubscribe {
  const path = 'chats';
  const q = query(
    collection(db, 'chats'),
    where('participants', 'array-contains', uid),
    limit(60)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as ChatThread);
      list.sort((a, b) => {
        const aMs = a.lastMessageAt?.toMillis() ?? 0;
        const bMs = b.lastMessageAt?.toMillis() ?? 0;
        return bMs - aMs;
      });
      onChats(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeToChatMessages(
  chatId: string,
  onMessages: (messages: ChatMessage[]) => void
): Unsubscribe {
  const path = `chats/${chatId}/messages`;
  const q = query(
    collection(db, 'chats', chatId, 'messages'),
    orderBy('createdAt', 'asc'),
    limitToLast(120)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: ChatMessage[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          senderId: data.senderId,
          type: data.type,
          text: data.text,
          attachmentId: data.attachmentId || '',
          status: data.status,
          createdAt: data.createdAt ?? null,
          updatedAt: data.updatedAt ?? null,
        };
      });
      onMessages(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function getAttachment(
  chatId: string,
  attachmentId: string
): Promise<ChatAttachment | null> {
  const cacheKey = `${chatId}:${attachmentId}`;
  const cached = attachmentCache.get(cacheKey);
  if (cached) return cached;

  const path = `chats/${chatId}/attachments/${attachmentId}`;
  try {
    const snap = await getDoc(doc(db, 'chats', chatId, 'attachments', attachmentId));
    if (!snap.exists()) return null;
    const data = snap.data();
    const att: ChatAttachment = {
      id: snap.id,
      senderId: data.senderId,
      mimeType: data.mimeType,
      dataUrl: data.dataUrl,
      width: data.width,
      height: data.height,
      createdAt: data.createdAt ?? null,
    };
    attachmentCache.set(cacheKey, att);
    return att;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function sendMessage(params: {
  chat: ChatThread | null;
  chatId: string;
  senderId: string;
  recipientId: string;
  type: MessageType;
  text: string;
  attachment?: CompressedImage;
}): Promise<void> {
  const { chat, chatId, senderId, recipientId, type, text, attachment } = params;
  const trimmedText = text.trim().slice(0, MAX_MESSAGE_LENGTH);

  if (type === 'text' && !trimmedText) return;
  if (type === 'image' && !attachment) {
    throw new Error('No image attachment provided.');
  }

  const batch = writeBatch(db);
  const now = serverTimestamp();

  let attachmentId = '';
  if (type === 'image' && attachment) {
    const attRef = doc(collection(db, 'chats', chatId, 'attachments'));
    attachmentId = attRef.id;
    batch.set(attRef, {
      senderId,
      mimeType: attachment.mimeType,
      dataUrl: attachment.dataUrl,
      width: attachment.width,
      height: attachment.height,
      createdAt: now,
    });
  }

  const msgRef = doc(collection(db, 'chats', chatId, 'messages'));
  batch.set(msgRef, {
    senderId,
    type,
    text: trimmedText,
    attachmentId,
    status: 'sent',
    createdAt: now,
    updatedAt: now,
  });

  const previewText =
    type === 'image'
      ? trimmedText
        ? `📷 ${trimmedText}`
        : '📷 Photo'
      : trimmedText;

  const chatRef = doc(db, 'chats', chatId);
  if (!chat) {
    const participants: [string, string] =
      senderId < recipientId ? [senderId, recipientId] : [recipientId, senderId];

    batch.set(chatRef, {
      chatId,
      participants,
      lastMessageText: clampLastMessagePreview(previewText),
      lastMessageType: type,
      lastMessageSenderId: senderId,
      lastMessageStatus: 'sent',
      lastMessageAt: now,
      unreadFor: recipientId,
      unreadCount: 1,
      createdAt: now,
      updatedAt: now,
    });
  } else {
    const nextUnread = chat.unreadFor === recipientId ? chat.unreadCount + 1 : 1;
    batch.update(chatRef, {
      lastMessageText: clampLastMessagePreview(previewText),
      lastMessageType: type,
      lastMessageSenderId: senderId,
      lastMessageStatus: 'sent',
      lastMessageAt: now,
      unreadFor: recipientId,
      unreadCount: nextUnread,
      updatedAt: now,
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `chats/${chatId}/messages`);
  }
}

export async function markChatAsDelivered(
  chat: ChatThread,
  currentUid: string
): Promise<void> {
  if (chat.lastMessageSenderId === currentUid || chat.lastMessageStatus !== 'sent') {
    return;
  }

  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    batch.update(doc(db, 'chats', chat.chatId), {
      lastMessageStatus: 'delivered',
      updatedAt: now,
    });

    const pendingSnap = await getDocs(
      query(
        collection(db, 'chats', chat.chatId, 'messages'),
        where('status', '==', 'sent'),
        limit(25)
      )
    );

    for (const d of pendingSnap.docs) {
      const data = d.data();
      if (data.senderId !== currentUid) {
        batch.update(d.ref, {
          status: 'delivered',
          updatedAt: now,
        });
      }
    }

    await batch.commit();
  } catch {
    // Non-fatal background delivery receipt update
  }
}

export async function markChatMessagesAsSeen(
  chat: ChatThread | null,
  messages: ChatMessage[],
  currentUid: string
): Promise<void> {
  if (!chat) return;

  const unseenIncoming = messages.filter(
    (m) => m.senderId !== currentUid && m.status !== 'seen'
  );

  const needsChatUpdate =
    chat.lastMessageSenderId !== currentUid &&
    (chat.lastMessageStatus !== 'seen' ||
      chat.unreadCount > 0 ||
      chat.unreadFor !== '');

  if (unseenIncoming.length === 0 && !needsChatUpdate) {
    return;
  }

  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    if (needsChatUpdate) {
      batch.update(doc(db, 'chats', chat.chatId), {
        lastMessageStatus: 'seen',
        unreadFor: '',
        unreadCount: 0,
        updatedAt: now,
      });
    }

    for (const m of unseenIncoming.slice(-40)) {
      batch.update(doc(db, 'chats', chat.chatId, 'messages', m.id), {
        status: 'seen',
        updatedAt: now,
      });
    }

    await batch.commit();
  } catch {
    // Non-fatal background read receipt update
  }
}
