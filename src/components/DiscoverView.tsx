import { useState } from 'react';
import { Check, Copy, MessageCircle, Search, UserPlus, X } from 'lucide-react';
import type { ChatUser, FriendRequest } from '../types';
import { Avatar } from './Avatar';
import { formatActiveLabel } from '../utils/media';

interface DiscoverViewProps {
  currentUser: ChatUser;
  allUsers: ChatUser[];
  requests: FriendRequest[];
  sentRequestIds: string[];
  onSendFriendRequest: (target: ChatUser) => void;
  onRespondRequest: (req: FriendRequest, status: 'accepted' | 'declined') => void;
  onStartChat: (target: ChatUser) => void;
}

export function DiscoverView({
  currentUser,
  allUsers,
  requests,
  sentRequestIds,
  onSendFriendRequest,
  onRespondRequest,
  onStartChat,
}: DiscoverViewProps) {
  const [query, setQuery] = useState('');
  const [copiedHandle, setCopiedHandle] = useState(false);

  const others = allUsers.filter((u) => u.userId !== currentUser.userId);
  const filtered = query.trim()
    ? others.filter((u) => {
        const q = query.trim().toLowerCase().replace(/^@/, '');
        return (
          (u.fullName || '').toLowerCase().includes(q) ||
          (u.username || '').toLowerCase().includes(q) ||
          (u.havynId || '').toLowerCase().includes(q)
        );
      })
    : others;

  const copyMyHandle = async () => {
    try {
      await navigator.clipboard.writeText(`@${currentUser.username}`);
      setCopiedHandle(true);
      setTimeout(() => setCopiedHandle(false), 1800);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="h-full w-full overflow-y-auto no-scrollbar ambient-canvas text-[#0D1017] dark:text-[#F5F7FF] px-5 pt-[max(env(safe-area-inset-top),28px)] pb-[calc(max(env(safe-area-inset-bottom),12px)+96px)]">
      <div className="max-w-xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-2xl font-bold tracking-tight">Discover & Requests</h1>
          <button
            type="button"
            onClick={copyMyHandle}
            className="h-9 px-3.5 rounded-full bg-neutral-100 dark:bg-[#1C1C1E] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            {copiedHandle ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>@{currentUser.username}</span>
              </>
            )}
          </button>
        </div>

        {/* Search */}
        <div className="relative flex items-center">
          <Search className="w-4 h-4 text-neutral-400 absolute left-4 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search @username or name..."
            className="w-full h-11 pl-10 pr-4 rounded-full bg-[#F3F4F6] dark:bg-[#18181B] border border-transparent dark:border-white/10 text-sm text-neutral-950 dark:text-white placeholder:text-neutral-500 dark:placeholder:text-[#A1A1AA] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/45"
          />
        </div>

        {/* Incoming Friend Requests */}
        {requests.length > 0 && (
          <section>
            <h2 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 mb-3">
              Friend Requests ({requests.length})
            </h2>
            <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
              {requests.map((req) => (
                <div key={req.fromUserId} className="flex items-center justify-between py-3 gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={req.fromAvatar} name={req.fromName} seed={req.fromUserId} size="md" />
                    <div className="min-w-0">
                      <p className="text-[15px] font-semibold truncate">{req.fromName}</p>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                        @{req.fromUsername}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onRespondRequest(req, 'accepted')}
                      className="h-9 px-3.5 rounded-full bg-[#007AFF] text-white text-xs font-semibold cursor-pointer"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => onRespondRequest(req, 'declined')}
                      aria-label="Decline request"
                      className="w-9 h-9 rounded-full bg-neutral-100 dark:bg-[#1C1C1E] text-neutral-500 flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* People Directory */}
        <section>
          <h2 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 mb-3">
            People on Havyn Chat
          </h2>

          {filtered.length === 0 ? (
            <div className="py-14 text-center">
              <p className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
                {others.length === 0 ? 'No other accounts registered yet' : 'No matching people found'}
              </p>
              <p className="mt-1.5 text-xs text-neutral-400 max-w-xs mx-auto leading-relaxed">
                Share your handle @{currentUser.username} or open a second window to sign up a friend and chat in real time.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
              {filtered.map((person) => {
                const isFriend = Boolean(currentUser.friends?.[person.userId]);
                const requested = sentRequestIds.includes(person.userId);
                const status = formatActiveLabel(
                  person.isOnline,
                  person.lastSeen,
                  person.showActiveStatus,
                  currentUser.showActiveStatus !== false
                );
                return (
                  <div
                    key={person.userId}
                    className="flex items-center justify-between py-3 gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar
                        src={person.avatar}
                        name={person.fullName}
                        seed={person.userId}
                        size="md"
                        active={status.active}
                      />
                      <div className="min-w-0">
                        <p className="text-[15px] font-semibold truncate">{person.fullName}</p>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                          @{person.username} · {status.label}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onStartChat(person)}
                        aria-label={`Message ${person.fullName}`}
                        className="w-9 h-9 rounded-full bg-neutral-100 dark:bg-[#1C1C1E] text-neutral-700 dark:text-neutral-200 flex items-center justify-center hover:bg-neutral-200 dark:hover:bg-neutral-800 cursor-pointer"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </button>
                      {!isFriend && (
                        <button
                          type="button"
                          onClick={() => onSendFriendRequest(person)}
                          disabled={requested}
                          className={`h-9 px-3.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                            requested
                              ? 'bg-neutral-100 dark:bg-[#1C1C1E] text-neutral-400'
                              : 'bg-[#007AFF] text-white hover:bg-[#0066D6]'
                          }`}
                        >
                          {requested ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Sent</span>
                            </>
                          ) : (
                            <>
                              <UserPlus className="w-3.5 h-3.5" />
                              <span>Add</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
