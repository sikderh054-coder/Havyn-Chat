import { Ban, Bell, Check, MessageSquareDashed, X } from 'lucide-react';
import type { ChatMessage, ChatMetaPreferences, ChatUser, FriendRequest } from '../types';
import { formatMessagePreview, formatShortTime, getRoomId } from '../utils/media';
import { Avatar } from './Avatar';
import { AppleEmojiText } from './AppleEmoji';

interface RequestsViewProps {
  currentUser: ChatUser;
  allUsers: ChatUser[];
  chatsMap: Record<string, Record<string, ChatMessage>>;
  prefsMap: Record<string, ChatMetaPreferences>;
  requests: FriendRequest[];
  onRespondRequest: (req: FriendRequest, status: 'accepted' | 'declined') => void;
  onOpenChat: (partner: ChatUser) => void;
  onUnrestrict: (roomId: string) => void;
  onBlock: (roomId: string) => void;
}

export function RequestsView({
  currentUser,
  allUsers,
  chatsMap,
  prefsMap,
  requests,
  onRespondRequest,
  onOpenChat,
  onUnrestrict,
  onBlock,
}: RequestsViewProps) {
  const restrictedItems = allUsers
    .filter((u) => u.userId !== currentUser.userId)
    .map((partner) => {
      const roomId = getRoomId(currentUser.userId, partner.userId);
      const prefs = prefsMap[roomId];
      if (!prefs?.restricted || prefs.blocked) return null;
      const msgs = Object.values(chatsMap[roomId] || {})
        .filter((m) => m && m.id && (!m.expiresAt || m.expiresAt > Date.now()))
        .sort((a, b) => a.timestamp - b.timestamp);
      return { partner, roomId, prefs, lastMessage: msgs[msgs.length - 1] };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const isEmpty = requests.length === 0 && restrictedItems.length === 0;

  return (
    <div className="h-full w-full overflow-y-auto no-scrollbar ambient-canvas text-[#0D1017] dark:text-[#F5F7FF] px-4 pt-[max(env(safe-area-inset-top),28px)] pb-[calc(max(env(safe-area-inset-bottom),12px)+96px)]">
      <div className="pt-3 pb-3 flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold tracking-tight">Requests</h1>
        <span className="text-xs font-mono-tabular text-neutral-400 dark:text-[#A1A1AA]">
          {requests.length + restrictedItems.length}
        </span>
      </div>

      {isEmpty ? (
        <div className="py-20 text-center">
          <div className="w-14 h-14 rounded-full bg-[#F3F4F6] dark:bg-[#18181B] flex items-center justify-center mx-auto mb-3 text-neutral-400">
            <Bell className="w-6 h-6" />
          </div>
          <p className="font-display text-base font-semibold">All caught up</p>
          <p className="mt-1 text-xs text-neutral-500 dark:text-[#A1A1AA] max-w-[240px] mx-auto leading-relaxed">
            New friend requests and restricted message requests will appear right here.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {requests.length > 0 && (
            <section>
              <h2 className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-neutral-400 dark:text-[#71717A] px-1 mb-2.5">
                Friend Requests ({requests.length})
              </h2>
              <div className="space-y-2">
                {requests.map((req) => (
                  <div
                    key={req.fromUserId}
                    className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#F7F7F9] dark:bg-[#141416] border border-black/[0.04] dark:border-white/[0.08]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar
                        src={req.fromAvatar}
                        name={req.fromName}
                        seed={req.fromUserId}
                        size="md"
                      />
                      <div className="min-w-0">
                        <p className="text-[14.5px] font-semibold truncate">{req.fromName}</p>
                        <p className="text-xs text-neutral-500 dark:text-[#A1A1AA] truncate">
                          @{req.fromUsername}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onRespondRequest(req, 'accepted')}
                        className="h-8 px-3.5 rounded-full bg-[#007AFF] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Accept</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRespondRequest(req, 'declined')}
                        aria-label="Decline request"
                        className="w-8 h-8 rounded-full bg-neutral-200/80 dark:bg-white/10 text-neutral-600 dark:text-neutral-300 flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {restrictedItems.length > 0 && (
            <section>
              <div className="flex items-center gap-1.5 px-1 mb-2.5">
                <MessageSquareDashed className="w-3.5 h-3.5 text-neutral-400" />
                <h2 className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-neutral-400 dark:text-[#71717A]">
                  Restricted Message Requests ({restrictedItems.length})
                </h2>
              </div>
              <div className="space-y-2">
                {restrictedItems.map(({ partner, roomId, prefs, lastMessage }) => (
                  <div
                    key={roomId}
                    className="p-3 rounded-2xl bg-[#F7F7F9] dark:bg-[#141416] border border-black/[0.04] dark:border-white/[0.08] space-y-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenChat(partner)}
                      className="w-full flex items-center gap-3 text-left cursor-pointer"
                    >
                      <Avatar
                        src={partner.avatar}
                        name={prefs.nickname || partner.fullName}
                        seed={partner.userId}
                        size="md"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[14.5px] font-semibold truncate">
                            <AppleEmojiText text={prefs.nickname || partner.fullName} emojiSize="1.08em" />
                          </p>
                          <span className="text-[11px] text-neutral-400 font-mono-tabular shrink-0">
                            {formatShortTime(lastMessage?.timestamp)}
                          </span>
                        </div>
                        <p className="text-xs text-neutral-500 dark:text-[#A1A1AA] truncate">
                          {formatMessagePreview(lastMessage)}
                        </p>
                      </div>
                    </button>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onUnrestrict(roomId)}
                        className="flex-1 h-8 rounded-full bg-[#007AFF] text-white text-xs font-semibold cursor-pointer"
                      >
                        Move to Chats
                      </button>
                      <button
                        type="button"
                        onClick={() => onBlock(roomId)}
                        className="h-8 px-3.5 rounded-full bg-red-500/12 text-red-500 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        <span>Block</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
