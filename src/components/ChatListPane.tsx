import React, { useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  MessageSquarePlus,
  Search,
  UserSearch,
  X,
} from 'lucide-react';
import { formatChatListTime } from '../lib/dateUtils';
import type { ChatThread, UserProfile } from '../types/chat';
import { Avatar } from './Avatar';
import { MessageTicks } from './MessageTicks';
import { PWAInstallButton } from './PWAInstallButton';

interface ChatListPaneProps {
  currentUser: UserProfile;
  chats: ChatThread[];
  peerProfiles: Record<string, UserProfile>;
  activeChatId: string | null;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onSelectChat: (chatId: string, peer: UserProfile) => void;
  onOpenUserSearch: () => void;
  onOpenProfile: () => void;
}

export const ChatListPane: React.FC<ChatListPaneProps> = ({
  currentUser,
  chats,
  peerProfiles,
  activeChatId,
  soundEnabled,
  onToggleSound,
  onSelectChat,
  onOpenUserSearch,
  onOpenProfile,
}) => {
  const [filterText, setFilterText] = useState('');

  const filteredChats = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return chats;
    return chats.filter((c) => {
      const peerId = c.participants.find((id) => id !== currentUser.uid) ?? '';
      const peer = peerProfiles[peerId];
      const nameMatch = peer?.displayName.toLowerCase().includes(q);
      const userMatch = peer?.username.toLowerCase().includes(q);
      const msgMatch = c.lastMessageText.toLowerCase().includes(q);
      return Boolean(nameMatch || userMatch || msgMatch);
    });
  }, [chats, peerProfiles, currentUser.uid, filterText]);

  return (
    <div className="relative h-full flex flex-col bg-white">
      {/* Deep Green Top Header */}
      <header className="bg-[#0b7d5c] text-white px-4 py-2.5 flex items-center justify-between gap-2 shrink-0 pt-safe shadow-xs">
        <div className="min-w-0 flex items-center gap-2.5">
          <h1 className="text-xl font-bold tracking-tight truncate">Barta</h1>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <PWAInstallButton variant="header" />
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Mute notification sound' : 'Enable notification sound'}
            title={soundEnabled ? 'Sound On' : 'Sound Off'}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full hover:bg-white/15 transition-colors cursor-pointer"
          >
            {soundEnabled ? (
              <Bell className="h-5 w-5" />
            ) : (
              <BellOff className="h-5 w-5 text-white/75" />
            )}
          </button>
          <button
            type="button"
            onClick={onOpenUserSearch}
            aria-label="New chat"
            title="Find people"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full hover:bg-white/15 transition-colors cursor-pointer"
          >
            <MessageSquarePlus className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={onOpenProfile}
            aria-label="Profile and settings"
            title="Profile & Settings"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full hover:bg-white/15 transition-colors cursor-pointer"
          >
            <Avatar
              name={currentUser.displayName}
              photoURL={currentUser.photoURL}
              size="sm"
            />
          </button>
        </div>
      </header>

      {/* Search Bar */}
      <div className="px-3 py-2.5 border-b border-[#e9edef] bg-[#f8faf9] shrink-0">
        <div className="relative flex items-center">
          <Search className="absolute left-3.5 h-4 w-4 text-[#667781] pointer-events-none" />
          <input
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Search chats or messages..."
            className="w-full min-h-[42px] rounded-xl bg-white border border-[#e0e6e3] pl-10 pr-10 text-sm text-[#111b21] placeholder:text-[#8696a0] focus:border-[#0b7d5c] focus:outline-none"
          />
          {filterText && (
            <button
              type="button"
              onClick={() => setFilterText('')}
              aria-label="Clear filter"
              className="absolute right-1 min-h-[40px] min-w-[40px] flex items-center justify-center text-[#667781] hover:text-[#111b21]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Chat List */}
      <div className="flex-1 overflow-y-auto chat-scroll divide-y divide-[#f0f2f5] pb-24">
        {chats.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <div className="mx-auto mb-4 h-16 w-16 rounded-full bg-[#e5ede8] flex items-center justify-center text-[#0b7d5c]">
              <UserSearch className="h-8 w-8" />
            </div>
            <h2 className="text-base font-semibold text-[#111b21]">
              No conversations yet
            </h2>
            <p className="mt-1.5 text-sm text-[#54656f] max-w-xs mx-auto">
              Search by name or username to start your first real-time 1-to-1 chat.
            </p>
            <button
              type="button"
              onClick={onOpenUserSearch}
              className="mt-5 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0b7d5c] px-5 py-3 text-sm font-semibold text-white hover:bg-[#086348] transition-colors cursor-pointer"
            >
              <MessageSquarePlus className="h-4 w-4" />
              <span>Find People to Chat</span>
            </button>
          </div>
        ) : filteredChats.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm text-[#54656f]">
              No existing chats match &ldquo;{filterText}&rdquo;.
            </p>
            <button
              type="button"
              onClick={onOpenUserSearch}
              className="mt-3 min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#0b7d5c] px-4 py-2 text-sm font-semibold text-[#0b7d5c] hover:bg-[#0b7d5c]/5 transition-colors cursor-pointer"
            >
              <UserSearch className="h-4 w-4" />
              <span>Search All Users</span>
            </button>
          </div>
        ) : (
          filteredChats.map((chat) => {
            const peerId =
              chat.participants.find((id) => id !== currentUser.uid) ?? '';
            const peer = peerProfiles[peerId];
            const displayName = peer?.displayName || 'Loading...';
            const isSelected = activeChatId === chat.chatId;
            const isMine = chat.lastMessageSenderId === currentUser.uid;
            const unread =
              chat.unreadFor === currentUser.uid ? chat.unreadCount : 0;

            return (
              <button
                key={chat.chatId}
                type="button"
                onClick={() => {
                  if (peer) {
                    onSelectChat(chat.chatId, peer);
                  }
                }}
                disabled={!peer}
                className={`w-full min-h-[76px] px-4 py-3 flex items-center gap-3.5 text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#e8f2ee]'
                    : 'hover:bg-[#f5f6f6] active:bg-[#eef2f0]'
                }`}
              >
                <Avatar
                  name={displayName}
                  photoURL={peer?.photoURL}
                  isOnline={Boolean(peer?.isOnline)}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold text-[15px] text-[#111b21] truncate">
                      {displayName}
                    </span>
                    <span
                      className={`text-xs tabular-nums shrink-0 ${
                        unread > 0
                          ? 'font-semibold text-[#0b7d5c]'
                          : 'text-[#667781]'
                      }`}
                    >
                      {formatChatListTime(chat.lastMessageAt)}
                    </span>
                  </div>

                  <div className="mt-0.5 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex items-center gap-1 text-sm text-[#54656f]">
                      {isMine && (
                        <MessageTicks status={chat.lastMessageStatus} />
                      )}
                      <span className="truncate">
                        {chat.lastMessageText || 'Start chatting'}
                      </span>
                    </div>

                    {unread > 0 && (
                      <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-[#0b7d5c] text-white text-[11px] font-bold flex items-center justify-center tabular-nums shrink-0">
                        {unread > 99 ? '99+' : unread}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Thumb-Zone Floating Action Button */}
      <button
        type="button"
        onClick={onOpenUserSearch}
        aria-label="Start new chat"
        className="absolute bottom-5 right-5 h-14 w-14 rounded-2xl bg-[#0b7d5c] text-white shadow-lg hover:bg-[#086348] active:scale-95 transition-all flex items-center justify-center cursor-pointer"
      >
        <MessageSquarePlus className="h-6 w-6" />
      </button>
    </div>
  );
};
