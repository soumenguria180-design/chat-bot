import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ImagePlus,
  Loader2,
  SendHorizontal,
  X,
} from 'lucide-react';
import {
  formatDateDivider,
  formatLastSeen,
  formatMessageTime,
  isSameDay,
} from '../lib/dateUtils';
import { compressImageForChat, type CompressedImage } from '../lib/imageUtils';
import { unlockAudio } from '../lib/sound';
import { MAX_MESSAGE_LENGTH } from '../lib/validation';
import {
  getAttachment,
  markChatMessagesAsSeen,
  sendMessage,
  subscribeToChatMessages,
} from '../services/chatService';
import type {
  ChatAttachment,
  ChatMessage,
  ChatThread,
  UserProfile,
} from '../types/chat';
import { Avatar } from './Avatar';
import { MessageTicks } from './MessageTicks';

interface ImageAttachmentViewProps {
  chatId: string;
  attachmentId: string;
  onPreview: (src: string) => void;
}

const ImageAttachmentView: React.FC<ImageAttachmentViewProps> = ({
  chatId,
  attachmentId,
  onPreview,
}) => {
  const [attachment, setAttachment] = useState<ChatAttachment | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void getAttachment(chatId, attachmentId)
      .then((res) => {
        if (!cancelled) {
          setAttachment(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [chatId, attachmentId]);

  if (loading) {
    return (
      <div className="w-56 h-44 rounded-lg bg-black/5 flex items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-[#0b7d5c]" />
      </div>
    );
  }

  if (!attachment) {
    return (
      <div className="w-56 h-24 rounded-lg bg-black/5 flex items-center justify-center text-xs text-[#667781]">
        Image unavailable
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onPreview(attachment.dataUrl)}
      className="block rounded-lg overflow-hidden bg-black/5 max-w-[260px] sm:max-w-[300px] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#0b7d5c]"
    >
      <img
        src={attachment.dataUrl}
        alt="Chat photo"
        className="max-h-72 w-full object-cover block"
      />
    </button>
  );
};

interface ChatWindowPaneProps {
  currentUser: UserProfile;
  peer: UserProfile;
  chat: ChatThread | null;
  chatId: string;
  onBack: () => void;
}

export const ChatWindowPane: React.FC<ChatWindowPaneProps> = ({
  currentUser,
  peer,
  chat,
  chatId,
  onBack,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(true);
  const [draft, setDraft] = useState('');
  const [pendingImage, setPendingImage] = useState<CompressedImage | null>(null);
  const [imageError, setImageError] = useState('');
  const [sending, setSending] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const initialScrollDoneRef = useRef(false);

  // Subscribe to messages only if chat exists (avoids permission error on empty new chat)
  useEffect(() => {
    initialScrollDoneRef.current = false;
    if (!chat) {
      setMessages([]);
      setLoadingMessages(false);
      return;
    }

    setLoadingMessages(true);
    const unsub = subscribeToChatMessages(chatId, (msgs) => {
      setMessages(msgs);
      setLoadingMessages(false);
    });
    return unsub;
  }, [chatId, Boolean(chat)]);

  // Auto-scroll to newest message
  useEffect(() => {
    if (loadingMessages) return;
    const behavior = initialScrollDoneRef.current ? 'smooth' : 'auto';
    bottomRef.current?.scrollIntoView({ behavior });
    initialScrollDoneRef.current = true;
  }, [messages.length, loadingMessages, chatId]);

  // Mark incoming messages as seen when chat is open & visible
  useEffect(() => {
    if (!chat) return;
    const runSeen = () => {
      if (document.visibilityState === 'visible') {
        void markChatMessagesAsSeen(chat, messages, currentUser.uid);
      }
    };
    runSeen();
    document.addEventListener('visibilitychange', runSeen);
    return () => document.removeEventListener('visibilitychange', runSeen);
  }, [chat, messages, currentUser.uid]);

  // Close lightbox on Escape
  useEffect(() => {
    if (!lightboxSrc) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxSrc(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxSrc]);

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImageError('');
    setCompressing(true);
    try {
      const compressed = await compressImageForChat(file);
      setPendingImage(compressed);
    } catch (err) {
      setImageError(
        err instanceof Error ? err.message : 'Failed to prepare image.'
      );
    } finally {
      setCompressing(false);
    }
  };

  const handleSend = async () => {
    unlockAudio();
    if (sending) return;
    const textVal = draft.trim();

    if (!pendingImage && !textVal) return;

    setSending(true);
    setImageError('');

    const imageToSend = pendingImage;
    setDraft('');
    setPendingImage(null);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    try {
      await sendMessage({
        chat,
        chatId,
        senderId: currentUser.uid,
        recipientId: peer.uid,
        type: imageToSend ? 'image' : 'text',
        text: textVal,
        attachment: imageToSend ?? undefined,
      });
    } catch (err) {
      // Restore draft if sending failed
      setDraft(textVal);
      if (imageToSend) setPendingImage(imageToSend);
      setImageError(
        err instanceof Error ? err.message : 'Could not send message.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      const isFinePointer =
        typeof window !== 'undefined' &&
        window.matchMedia('(pointer: fine)').matches;
      if (isFinePointer) {
        e.preventDefault();
        void handleSend();
      }
    }
  };

  const handleDraftChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setDraft(e.target.value);
    const el = e.target;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  };

  const statusText = formatLastSeen(peer.isOnline, peer.lastSeen);

  return (
    <div className="h-full flex flex-col chat-wallpaper relative">
      {/* Deep Green Chat Header */}
      <header className="bg-[#0b7d5c] text-white px-2 sm:px-4 py-2 flex items-center gap-2 shrink-0 pt-safe shadow-xs z-10">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to chats"
          className="md:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full hover:bg-white/15 transition-colors cursor-pointer shrink-0"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        <Avatar
          name={peer.displayName}
          photoURL={peer.photoURL}
          isOnline={peer.isOnline}
          size="sm"
        />

        <div className="min-w-0 flex-1 ml-1">
          <div className="flex items-center gap-2">
            <h2 className="font-semibold text-[15px] leading-tight truncate">
              {peer.displayName}
            </h2>
            <span className="text-xs text-white/75 truncate hidden sm:inline">
              @{peer.username}
            </span>
          </div>
          <p className="text-xs text-white/85 truncate leading-tight mt-0.5">
            {statusText}
          </p>
        </div>
      </header>

      {/* Scrollable Message Thread */}
      <div className="flex-1 overflow-y-auto chat-scroll px-3 sm:px-6 py-4 space-y-2">
        {loadingMessages ? (
          <div className="h-full flex items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#0b7d5c]" />
          </div>
        ) : messages.length === 0 ? (
          <div className="h-full flex items-center justify-center">
            <div className="rounded-2xl bg-white/90 px-5 py-4 text-center shadow-xs max-w-xs border border-black/5">
              <p className="text-sm font-semibold text-[#111b21]">
                Say hello to {peer.displayName}
              </p>
              <p className="mt-1 text-xs text-[#54656f]">
                Messages are private between you and @{peer.username}. Write in
                বাংলা, हिन्दी, or English!
              </p>
            </div>
          </div>
        ) : (
          messages.map((msg, idx) => {
            const isMine = msg.senderId === currentUser.uid;
            const prevMsg = idx > 0 ? messages[idx - 1] : null;
            const showDateDivider =
              !prevMsg || !isSameDay(prevMsg.createdAt, msg.createdAt);

            return (
              <React.Fragment key={msg.id}>
                {showDateDivider && (
                  <div className="flex justify-center my-3">
                    <span className="rounded-lg bg-white/90 px-3 py-1 text-[11px] font-medium text-[#54656f] shadow-2xs border border-black/5">
                      {formatDateDivider(msg.createdAt)}
                    </span>
                  </div>
                )}

                <div
                  className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`relative max-w-[82%] sm:max-w-[70%] rounded-xl px-3 py-2 shadow-2xs ${
                      isMine
                        ? 'bg-[#d9fdd3] text-[#111b21] rounded-tr-xs'
                        : 'bg-white text-[#111b21] rounded-tl-xs'
                    }`}
                  >
                    {msg.type === 'image' && msg.attachmentId && (
                      <div className={msg.text ? 'mb-1.5' : 'mb-1'}>
                        <ImageAttachmentView
                          chatId={chatId}
                          attachmentId={msg.attachmentId}
                          onPreview={setLightboxSrc}
                        />
                      </div>
                    )}

                    <div className="flex flex-wrap items-end gap-x-2.5 gap-y-0.5">
                      {msg.text && (
                        <p className="text-[15px] leading-[1.45] whitespace-pre-wrap break-words">
                          {msg.text}
                        </p>
                      )}
                      <span className="ml-auto inline-flex items-center gap-1 text-[11px] text-[#667781] tabular-nums leading-none pt-1 select-none">
                        <span>{formatMessageTime(msg.createdAt)}</span>
                        {isMine && <MessageTicks status={msg.status} />}
                      </span>
                    </div>
                  </div>
                </div>
              </React.Fragment>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Image Upload / Error Preview Strip */}
      {(pendingImage || imageError || compressing) && (
        <div className="px-3 sm:px-4 py-2.5 bg-[#f0f4f2] border-t border-black/10 flex items-center gap-3 shrink-0">
          {compressing ? (
            <div className="flex items-center gap-2 text-xs text-[#54656f]">
              <Loader2 className="h-4 w-4 animate-spin text-[#0b7d5c]" />
              <span>Preparing photo...</span>
            </div>
          ) : imageError ? (
            <div className="flex-1 flex items-center justify-between gap-2 text-xs text-red-600">
              <span>{imageError}</span>
              <button
                type="button"
                onClick={() => setImageError('')}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            pendingImage && (
              <>
                <img
                  src={pendingImage.dataUrl}
                  alt="Ready to send"
                  className="h-14 w-14 rounded-lg object-cover border border-black/10 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-[#111b21]">
                    Photo ready to send
                  </p>
                  <p className="text-[11px] text-[#54656f]">
                    Add an optional caption below or tap Send
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingImage(null)}
                  aria-label="Remove photo"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-[#54656f] hover:bg-black/5"
                >
                  <X className="h-5 w-5" />
                </button>
              </>
            )
          )}
        </div>
      )}

      {/* Bottom Message Composer */}
      <div className="bg-[#f0f2f5] px-2.5 sm:px-4 py-2 pb-safe flex items-end gap-2 border-t border-black/5 shrink-0">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleImagePick}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={compressing || sending}
          aria-label="Send photo"
          className="min-h-[46px] min-w-[46px] flex items-center justify-center rounded-full text-[#54656f] hover:bg-black/5 active:bg-black/10 disabled:opacity-50 transition-colors shrink-0 cursor-pointer"
        >
          <ImagePlus className="h-6 w-6" />
        </button>

        <div className="flex-1 bg-white rounded-2xl border border-black/5 px-3.5 py-2 flex items-center shadow-2xs">
          <textarea
            ref={textareaRef}
            rows={1}
            maxLength={MAX_MESSAGE_LENGTH}
            value={draft}
            onChange={handleDraftChange}
            onKeyDown={handleKeyDown}
            placeholder={pendingImage ? 'Add a caption...' : 'Message...'}
            className="w-full max-h-32 resize-none bg-transparent text-[15px] leading-snug text-[#111b21] placeholder:text-[#8696a0] focus:outline-none"
          />
        </div>

        <button
          type="button"
          onClick={() => void handleSend()}
          disabled={sending || compressing || (!draft.trim() && !pendingImage)}
          aria-label="Send message"
          className="min-h-[46px] min-w-[46px] flex items-center justify-center rounded-full bg-[#0b7d5c] text-white shadow-sm hover:bg-[#086348] active:scale-95 disabled:opacity-45 transition-all shrink-0 cursor-pointer"
        >
          {sending ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <SendHorizontal className="h-5 w-5" />
          )}
        </button>
      </div>

      {/* Fullscreen Image Lightbox */}
      {lightboxSrc && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxSrc(null)}
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxSrc(null)}
            aria-label="Close preview"
            className="absolute top-4 right-4 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
          >
            <X className="h-6 w-6" />
          </button>
          <img
            src={lightboxSrc}
            alt="Full screen preview"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] max-w-full rounded-xl object-contain"
          />
        </div>
      )}
    </div>
  );
};
