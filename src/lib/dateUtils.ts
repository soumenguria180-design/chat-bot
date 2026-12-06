import type { Timestamp } from 'firebase/firestore';

function toDate(ts: Timestamp | null | undefined): Date | null {
  if (!ts) return null;
  try {
    return ts.toDate();
  } catch {
    return null;
  }
}

export function formatMessageTime(ts: Timestamp | null | undefined): string {
  const date = toDate(ts);
  if (!date) return '...';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatChatListTime(ts: Timestamp | null | undefined): string {
  const date = toDate(ts);
  if (!date) return '';

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterdayStart = new Date(todayStart.getTime() - 86400000);

  if (date >= todayStart) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  if (date >= yesterdayStart) {
    return 'Yesterday';
  }
  return date.toLocaleDateString([], { day: 'numeric', month: 'short' });
}

export function formatDateDivider(ts: Timestamp | null | undefined): string {
  const date = toDate(ts);
  if (!date) return 'Today';

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterdayStart = new Date(todayStart.getTime() - 86400000);

  if (date >= todayStart) return 'Today';
  if (date >= yesterdayStart) return 'Yesterday';
  return date.toLocaleDateString([], {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function isSameDay(
  a: Timestamp | null | undefined,
  b: Timestamp | null | undefined
): boolean {
  const da = toDate(a);
  const db = toDate(b);
  if (!da || !db) return true;
  return (
    da.getFullYear() === db.getFullYear() &&
    da.getMonth() === db.getMonth() &&
    da.getDate() === db.getDate()
  );
}

export function formatLastSeen(
  isOnline: boolean,
  lastSeen: Timestamp | null | undefined
): string {
  if (isOnline) {
    // Verify lastSeen isn't stale (> 3 minutes old if browser crashed)
    const d = toDate(lastSeen);
    if (!d || Date.now() - d.getTime() < 180000) {
      return 'online';
    }
  }

  const date = toDate(lastSeen);
  if (!date) return 'offline';

  const diffMs = Date.now() - date.getTime();
  if (diffMs < 60000) return 'last seen just now';

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterdayStart = new Date(todayStart.getTime() - 86400000);
  const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  if (date >= todayStart) {
    return `last seen today at ${timeStr}`;
  }
  if (date >= yesterdayStart) {
    return `last seen yesterday at ${timeStr}`;
  }
  const dayStr = date.toLocaleDateString([], { day: 'numeric', month: 'short' });
  return `last seen ${dayStr} at ${timeStr}`;
}
