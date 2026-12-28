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
  ChevronDown,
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
  SquarePen,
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

  const otherUsers = useMemo(
    () => allUsers.filter((u) => u.userId !== currentUser.userId),
    [allUsers, currentUser.userId]
  );

  const conversations: ConversationRow[] = useMemo(() => {
    const q = search.trim().toLowerCase().replace(/^@/, '');
    const rows: ConversationRow[] = [];

    for (const partner of otherUsers) {
      const roomId = getRoomId(currentUser.userId, partner.userId);
      const msgObj = chatsMap[roomId];
      const msgList = msgObj
        ? Object.values(msgObj)
            .filter((m) => m && m.id && (!m.expiresAt || m.expiresAt > Date.now()))
            .sort((a, b) => a.timestamp - b.timestamp)
        : [];
      const isGroup = Boolean(partner.isGroup);
      const isFriend = Boolean(currentUser.friends?.[partner.userId]);
      const hasMessages = msgList.length > 0;

      if (!hasMessages && !isFriend && !partner.isOfficial && !isGroup && !q) continue;

      const prefs = prefsMap[roomId] || DEFAULT_PREFS;
      // Hide archived, restricted, and blocked conversations from the main Messages list
      if (!q && (prefs.archived || prefs.restricted || prefs.blocked)) continue;

      if (q) {
        const nick = (prefs.nickname || '').toLowerCase();
        const matchesUser =
          partner.fullName.toLowerCase().includes(q) ||
          nick.includes(q) ||
          partner.username.toLowerCase().includes(q) ||
          partner.havynId?.toLowerCase().includes(q);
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


  const discoverUsers = useMemo(() => {
    const nonFriends = otherUsers.filter(
      (u) => !u.isOfficial && !currentUser.friends?.[u.userId]
    );
    return nonFriends.length > 0 ? nonFriends : otherUsers.filter((u) => !u.isOfficial);
  }, [otherUsers, currentUser.friends]);

  const hasNoteContent = (u: ChatUser) =>
    Boolean(
      u.quickNote ||
        u.noteMusic ||
        u.notePhoto ||
        u.noteGif ||
        (u.noteStickers && u.noteStickers.length > 0)
    );

  const noteUsers = useMemo(() => {
    return otherUsers
      .slice()
      .sort((a, b) => {
        const aHas = hasNoteContent(a) && isNoteActive24h(a.quickNoteUpdatedAt);
        const bHas = hasNoteContent(b) && isNoteActive24h(b.quickNoteUpdatedAt);
        const aScore = (a.isOfficial ? 4 : 0) + (aHas ? 2 : 0) + (a.isOnline ? 1 : 0);
        const bScore = (b.isOfficial ? 4 : 0) + (bHas ? 2 : 0) + (b.isOnline ? 1 : 0);
        return bScore - aScore;
      })
      .slice(0, 14);
  }, [otherUsers]);

  const newMessageMatches = useMemo(() => {
    const q = newMsgSearch.trim().toLowerCase().replace(/^@/, '');
    const candidates = otherUsers.filter((u) => !u.isGroup);
    if (!q) return candidates;
    return candidates.filter(
      (u) =>
        u.fullName.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.havynId?.toLowerCase().includes(q)
    );
  }, [otherUsers, newMsgSearch]);

  const hasOwnNote = Boolean(
    hasNoteContent(currentUser) && isNoteActive24h(currentUser.quickNoteUpdatedAt)
  );
  const havynAiUser = allUsers.find((u) => u.userId === HAVYN_AI_ID);

  return (
    <div className="h-full w-full flex flex-col ambient-canvas text-neutral-950 dark:text-white overflow-hidden">
      {/* Liquid Glass Instagram Direct Header: @username ⌄ | 📝 New Message & 🔔 Requests */}
      <header className="px-4 pt-safe h-[56px] flex items-center justify-between shrink-0 liquid-glass-bar border-b z-10">
        <button
          type="button"
          onClick={() => setShowProfileSheet(true)}
          className="flex items-center gap-1 min-w-0 cursor-pointer group active:opacity-70 transition-opacity"
        >
          <span className="font-display text-[21px] font-bold tracking-[-0.025em] truncate text-neutral-950 dark:text-white">
            {currentUser.username}
          </span>
          <ChevronDown className="w-4.5 h-4.5 text-neutral-800 dark:text-neutral-200 shrink-0 mt-0.5" strokeWidth={2.4} />
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#0F172A] dark:text-[#F8FAFC] hover:bg-[#F1F5F9] dark:hover:bg-[#15171C] transition-colors cursor-pointer active:scale-90"
          >
            {darkMode ? (
              <Sun className="w-[19px] h-[19px] text-amber-400" strokeWidth={2} />
            ) : (
              <Moon className="w-[19px] h-[19px]" strokeWidth={2} />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setNewMsgSearch('');
              setCreateGroupMode(false);
              setGroupNameInput('');
              setSelectedGroupMemberIds([]);
              setShowNewMessageSheet(true);
            }}
            aria-label="New message or group"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#0F172A] dark:text-[#F8FAFC] hover:bg-[#F1F5F9] dark:hover:bg-[#15171C] transition-colors cursor-pointer active:scale-90"
          >
            <SquarePen className="w-[20px] h-[20px]" strokeWidth={2} />
          </button>
          <button
            type="button"
            onClick={() => setFilterTab((t) => (t === 'requests' ? 'messages' : 'requests'))}
            aria-label="Message requests"
            className={`relative w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              filterTab === 'requests'
                ? 'bg-[var(--accent-soft)] havyn-accent-text'
                : 'text-[#0F172A] dark:text-[#F8FAFC] hover:bg-[#F1F5F9] dark:hover:bg-[#15171C]'
            }`}
          >
            <Bell className="w-[20px] h-[20px]" strokeWidth={2} />
            {requests.length > 0 && (
              <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full havyn-accent-bg text-white text-[10px] font-bold flex items-center justify-center font-mono-tabular">
                {requests.length > 9 ? '9+' : requests.length}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Scrollable DM Home Body */}
      <div className="flex-1 overflow-y-auto no-scrollbar pb-20">
        {/* Clean Rounded Search Bar: "Ask Havyn AI or Search @username" */}
        <div className="px-4 pt-2 pb-2">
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
                className="w-5.5 h-5.5 rounded-full absolute left-2.5 overflow-hidden ring-1 ring-cyan-400/40 shadow-[0_0_8px_rgba(56,189,248,0.35)] cursor-pointer active:scale-90 transition-transform"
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
                placeholder="Ask Havyn AI or Search @username"
                className="w-full h-[38px] pl-10 pr-8 rounded-full bg-[#F1F2F6] dark:bg-[#1E2025] text-[14.5px] tracking-[-0.01em] text-neutral-950 dark:text-white placeholder:text-neutral-500 dark:placeholder:text-[#A1A1AA] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/35 transition-all"
              />
              {search ? (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 w-5 h-5 rounded-full bg-neutral-300 dark:bg-white/20 text-neutral-700 dark:text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              ) : (
                <Search className="w-3.5 h-3.5 text-neutral-400 dark:text-[#71717A] absolute right-3.5 pointer-events-none" />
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
                className="text-[14px] font-semibold text-[#3B82F6] shrink-0 px-1 cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>

          {/* Direct quick ask action when user types a prompt/question */}
          {search.trim().length > 2 && havynAiUser && (
            <button
              type="button"
              onClick={() => {
                onAskHavynAi(search.trim());
                setSearch('');
              }}
              className="mt-2 w-full flex items-center gap-2.5 px-3 py-2 rounded-2xl bg-[#F3F4F6] dark:bg-[#18181B] hover:brightness-95 dark:hover:brightness-110 transition-all text-left cursor-pointer"
            >
              <span className="w-7 h-7 rounded-full bg-gradient-to-tr from-[#007AFF] via-[#8B5CF6] to-[#EC4899] flex items-center justify-center text-white shrink-0">
                <Sparkles className="w-3.5 h-3.5" />
              </span>
              <span className="text-[13px] font-medium text-neutral-900 dark:text-white truncate">
                Ask Havyn AI: “{search.trim()}”
              </span>
            </button>
          )}
        </div>

        {/* Instagram Notes Row (Your note + Active Friends) */}
        <div className="flex items-end gap-4 px-4 pt-5 pb-3 overflow-x-auto no-scrollbar">
          {/* YOUR NOTE */}
          <div className="flex flex-col items-center w-[76px] shrink-0">
            <div className="relative flex flex-col items-center">
              <button
                type="button"
                onClick={() => {
                  if (hasOwnNote) setViewingNoteUser(currentUser);
                  else setNoteComposerOpen(true);
                }}
                className="mb-[-10px] z-10 min-w-[64px] max-w-[84px] px-2.5 py-1.5 rounded-2xl liquid-glass text-[10.5px] leading-tight text-neutral-900 dark:text-white text-center cursor-pointer active:scale-95 transition-transform"
              >
                {hasOwnNote && currentUser.noteMusic && (
                  <div className="flex items-center justify-center gap-1 mb-0.5">
                    {currentUser.noteMusic.artwork ? (
                      <img
                        src={currentUser.noteMusic.artwork}
                        alt={currentUser.noteMusic.title}
                        className="w-3 h-3 rounded-full object-cover animate-slow-spin shrink-0"
                      />
                    ) : (
                      <Music2 className="w-2.5 h-2.5 text-[#007AFF] shrink-0" />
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
                  <span className="text-[10px] font-semibold text-neutral-600 dark:text-neutral-300">
                    {currentUser.noteGif ? 'GIF' : '📷 Photo'}
                  </span>
                ) : hasOwnNote && currentUser.noteStickers && currentUser.noteStickers.length > 0 ? (
                  <span className="text-xs tracking-wide">{currentUser.noteStickers.slice(0, 3).join('')}</span>
                ) : !(hasOwnNote && currentUser.noteMusic) ? (
                  <span className="text-neutral-400 dark:text-[#A1A1AA]">Note...</span>
                ) : null}
              </button>

              <button
                type="button"
                onClick={() => setNoteComposerOpen(true)}
                aria-label="Edit your note"
                className="relative cursor-pointer active:scale-95 transition-transform"
              >
                {hasOwnNote && currentUser.noteAura && (
                  <span
                    className="pointer-events-none absolute -inset-1.5 rounded-full blur-md opacity-70"
                    style={{
                      background:
                        NOTE_AURAS.find((a) => a.id === currentUser.noteAura)?.glowColor ||
                        'rgba(14,165,233,0.32)',
                    }}
                  />
                )}
                <Avatar
                  src={currentUser.avatar}
                  name={currentUser.fullName}
                  seed={currentUser.userId}
                  size="lg"
                />
                <span className="absolute bottom-0 right-0 w-5 h-5 rounded-full bg-neutral-950 dark:bg-white text-white dark:text-black border-2 border-white dark:border-black flex items-center justify-center shadow-sm">
                  <Plus className="w-2.5 h-2.5 stroke-[3]" />
                </span>
              </button>
            </div>
            <span className="mt-1.5 text-[11px] font-medium tracking-[-0.01em] text-neutral-500 dark:text-[#A1A1AA] truncate w-full text-center">
              Your note
            </span>
          </div>

          {/* FRIENDS' NOTES (24h expiry auto-filtered) */}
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
                      onClick={() => setViewingNoteUser(u)}
                      className="mb-[-10px] z-10 max-w-[84px] px-2.5 py-1.5 rounded-2xl liquid-glass text-[10.5px] leading-tight text-neutral-950 dark:text-white text-center cursor-pointer active:scale-95 transition-transform"
                    >
                      {u.noteMusic && (
                        <div className="flex items-center justify-center gap-1 mb-0.5">
                          {u.noteMusic.artwork ? (
                            <img
                              src={u.noteMusic.artwork}
                              alt={u.noteMusic.title}
                              className="w-3 h-3 rounded-full object-cover animate-slow-spin shrink-0"
                            />
                          ) : (
                            <Music2 className="w-2.5 h-2.5 text-[#007AFF] shrink-0" />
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
                        <span className="text-[10px] font-semibold text-neutral-600 dark:text-neutral-300">
                          {u.noteGif ? 'GIF' : '📷 Photo'}
                        </span>
                      ) : u.noteStickers && u.noteStickers.length > 0 ? (
                        <span className="text-xs tracking-wide">{u.noteStickers.slice(0, 3).join('')}</span>
                      ) : null}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onOpenChat(u)}
                    className="relative cursor-pointer active:scale-95 transition-transform"
                  >
                    {hasNote && aura && (
                      <span
                        className="pointer-events-none absolute -inset-1.5 rounded-full blur-md opacity-70"
                        style={{ background: aura.glowColor }}
                      />
                    )}
                    <Avatar
                      src={u.avatar}
                      name={u.fullName}
                      seed={u.userId}
                      size="lg"
                      active={st.active}
                      showRing={st.active}
                    />
                  </button>
                </div>
                <span className="mt-1.5 text-[11px] font-medium tracking-[-0.01em] text-neutral-800 dark:text-[#E4E4E7] truncate w-full text-center flex items-center justify-center gap-0.5">
                  <span className="truncate">{u.isOfficial ? 'Havyn AI' : u.fullName.split(' ')[0]}</span>
                  {u.isOfficial && <Sparkles className="w-2.5 h-2.5 text-[#38BDF8] shrink-0" />}
                </span>
              </div>
            );
          })}
        </div>

        {/* Collapsible Discover People Strip */}
        <AnimatePresence initial={false}>
          {discoverUsers.length > 0 && !discoverCollapsed ? (
            <motion.section
              key="discover-expanded"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden pt-1 pb-2.5"
            >
              <div className="flex items-center justify-between px-4 mb-2">
                <h2 className="text-[12.5px] font-semibold tracking-[-0.01em] text-neutral-500 dark:text-[#A1A1AA]">
                  Discover People
                </h2>
                <button
                  type="button"
                  onClick={() => onToggleDiscoverCollapsed(true)}
                  className="text-[12px] font-medium text-neutral-400 dark:text-[#A1A1AA] hover:text-neutral-900 dark:hover:text-white flex items-center gap-0.5 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Hide</span>
                </button>
              </div>
              <div className="flex gap-2.5 px-4 overflow-x-auto no-scrollbar pb-1.5">
                {discoverUsers.slice(0, 12).map((person) => {
                  const isFriend = Boolean(currentUser.friends?.[person.userId]);
                  const sent = sentRequestIds.includes(person.userId);
                  const st = formatActiveLabel(
                    person.isOnline,
                    person.lastSeen,
                    person.showActiveStatus,
                    currentUser.showActiveStatus !== false
                  );
                  return (
                    <div
                      key={person.userId}
                      className="w-[140px] shrink-0 p-3 rounded-2xl liquid-glass flex flex-col items-center text-center"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenChat(person)}
                        className="cursor-pointer active:scale-95 transition-transform"
                      >
                        <Avatar
                          src={person.avatar}
                          name={person.fullName}
                          seed={person.userId}
                          size="lg"
                          active={st.active}
                          showRing={st.active}
                        />
                      </button>
                      <p className="mt-2 text-[13px] font-semibold tracking-[-0.015em] text-neutral-950 dark:text-white truncate w-full">
                        {person.fullName}
                      </p>
                      <p className="text-[11px] text-neutral-500 dark:text-[#A1A1AA] truncate w-full">
                        @{person.username}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          isFriend
                            ? onOpenChat(person)
                            : onSendFriendRequest(person)
                        }
                        disabled={sent && !isFriend}
                        className={`mt-2.5 w-full h-7 rounded-full text-[11.5px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                          isFriend
                            ? 'bg-neutral-200/80 dark:bg-white/12 text-neutral-900 dark:text-white'
                            : sent
                              ? 'bg-neutral-200/60 dark:bg-white/10 text-neutral-500 dark:text-[#A1A1AA]'
                              : 'bg-[#007AFF] text-white hover:bg-[#0066D6]'
                        }`}
                      >
                        {isFriend ? (
                          <span>Message</span>
                        ) : sent ? (
                          <>
                            <Check className="w-3 h-3" />
                            <span>Requested</span>
                          </>
                        ) : (
                          <>
                            <UserPlus className="w-3 h-3" />
                            <span>Add Friend</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </motion.section>
          ) : discoverUsers.length > 0 && discoverCollapsed ? (
            <div className="px-4 py-1 flex justify-start">
              <button
                type="button"
                onClick={() => onToggleDiscoverCollapsed(false)}
                className="h-7 px-3 rounded-full bg-[#F3F4F6] dark:bg-[#18181B] text-[11.5px] font-medium text-neutral-600 dark:text-[#A1A1AA] hover:text-neutral-950 dark:hover:text-white flex items-center gap-1.5 cursor-pointer"
              >
                <UserPlus className="w-3 h-3" />
                <span>Show Discover People</span>
              </button>
            </div>
          ) : null}
        </AnimatePresence>

        {/* Instagram Direct Filter Tabs: Messages & Requests */}
        <div className="px-4 pt-2 pb-1.5 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setFilterTab('messages')}
              className={`text-[15.5px] font-display font-bold tracking-[-0.02em] transition-colors cursor-pointer ${
                filterTab === 'messages'
                  ? 'text-neutral-950 dark:text-white'
                  : 'text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'
              }`}
            >
              Messages
            </button>
            <button
              type="button"
              onClick={() => setFilterTab('requests')}
              className={`text-[15px] font-semibold tracking-[-0.015em] flex items-center gap-1.5 transition-colors cursor-pointer ${
                filterTab === 'requests'
                  ? 'text-[#007AFF]'
                  : 'text-[#007AFF]/80 hover:text-[#007AFF]'
              }`}
            >
              <span>Requests</span>
              {requests.length > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#007AFF] text-white text-[10px] font-bold font-mono-tabular flex items-center justify-center">
                  {requests.length}
                </span>
              )}
            </button>
          </div>

          <span className="text-[11.5px] font-mono-tabular text-neutral-400 dark:text-[#A1A1AA]">
            {filterTab === 'messages' ? conversations.length : requests.length}
          </span>
        </div>

        {/* Filter Tab Body: Requests OR Clean DM Chat List */}
        {filterTab === 'requests' ? (
          <div className="px-4 pt-2 pb-8">
            {requests.length === 0 ? (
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
                {requests.map((req) => (
                  <div
                    key={req.fromUserId}
                    className="flex items-center justify-between gap-3 p-3 rounded-2xl liquid-glass"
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
                        onClick={() => onRespondRequest(req, 'declined')}
                        className="h-8 px-3 rounded-full bg-neutral-200/80 dark:bg-white/10 text-xs font-semibold text-neutral-700 dark:text-neutral-200 cursor-pointer"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => onRespondRequest(req, 'accepted')}
                        className="h-8 px-3.5 rounded-full bg-[#007AFF] text-xs font-semibold text-white cursor-pointer"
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
          <div className="pb-6">
            <div className="divide-y-[0.5px] divide-black/[0.045] dark:divide-white/[0.06]">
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
                    className={`relative flex items-center gap-3 px-4 h-[68px] transition-colors group select-none ${
                      isSelected
                        ? 'bg-[#F1F5F9] dark:bg-[#15171C]'
                        : 'hover:bg-black/[0.02] dark:hover:bg-white/[0.03]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onOpenChat(row.partner)}
                      className="flex-1 flex items-center gap-3 min-w-0 text-left cursor-pointer"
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
                          <span className="absolute -bottom-0.5 -right-0.5 w-4.5 h-4.5 rounded-full havyn-accent-bg text-white flex items-center justify-center ring-2 ring-[#FBFBFD] dark:ring-[#050507]">
                            <Users className="w-2.5 h-2.5" />
                          </span>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[15px] font-semibold tracking-[-0.015em] text-[#0F172A] dark:text-[#F8FAFC] truncate flex items-center gap-1">
                            <span className="truncate">
                              <AppleEmojiText text={displayName} emojiSize="1.08em" />
                            </span>
                            {row.partner.isOfficial && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-[1px] rounded-full bg-gradient-to-r from-[#0EA5E9]/15 via-[#6366F1]/15 to-[#10B981]/15 border border-[#38BDF8]/35 text-[9.5px] font-display font-bold text-[#0284C7] dark:text-[#7DD3FC] shrink-0 leading-none">
                                <Sparkles className="w-2.5 h-2.5" />
                                <span>AI</span>
                              </span>
                            )}
                            {row.prefs.pinned && (
                              <Pin className="w-3 h-3 havyn-accent-text shrink-0 rotate-45" />
                            )}
                            {row.prefs.muted && (
                              <BellOff className="w-3 h-3 text-neutral-400 dark:text-[#94A3B8] shrink-0" />
                            )}
                          </p>
                          <span className="text-[11.5px] text-neutral-400 dark:text-[#94A3B8] shrink-0 font-mono-tabular">
                            {formatShortTime(row.lastMessage?.timestamp)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-0.5">
                          <p
                            className={`text-[13.5px] tracking-[-0.01em] truncate ${
                              row.unreadCount > 0
                                ? 'font-semibold text-[#0F172A] dark:text-[#F8FAFC]'
                                : 'text-neutral-500 dark:text-[#94A3B8]'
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
                                      ? `${row.lastMessage.senderName.split(' ')[0]}: ${formatMessagePreview(row.lastMessage)}`
                                      : formatMessagePreview(row.lastMessage)
                                }
                                emojiSize="1.08em"
                              />
                            )}
                          </p>
                          {row.unreadCount > 0 && (
                            <span className="min-w-[19px] h-[19px] px-1.5 rounded-full ig-gradient text-white text-[10.5px] font-bold font-mono-tabular flex items-center justify-center shrink-0 shadow-sm">
                              {row.prefs.manualUnread && row.unreadCount === 1 ? '•' : row.unreadCount}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActionSheetRow(row);
                      }}
                      aria-label="Chat options"
                      className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-400 dark:text-[#94A3B8] opacity-75 group-hover:opacity-100 hover:bg-neutral-200/70 dark:hover:bg-white/10 shrink-0 cursor-pointer"
                    >
                      <span className="text-base leading-none">⋯</span>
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
            className="fixed inset-0 z-[75] bg-black/55 backdrop-blur-sm flex items-end justify-center"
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
            className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-sm flex items-end justify-center"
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
            className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-sm flex items-end justify-center"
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
            friends={otherUsers}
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
