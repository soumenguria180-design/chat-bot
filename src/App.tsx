import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { Loader2, MessageSquare } from 'lucide-react';
import { AuthScreen } from './components/AuthScreen';
import { ChatListPane } from './components/ChatListPane';
import { ChatWindowPane } from './components/ChatWindowPane';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProfileModal } from './components/ProfileModal';
import { UserSearchModal } from './components/UserSearchModal';
import { auth } from './lib/firebase';
import { playMessageSound, unlockAudio } from './lib/sound';
import { getChatId } from './lib/validation';
import { updatePresence } from './services/authService';
import {
  markChatAsDelivered,
  subscribeToUser,
  subscribeToUserChats,
} from './services/chatService';
import type { ChatThread, UserProfile } from './types/chat';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [authUid, setAuthUid] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile | null | undefined>(
    undefined
  );

  const [chats, setChats] = useState<ChatThread[]>([]);
  const [peerProfiles, setPeerProfiles] = useState<Record<string, UserProfile>>({});
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [activePeerSnapshot, setActivePeerSnapshot] =
    useState<UserProfile | null>(null);

  const [showUserSearch, setShowUserSearch] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('barta_sound') !== 'off';
    } catch {
      return true;
    }
  });

  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  const activeChatIdRef = useRef(activeChatId);
  activeChatIdRef.current = activeChatId;

  const initialChatsLoadedRef = useRef(false);
  const lastChatMessageAtRef = useRef<Map<string, number>>(new Map());
  const peerSubsRef = useRef<Map<string, () => void>>(new Map());

  const handleToggleSound = () => {
    unlockAudio();
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('barta_sound', next ? 'on' : 'off');
      } catch {
        // Ignore storage error
      }
      return next;
    });
  };

  // Unlock Web Audio on first user tap/click anywhere
  useEffect(() => {
    const unlock = () => unlockAudio();
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setAuthUid(fbUser ? fbUser.uid : null);
      setAuthReady(true);
      if (!fbUser) {
        setCurrentUser(null);
        setChats([]);
        setPeerProfiles({});
        setActiveChatId(null);
        setActivePeerSnapshot(null);
        initialChatsLoadedRef.current = false;
        lastChatMessageAtRef.current.clear();
      }
    });
    return unsub;
  }, []);

  // Current user profile listener
  useEffect(() => {
    if (!authReady || !authUid) return;
    setCurrentUser(undefined);
    const unsub = subscribeToUser(authUid, (profile) => {
      setCurrentUser(profile);
    });
    return unsub;
  }, [authReady, authUid]);

  // Online / last-seen presence lifecycle
  useEffect(() => {
    if (!authReady || !authUid || !currentUser) return;

    void updatePresence(authUid, true);

    const handleVisibility = () => {
      void updatePresence(authUid, document.visibilityState === 'visible');
    };

    const handlePageHide = () => {
      void updatePresence(authUid, false);
    };

    const heartbeat = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void updatePresence(authUid, true);
      }
    }, 60000);

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handlePageHide);

    return () => {
      window.clearInterval(heartbeat);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handlePageHide);
    };
  }, [authReady, authUid, Boolean(currentUser)]);

  // Subscribe to user's 1-to-1 chats
  useEffect(() => {
    if (!authReady || !authUid || !currentUser) return;

    const unsub = subscribeToUserChats(authUid, (nextChats) => {
      setChats(nextChats);

      const isFirstSnapshot = !initialChatsLoadedRef.current;
      for (const c of nextChats) {
        const msgMs = c.lastMessageAt?.toMillis() ?? 0;
        const prevMs = lastChatMessageAtRef.current.get(c.chatId) ?? 0;
        const isIncoming = c.lastMessageSenderId !== authUid;

        if (!isFirstSnapshot && msgMs > prevMs && isIncoming) {
          if (soundEnabledRef.current) {
            playMessageSound();
          }
        }

        if (isIncoming && c.lastMessageStatus === 'sent') {
          const isOpenAndVisible =
            activeChatIdRef.current === c.chatId &&
            document.visibilityState === 'visible';
          if (!isOpenAndVisible) {
            void markChatAsDelivered(c, authUid);
          }
        }

        if (msgMs > 0) {
          lastChatMessageAtRef.current.set(c.chatId, msgMs);
        }
      }
      initialChatsLoadedRef.current = true;
    });

    return unsub;
  }, [authReady, authUid, Boolean(currentUser)]);

  // Manage live peer profile subscriptions (for online / last-seen updates)
  useEffect(() => {
    if (!authUid) {
      for (const unsub of peerSubsRef.current.values()) unsub();
      peerSubsRef.current.clear();
      return;
    }

    const neededPeerIds = new Set<string>();
    for (const c of chats) {
      const peerId = c.participants.find((id) => id !== authUid);
      if (peerId) neededPeerIds.add(peerId);
    }
    if (activePeerSnapshot && activePeerSnapshot.uid !== authUid) {
      neededPeerIds.add(activePeerSnapshot.uid);
    }

    // Unsubscribe peers no longer needed
    for (const [uid, unsub] of peerSubsRef.current.entries()) {
      if (!neededPeerIds.has(uid)) {
        unsub();
        peerSubsRef.current.delete(uid);
      }
    }

    // Subscribe to new peers
    for (const uid of neededPeerIds) {
      if (!peerSubsRef.current.has(uid)) {
        const unsub = subscribeToUser(uid, (profile) => {
          if (profile) {
            setPeerProfiles((prev) => ({ ...prev, [uid]: profile }));
          }
        });
        peerSubsRef.current.set(uid, unsub);
      }
    }
  }, [authUid, chats, activePeerSnapshot]);

  // Clean up all peer listeners on unmount
  useEffect(() => {
    return () => {
      for (const unsub of peerSubsRef.current.values()) unsub();
      peerSubsRef.current.clear();
    };
  }, []);

  const activeChat = useMemo(
    () => chats.find((c) => c.chatId === activeChatId) ?? null,
    [chats, activeChatId]
  );

  const activePeer = useMemo(() => {
    if (!activeChatId || !authUid) return null;
    if (activeChat) {
      const peerId = activeChat.participants.find((id) => id !== authUid) ?? '';
      return peerProfiles[peerId] ?? activePeerSnapshot;
    }
    if (activePeerSnapshot) {
      return peerProfiles[activePeerSnapshot.uid] ?? activePeerSnapshot;
    }
    return null;
  }, [activeChatId, activeChat, peerProfiles, activePeerSnapshot, authUid]);

  const handleOpenChatWithUser = (peer: UserProfile) => {
    if (!authUid) return;
    unlockAudio();
    const cid = getChatId(authUid, peer.uid);
    setPeerProfiles((prev) => ({ ...prev, [peer.uid]: peer }));
    setActivePeerSnapshot(peer);
    setActiveChatId(cid);
    setShowUserSearch(false);
  };

  const handleSelectExistingChat = (chatId: string, peer: UserProfile) => {
    unlockAudio();
    setActivePeerSnapshot(peer);
    setActiveChatId(chatId);
  };

  // Loading state while Firebase Auth initializes or profile is bootstrapping
  if (!authReady || (authUid && currentUser === undefined)) {
    return (
      <div className="h-dvh w-full flex flex-col items-center justify-center bg-[#e5ede8] gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-[#0b7d5c]" />
        <p className="text-sm font-medium text-[#54656f]">Loading Barta...</p>
      </div>
    );
  }

  if (!authUid || !currentUser) {
    return (
      <div className="min-h-dvh flex flex-col">
        <OfflineIndicator />
        <AuthScreen />
      </div>
    );
  }

  return (
    <div className="h-dvh w-full flex flex-col overflow-hidden bg-[#d1d7db]">
      <OfflineIndicator />

      <div className="flex-1 min-h-0 flex overflow-hidden mx-auto w-full max-w-[1600px] bg-white md:shadow-sm">
        {/* Left Pane: Chat List (Full screen on mobile when no active chat; fixed sidebar on md+) */}
        <section
          aria-label="Conversations"
          className={`h-full w-full md:w-[360px] lg:w-[400px] md:border-r md:border-black/10 shrink-0 ${
            activeChatId ? 'hidden md:block' : 'block'
          }`}
        >
          <ChatListPane
            currentUser={currentUser}
            chats={chats}
            peerProfiles={peerProfiles}
            activeChatId={activeChatId}
            soundEnabled={soundEnabled}
            onToggleSound={handleToggleSound}
            onSelectChat={handleSelectExistingChat}
            onOpenUserSearch={() => setShowUserSearch(true)}
            onOpenProfile={() => setShowProfile(true)}
          />
        </section>

        {/* Right Pane: Active Chat Screen (Full screen on mobile when chat is selected) */}
        <main
          className={`h-full flex-1 min-w-0 ${
            activeChatId ? 'block' : 'hidden md:flex'
          }`}
        >
          {activeChatId && activePeer ? (
            <ChatWindowPane
              currentUser={currentUser}
              peer={activePeer}
              chat={activeChat}
              chatId={activeChatId}
              onBack={() => {
                setActiveChatId(null);
                setActivePeerSnapshot(null);
              }}
            />
          ) : (
            <div className="h-full w-full flex flex-col items-center justify-center chat-wallpaper p-8 text-center">
              <div className="h-20 w-20 rounded-3xl bg-[#0b7d5c]/10 flex items-center justify-center text-[#0b7d5c] mb-5">
                <MessageSquare className="h-10 w-10" />
              </div>
              <h2 className="text-2xl font-bold text-[#111b21]">
                Barta Web &amp; Mobile
              </h2>
              <p className="mt-2 text-sm text-[#54656f] max-w-sm">
                Select a conversation on the left or start a new 1-to-1 chat.
                Instant messaging in বাংলা, हिन्दी, and English.
              </p>
              <button
                type="button"
                onClick={() => setShowUserSearch(true)}
                className="mt-6 min-h-[48px] rounded-xl bg-[#0b7d5c] px-6 py-3 text-sm font-semibold text-white hover:bg-[#086348] transition-colors cursor-pointer"
              >
                Start a New Chat
              </button>
            </div>
          )}
        </main>
      </div>

      {showUserSearch && (
        <UserSearchModal
          currentUid={currentUser.uid}
          onSelectUser={handleOpenChatWithUser}
          onClose={() => setShowUserSearch(false)}
        />
      )}

      {showProfile && (
        <ProfileModal
          profile={currentUser}
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
          onClose={() => setShowProfile(false)}
        />
      )}
    </div>
  );
}
