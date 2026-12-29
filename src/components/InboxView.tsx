import { useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Archive,
  BadgeCheck,
  Ban,
  Bell,
  BellOff,
  Check,
  CheckCircle2,
  CircleDot,
  LogOut,
  Moon,
  Music2,
  Pin,
  Plus,
  Search,
  Settings,
  ShieldOff,
  Sparkles,
  Sun,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  NOTE_AURAS,
  type ChatMessage,
  type ChatMetaPreferences,
  type ChatUser,
  type FriendRequest,
  type NoteAuraId,
  type NoteMusicTrack,
  type NoteTextStyleId,
} from '../types';
import { HAVYN_AI_AVATAR_URL, HAVYN_AI_ID } from '../data/builtInContacts';
import { Avatar } from './Avatar';
import { AppleEmojiText } from './AppleEmoji';
import { NoteComposer } from './NoteComposer';
import { NoteViewerModal } from './NoteViewerModal';
import {
  formatActiveLabel,
  formatMessagePreview,
  formatShortTime,
  getRoomId,
  isNoteActive24h,
} from '../utils/media';
import { useBackHandler } from '../utils/backNavigation';
import { triggerLightHaptic } from '../utils/haptics';

interface ConversationRow {
  partner: ChatUser;
  roomId: string;
  lastMessage?: ChatMessage;
  unreadCount: number;
  prefs: ChatMetaPreferences;
}

interface InboxViewProps {
  currentUser: ChatUser;
  allUsers: ChatUser[];
  chatsMap: Record<string, Record<string, ChatMessage>>;
  prefsMap: Record<string, ChatMetaPreferences>;
  requests: FriendRequest[];
  sentRequestIds: string[];
  activePartnerId: string | null;
  darkMode: boolean;
  discoverCollapsed: boolean;
  draftsMap?: Record<string, string>;
  isSearchFocused?: boolean;
  onSearchFocusChange?: (focused: boolean) => void;
  onToggleDiscoverCollapsed: (collapsed: boolean) => void;
  onToggleTheme: () => void;
  onOpenProfileEditor: () => void;
  onSignOut: () => void;
  onOpenChat: (partner: ChatUser) => void;
  onAskHavynAi: (prompt: string) => void;
  onSendFriendRequest: (partner: ChatUser) => void;
  onRespondRequest: (req: FriendRequest, status: 'accepted' | 'declined') => void;
  onSaveNote: (payload: {
    quickNote: string;
    noteMusic: NoteMusicTrack | null;
    noteLocation: string;
    noteAura?: NoteAuraId;
    noteTextStyle?: NoteTextStyleId;
    noteStickers?: string[];
    notePhoto?: string;
    noteGif?: string;
    mentionedUsers: ChatUser[];
  }) => void;
  onReplyToNote: (
    partner: ChatUser,
    text: string,
    options?: { isReaction?: boolean; stayOpen?: boolean }
  ) => void;
  onTogglePin: (roomId: string) => void;
  onToggleMute: (roomId: string) => void;
  onToggleArchive: (roomId: string) => void;
  onToggleUnread: (roomId: string, currentlyUnread: boolean, lastMsgTimestamp?: number) => void;
  onToggleRestrict: (roomId: string) => void;
  onToggleBlock: (roomId: string) => void;
  onDeleteChat: (roomId: string) => void;
  onCreateGroup: (name: string, memberIds: string[]) => void;
}

const DEFAULT_PREFS: ChatMetaPreferences = {
  pinned: false,
  muted: false,
  theme: 'apple-classic',
  blocked: false,
  vanishMode: false,
  lastReadAt: 0,
};

export function InboxView({
  currentUser,
  allUsers,
  chatsMap,
  prefsMap,
  requests,
  sentRequestIds,
  activePartnerId,
  darkMode,
  discoverCollapsed,
  draftsMap = {},
  isSearchFocused = false,
  onSearchFocusChange,
  onToggleDiscoverCollapsed,
  onToggleTheme,
  onOpenProfileEditor,
  onSignOut,
  onOpenChat,
  onAskHavynAi,
  onSendFriendRequest,
  onRespondRequest,
  onSaveNote,
  onReplyToNote,
  onTogglePin,
  onToggleMute,
  onToggleArchive,
  onToggleUnread,
  onToggleRestrict,
  onToggleBlock,
  onDeleteChat,
  onCreateGroup,
}: InboxViewProps) {
  const [search, setSearch] = useState('');
  const [filterTab, setFilterTab] = useState<'messages' | 'requests'>('messages');
  const [noteComposerOpen, setNoteComposerOpen] = useState(false);
  const [viewingNoteUser, setViewingNoteUser] = useState<ChatUser | null>(null);
  const [actionSheetRow, setActionSheetRow] = useState<ConversationRow | null>(null);
  const [showProfileSheet, setShowProfileSheet] = useState(false);
  const [showNewMessageSheet, setShowNewMessageSheet] = useState(false);
  const [newMsgSearch, setNewMsgSearch] = useState('');
  const [createGroupMode, setCreateGroupMode] = useState(false);
  const [groupNameInput, setGroupNameInput] = useState('');
  const [selectedGroupMemberIds, setSelectedGroupMemberIds] = useState<string[]>([]);
  const [longPressTimer, setLongPressTimer] = useState<number | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useBackHandler(isSearchFocused, () => {
    setSearch('');
    searchInputRef.current?.blur();
    onSearchFocusChange?.(false);
  });
  useBackHandler(Boolean(actionSheetRow), () => setActionSheetRow(null));
  useBackHandler(showProfileSheet, () => setShowProfileSheet(false));
  useBackHandler(showNewMessageSheet, () => setShowNewMessageSheet(false));
  useBackHandler(Boolean(viewingNoteUser), () => setViewingNoteUser(null));
  useBackHandler(noteComposerOpen, () => setNoteComposerOpen(false));

  const safeRequests = Array.isArray(requests) ? requests : [];
  const safeSentRequestIds = Array.isArray(sentRequestIds) ? sentRequestIds : [];

  const otherUsers = useMemo(() => {
    const seen = new Set<string>();
    const list: ChatUser[] = [];
    for (const u of Array.isArray(allUsers) ? allUsers : []) {
      if (!u || !u.userId || u.userId === currentUser.userId) continue;
      if (seen.has(u.userId)) continue;
      seen.add(u.userId);
      list.push(u);
    }
    return list;
  }, [allUsers, currentUser.userId]);

  const conversations: ConversationRow[] = useMemo(() => {
    const q = search.trim().toLowerCase().replace(/^@/, '');
    const rows: ConversationRow[] = [];
    const seenRooms = new Set<string>();

    for (const partner of otherUsers) {
      const isGroup = Boolean(partner.isGroup);
      const isFriend = Boolean(currentUser.friends?.[partner.userId]);
      // Strict Friends-Only Privacy: hide all strangers/non-friends completely
      if (!isFriend && !partner.isOfficial && !isGroup) continue;

      const roomId = getRoomId(currentUser.userId, partner.userId);
      if (seenRooms.has(roomId)) continue;
      seenRooms.add(roomId);

      const msgObj = chatsMap?.[roomId];
      const msgList =
        msgObj && typeof msgObj === 'object'
          ? Object.values(msgObj)
              .filter((m) => Boolean(m && typeof m === 'object' && m.id && (!m.expiresAt || m.expiresAt > Date.now())))
              .sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0))
          : [];

      const prefs = prefsMap[roomId] || DEFAULT_PREFS;
      // Hide archived, restricted, and blocked conversations from the main Messages list
      if (!q && (prefs.archived || prefs.restricted || prefs.blocked)) continue;

      if (q) {
        const nick = (prefs.nickname || '').toLowerCase();
        const matchesUser =
          (partner.fullName || '').toLowerCase().includes(q) ||
          nick.includes(q) ||
          (partner.username || '').toLowerCase().includes(q) ||
          (partner.havynId || '').toLowerCase().includes(q);
        const matchesMsg = msgList.some((m) => !m.unsent && m.text?.toLowerCase().includes(q));
        if (!matchesUser && !matchesMsg) continue;
      }

      const lastMessage = msgList[msgList.length - 1];
      const computedUnread = msgList.filter(
        (m) =>
          m.senderId !== currentUser.userId &&
          !m.unsent &&
          m.timestamp > (prefs.lastReadAt || 0) &&
          partner.userId !== activePartnerId
      ).length;
      const unreadCount = prefs.manualUnread ? Math.max(1, computedUnread) : computedUnread;

      rows.push({ partner, roomId, lastMessage, unreadCount, prefs });
    }

    return rows.sort((a, b) => {
      if (a.prefs.pinned !== b.prefs.pinned) return a.prefs.pinned ? -1 : 1;
      if (a.partner.isOfficial !== b.partner.isOfficial) return a.partner.isOfficial ? -1 : 1;
      return (b.lastMessage?.timestamp || 0) - (a.lastMessage?.timestamp || 0);
    });
  }, [otherUsers, chatsMap, prefsMap, currentUser, search, activePartnerId]);

  const hasNoteContent = (u: ChatUser) =>
    Boolean(
      u.quickNote ||
        u.noteMusic ||
        u.notePhoto ||
        u.noteGif ||
        (Array.isArray(u.noteStickers) && u.noteStickers.length > 0)
    );

  // Strict Friends-Only Notes Row (Havyn AI + accepted friends only, deduplicated, non-blocked)
  const noteUsers = useMemo(() => {
    const allowed = otherUsers.filter(
      (u) =>
        !u.isGroup &&
        (u.isOfficial || Boolean(currentUser.friends?.[u.userId])) &&
        !prefsMap[getRoomId(currentUser.userId, u.userId)]?.blocked
    );
    return allowed
      .slice()
      .sort((a, b) => {
        const aHas = hasNoteContent(a) && isNoteActive24h(a.quickNoteUpdatedAt);
        const bHas = hasNoteContent(b) && isNoteActive24h(b.quickNoteUpdatedAt);
        const aScore = (a.isOfficial ? 4 : 0) + (aHas ? 2 : 0) + (a.isOnline ? 1 : 0);
        const bScore = (b.isOfficial ? 4 : 0) + (bHas ? 2 : 0) + (b.isOnline ? 1 : 0);
        return bScore - aScore;
      })
      .slice(0, 14);
  }, [otherUsers, currentUser.friends, currentUser.userId, prefsMap]);

  const newMessageMatches = useMemo(() => {
    const q = newMsgSearch.trim().toLowerCase().replace(/^@/, '');
    const candidates = otherUsers.filter(
      (u) =>
        !u.isGroup &&
        (u.isOfficial || Boolean(currentUser.friends?.[u.userId])) &&
        !prefsMap[getRoomId(currentUser.userId, u.userId)]?.blocked
    );
    if (!q) return candidates;
    return candidates.filter(
      (u) =>
        (u.fullName || '').toLowerCase().includes(q) ||
        (u.username || '').toLowerCase().includes(q) ||
        (u.havynId || '').toLowerCase().includes(q)
    );
  }, [otherUsers, newMsgSearch, currentUser.friends, currentUser.userId, prefsMap]);

  const hasOwnNote = Boolean(
    hasNoteContent(currentUser) && isNoteActive24h(currentUser.quickNoteUpdatedAt)
  );
  const havynAiUser = allUsers.find((u) => u.userId === HAVYN_AI_ID);

  return (
    <div className="h-full w-full flex flex-col ambient-canvas text-[#0D1017] dark:text-[#F5F7FF] overflow-hidden">
      {/* Apple Liquid Glass Top Bar */}
      <header className="px-4 pt-[max(env(safe-area-inset-top),28px)] min-h-[76px] pb-2 flex items-center justify-between shrink-0 bg-transparent z-10">
        <h1 className="font-display text-[25px] font-bold tracking-[-0.03em] leading-none text-[#0D1017] dark:text-[#F5F7FF] select-none">
          Havyn Chat
        </h1>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              triggerLightHaptic();
              onToggleTheme();
            }}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            className="w-10 h-10 rounded-full glass-circle-btn flex items-center justify-center text-[#0D1017] dark:text-[#F5F7FF] transition-transform cursor-pointer active:scale-[0.94] shrink-0"
          >
            {darkMode ? (
              <Sun className="w-[18px] h-[18px] text-amber-300" strokeWidth={1.85} />
            ) : (
              <Moon className="w-[18px] h-[18px] text-[#334155]" strokeWidth={1.85} />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              triggerLightHaptic();
              setShowProfileSheet(true);
            }}
            aria-label="Open profile menu"
            className="w-10 h-10 rounded-full p-[2px] glass-circle-btn flex items-center justify-center cursor-pointer active:scale-[0.94] transition-transform shrink-0"
          >
            <Avatar
              src={currentUser.avatar}
              name={currentUser.fullName}
              seed={currentUser.userId}
              size="sm"
              className="!w-full !h-full"
            />
          </button>
        </div>
      </header>

      {/* Scrollable Home Body */}
      <div className="flex-1 overflow-y-auto no-scrollbar pb-[calc(max(env(safe-area-inset-bottom),12px)+96px)]">
        {/* 24-Hour Liquid Glass Notes Row (Your note + Havyn AI + Accepted Friends only) */}
        <div className="flex items-end gap-4 px-4 pt-4 pb-3 overflow-x-auto no-scrollbar">
          {/* YOUR NOTE */}
          <div className="flex flex-col items-center w-[76px] shrink-0">
            <div className="relative flex flex-col items-center">
              <button
                type="button"
                onClick={() => {
                  triggerLightHaptic();
                  if (hasOwnNote) setViewingNoteUser(currentUser);
                  else setNoteComposerOpen(true);
                }}
                className="mb-[-10px] z-10 min-w-[66px] max-w-[86px] px-2.5 py-1.5 rounded-[18px] liquid-glass-scroll text-[10.5px] leading-tight text-[#0D1017] dark:text-[#F5F7FF] text-center cursor-pointer active:scale-95 transition-transform duration-100 ease-out"
              >
                {hasOwnNote && currentUser.noteMusic && (
                  <div className="flex items-center justify-center gap-1 mb-0.5">
                    {currentUser.noteMusic.artwork ? (
                      <img
                        src={currentUser.noteMusic.artwork}
                        alt={currentUser.noteMusic.title}
                        className="w-3 h-3 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <Music2 className="w-2.5 h-2.5 text-[#2563EB] shrink-0" />
                    )}
                    <span className="text-[9.5px] font-semibold truncate max-w-[54px]">
                      {currentUser.noteMusic.title}
                    </span>
                  </div>
                )}
                {hasOwnNote && currentUser.quickNote ? (
                  <span className="line-clamp-2">
                    <AppleEmojiText text={currentUser.quickNote} emojiSize="1.06em" />
                  </span>
                ) : hasOwnNote && (currentUser.notePhoto || currentUser.noteGif) ? (
                  <span className="text-[10px] font-semibold text-[#5E6675] dark:text-[#C7D2FE]">
                    {currentUser.noteGif ? 'GIF' : 'Photo'}
                  </span>
                ) : hasOwnNote && Array.isArray(currentUser.noteStickers) && currentUser.noteStickers.length > 0 ? (
                  <span className="text-xs tracking-wide">{currentUser.noteStickers.slice(0, 3).join('')}</span>
                ) : !(hasOwnNote && currentUser.noteMusic) ? (
                  <span className="text-[#5E6675] dark:text-[#9AA3B8]">Note...</span>
                ) : null}
              </button>

              <button
                type="button"
                onClick={() => {
                  triggerLightHaptic();
                  setNoteComposerOpen(true);
                }}
                aria-label="Edit your note"
                className="relative cursor-pointer active:scale-95 transition-transform duration-100 ease-out"
              >
                {hasOwnNote && currentUser.noteAura && (
                  <span
                    className="pointer-events-none absolute -inset-1 rounded-full opacity-90"
                    style={{
                      border: `2px solid ${
                        NOTE_AURAS.find((a) => a.id === currentUser.noteAura)?.glowColor ||
                        'rgba(37,99,235,0.55)'
                      }`,
                    }}
                  />
                )}
                <Avatar
                  src={currentUser.avatar}
                  name={currentUser.fullName}
                  seed={currentUser.userId}
                  size="lg"
                />
                <span className="absolute bottom-0 right-0 w-5 h-5 rounded-full bg-[#2563EB] text-white border-2 border-[#F4F6FA] dark:border-[#050508] flex items-center justify-center shadow-sm">
                  <Plus className="w-2.5 h-2.5 stroke-[3]" />
                </span>
              </button>
            </div>
            <span className="mt-1.5 text-[11.5px] font-medium tracking-[-0.01em] text-[#5E6675] dark:text-[#9AA3B8] truncate w-full text-center">
              Your note
            </span>
          </div>

          {/* FRIENDS' & HAVYN AI NOTES */}
          {noteUsers.map((u) => {
            const st = formatActiveLabel(
              u.isOnline,
              u.lastSeen,
              u.showActiveStatus,
              currentUser.showActiveStatus !== false
            );
            const hasNote = Boolean(
              hasNoteContent(u) && isNoteActive24h(u.quickNoteUpdatedAt)
            );
            const aura = NOTE_AURAS.find((a) => a.id === u.noteAura);
            return (
              <div key={u.userId} className="flex flex-col items-center w-[76px] shrink-0">
                <div className="relative flex flex-col items-center">
                  {hasNote && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerLightHaptic();
                        setViewingNoteUser(u);
                      }}
                      className="mb-[-10px] z-10 max-w-[86px] px-2.5 py-1.5 rounded-[18px] liquid-glass-scroll text-[10.5px] leading-tight text-[#0D1017] dark:text-[#F5F7FF] text-center cursor-pointer active:scale-95 transition-transform duration-100 ease-out"
                    >
                      {u.noteMusic && (
                        <div className="flex items-center justify-center gap-1 mb-0.5">
                          {u.noteMusic.artwork ? (
                            <img
                              src={u.noteMusic.artwork}
                              alt={u.noteMusic.title}
                              className="w-3 h-3 rounded-full object-cover shrink-0"
                            />
                          ) : (
                            <Music2 className="w-2.5 h-2.5 text-[#2563EB] shrink-0" />
                          )}
                          <span className="text-[9.5px] font-semibold truncate max-w-[54px]">
                            {u.noteMusic.title}
                          </span>
                        </div>
                      )}
                      {u.quickNote ? (
                        <span className="line-clamp-2">
                          <AppleEmojiText text={u.quickNote} emojiSize="1.06em" />
                        </span>
                      ) : u.notePhoto || u.noteGif ? (
                        <span className="text-[10px] font-semibold text-[#5E6675] dark:text-[#C7D2FE]">
                          {u.noteGif ? 'GIF' : 'Photo'}
                        </span>
                      ) : Array.isArray(u.noteStickers) && u.noteStickers.length > 0 ? (
                        <span className="text-xs tracking-wide">{u.noteStickers.slice(0, 3).join('')}</span>
                      ) : null}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      triggerLightHaptic();
                      onOpenChat(u);
                    }}
                    className="relative cursor-pointer active:scale-95 transition-transform duration-100 ease-out"
                  >
                    {hasNote && aura && (
                      <span
                        className="pointer-events-none absolute -inset-1 rounded-full opacity-90"
                        style={{ border: `2px solid ${aura.glowColor}` }}
                      />
                    )}
                    <Avatar
                      src={u.avatar}
                      name={u.fullName}
                      seed={u.userId}
                      size="lg"
                      active={st.active}
                      showRing={st.active || hasNote}
                    />
                  </button>
                </div>
                <span className="mt-1.5 text-[11.5px] font-medium tracking-[-0.01em] text-[#0D1017] dark:text-[#E5E9F5] truncate w-full text-center flex items-center justify-center gap-0.5">
                  <span className="truncate">{u.isOfficial ? 'Havyn AI' : (u.fullName || u.username || 'User').split(' ')[0]}</span>
                  {u.isOfficial && <Sparkles className="w-2.5 h-2.5 text-[#38BDF8] shrink-0" />}
                </span>
              </div>
            );
          })}
        </div>

        {/* Liquid Glass Search Pill */}
        <div className="px-4 pt-1 pb-3">
          <div className="flex items-center gap-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (search.trim() && conversations.length === 0 && havynAiUser) {
                  onAskHavynAi(search.trim());
                  setSearch('');
                  searchInputRef.current?.blur();
                  onSearchFocusChange?.(false);
                }
              }}
              className="relative flex-1 flex items-center"
            >
              <button
                type="button"
                onClick={() => {
                  if (havynAiUser) {
                    if (search.trim()) onAskHavynAi(search.trim());
                    else onOpenChat(havynAiUser);
                    setSearch('');
                    onSearchFocusChange?.(false);
                  }
                }}
                aria-label="Ask Havyn AI"
                className="w-6 h-6 rounded-full absolute left-2.5 overflow-hidden ring-1 ring-white/70 dark:ring-white/25 shadow-sm cursor-pointer active:scale-90 transition-transform z-10"
              >
                <img
                  src={HAVYN_AI_AVATAR_URL}
                  alt="Havyn AI"
                  className="w-full h-full object-cover"
                />
              </button>
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onFocus={() => onSearchFocusChange?.(true)}
                onBlur={() => {
                  if (!search.trim()) {
                    window.setTimeout(() => onSearchFocusChange?.(false), 120);
                  }
                }}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search friends or ask Havyn AI..."
                className="w-full h-[42px] pl-10 pr-9 rounded-full liquid-glass-pill text-[14.5px] tracking-[-0.005em] text-[#0D1017] dark:text-[#F5F7FF] placeholder:text-[#5E6675] dark:placeholder:text-[#9AA3B8] focus:outline-none transition-all"
              />
              {search ? (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 w-5.5 h-5.5 rounded-full bg-black/10 dark:bg-white/20 text-[#0D1017] dark:text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3 h-3" strokeWidth={2} />
                </button>
              ) : (
                <Search className="w-4 h-4 text-[#5E6675] dark:text-[#9AA3B8] absolute right-3.5 pointer-events-none" strokeWidth={1.75} />
              )}
            </form>

            {isSearchFocused && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setSearch('');
                  searchInputRef.current?.blur();
                  onSearchFocusChange?.(false);
                }}
                className="text-[14px] font-semibold text-[#2563EB] dark:text-[#60A5FA] shrink-0 px-1 cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>

          {search.trim().length > 2 && havynAiUser && (
            <button
              type="button"
              onClick={() => {
                triggerLightHaptic();
                onAskHavynAi(search.trim());
                setSearch('');
              }}
              className="mt-2.5 w-full flex items-center gap-2.5 px-3 py-2.5 rounded-2xl liquid-glass-scroll text-left cursor-pointer active:scale-95 transition-transform duration-100 ease-out"
            >
              <span className="w-7 h-7 rounded-full glass-bubble-sent flex items-center justify-center shrink-0">
                <Sparkles className="w-3.5 h-3.5" />
              </span>
              <span className="text-[13px] font-medium text-[#0D1017] dark:text-[#F5F7FF] truncate">
                Ask Havyn AI: “{search.trim()}”
              </span>
            </button>
          )}
        </div>

        {/* Segmented Liquid Glass Pill Tabs: Messages | Requests */}
        <div className="px-4 pb-2.5">
          <div className="grid grid-cols-2 p-1 rounded-full liquid-glass-pill">
            <button
              type="button"
              onClick={() => {
                triggerLightHaptic();
                setFilterTab('messages');
              }}
              className={`h-9 rounded-full text-[13.5px] font-semibold tracking-[-0.01em] transition-all cursor-pointer whitespace-nowrap ${
                filterTab === 'messages'
                  ? 'glass-bubble-sent text-white'
                  : 'text-[#5E6675] dark:text-[#9AA3B8] hover:text-[#0D1017] dark:hover:text-[#F5F7FF]'
              }`}
            >
              Messages
            </button>
            <button
              type="button"
              onClick={() => {
                triggerLightHaptic();
                setFilterTab('requests');
              }}
              className={`h-9 rounded-full text-[13.5px] font-semibold tracking-[-0.01em] flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                filterTab === 'requests'
                  ? 'glass-bubble-sent text-white'
                  : 'text-[#5E6675] dark:text-[#9AA3B8] hover:text-[#0D1017] dark:hover:text-[#F5F7FF]'
              }`}
            >
              <span>Requests</span>
              {safeRequests.length > 0 && (
                <span
                  className={`min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold font-mono-tabular flex items-center justify-center ${
                    filterTab === 'requests'
                      ? 'bg-white text-[#2563EB]'
                      : 'bg-[#2563EB] text-white'
                  }`}
                >
                  {safeRequests.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Filter Tab Body: Requests OR Clean DM Chat List */}
        {filterTab === 'requests' ? (
          <div className="px-4 pt-2 pb-8">
            {safeRequests.length === 0 ? (
              <div className="py-14 text-center">
                <div className="w-12 h-12 rounded-full bg-[#F3F4F6] dark:bg-[#18181B] flex items-center justify-center mx-auto mb-3 text-neutral-400">
                  <Bell className="w-5 h-5" />
                </div>
                <p className="font-display text-[15px] font-semibold text-neutral-950 dark:text-white">
                  No message requests
                </p>
                <p className="mt-1 text-xs text-neutral-500 dark:text-[#A1A1AA] max-w-[230px] mx-auto">
                  Friend & DM requests from new people will appear right here.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {safeRequests.map((req) => (
                  <div
                    key={req.fromUserId}
                    className="flex items-center justify-between gap-3 p-3 rounded-2xl liquid-glass-scroll"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar
                        src={req.fromAvatar}
                        name={req.fromName}
                        seed={req.fromUserId}
                        size="md"
                      />
                      <div className="min-w-0">
                        <p className="text-[14.5px] font-semibold text-neutral-950 dark:text-white truncate">
                          {req.fromName}
                        </p>
                        <p className="text-xs text-neutral-500 dark:text-[#A1A1AA] truncate">
                          @{req.fromUsername}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          triggerLightHaptic();
                          onRespondRequest(req, 'declined');
                        }}
                        className="h-8 px-3 rounded-full bg-neutral-200/80 dark:bg-white/10 text-xs font-semibold text-neutral-700 dark:text-neutral-200 cursor-pointer active:scale-95 transition-transform duration-100 ease-out"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          triggerLightHaptic();
                          onRespondRequest(req, 'accepted');
                        }}
                        className="h-8 px-3.5 rounded-full bg-[#007AFF] text-xs font-semibold text-white cursor-pointer active:scale-95 transition-transform duration-100 ease-out"
                      >
                        Accept
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : conversations.length === 0 ? (
          <div className="px-8 py-14 text-center">
            <p className="font-display text-base font-semibold tracking-[-0.02em] text-neutral-900 dark:text-white">
              No matching chats
            </p>
            <p className="mt-1 text-xs text-neutral-500 dark:text-[#A1A1AA] leading-relaxed max-w-[240px] mx-auto">
              Clear your search, ask Havyn AI above, or tap the compose icon to start a DM.
            </p>
          </div>
        ) : (
          <div className="pb-6 px-2">
            <div className="space-y-0.5">
              {conversations.map((row) => {
                const st = row.partner.isGroup
                  ? { active: false, label: `${row.partner.memberIds?.length || 2} members` }
                  : formatActiveLabel(
                      row.partner.isOnline,
                      row.partner.lastSeen,
                      row.partner.showActiveStatus,
                      currentUser.showActiveStatus !== false
                    );
                const isSelected = activePartnerId === row.partner.userId;
                const displayName = row.prefs.nickname || row.partner.fullName;

                const startPress = () => {
                  if (longPressTimer) window.clearTimeout(longPressTimer);
                  const t = window.setTimeout(() => {
                    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
                      try {
                        navigator.vibrate(14);
                      } catch {
                        // ignore
                      }
                    }
                    setActionSheetRow(row);
                  }, 460);
                  setLongPressTimer(t);
                };

                const cancelPress = () => {
                  if (longPressTimer) {
                    window.clearTimeout(longPressTimer);
                    setLongPressTimer(null);
                  }
                };

                return (
                  <div
                    key={row.roomId}
                    onTouchStart={startPress}
                    onTouchEnd={cancelPress}
                    onTouchMove={cancelPress}
                    onTouchCancel={cancelPress}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setActionSheetRow(row);
                    }}
                    className={`relative flex items-center gap-3 px-2.5 py-2.5 rounded-2xl select-none ${
                      isSelected
                        ? 'liquid-glass-scroll'
                        : 'hover:bg-white/40 dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        triggerLightHaptic();
                        onOpenChat(row.partner);
                      }}
                      className="flex-1 flex items-center gap-3.5 min-w-0 text-left cursor-pointer active:scale-95 transition-transform duration-100 ease-out"
                    >
                      <div className="relative shrink-0">
                        <Avatar
                          src={row.partner.avatar}
                          name={displayName}
                          seed={row.partner.userId}
                          size="md"
                          active={st.active}
                          showRing={st.active}
                        />
                        {row.partner.isGroup && (
                          <span className="absolute -bottom-0.5 -right-0.5 w-4.5 h-4.5 rounded-full havyn-accent-bg text-white flex items-center justify-center ring-2 ring-[#F4F6FA] dark:ring-[#050508]">
                            <Users className="w-2.5 h-2.5" />
                          </span>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[15.5px] font-semibold tracking-[-0.015em] text-[#0D1017] dark:text-[#F5F7FF] truncate flex items-center gap-1.5">
                            <span className="truncate">
                              <AppleEmojiText text={displayName} emojiSize="1.08em" />
                            </span>
                            {row.partner.isOfficial && (
                              <BadgeCheck className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
                            )}
                            {row.prefs.pinned && (
                              <Pin className="w-3 h-3 text-[#2563EB] dark:text-[#60A5FA] shrink-0 rotate-45" />
                            )}
                            {row.prefs.muted && (
                              <BellOff className="w-3 h-3 text-[#5E6675] dark:text-[#9AA3B8] shrink-0" />
                            )}
                          </p>
                          <span className="text-[11.5px] text-[#5E6675] dark:text-[#9AA3B8] shrink-0 font-mono-tabular">
                            {formatShortTime(row.lastMessage?.timestamp)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-0.5">
                          <p
                            className={`text-[13.5px] tracking-[-0.005em] truncate ${
                              row.unreadCount > 0
                                ? 'font-semibold text-[#0D1017] dark:text-[#F5F7FF]'
                                : 'text-[#5E6675] dark:text-[#9AA3B8]'
                            }`}
                          >
                            {draftsMap[row.roomId]?.trim() ? (
                              <>
                                <span className="text-[#FF3B30] font-semibold">Draft: </span>
                                <AppleEmojiText
                                  text={draftsMap[row.roomId].trim()}
                                  emojiSize="1.08em"
                                />
                              </>
                            ) : (
                              <AppleEmojiText
                                text={
                                  row.lastMessage?.senderId === currentUser.userId &&
                                  !row.lastMessage?.unsent &&
                                  row.lastMessage?.type !== 'call' &&
                                  row.lastMessage?.type !== 'note_mention'
                                    ? `You: ${formatMessagePreview(row.lastMessage)}`
                                    : row.partner.isGroup && row.lastMessage && !row.lastMessage.unsent
                                      ? `${(row.lastMessage.senderName || 'User').split(' ')[0]}: ${formatMessagePreview(row.lastMessage)}`
                                      : formatMessagePreview(row.lastMessage)
                                }
                                emojiSize="1.08em"
                              />
                            )}
                          </p>
                          {row.unreadCount > 0 && (
                            <span className="min-w-[20px] h-[20px] px-1.5 rounded-full glass-bubble-sent text-white text-[10.5px] font-bold font-mono-tabular flex items-center justify-center shrink-0">
                              {row.prefs.manualUnread && row.unreadCount === 1 ? '•' : row.unreadCount}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Authentic Messenger/Instagram Long-Press Chat Row Bottom Sheet */}
      <AnimatePresence>
        {actionSheetRow && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActionSheetRow(null)}
            className="fixed inset-0 z-[75] bg-black/60 flex items-end justify-center"
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 32, stiffness: 360 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-t-3xl liquid-glass-sheet px-4 pt-3 pb-safe"
            >
              <div className="w-10 h-1 rounded-full bg-neutral-300 dark:bg-white/25 mx-auto mb-3.5" />

              <div className="flex items-center gap-3 px-2 pb-3 mb-2 border-b-[0.5px] border-black/[0.06] dark:border-white/10">
                <Avatar
                  src={actionSheetRow.partner.avatar}
                  name={actionSheetRow.prefs.nickname || actionSheetRow.partner.fullName}
                  seed={actionSheetRow.partner.userId}
                  size="md"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-display text-[15.5px] font-bold text-neutral-950 dark:text-white truncate">
                    <AppleEmojiText
                      text={actionSheetRow.prefs.nickname || actionSheetRow.partner.fullName}
                      emojiSize="1.08em"
                    />
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-[#A1A1AA] truncate">
                    @{actionSheetRow.partner.username}
                  </p>
                </div>
              </div>

              <div className="space-y-0.5 pb-2">
                {[
                  {
                    icon: Pin,
                    label: actionSheetRow.prefs.pinned ? 'Unpin' : 'Pin',
                    onClick: () => onTogglePin(actionSheetRow.roomId),
                  },
                  {
                    icon: Archive,
                    label: actionSheetRow.prefs.archived ? 'Unarchive' : 'Archive',
                    onClick: () => onToggleArchive(actionSheetRow.roomId),
                  },
                  {
                    icon: BellOff,
                    label: actionSheetRow.prefs.muted ? 'Unmute' : 'Mute',
                    onClick: () => onToggleMute(actionSheetRow.roomId),
                  },
                  {
                    icon: actionSheetRow.unreadCount > 0 ? CheckCircle2 : CircleDot,
                    label: actionSheetRow.unreadCount > 0 ? 'Mark as read' : 'Mark as unread',
                    onClick: () =>
                      onToggleUnread(
                        actionSheetRow.roomId,
                        actionSheetRow.unreadCount > 0,
                        actionSheetRow.lastMessage?.timestamp
                      ),
                  },
                  {
                    icon: ShieldOff,
                    label: actionSheetRow.prefs.restricted ? 'Unrestrict' : 'Restrict',
                    onClick: () => onToggleRestrict(actionSheetRow.roomId),
                  },
                  {
                    icon: Ban,
                    label: actionSheetRow.prefs.blocked ? 'Unblock' : 'Block',
                    onClick: () => onToggleBlock(actionSheetRow.roomId),
                  },
                  {
                    icon: Trash2,
                    label: 'Delete',
                    danger: true,
                    onClick: () => onDeleteChat(actionSheetRow.roomId),
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        item.onClick();
                        setActionSheetRow(null);
                      }}
                      className={`w-full flex items-center gap-3.5 px-3 py-3 rounded-2xl text-[15px] font-medium transition-colors cursor-pointer ${
                        item.danger
                          ? 'text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30'
                          : 'text-neutral-950 dark:text-white hover:bg-[#F3F4F6] dark:hover:bg-white/10'
                      }`}
                    >
                      <Icon className="w-[19px] h-[19px] shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
              <div className="h-2" />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Profile / Theme / Settings Bottom Sheet (triggered by @username ⌄) */}
      <AnimatePresence>
        {showProfileSheet && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowProfileSheet(false)}
            className="fixed inset-0 z-[70] bg-black/60 flex items-end justify-center"
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 32, stiffness: 360 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-t-[28px] liquid-glass-sheet px-5 pt-3 pb-safe"
            >
              <div className="w-9 h-1 rounded-full bg-neutral-300 dark:bg-white/25 mx-auto mb-4" />

              <div className="flex items-center gap-3 pb-4 border-b-[0.5px] border-black/[0.06] dark:border-white/10">
                <Avatar
                  src={currentUser.avatar}
                  name={currentUser.fullName}
                  seed={currentUser.userId}
                  size="lg"
                  active={currentUser.showActiveStatus !== false}
                />
                <div className="min-w-0 flex-1">
                  <p className="font-display text-[16px] font-bold text-neutral-950 dark:text-white truncate">
                    {currentUser.fullName}
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-[#A1A1AA] truncate">
                    @{currentUser.username} · {currentUser.havynId}
                  </p>
                </div>
              </div>

              <div className="py-2 space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    onToggleTheme();
                  }}
                  className="w-full flex items-center justify-between px-3 py-3 rounded-2xl hover:bg-[#F3F4F6] dark:hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    {darkMode ? (
                      <Sun className="w-5 h-5 text-amber-400" />
                    ) : (
                      <Moon className="w-5 h-5 text-neutral-700" />
                    )}
                    <span className="text-[15px] font-medium text-neutral-950 dark:text-white">
                      {darkMode ? 'Pure White Light Mode' : 'OLED Black Dark Mode'}
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-[#007AFF]">
                    {darkMode ? 'On' : 'Off'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowProfileSheet(false);
                    onOpenProfileEditor();
                  }}
                  className="w-full flex items-center gap-3 px-3 py-3 rounded-2xl hover:bg-[#F3F4F6] dark:hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <Settings className="w-5 h-5 text-neutral-700 dark:text-neutral-200" />
                  <span className="text-[15px] font-medium text-neutral-950 dark:text-white">
                    Edit Profile & Account Settings
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowProfileSheet(false);
                    onSignOut();
                  }}
                  className="w-full flex items-center gap-3 px-3 py-3 rounded-2xl text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                >
                  <LogOut className="w-5 h-5" />
                  <span className="text-[15px] font-medium">Sign Out</span>
                </button>
              </div>
              <div className="h-3" />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* New Message Bottom Sheet (triggered by 📝 Compose Icon) */}
      <AnimatePresence>
        {showNewMessageSheet && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowNewMessageSheet(false)}
            className="fixed inset-0 z-[70] bg-black/60 flex items-end justify-center"
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 32, stiffness: 360 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md h-[72vh] rounded-t-[28px] liquid-glass-sheet flex flex-col overflow-hidden"
            >
              <div className="px-4 pt-3 pb-3 border-b-[0.5px] border-black/[0.06] dark:border-white/10 shrink-0">
                <div className="w-9 h-1 rounded-full bg-neutral-300 dark:bg-white/25 mx-auto mb-3" />
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-display text-[17px] font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                    {createGroupMode ? 'Create Group' : 'New message'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      if (createGroupMode) {
                        setCreateGroupMode(false);
                      } else {
                        setShowNewMessageSheet(false);
                      }
                    }}
                    className="w-8 h-8 rounded-full bg-[#F1F5F9] dark:bg-white/10 flex items-center justify-center text-neutral-600 dark:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {createGroupMode ? (
                  <div className="space-y-2.5">
                    <input
                      type="text"
                      value={groupNameInput}
                      onChange={(e) => setGroupNameInput(e.target.value)}
                      placeholder="Group name (e.g. Weekend Squad)"
                      className="w-full h-10 px-3.5 rounded-2xl bg-[#F1F5F9] dark:bg-black/50 text-[14px] text-[#0F172A] dark:text-white placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-teal-500/40"
                    />
                    <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-[#94A3B8]">
                      <span>Select 2+ friends ({selectedGroupMemberIds.length} selected)</span>
                      <button
                        type="button"
                        disabled={!groupNameInput.trim() || selectedGroupMemberIds.length < 2}
                        onClick={() => {
                          onCreateGroup(groupNameInput.trim(), selectedGroupMemberIds);
                          setGroupNameInput('');
                          setSelectedGroupMemberIds([]);
                          setCreateGroupMode(false);
                          setShowNewMessageSheet(false);
                        }}
                        className="h-7 px-3.5 rounded-full havyn-sent-gradient text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
                      >
                        Create
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setCreateGroupMode(true)}
                      className="w-full mb-2.5 flex items-center gap-3 px-3 py-2.5 rounded-2xl bg-black/[0.03] dark:bg-white/[0.06] hover:bg-black/[0.06] dark:hover:bg-white/[0.1] transition-colors cursor-pointer"
                    >
                      <span className="w-9 h-9 rounded-full havyn-sent-gradient text-white flex items-center justify-center shrink-0">
                        <Users className="w-4.5 h-4.5" />
                      </span>
                      <div className="text-left min-w-0">
                        <p className="text-[14px] font-semibold text-[#0F172A] dark:text-white">
                          Create Group
                        </p>
                        <p className="text-[11.5px] text-neutral-500 dark:text-[#94A3B8]">
                          Chat with 2 or more friends together
                        </p>
                      </div>
                    </button>
                    <div className="relative flex items-center">
                      <span className="text-sm font-medium text-neutral-400 mr-2">To:</span>
                      <input
                        type="text"
                        autoFocus
                        value={newMsgSearch}
                        onChange={(e) => setNewMsgSearch(e.target.value)}
                        placeholder="Search @username or name..."
                        className="flex-1 h-9 bg-transparent text-[14.5px] text-[#0F172A] dark:text-white placeholder:text-neutral-400 dark:placeholder:text-[#94A3B8] focus:outline-none"
                      />
                    </div>
                  </>
                )}
              </div>

              <div className="flex-1 overflow-y-auto px-2 py-2 no-scrollbar pb-safe">
                {newMessageMatches.map((u) => {
                  const st = formatActiveLabel(u.isOnline, u.lastSeen, u.showActiveStatus);
                  const picked = selectedGroupMemberIds.includes(u.userId);
                  return (
                    <button
                      key={u.userId}
                      type="button"
                      onClick={() => {
                        if (createGroupMode) {
                          setSelectedGroupMemberIds((prev) =>
                            prev.includes(u.userId)
                              ? prev.filter((id) => id !== u.userId)
                              : [...prev, u.userId]
                          );
                        } else {
                          setShowNewMessageSheet(false);
                          onOpenChat(u);
                        }
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl hover:bg-[#F1F5F9] dark:hover:bg-white/10 transition-colors text-left cursor-pointer"
                    >
                      <Avatar
                        src={u.avatar}
                        name={u.fullName}
                        seed={u.userId}
                        size="md"
                        active={st.active}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[14.5px] font-semibold text-[#0F172A] dark:text-white truncate flex items-center gap-1">
                          <span className="truncate">{u.fullName}</span>
                          {u.isOfficial && <BadgeCheck className="w-4 h-4 havyn-accent-text shrink-0" />}
                        </p>
                        <p className="text-xs text-neutral-500 dark:text-[#94A3B8] truncate">
                          @{u.username}
                        </p>
                      </div>
                      {createGroupMode && (
                        <span
                          className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                            picked
                              ? 'havyn-accent-bg border-transparent text-white'
                              : 'border-neutral-300 dark:border-white/25'
                          }`}
                        >
                          {picked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Full-Screen Keyboard-Safe Instagram Note Composer */}
      <AnimatePresence>
        {noteComposerOpen && (
          <NoteComposer
            user={currentUser}
            friends={otherUsers.filter(
              (u) =>
                !u.isGroup &&
                (u.isOfficial || Boolean(currentUser.friends?.[u.userId])) &&
                !prefsMap[getRoomId(currentUser.userId, u.userId)]?.blocked
            )}
            onShare={onSaveNote}
            onClose={() => setNoteComposerOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Instagram Note Viewer Bottom Sheet / Modal */}
      <AnimatePresence>
        {viewingNoteUser && (
          <NoteViewerModal
            user={viewingNoteUser}
            viewerUser={currentUser}
            isOwnNote={viewingNoteUser.userId === currentUser.userId}
            onClose={() => setViewingNoteUser(null)}
            onReply={(text, opts) => onReplyToNote(viewingNoteUser, text, opts)}
            onEditOwnNote={() => setNoteComposerOpen(true)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
