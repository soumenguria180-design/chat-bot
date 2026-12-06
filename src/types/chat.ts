import type { Timestamp } from 'firebase/firestore';

export type MessageStatus = 'sent' | 'delivered' | 'seen';
export type MessageType = 'text' | 'image';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export interface UserProfile {
  uid: string;
  username: string;
  displayName: string;
  displayNameLower: string;
  photoURL: string;
  about: string;
  isOnline: boolean;
  lastSeen: Timestamp | null;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ChatThread {
  chatId: string;
  participants: [string, string];
  lastMessageText: string;
  lastMessageType: MessageType;
  lastMessageSenderId: string;
  lastMessageStatus: MessageStatus;
  lastMessageAt: Timestamp | null;
  unreadFor: string;
  unreadCount: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  type: MessageType;
  text: string;
  attachmentId: string;
  status: MessageStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ChatAttachment {
  id: string;
  senderId: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  dataUrl: string;
  width: number;
  height: number;
  createdAt: Timestamp | null;
}
