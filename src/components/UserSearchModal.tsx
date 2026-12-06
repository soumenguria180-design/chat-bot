import React, { useEffect, useState } from 'react';
import { ArrowLeft, Search, UserPlus, X } from 'lucide-react';
import { formatLastSeen } from '../lib/dateUtils';
import { searchUsers } from '../services/chatService';
import type { UserProfile } from '../types/chat';
import { Avatar } from './Avatar';

interface UserSearchModalProps {
  currentUid: string;
  onSelectUser: (user: UserProfile) => void;
  onClose: () => void;
}

export const UserSearchModal: React.FC<UserSearchModalProps> = ({
  currentUid,
  onSelectUser,
  onClose,
}) => {
  const [queryText, setQueryText] = useState('');
  const [results, setResults] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    const timer = setTimeout(() => {
      void searchUsers(queryText, currentUid)
        .then((users) => {
          if (!cancelled) {
            setResults(users);
            setLoading(false);
          }
        })
        .catch((err) => {
          if (!cancelled) {
            setError(
              err instanceof Error ? err.message : 'Unable to search users.'
            );
            setLoading(false);
          }
        });
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [queryText, currentUid]);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/45 md:p-6">
      <div className="h-full w-full md:h-[min(640px,85vh)] md:max-w-lg flex flex-col bg-white md:rounded-2xl md:shadow-xl overflow-hidden">
        {/* Deep Green Header */}
        <div className="bg-[#0b7d5c] text-white px-3 py-2.5 flex items-center gap-2 shrink-0 pt-safe">
          <button
            type="button"
            onClick={onClose}
            aria-label="Back"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full hover:bg-white/15 transition-colors"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold truncate">New Chat</h2>
            <p className="text-xs text-white/80 truncate">
              Search by name or @username
            </p>
          </div>
        </div>

        {/* Search Input */}
        <div className="p-3 border-b border-[#e9edef] bg-[#f8faf9] shrink-0">
          <div className="relative flex items-center">
            <Search className="absolute left-3.5 h-4 w-4 text-[#667781] pointer-events-none" />
            <input
              type="text"
              autoFocus
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Search name or username (বাংলা / हिन्दी / EN)"
              className="w-full min-h-[44px] rounded-xl bg-white border border-[#d1d7db] pl-10 pr-10 text-sm text-[#111b21] placeholder:text-[#8696a0] focus:border-[#0b7d5c] focus:outline-none"
            />
            {queryText && (
              <button
                type="button"
                onClick={() => setQueryText('')}
                aria-label="Clear search"
                className="absolute right-1 min-h-[40px] min-w-[40px] flex items-center justify-center text-[#667781] hover:text-[#111b21]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Results List */}
        <div className="flex-1 overflow-y-auto chat-scroll divide-y divide-[#f0f2f5]">
          {loading ? (
            <div className="p-8 text-center text-sm text-[#667781]">
              Finding people...
            </div>
          ) : error ? (
            <div className="p-6 text-center text-sm text-red-600">{error}</div>
          ) : results.length === 0 ? (
            <div className="p-8 text-center">
              <div className="mx-auto mb-3 h-12 w-12 rounded-full bg-[#e5ede8] flex items-center justify-center text-[#0b7d5c]">
                <UserPlus className="h-5 w-5" />
              </div>
              <p className="text-sm font-medium text-[#111b21]">
                {queryText
                  ? `No users found matching "${queryText}"`
                  : 'No other users have signed up yet'}
              </p>
              <p className="mt-1 text-xs text-[#667781]">
                Ask a friend to sign up on Barta so you can start chatting!
              </p>
            </div>
          ) : (
            results.map((person) => (
              <button
                key={person.uid}
                type="button"
                onClick={() => onSelectUser(person)}
                className="w-full min-h-[68px] px-4 py-3 flex items-center gap-3.5 text-left hover:bg-[#f5f6f6] active:bg-[#eef2f0] transition-colors cursor-pointer"
              >
                <Avatar
                  name={person.displayName}
                  photoURL={person.photoURL}
                  isOnline={person.isOnline}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#111b21] truncate">
                      {person.displayName}
                    </span>
                    <span className="text-xs text-[#0b7d5c] font-medium shrink-0">
                      @{person.username}
                    </span>
                  </div>
                  <p className="text-xs text-[#667781] truncate mt-0.5">
                    {person.isOnline
                      ? 'Online'
                      : formatLastSeen(person.isOnline, person.lastSeen)}
                    {person.about ? ` · ${person.about}` : ''}
                  </p>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
