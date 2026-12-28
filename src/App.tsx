import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Bell, Compass, Menu, MessageCircle } from 'lucide-react';
import {
  type AccentPresetId,
  type ActiveTab,
  type CallSession,
  type ChatGroup,
  type ChatMessage,
  type ChatMetaPreferences,
  type ChatUser,
  type FriendRequest,
  type HavynControls,
  type LiveCanvasState,
  type LiveMusicState,
  type NoteAuraId,
  type NoteMusicTrack,
  type NoteTextStyleId,
  type RoomSharedSettings,
} from './types';
import {
  BUILT_IN_CONTACTS,
  HAVYN_AI_ID,
  REMOVED_DEMO_IDS,
  generateSmartAutoReply,
  getSeedMessagesForUser,
  isBuiltInContact,
} from './data/builtInContacts';
import { rtdb } from './services/firebaseRtdb';
import {
  getAppIsForeground,
  initNotificationSystem,
  requestNotificationPermissions,
  showIncomingCallNotification,
  showIncomingMessageNotification,
} from './services/notifications';
import { playReactionSound, playReceiveSound, playSendSound } from './utils/soundEngine';
import { getOrCreateDeviceId, getRoomId, isGroupId } from './utils/media';
import { getAllDrafts, saveRoomDraft } from './utils/musicPrefs';
import { AuthScreen } from './components/AuthScreen';
import { InboxView } from './components/InboxView';
import { DiscoverView } from './components/DiscoverView';
import { RequestsView } from './components/RequestsView';
import { MenuView } from './components/MenuView';
import { ChatRoom } from './components/ChatRoom';
import { ProfileView } from './components/ProfileView';
import { AudioCallOverlay } from './components/AudioCallOverlay';
import { ControlOverlays, NoticeBanner } from './components/ControlOverlays';
import { AppLockScreen } from './components/AppLockScreen';
import { initBackNavigation, useBackHandler } from './utils/backNavigation';

const SESSION_KEY = 'havyn_current_user';
const THEME_KEY = 'havyn_chat_theme_v2';
const PREFS_KEY = 'havyn_chat_prefs';
const DISCOVER_COLLAPSED_KEY = 'havyn_discover_collapsed';
const SENT_REQ_KEY = 'havyn_sent_requests';
const APP_LOCK_ENABLED_KEY = 'havyn_app_lock_enabled';
const APP_LOCK_PIN_KEY = 'havyn_app_lock_pin_hash';
const ACCENT_KEY = 'havyn_accent_preset';

const DEFAULT_PREFS: ChatMetaPreferences = {
  pinned: false,
  muted: false,
  theme: 'apple-classic',
  blocked: false,
  vanishMode: false,
  lastReadAt: 0,
};

function safeGetItem(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeSetItem(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
  } catch {
    // ignore WebView storage quota/security errors
  }
}

function safeRemoveItem(key: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return safeGetItem(THEME_KEY) === 'dark';
  });

  const [currentUser, setCurrentUser] = useState<ChatUser | null>(() => {
    try {
      const raw = safeGetItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as ChatUser | null;
      return parsed && typeof parsed === 'object' && parsed.userId ? parsed : null;
    } catch {
      return null;
    }
  });

  const [accentPreset, setAccentPreset] = useState<AccentPresetId>(() => {
    const saved = safeGetItem(ACCENT_KEY);
    if (saved === 'emerald' || saved === 'indigo' || saved === 'rose') return saved;
    return 'emerald';
  });

  const [activeTab, setActiveTab] = useState<ActiveTab>('chats');
  const [activePartnerId, setActivePartnerId] = useState<string | null>(null);
  const [allUsers, setAllUsers] = useState<ChatUser[]>(BUILT_IN_CONTACTS);
  const [groups, setGroups] = useState<ChatGroup[]>([]);
  const [chatsMap, setChatsMap] = useState<Record<string, Record<string, ChatMessage>>>(() => {
    try {
      const raw = safeGetItem(SESSION_KEY);
      if (raw) {
        const u = JSON.parse(raw) as ChatUser;
        if (u?.userId) return getSeedMessagesForUser(u.userId);
      }
    } catch {
      // ignore
    }
    return {};
  });
  const [demoTypingMap, setDemoTypingMap] = useState<Record<string, boolean>>({});
  const [requests, setRequests] = useState<FriendRequest[]>([]);
  const [sentRequestIds, setSentRequestIds] = useState<string[]>(() => {
    try {
      const raw = safeGetItem(SENT_REQ_KEY);
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      return Array.isArray(parsed) ? (parsed as string[]) : [];
    } catch {
      return [];
    }
  });
  const [isPartnerTyping, setIsPartnerTyping] = useState(false);
  const [liveMusicMap, setLiveMusicMap] = useState<Record<string, LiveMusicState | null>>({});
  const [liveCanvasMap, setLiveCanvasMap] = useState<Record<string, LiveCanvasState | null>>({});
  const [draftsMap, setDraftsMap] = useState<Record<string, string>>(() => getAllDrafts());
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  const [prefsMap, setPrefsMap] = useState<Record<string, ChatMetaPreferences>>(() => {
    try {
      const raw = safeGetItem(PREFS_KEY);
      const parsed = raw ? (JSON.parse(raw) as unknown) : {};
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, ChatMetaPreferences>)
        : {};
    } catch {
      return {};
    }
  });

  const [discoverCollapsed, setDiscoverCollapsed] = useState<boolean>(
    () => safeGetItem(DISCOVER_COLLAPSED_KEY) === 'true'
  );

  // Havyn Store controls
  const [controls, setControls] = useState<HavynControls | null>(null);
  const [dismissedPopupIds, setDismissedPopupIds] = useState<string[]>([]);
  const [dismissedUpdateVersion, setDismissedUpdateVersion] = useState<string | null>(null);

  // WebRTC call state
  const [activeCall, setActiveCall] = useState<{ call: CallSession; role: 'caller' | 'callee' } | null>(null);

  // Local App Lock state (4-digit PIN stored in localStorage)
  const [appLockEnabled, setAppLockEnabled] = useState<boolean>(
    () =>
      safeGetItem(APP_LOCK_ENABLED_KEY) === 'true' &&
      Boolean(safeGetItem(APP_LOCK_PIN_KEY))
  );
  const [appLockPinHash, setAppLockPinHash] = useState<string>(
    () => safeGetItem(APP_LOCK_PIN_KEY) || ''
  );
  const [appLocked, setAppLocked] = useState<boolean>(
    () =>
      safeGetItem(APP_LOCK_ENABLED_KEY) === 'true' &&
      Boolean(safeGetItem(APP_LOCK_PIN_KEY))
  );

  const notifiedMsgIdsRef = useRef<Set<string>>(new Set());
  const notifiedCallIdsRef = useRef<Set<string>>(new Set());
  const firstSyncDoneRef = useRef(false);
  const liveMusicWriteVersionRef = useRef<number>(0);
  const pollLiveAbortRef = useRef<AbortController | null>(null);

  // Sync Tailwind .dark class and data-accent preset on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    root.setAttribute('data-accent', accentPreset);
    safeSetItem(THEME_KEY, darkMode ? 'dark' : 'light');
    safeSetItem(ACCENT_KEY, accentPreset);
    const meta = document.getElementById('theme-color-meta');
    if (meta) meta.setAttribute('content', darkMode ? '#050507' : '#FFFFFF');
  }, [darkMode, accentPreset]);

  // Unified browser popstate + @capacitor/app backButton navigation stack
  useEffect(() => {
    initBackNavigation();
  }, []);

  useBackHandler(Boolean(currentUser) && isSearchFocused && !activePartnerId, () => {
    setIsSearchFocused(false);
  });

  useBackHandler(Boolean(currentUser) && activeTab !== 'chats', () => {
    setActiveTab((prev) => (prev === 'profile' ? 'menu' : 'chats'));
  });

  useBackHandler(Boolean(currentUser) && Boolean(activePartnerId), () => {
    setActivePartnerId(null);
  });

  useEffect(() => {
    safeSetItem(PREFS_KEY, JSON.stringify(prefsMap));
  }, [prefsMap]);

  useEffect(() => {
    safeSetItem(DISCOVER_COLLAPSED_KEY, String(discoverCollapsed));
  }, [discoverCollapsed]);

  useEffect(() => {
    safeSetItem(SENT_REQ_KEY, JSON.stringify(sentRequestIds));
  }, [sentRequestIds]);

  const persistUser = useCallback((u: ChatUser | null) => {
    setCurrentUser(u);
    if (u) safeSetItem(SESSION_KEY, JSON.stringify(u));
    else safeRemoveItem(SESSION_KEY);
  }, []);

  const groupAsUsers: ChatUser[] = useMemo(() => {
    if (!currentUser || !Array.isArray(groups)) return [];
    return groups
      .filter((g) => g && Array.isArray(g.memberIds) && g.memberIds.includes(currentUser.userId))
      .map((g) => ({
        userId: g.groupId,
        havynId: g.groupId,
        deviceId: 'GROUP',
        fullName: g.name || 'Group Chat',
        username: `group.${g.memberIds.length}`,
        pinHash: '',
        bio: `${g.memberIds.length} members`,
        avatar: g.avatar || '',
        quickNote: '',
        showActiveStatus: false,
        isOnline: false,
        lastSeen: g.createdAt,
        createdAt: g.createdAt,
        isGroup: true,
        memberIds: g.memberIds,
        createdBy: g.createdBy,
      }));
  }, [groups, currentUser]);

  const combinedDirectory = useMemo(
    () => [...groupAsUsers, ...allUsers],
    [groupAsUsers, allUsers]
  );

  const activePartner = useMemo(
    () => combinedDirectory.find((u) => u.userId === activePartnerId) || null,
    [combinedDirectory, activePartnerId]
  );

  const activeRoomId = useMemo(
    () => (currentUser && activePartner ? getRoomId(currentUser.userId, activePartner.userId) : null),
    [currentUser, activePartner]
  );

  const activeMessages = useMemo(() => {
    if (!activeRoomId) return [];
    const obj = chatsMap[activeRoomId];
    if (!obj || typeof obj !== 'object') return [];
    const now = Date.now();
    return Object.values(obj)
      .filter((m) => Boolean(m && typeof m === 'object' && m.id && (!m.expiresAt || m.expiresAt > now)))
      .sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
  }, [chatsMap, activeRoomId]);

  const totalUnread = useMemo(() => {
    if (!currentUser) return 0;
    const myGroupIds = new Set(groupAsUsers.map((g) => g.userId));
    let count = 0;
    for (const [roomId, msgs] of Object.entries(chatsMap)) {
      if (!msgs || typeof msgs !== 'object') continue;
      const isMine = roomId.includes(currentUser.userId) || myGroupIds.has(roomId);
      if (!isMine) continue;
      const pref = prefsMap[roomId] || DEFAULT_PREFS;
      if (pref.muted || pref.blocked || pref.archived || pref.restricted) continue;
      const lastRead = pref.lastReadAt || 0;
      let roomUnread = 0;
      for (const m of Object.values(msgs)) {
        if (!m || m.unsent || m.senderId === currentUser.userId) continue;
        if (activeRoomId === roomId) continue;
        if (m.timestamp > lastRead) roomUnread += 1;
      }
      if (pref.manualUnread && activeRoomId !== roomId) {
        roomUnread = Math.max(1, roomUnread);
      }
      count += roomUnread;
    }
    return count;
  }, [chatsMap, currentUser, prefsMap, activeRoomId, groupAsUsers]);

  const restrictedCount = useMemo(() => {
    if (!currentUser) return 0;
    return allUsers.filter((u) => {
      if (u.userId === currentUser.userId) return false;
      const rId = getRoomId(currentUser.userId, u.userId);
      const p = prefsMap[rId];
      return Boolean(p?.restricted && !p?.blocked);
    }).length;
  }, [allUsers, currentUser, prefsMap]);

  const requestsBadgeCount = requests.length + restrictedCount;

  const handleDraftChange = useCallback((roomId: string, text: string) => {
    setDraftsMap(saveRoomDraft(roomId, text));
  }, []);

  const updateRoomPrefs = useCallback(
    (roomId: string, patch: Partial<ChatMetaPreferences>) => {
      setPrefsMap((prev) => ({
        ...prev,
        [roomId]: { ...(prev[roomId] || DEFAULT_PREFS), ...patch },
      }));

      // Cross-device block sync to /users/havyn-chat/{userId}/blocked/{targetId}
      if ('blocked' in patch && currentUser && !isGroupId(roomId)) {
        const parts = roomId.split('__');
        const targetId = parts.find((p) => p !== currentUser.userId);
        if (targetId && !isBuiltInContact(targetId)) {
          rtdb.setUserBlocked(currentUser.userId, targetId, Boolean(patch.blocked)).catch(() => {});
        }
      }

      // Sync mutual room appearance & behavior settings to RTDB for real partner rooms
      const isDemoRoom = BUILT_IN_CONTACTS.some((b) => roomId.includes(b.userId));
      if (!isDemoRoom) {
        const sharedPatch: Partial<RoomSharedSettings> = {};
        if ('theme' in patch && patch.theme !== undefined) sharedPatch.theme = patch.theme;
        if ('font' in patch && patch.font !== undefined) sharedPatch.font = patch.font;
        if ('wallpaperUrl' in patch) sharedPatch.wallpaperUrl = patch.wallpaperUrl || '';
        if ('wallpaperBlur' in patch) sharedPatch.wallpaperBlur = patch.wallpaperBlur ?? 0;
        if ('wallpaperDim' in patch) sharedPatch.wallpaperDim = patch.wallpaperDim ?? 25;
        if ('vanishMode' in patch && patch.vanishMode !== undefined) {
          sharedPatch.vanishMode = patch.vanishMode;
        }
        if ('aiMoodAura' in patch && patch.aiMoodAura !== undefined) {
          sharedPatch.aiMoodAura = patch.aiMoodAura;
        }
        if ('pinnedMessageId' in patch) {
          sharedPatch.pinnedMessageId = patch.pinnedMessageId ?? null;
        }

        if (Object.keys(sharedPatch).length > 0) {
          if (currentUser?.userId) sharedPatch.updatedBy = currentUser.userId;
          rtdb.patchRoomSettings(roomId, sharedPatch).catch(() => {});
        }
      }
    },
    [currentUser]
  );

  // Mark messages seen when viewing an active room
  useEffect(() => {
    if (!currentUser || !activeRoomId || !activeMessages.length) return;
    const latest = activeMessages[activeMessages.length - 1];
    updateRoomPrefs(activeRoomId, {
      lastReadAt: Math.max(Date.now(), latest.timestamp),
      manualUnread: false,
    });

    const unseen = activeMessages.filter(
      (m) => m.senderId !== currentUser.userId && !m.unsent && !m.seenBy?.[currentUser.userId]
    );
    for (const msg of unseen.slice(-8)) {
      rtdb
        .patchMessage(activeRoomId, msg.id, {
          seenBy: { ...(msg.seenBy || {}), [currentUser.userId]: Date.now() },
        })
        .catch(() => {});
    }
  }, [activeRoomId, activeMessages, currentUser, updateRoomPrefs]);

  // Core 3-second Firebase RTDB & Havyn Store Admin Sync
  useEffect(() => {
    if (!currentUser) {
      // Poll controls every 3s even before login so kill-switch/ban/maintenance applies immediately
      let stoppedPreLogin = false;
      const syncPreLoginControls = () => {
        rtdb
          .getControls()
          .then((ctrl) => {
            if (!stoppedPreLogin) setControls(ctrl);
          })
          .catch(() => {});
      };
      syncPreLoginControls();
      const preTimer = window.setInterval(syncPreLoginControls, 3000);
      return () => {
        stoppedPreLogin = true;
        window.clearInterval(preTimer);
      };
    }

    let stopped = false;

    const syncAll = async () => {
      try {
        const [users, chats, reqs, liveUsers, ctrl, calls, remoteGroups, remoteBlocked] =
          await Promise.all([
            rtdb.getAllUsers().catch(() => null),
            rtdb.getAllChatsSummary().catch(() => null),
            rtdb.getIncomingRequests(currentUser.userId).catch(() => null),
            rtdb.getLiveUsers().catch(() => null),
            rtdb.getControls().catch(() => null),
            rtdb.getAllCalls().catch(() => null),
            rtdb.getAllGroups().catch(() => null),
            rtdb.getUserBlocked(currentUser.userId).catch(() => null),
          ]);

        if (stopped) return;

        // Send heartbeat to /live_users/havyn-chat/{userId}.json
        rtdb
          .heartbeatLiveUser({
            userId: currentUser.userId,
            deviceId: currentUser.deviceId,
            fullName: currentUser.fullName,
            status: 'online',
          })
          .catch(() => {});
        rtdb.patchUser(currentUser.userId, { isOnline: true, lastSeen: Date.now() }).catch(() => {});

        if (ctrl && typeof ctrl === 'object') setControls(ctrl);
        if (Array.isArray(reqs)) setRequests(reqs);
        if (Array.isArray(remoteGroups)) setGroups(remoteGroups);
        if (remoteBlocked && typeof remoteBlocked === 'object') {
          setPrefsMap((prev) => {
            let changed = false;
            const next = { ...prev };
            for (const [targetId, isBlk] of Object.entries(remoteBlocked)) {
              const rId = getRoomId(currentUser.userId, targetId);
              const cur = next[rId] || DEFAULT_PREFS;
              if (Boolean(cur.blocked) !== Boolean(isBlk)) {
                next[rId] = { ...cur, blocked: Boolean(isBlk) };
                changed = true;
              }
            }
            return changed ? next : prev;
          });
        }

        if (Array.isArray(users)) {
          const merged = users
            .filter((u) => u && u.userId && !REMOVED_DEMO_IDS.has(u.userId))
            .map((u) => {
              const live = liveUsers?.[u.userId];
              if (live?.timestamp && Date.now() - live.timestamp < 90_000) {
                return { ...u, isOnline: true, lastSeen: Math.max(u.lastSeen || 0, live.timestamp) };
              }
              return u;
            });
          // Always keep official Havyn AI paired with real registered RTDB users
          const seenIds = new Set(merged.map((u) => u.userId));
          const withBuiltIns = [
            ...BUILT_IN_CONTACTS.filter((b) => !seenIds.has(b.userId)),
            ...merged,
          ];
          setAllUsers(withBuiltIns);

          const refreshedSelf = merged.find((u) => u.userId === currentUser.userId);
          if (refreshedSelf && JSON.stringify(refreshedSelf.friends) !== JSON.stringify(currentUser.friends)) {
            persistUser({ ...currentUser, friends: refreshedSelf.friends || {} });
          }
        }

        if (chats) {
          // Monitor background unread messages for Capacitor Local Notifications
          if (firstSyncDoneRef.current) {
            for (const [roomId, msgs] of Object.entries(chats)) {
              if (!msgs || typeof msgs !== 'object') continue;
              if (!roomId.includes(currentUser.userId)) continue;
              const pref = prefsMap[roomId] || DEFAULT_PREFS;
              if (pref.muted || pref.blocked) continue;
              for (const m of Object.values(msgs)) {
                if (
                  !m ||
                  m.senderId === currentUser.userId ||
                  m.unsent ||
                  notifiedMsgIdsRef.current.has(m.id)
                ) {
                  continue;
                }
                notifiedMsgIdsRef.current.add(m.id);
                const shouldNotify = !getAppIsForeground() || m.senderId !== activePartnerId;
                if (shouldNotify && Date.now() - m.timestamp < 30_000) {
                  showIncomingMessageNotification({
                    id: Math.floor(m.timestamp / 100),
                    senderName: m.senderName || 'Havyn Chat',
                    text:
                      m.type === 'text'
                        ? m.text
                        : m.type === 'image'
                          ? 'Sent a photo'
                          : m.type === 'doodle'
                            ? 'Sent a doodle'
                            : m.type === 'audio'
                              ? 'Sent a voice note'
                              : m.type === 'file'
                                ? `Sent a file: ${m.fileData?.name || m.text || 'Document'}`
                                : 'Sent a message',
                    roomId,
                    senderId: m.senderId,
                    onOpen: () => {
                      setActiveTab('chats');
                      setActivePartnerId(m.senderId);
                    },
                  });
                } else if (m.senderId === activePartnerId && Date.now() - m.timestamp < 15_000) {
                  playReceiveSound();
                }
              }
            }
          } else {
            // Seed seen IDs on first boot so historical messages don't alert
            for (const msgs of Object.values(chats)) {
              if (!msgs || typeof msgs !== 'object') continue;
              for (const m of Object.values(msgs)) {
                if (m?.id) notifiedMsgIdsRef.current.add(m.id);
              }
            }
            firstSyncDoneRef.current = true;
          }

          setChatsMap((prev) => {
            // Preserve local built-in contact chats & optimistic "sending" messages
            const next = { ...chats };
            for (const [rId, localRoom] of Object.entries(prev)) {
              if (!localRoom || typeof localRoom !== 'object') continue;
              const isLocalRoom = BUILT_IN_CONTACTS.some((b) => rId.includes(b.userId));
              if (isLocalRoom) {
                next[rId] = { ...(next[rId] || {}), ...localRoom };
                continue;
              }
              for (const [mId, localMsg] of Object.entries(localRoom)) {
                if (localMsg?.status === 'sending' && !next[rId]?.[mId]) {
                  next[rId] = { ...(next[rId] || {}), [mId]: localMsg };
                }
              }
            }
            return next;
          });
        }

        // Check incoming ringing audio calls
        if (calls && typeof calls === 'object' && !activeCall) {
          const incoming = Object.values(calls).find(
            (c) =>
              c &&
              c.calleeId === currentUser.userId &&
              c.status === 'ringing' &&
              Date.now() - c.startedAt < 45_000
          );
          if (incoming) {
            setActiveCall({ call: incoming, role: 'callee' });
            if (!notifiedCallIdsRef.current.has(incoming.callId)) {
              notifiedCallIdsRef.current.add(incoming.callId);
              if (!getAppIsForeground() || incoming.callerId !== activePartnerId) {
                showIncomingCallNotification({
                  callId: incoming.callId,
                  roomId: incoming.roomId,
                  callerName: incoming.callerName,
                  callerId: incoming.callerId,
                  onOpen: () => {
                    setActiveTab('chats');
                    setActivePartnerId(incoming.callerId);
                    setActiveCall({ call: incoming, role: 'callee' });
                  },
                });
              }
            }
          }
        }
      } catch {
        // Keep app responsive during offline/transient hiccups
      }
    };

    let timer = 0;
    const startTimer = window.setTimeout(() => {
      if (stopped) return;
      void syncAll();
      timer = window.setInterval(syncAll, 3000);
    }, 800);
    return () => {
      stopped = true;
      window.clearTimeout(startTimer);
      if (timer) window.clearInterval(timer);
    };
  }, [currentUser, activePartnerId, activeCall, prefsMap, persistUser]);

  // Poll typing indicator, Live Music, Live Sketch canvas & mutual Room Settings faster when inside an open room
  useEffect(() => {
    if (!currentUser || !activeRoomId || !activePartner) {
      setIsPartnerTyping(false);
      return;
    }
    let stopped = false;
    const isDemo = isBuiltInContact(activePartner.userId);
    const pollRoomLive = async () => {
      const requestWriteVersion = liveMusicWriteVersionRef.current;
      try {
        pollLiveAbortRef.current?.abort();
      } catch {
        // ignore abort error on older WebViews
      }
      let controller: AbortController | null = null;
      try {
        if (typeof AbortController !== 'undefined') {
          controller = new AbortController();
        }
      } catch {
        controller = null;
      }
      pollLiveAbortRef.current = controller;

      try {
        const [typing, liveMusic, liveCanvas, roomSettings] = await Promise.all([
          rtdb.getTyping(activeRoomId).catch(() => ({} as Record<string, { isTyping?: boolean; timestamp?: number }>)),
          isDemo
            ? Promise.resolve(undefined)
            : rtdb.getLiveMusic(activeRoomId, controller?.signal).catch(() => undefined),
          isDemo ? Promise.resolve(undefined) : rtdb.getLiveCanvas(activeRoomId).catch(() => undefined),
          isDemo ? Promise.resolve(undefined) : rtdb.getRoomSettings(activeRoomId).catch(() => undefined),
        ]);
        if (stopped || controller?.signal?.aborted) return;
        const safeTyping = typing && typeof typing === 'object' ? typing : {};
        if (activePartner.isGroup) {
          const anyoneTyping = Object.entries(safeTyping).some(
            ([uid, st]) => uid !== currentUser.userId && st?.isTyping && Date.now() - (st.timestamp || 0) < 5000
          );
          setIsPartnerTyping(anyoneTyping);
        } else {
          const t = safeTyping[activePartner.userId];
          setIsPartnerTyping(Boolean(t?.isTyping && Date.now() - (t.timestamp || 0) < 5000));
        }
        if (
          !isDemo &&
          liveMusic !== undefined &&
          requestWriteVersion === liveMusicWriteVersionRef.current
        ) {
          setLiveMusicMap((prev) => {
            const cur = prev[activeRoomId];
            if (JSON.stringify(cur || null) === JSON.stringify(liveMusic || null)) return prev;
            return { ...prev, [activeRoomId]: liveMusic };
          });
        }
        if (!isDemo && liveCanvas !== undefined) {
          setLiveCanvasMap((prev) => {
            const cur = prev[activeRoomId];
            if (JSON.stringify(cur || null) === JSON.stringify(liveCanvas || null)) return prev;
            return { ...prev, [activeRoomId]: liveCanvas };
          });
        }
        if (!isDemo && roomSettings) {
          setPrefsMap((prev) => {
            const current = prev[activeRoomId] || DEFAULT_PREFS;
            const next: ChatMetaPreferences = {
              ...current,
              theme: roomSettings.theme ?? current.theme,
              font: roomSettings.font ?? current.font,
              wallpaperUrl:
                roomSettings.wallpaperUrl !== undefined
                  ? roomSettings.wallpaperUrl || undefined
                  : current.wallpaperUrl,
              wallpaperBlur:
                roomSettings.wallpaperBlur !== undefined
                  ? roomSettings.wallpaperBlur
                  : current.wallpaperBlur,
              wallpaperDim:
                roomSettings.wallpaperDim !== undefined
                  ? roomSettings.wallpaperDim
                  : current.wallpaperDim,
              vanishMode:
                roomSettings.vanishMode !== undefined
                  ? roomSettings.vanishMode
                  : current.vanishMode,
              aiMoodAura:
                roomSettings.aiMoodAura !== undefined
                  ? roomSettings.aiMoodAura
                  : current.aiMoodAura,
              pinnedMessageId:
                'pinnedMessageId' in roomSettings
                  ? roomSettings.pinnedMessageId ?? null
                  : current.pinnedMessageId,
            };
            if (JSON.stringify(current) === JSON.stringify(next)) return prev;
            return { ...prev, [activeRoomId]: next };
          });
        }
      } catch {
        // Ignore
      }
    };
    let interval = 0;
    const startTimer = window.setTimeout(() => {
      if (stopped) return;
      void pollRoomLive();
      interval = window.setInterval(pollRoomLive, 1500);
    }, 1000);
    return () => {
      stopped = true;
      window.clearTimeout(startTimer);
      if (interval) window.clearInterval(interval);
      try {
        pollLiveAbortRef.current?.abort();
      } catch {
        // ignore
      }
      pollLiveAbortRef.current = null;
    };
  }, [currentUser, activeRoomId, activePartner]);

  // Register Capacitor App, Local & Push (FCM) Notifications (staggered 1800ms after login)
  useEffect(() => {
    if (!currentUser) return;
    const timer = window.setTimeout(() => {
      initNotificationSystem({
        onInlineReply: async (roomId, _senderId, replyText) => {
          const msg: ChatMessage = {
            id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            roomId,
            senderId: currentUser.userId,
            senderName: currentUser.fullName,
            type: 'text',
            text: replyText,
            timestamp: Date.now(),
            status: 'sent',
          };
          await rtdb.sendMessage(roomId, msg);
        },
        onOpenChat: (roomId, senderId) => {
          const targetId =
            senderId ||
            (roomId ? roomId.split('__').find((id) => id && id !== currentUser.userId) || '' : '');
          setActiveTab('chats');
          if (targetId) setActivePartnerId(targetId);
        },
        onOpenCall: async (roomId) => {
          try {
            const latest = await rtdb.getCall(roomId);
            if (latest && latest.status === 'ringing') {
              setActiveTab('chats');
              setActivePartnerId(latest.callerId);
              setActiveCall({ call: latest, role: 'callee' });
            }
          } catch {
            // ignore
          }
        },
        onFcmToken: async (token) => {
          await rtdb.saveFcmToken(currentUser.userId, token);
        },
        getActiveRoomId: () => activeRoomId,
      }).catch(() => {});
    }, 1800);
    return () => {
      window.clearTimeout(timer);
    };
  }, [currentUser, activeRoomId]);

  // Sync active user to Havyn Store Admin Panel registry (staggered 1400ms after mount, then every 15s)
  useEffect(() => {
    if (!currentUser) return;
    const syncRegistry = () => {
      rtdb.saveAdminRegistryUser(currentUser, 'online').catch(() => {});
    };
    let interval = 0;
    const startTimer = window.setTimeout(() => {
      syncRegistry();
      interval = window.setInterval(syncRegistry, 15_000);
    }, 1400);
    return () => {
      window.clearTimeout(startTimer);
      if (interval) window.clearInterval(interval);
    };
  }, [currentUser]);

  const handleAuthenticated = async (user: ChatUser) => {
    persistUser(user);
    setChatsMap((prev) => ({ ...getSeedMessagesForUser(user.userId), ...prev }));
    rtdb.saveAdminRegistryUser(user, 'online').catch(() => {});
    rtdb
      .heartbeatLiveUser({
        userId: user.userId,
        deviceId: user.deviceId,
        fullName: user.fullName,
        status: 'online',
      })
      .catch(() => {});
    window.setTimeout(() => {
      requestNotificationPermissions().catch(() => {});
    }, 2000);
  };

  const handleSignOut = () => {
    if (currentUser) {
      rtdb.saveAdminRegistryUser(currentUser, 'offline').catch(() => {});
      rtdb
        .heartbeatLiveUser({
          userId: currentUser.userId,
          deviceId: currentUser.deviceId,
          fullName: currentUser.fullName,
          status: 'offline',
        })
        .catch(() => {});
      rtdb.patchUser(currentUser.userId, { isOnline: false, lastSeen: Date.now() }).catch(() => {});
    }
    setActivePartnerId(null);
    setActiveTab('chats');
    setActiveCall(null);
    firstSyncDoneRef.current = false;
    persistUser(null);
  };

  const handleSendMessage = async (
    payload: Omit<ChatMessage, 'id' | 'roomId' | 'senderId' | 'senderName' | 'timestamp' | 'status'>
  ) => {
    if (!currentUser || !activeRoomId) return;
    const msg: ChatMessage = {
      ...payload,
      id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      roomId: activeRoomId,
      senderId: currentUser.userId,
      senderName: currentUser.fullName,
      timestamp: Date.now(),
      status: 'sending',
    };

    // Optimistic instant insert + crisp send sound
    playSendSound();
    const partner = allUsers.find((u) => u.userId === activePartnerId);
    const localDemo = Boolean(partner && isBuiltInContact(partner.userId));

    setChatsMap((prev) => ({
      ...prev,
      [activeRoomId]: {
        ...(prev[activeRoomId] || {}),
        [msg.id]: localDemo ? { ...msg, status: 'sent', seenBy: { [partner!.userId]: Date.now() } } : msg,
      },
    }));

    if (localDemo && partner) {
      const targetRoomId = activeRoomId;
      const history = Object.values(chatsMap[targetRoomId] || {}).sort((a, b) => a.timestamp - b.timestamp);
      setDemoTypingMap((prev) => ({ ...prev, [targetRoomId]: true }));

      window.setTimeout(async () => {
        const replyText = await generateSmartAutoReply({
          partner,
          userName: currentUser.fullName,
          sentMessage: msg,
          recentMessages: [...history, msg],
        });
        const replyMsg: ChatMessage = {
          id: `m_reply_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          roomId: targetRoomId,
          senderId: partner.userId,
          senderName: partner.fullName,
          type: 'text',
          text: replyText,
          timestamp: Date.now(),
          status: 'sent',
          seenBy: { [currentUser.userId]: Date.now() },
        };
        setDemoTypingMap((prev) => ({ ...prev, [targetRoomId]: false }));
        setChatsMap((prev) => ({
          ...prev,
          [targetRoomId]: { ...(prev[targetRoomId] || {}), [replyMsg.id]: replyMsg },
        }));
      }, 1500);
      return;
    }

    try {
      await rtdb.sendMessage(activeRoomId, msg);
      setChatsMap((prev) => ({
        ...prev,
        [activeRoomId]: {
          ...(prev[activeRoomId] || {}),
          [msg.id]: { ...msg, status: 'sent' },
        },
      }));
    } catch {
      setChatsMap((prev) => ({
        ...prev,
        [activeRoomId]: {
          ...(prev[activeRoomId] || {}),
          [msg.id]: { ...msg, status: 'failed' },
        },
      }));
    }
  };

  const handleEditMessage = async (msgId: string, newText: string) => {
    if (!activeRoomId) return;
    const editedAt = Date.now();
    setChatsMap((prev) => ({
      ...prev,
      [activeRoomId]: {
        ...(prev[activeRoomId] || {}),
        [msgId]: { ...prev[activeRoomId][msgId], text: newText, editedAt },
      },
    }));
    await rtdb.patchMessage(activeRoomId, msgId, { text: newText, editedAt }).catch(() => {});
  };

  const handleUnsendMessage = async (msgId: string) => {
    if (!activeRoomId) return;
    setChatsMap((prev) => ({
      ...prev,
      [activeRoomId]: {
        ...(prev[activeRoomId] || {}),
        [msgId]: { ...prev[activeRoomId][msgId], unsent: true, text: '', mediaData: undefined },
      },
    }));
    await rtdb
      .patchMessage(activeRoomId, msgId, { unsent: true, text: '', mediaData: '' })
      .catch(() => {});
  };

  const handleToggleReaction = async (msgId: string, emoji: string) => {
    if (!currentUser || !activeRoomId) return;
    const existing = chatsMap[activeRoomId]?.[msgId]?.reactions?.[currentUser.userId];
    const nextEmoji = existing === emoji ? null : emoji;
    if (nextEmoji !== null) playReactionSound();

    setChatsMap((prev) => {
      const target = prev[activeRoomId]?.[msgId];
      if (!target) return prev;
      const nextReactions = { ...(target.reactions || {}) };
      if (nextEmoji === null) delete nextReactions[currentUser.userId];
      else nextReactions[currentUser.userId] = nextEmoji;
      return {
        ...prev,
        [activeRoomId]: {
          ...prev[activeRoomId],
          [msgId]: { ...target, reactions: nextReactions },
        },
      };
    });

    await rtdb.setReaction(activeRoomId, msgId, currentUser.userId, nextEmoji).catch(() => {});
  };

  const handleMarkViewOnceOpened = async (msgId: string) => {
    if (!currentUser || !activeRoomId) return;
    const target = chatsMap[activeRoomId]?.[msgId];
    if (!target || target.viewOnceOpened) return;
    const openedBy = { ...(target.openedBy || {}), [currentUser.userId]: Date.now() };
    setChatsMap((prev) => {
      const msg = prev[activeRoomId]?.[msgId];
      if (!msg) return prev;
      return {
        ...prev,
        [activeRoomId]: {
          ...prev[activeRoomId],
          [msgId]: { ...msg, viewOnceOpened: true, openedBy },
        },
      };
    });
    if (!activePartnerId || !isBuiltInContact(activePartnerId)) {
      await rtdb
        .patchMessage(activeRoomId, msgId, { viewOnceOpened: true, openedBy })
        .catch(() => {});
    }
  };

  const handleOpenGift = async (msgId: string) => {
    if (!activeRoomId) return;
    setChatsMap((prev) => {
      const msg = prev[activeRoomId]?.[msgId];
      if (!msg || msg.giftOpened) return prev;
      return {
        ...prev,
        [activeRoomId]: {
          ...prev[activeRoomId],
          [msgId]: { ...msg, giftOpened: true },
        },
      };
    });
    if (!activePartnerId || !isBuiltInContact(activePartnerId)) {
      await rtdb.patchMessage(activeRoomId, msgId, { giftOpened: true }).catch(() => {});
    }
  };

  const handleSetAppLock = (enabled: boolean, pinHash?: string) => {
    if (enabled && pinHash) {
      localStorage.setItem(APP_LOCK_ENABLED_KEY, 'true');
      localStorage.setItem(APP_LOCK_PIN_KEY, pinHash);
      setAppLockPinHash(pinHash);
      setAppLockEnabled(true);
    } else {
      localStorage.removeItem(APP_LOCK_ENABLED_KEY);
      localStorage.removeItem(APP_LOCK_PIN_KEY);
      setAppLockEnabled(false);
      setAppLockPinHash('');
      setAppLocked(false);
    }
  };

  const handleChangePin = async (newPinHash: string) => {
    if (!currentUser) return;
    const updated = { ...currentUser, pinHash: newPinHash };
    persistUser(updated);
    await rtdb.patchUser(currentUser.userId, { pinHash: newPinHash }).catch(() => {});
  };

  const handleVotePoll = async (msgId: string, optionId: string) => {
    if (!currentUser || !activeRoomId) return;
    const target = chatsMap[activeRoomId]?.[msgId];
    if (!target || !target.poll) return;

    const updatedOptions = target.poll.options.map((opt) => {
      const votes = { ...(opt.votes || {}) };
      if (opt.id === optionId) {
        if (votes[currentUser.userId]) delete votes[currentUser.userId];
        else votes[currentUser.userId] = true;
      } else {
        delete votes[currentUser.userId];
      }
      return { ...opt, votes };
    });

    const nextPoll = { ...target.poll, options: updatedOptions };
    setChatsMap((prev) => {
      const msg = prev[activeRoomId]?.[msgId];
      if (!msg) return prev;
      return {
        ...prev,
        [activeRoomId]: {
          ...prev[activeRoomId],
          [msgId]: { ...msg, poll: nextPoll },
        },
      };
    });

    if (!activePartnerId || !isBuiltInContact(activePartnerId)) {
      await rtdb.patchMessage(activeRoomId, msgId, { poll: nextPoll }).catch(() => {});
    }
  };

  const handleUpdateLiveMusic = async (state: LiveMusicState | null) => {
    if (!activeRoomId) return;
    const roomId = activeRoomId;
    const myVersion = ++liveMusicWriteVersionRef.current;
    try {
      pollLiveAbortRef.current?.abort();
    } catch {
      // ignore
    }
    pollLiveAbortRef.current = null;

    setLiveMusicMap((prev) => ({ ...prev, [roomId]: state }));
    if (!activePartnerId || !isBuiltInContact(activePartnerId)) {
      const delays = state === null ? [0, 250, 650] : [0];
      for (let i = 0; i < delays.length; i++) {
        if (delays[i] > 0) {
          await new Promise((resolve) => window.setTimeout(resolve, delays[i]));
        }
        if (liveMusicWriteVersionRef.current !== myVersion) return;
        try {
          await rtdb.setLiveMusic(roomId, state);
          return;
        } catch {
          // retry clearing on transient failure
        }
      }
    }
  };

  const handleForwardMessage = async (targetPartner: ChatUser, sourceMsg: ChatMessage) => {
    if (!currentUser) return;
    const targetRoomId = getRoomId(currentUser.userId, targetPartner.userId);
    const localDemo = isBuiltInContact(targetPartner.userId);
    const forwarded: ChatMessage = {
      id: `m_fwd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      roomId: targetRoomId,
      senderId: currentUser.userId,
      senderName: currentUser.fullName,
      type: sourceMsg.type,
      text: sourceMsg.text,
      mediaData: sourceMsg.mediaData,
      doodleData: sourceMsg.doodleData,
      audioDuration: sourceMsg.audioDuration,
      location: sourceMsg.location,
      fileData: sourceMsg.fileData,
      poll: sourceMsg.poll
        ? {
            question: sourceMsg.poll.question,
            options: sourceMsg.poll.options.map((o) => ({ ...o, votes: {} })),
          }
        : undefined,
      timestamp: Date.now(),
      status: localDemo ? 'sent' : 'sending',
    };
    setChatsMap((prev) => ({
      ...prev,
      [targetRoomId]: { ...(prev[targetRoomId] || {}), [forwarded.id]: forwarded },
    }));
    if (!localDemo) {
      await rtdb.sendMessage(targetRoomId, forwarded).catch(() => {});
    }
  };

  const handleClearChat = async (roomId: string) => {
    setChatsMap((prev) => {
      const copy = { ...prev };
      delete copy[roomId];
      return copy;
    });
    await rtdb.clearRoomMessages(roomId).catch(() => {});
  };

  const handleCreateGroup = async (name: string, memberIds: string[]) => {
    if (!currentUser || !name.trim() || memberIds.length < 2) return;
    const uniqueMembers = Array.from(new Set([currentUser.userId, ...memberIds]));
    const groupId = `grp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const group: ChatGroup = {
      groupId,
      name: name.trim(),
      memberIds: uniqueMembers,
      createdBy: currentUser.userId,
      createdAt: Date.now(),
    };
    setGroups((prev) => [group, ...prev]);
    await rtdb.saveGroup(group).catch(() => {});
    const welcome: ChatMessage = {
      id: `m_grp_init_${Date.now()}`,
      roomId: groupId,
      senderId: currentUser.userId,
      senderName: currentUser.fullName,
      type: 'text',
      text: `Created group "${group.name}" with ${uniqueMembers.length} members 🎉`,
      timestamp: Date.now(),
      status: 'sent',
    };
    setChatsMap((prev) => ({
      ...prev,
      [groupId]: { ...(prev[groupId] || {}), [welcome.id]: welcome },
    }));
    await rtdb.sendMessage(groupId, welcome).catch(() => {});
    setActiveTab('chats');
    setActivePartnerId(groupId);
  };

  const handleSendFriendRequest = async (target: ChatUser) => {
    if (!currentUser) return;
    setSentRequestIds((prev) => (prev.includes(target.userId) ? prev : [...prev, target.userId]));
    await rtdb
      .sendFriendRequest({
        fromUserId: currentUser.userId,
        targetUserId: target.userId,
        fromName: currentUser.fullName,
        fromUsername: currentUser.username,
        fromAvatar: currentUser.avatar || '',
        status: 'pending',
        timestamp: Date.now(),
      })
      .catch(() => {});
  };

  const handleRespondRequest = async (req: FriendRequest, status: 'accepted' | 'declined') => {
    if (!currentUser) return;
    setRequests((prev) => prev.filter((r) => r.fromUserId !== req.fromUserId));
    await rtdb.updateFriendRequestStatus(currentUser.userId, req.fromUserId, status).catch(() => {});
    if (status === 'accepted') {
      persistUser({
        ...currentUser,
        friends: { ...(currentUser.friends || {}), [req.fromUserId]: true },
      });
    }
  };

  const handleSaveNote = async (payload: {
    quickNote: string;
    noteMusic: NoteMusicTrack | null;
    noteLocation: string;
    noteAura?: NoteAuraId;
    noteTextStyle?: NoteTextStyleId;
    noteStickers?: string[];
    notePhoto?: string;
    noteGif?: string;
    mentionedUsers: ChatUser[];
  }) => {
    if (!currentUser) return;
    const hasContent = Boolean(
      payload.quickNote ||
        payload.noteMusic ||
        payload.noteLocation ||
        payload.notePhoto ||
        payload.noteGif ||
        (payload.noteStickers && payload.noteStickers.length > 0)
    );
    const updated: ChatUser = {
      ...currentUser,
      quickNote: payload.quickNote,
      noteMusic: payload.noteMusic,
      noteLocation: payload.noteLocation,
      noteAura: payload.noteAura || 'ocean',
      noteTextStyle: payload.noteTextStyle || 'pearl',
      noteStickers: payload.noteStickers || [],
      notePhoto: payload.notePhoto || '',
      noteGif: payload.noteGif || '',
      quickNoteUpdatedAt: hasContent ? Date.now() : 0,
      noteSeenBy: {},
    };
    persistUser(updated);
    await rtdb
      .patchUser(currentUser.userId, {
        quickNote: updated.quickNote,
        noteMusic: updated.noteMusic ?? null,
        noteLocation: updated.noteLocation,
        noteAura: updated.noteAura,
        noteTextStyle: updated.noteTextStyle,
        noteStickers: updated.noteStickers || [],
        notePhoto: updated.notePhoto || '',
        noteGif: updated.noteGif || '',
        quickNoteUpdatedAt: updated.quickNoteUpdatedAt,
        noteSeenBy: {},
      })
      .catch(() => {});

    // Send "Mentioned you in their note" card directly into each tagged friend's chat
    for (const friend of payload.mentionedUsers || []) {
      const roomId = getRoomId(currentUser.userId, friend.userId);
      const localDemo = isBuiltInContact(friend.userId);
      const mentionMsg: ChatMessage = {
        id: `m_note_mention_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        roomId,
        senderId: currentUser.userId,
        senderName: currentUser.fullName,
        type: 'note_mention',
        text: payload.quickNote || 'Mentioned you in their note',
        noteMention: {
          noteText: payload.quickNote,
          musicTitle: payload.noteMusic?.title,
          musicArtist: payload.noteMusic?.artist,
          location: payload.noteLocation || undefined,
        },
        timestamp: Date.now(),
        status: 'sent',
      };
      setChatsMap((prev) => ({
        ...prev,
        [roomId]: { ...(prev[roomId] || {}), [mentionMsg.id]: mentionMsg },
      }));
      if (!localDemo) {
        rtdb.sendMessage(roomId, mentionMsg).catch(() => {});
      }
    }
  };

  const handleAskHavynAi = (prompt: string) => {
    if (!currentUser || !prompt.trim()) return;
    const aiUser = allUsers.find((u) => u.userId === HAVYN_AI_ID);
    if (!aiUser) return;
    const roomId = getRoomId(currentUser.userId, HAVYN_AI_ID);
    const msg: ChatMessage = {
      id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      roomId,
      senderId: currentUser.userId,
      senderName: currentUser.fullName,
      type: 'text',
      text: prompt.trim(),
      timestamp: Date.now(),
      status: 'sent',
      seenBy: { [HAVYN_AI_ID]: Date.now() },
    };
    const history = Object.values(chatsMap[roomId] || {}).sort((a, b) => a.timestamp - b.timestamp);
    setChatsMap((prev) => ({
      ...prev,
      [roomId]: { ...(prev[roomId] || {}), [msg.id]: msg },
    }));
    setActiveTab('chats');
    setActivePartnerId(HAVYN_AI_ID);
    setDemoTypingMap((prev) => ({ ...prev, [roomId]: true }));
    window.setTimeout(async () => {
      const replyText = await generateSmartAutoReply({
        partner: aiUser,
        userName: currentUser.fullName,
        sentMessage: msg,
        recentMessages: [...history, msg],
      });
      const replyMsg: ChatMessage = {
        id: `m_reply_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        roomId,
        senderId: HAVYN_AI_ID,
        senderName: aiUser.fullName,
        type: 'text',
        text: replyText,
        timestamp: Date.now(),
        status: 'sent',
        seenBy: { [currentUser.userId]: Date.now() },
      };
      setDemoTypingMap((prev) => ({ ...prev, [roomId]: false }));
      setChatsMap((prev) => ({
        ...prev,
        [roomId]: { ...(prev[roomId] || {}), [replyMsg.id]: replyMsg },
      }));
    }, 1200);
  };

  const handleReplyToNote = async (
    partner: ChatUser,
    text: string,
    options?: { isReaction?: boolean; stayOpen?: boolean }
  ) => {
    if (!currentUser || !text.trim()) return;
    const roomId = getRoomId(currentUser.userId, partner.userId);
    const localDemo = isBuiltInContact(partner.userId);
    const previewLabel =
      partner.quickNote ||
      (partner.noteMusic ? `🎵 ${partner.noteMusic.title}` : partner.notePhoto ? '📷 Photo note' : partner.noteGif ? 'GIF note' : 'Note');
    const msg: ChatMessage = {
      id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      roomId,
      senderId: currentUser.userId,
      senderName: currentUser.fullName,
      type: 'text',
      text: text.trim(),
      timestamp: Date.now(),
      status: localDemo ? 'sent' : 'sending',
      replyTo: {
        messageId: `note_${partner.userId}`,
        senderId: partner.userId,
        senderName: options?.isReaction
          ? `Reacted to ${partner.fullName}'s note`
          : `${partner.fullName}'s note`,
        preview: previewLabel,
        type: 'text',
      },
    };

    setChatsMap((prev) => ({
      ...prev,
      [roomId]: { ...(prev[roomId] || {}), [msg.id]: msg },
    }));
    if (!options?.stayOpen) {
      setActiveTab('chats');
      setActivePartnerId(partner.userId);
    }

    if (localDemo) {
      setDemoTypingMap((prev) => ({ ...prev, [roomId]: true }));
      window.setTimeout(async () => {
        const replyText = await generateSmartAutoReply({
          partner,
          userName: currentUser.fullName,
          sentMessage: msg,
          recentMessages: [msg],
        });
        const replyMsg: ChatMessage = {
          id: `m_reply_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          roomId,
          senderId: partner.userId,
          senderName: partner.fullName,
          type: 'text',
          text: replyText,
          timestamp: Date.now(),
          status: 'sent',
          seenBy: { [currentUser.userId]: Date.now() },
        };
        setDemoTypingMap((prev) => ({ ...prev, [roomId]: false }));
        setChatsMap((prev) => ({
          ...prev,
          [roomId]: { ...(prev[roomId] || {}), [replyMsg.id]: replyMsg },
        }));
      }, 1500);
      return;
    }

    await rtdb.sendMessage(roomId, msg).catch(() => {});
  };

  const appendCallLog = useCallback(
    async (
      call: CallSession,
      event: 'started' | 'ended' | 'declined' | 'missed',
      duration?: number
    ) => {
      if (!currentUser) return;
      const roomId = call.roomId;
      const msg: ChatMessage = {
        id: `m_call_${event}_${call.callId}_${Date.now()}`,
        roomId,
        senderId: call.callerId,
        senderName: call.callerName,
        type: 'call',
        text:
          event === 'started'
            ? 'Audio call started'
            : event === 'declined'
              ? 'Audio call declined'
              : event === 'missed'
                ? 'Missed audio call'
                : 'Audio call ended',
        callLog: {
          event,
          duration: duration && duration > 0 ? duration : undefined,
          callId: call.callId,
        },
        timestamp: Date.now(),
        status: 'sent',
      };

      setChatsMap((prev) => ({
        ...prev,
        [roomId]: { ...(prev[roomId] || {}), [msg.id]: msg },
      }));

      const partnerId = call.callerId === currentUser.userId ? call.calleeId : call.callerId;
      if (!isBuiltInContact(partnerId)) {
        await rtdb.sendMessage(roomId, msg).catch(() => {});
      }
    },
    [currentUser]
  );

  const handleStartAudioCall = () => {
    if (!currentUser || !activePartner || !activeRoomId) return;
    const call: CallSession = {
      roomId: activeRoomId,
      callId: `c_${Date.now()}`,
      callerId: currentUser.userId,
      callerName: currentUser.fullName,
      callerAvatar: currentUser.avatar || '',
      calleeId: activePartner.userId,
      calleeName: activePartner.fullName,
      calleeAvatar: activePartner.avatar || '',
      status: 'ringing',
      startedAt: Date.now(),
    };
    setActiveCall({ call, role: 'caller' });
    appendCallLog(call, 'started');
  };

  if (!currentUser) {
    return (
      <div className="h-full w-full flex flex-col">
        <NoticeBanner message={controls?.noticeBanner} />
        <div className="flex-1 overflow-hidden">
          <AuthScreen
            darkMode={darkMode}
            onToggleTheme={() => setDarkMode((d) => !d)}
            onAuthenticated={handleAuthenticated}
          />
        </div>
        <ControlOverlays
          controls={controls}
          deviceId={getOrCreateDeviceId()}
          dismissedPopupIds={dismissedPopupIds}
          onDismissPopup={(id) => setDismissedPopupIds((prev) => [...prev, id])}
          dismissedUpdateVersion={dismissedUpdateVersion}
          onDismissUpdate={setDismissedUpdateVersion}
        />
      </div>
    );
  }

  return (
    <div className="h-full w-full flex flex-col ambient-canvas text-neutral-950 dark:text-white overflow-hidden">
      <NoticeBanner message={controls?.noticeBanner} />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* LEFT COLUMN (Mobile full screen Home with 4-tab bottom bar / Desktop sidebar rail) */}
        <div
          className={`relative flex flex-col h-full w-full md:w-[370px] lg:w-[400px] md:border-r border-black/[0.06] dark:border-white/[0.08] shrink-0 ${
            activePartner ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="flex-1 min-h-0 overflow-hidden">
            {activeTab === 'chats' && (
              <InboxView
                currentUser={currentUser}
                allUsers={combinedDirectory}
                chatsMap={chatsMap}
                prefsMap={prefsMap}
                requests={requests}
                sentRequestIds={sentRequestIds}
                activePartnerId={activePartnerId}
                darkMode={darkMode}
                discoverCollapsed={discoverCollapsed}
                draftsMap={draftsMap}
                isSearchFocused={isSearchFocused}
                onSearchFocusChange={setIsSearchFocused}
                onToggleDiscoverCollapsed={setDiscoverCollapsed}
                onToggleTheme={() => setDarkMode((d) => !d)}
                onOpenProfileEditor={() => setActiveTab('profile')}
                onSignOut={handleSignOut}
                onOpenChat={(partner) => {
                  setActivePartnerId(partner.userId);
                }}
                onAskHavynAi={handleAskHavynAi}
                onSendFriendRequest={handleSendFriendRequest}
                onRespondRequest={handleRespondRequest}
                onSaveNote={handleSaveNote}
                onReplyToNote={handleReplyToNote}
                onTogglePin={(rId) =>
                  updateRoomPrefs(rId, { pinned: !(prefsMap[rId]?.pinned ?? false) })
                }
                onToggleMute={(rId) =>
                  updateRoomPrefs(rId, { muted: !(prefsMap[rId]?.muted ?? false) })
                }
                onToggleArchive={(rId) =>
                  updateRoomPrefs(rId, {
                    archived: !(prefsMap[rId]?.archived ?? false),
                  })
                }
                onToggleUnread={(rId, currentlyUnread, lastMsgTimestamp) => {
                  if (currentlyUnread) {
                    updateRoomPrefs(rId, {
                      manualUnread: false,
                      lastReadAt: Math.max(Date.now(), lastMsgTimestamp || 0),
                    });
                  } else {
                    updateRoomPrefs(rId, { manualUnread: true });
                  }
                }}
                onToggleRestrict={(rId) =>
                  updateRoomPrefs(rId, {
                    restricted: !(prefsMap[rId]?.restricted ?? false),
                    archived: false,
                  })
                }
                onToggleBlock={(rId) =>
                  updateRoomPrefs(rId, {
                    blocked: !(prefsMap[rId]?.blocked ?? false),
                  })
                }
                onDeleteChat={handleClearChat}
                onCreateGroup={handleCreateGroup}
              />
            )}

            {activeTab === 'discover' && (
              <DiscoverView
                currentUser={currentUser}
                allUsers={allUsers}
                requests={requests}
                sentRequestIds={sentRequestIds}
                onSendFriendRequest={handleSendFriendRequest}
                onRespondRequest={handleRespondRequest}
                onStartChat={(partner) => {
                  setActiveTab('chats');
                  setActivePartnerId(partner.userId);
                }}
              />
            )}

            {activeTab === 'requests' && (
              <RequestsView
                currentUser={currentUser}
                allUsers={allUsers}
                chatsMap={chatsMap}
                prefsMap={prefsMap}
                requests={requests}
                onRespondRequest={handleRespondRequest}
                onOpenChat={(partner) => {
                  setActiveTab('chats');
                  setActivePartnerId(partner.userId);
                }}
                onUnrestrict={(rId) => updateRoomPrefs(rId, { restricted: false })}
                onBlock={(rId) => updateRoomPrefs(rId, { blocked: true, restricted: false })}
              />
            )}

            {activeTab === 'menu' && (
              <MenuView
                currentUser={currentUser}
                allUsers={allUsers}
                chatsMap={chatsMap}
                prefsMap={prefsMap}
                requests={requests}
                darkMode={darkMode}
                accentPreset={accentPreset}
                onSelectAccent={setAccentPreset}
                onToggleTheme={() => setDarkMode((d) => !d)}
                onToggleActiveStatus={(enabled) => {
                  persistUser({ ...currentUser, showActiveStatus: enabled });
                  rtdb.patchUser(currentUser.userId, { showActiveStatus: enabled }).catch(() => {});
                }}
                onEditProfile={() => setActiveTab('profile')}
                onOpenRequests={() => setActiveTab('requests')}
                onOpenDiscover={() => setActiveTab('discover')}
                onOpenChat={(partner) => {
                  setActiveTab('chats');
                  setActivePartnerId(partner.userId);
                }}
                onUnarchive={(rId) => updateRoomPrefs(rId, { archived: false })}
                onUnblock={(rId) => updateRoomPrefs(rId, { blocked: false })}
                appLockEnabled={appLockEnabled}
                onSetAppLock={handleSetAppLock}
                onChangePin={handleChangePin}
                onSignOut={handleSignOut}
              />
            )}

            {activeTab === 'profile' && (
              <div className="h-full w-full flex flex-col overflow-hidden ambient-canvas">
                <div className="flex items-center gap-2 px-3 pt-safe h-[52px] liquid-glass-bar border-b border-white/45 dark:border-white/10 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveTab('menu')}
                    aria-label="Back to menu"
                    className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-black/[0.05] dark:hover:bg-white/[0.08] cursor-pointer"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <span className="font-display text-[17px] font-bold">Edit Profile</span>
                </div>
                <div className="flex-1 min-h-0 overflow-hidden">
                  <ProfileView
                    user={currentUser}
                    darkMode={darkMode}
                    onToggleTheme={() => setDarkMode((d) => !d)}
                    onUpdateUser={persistUser}
                    onSignOut={handleSignOut}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Sleek Apple Liquid Glass 4-tab bottom bar (hidden while searching or inside active chat rooms) */}
          {!(activeTab === 'chats' && isSearchFocused) && (
            <nav
              aria-label="Inbox navigation"
              className="absolute bottom-0 left-0 right-0 z-20 liquid-glass-bar border-t pb-safe"
            >
              <div className="grid grid-cols-4 h-[52px] items-center">
                <button
                  type="button"
                  onClick={() => setActiveTab('chats')}
                  aria-label="Chats"
                  aria-current={activeTab === 'chats' ? 'page' : undefined}
                  className={`relative h-full flex flex-col items-center justify-center transition-colors cursor-pointer active:scale-95 ${
                    activeTab === 'chats'
                      ? 'text-neutral-950 dark:text-white'
                      : 'text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'
                  }`}
                >
                  <span className="relative flex items-center justify-center">
                    <MessageCircle
                      className="w-[22px] h-[22px]"
                      strokeWidth={activeTab === 'chats' ? 2.4 : 1.9}
                      fill={activeTab === 'chats' ? 'currentColor' : 'none'}
                    />
                    {totalUnread > 0 && (
                      <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#007AFF] text-white text-[9.5px] font-bold font-mono-tabular flex items-center justify-center ring-2 ring-white dark:ring-black">
                        {totalUnread > 99 ? '99+' : totalUnread}
                      </span>
                    )}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('discover')}
                  aria-label="Discover"
                  aria-current={activeTab === 'discover' ? 'page' : undefined}
                  className={`relative h-full flex flex-col items-center justify-center transition-colors cursor-pointer active:scale-95 ${
                    activeTab === 'discover'
                      ? 'text-neutral-950 dark:text-white'
                      : 'text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'
                  }`}
                >
                  <Compass
                    className="w-[22px] h-[22px]"
                    strokeWidth={activeTab === 'discover' ? 2.4 : 1.9}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('requests')}
                  aria-label="Requests"
                  aria-current={activeTab === 'requests' ? 'page' : undefined}
                  className={`relative h-full flex flex-col items-center justify-center transition-colors cursor-pointer active:scale-95 ${
                    activeTab === 'requests'
                      ? 'text-neutral-950 dark:text-white'
                      : 'text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'
                  }`}
                >
                  <span className="relative flex items-center justify-center">
                    <Bell
                      className="w-[22px] h-[22px]"
                      strokeWidth={activeTab === 'requests' ? 2.4 : 1.9}
                      fill={activeTab === 'requests' ? 'currentColor' : 'none'}
                    />
                    {requestsBadgeCount > 0 && (
                      <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#FF3B30] text-white text-[9.5px] font-bold font-mono-tabular flex items-center justify-center ring-2 ring-white dark:ring-black">
                        {requestsBadgeCount > 9 ? '9+' : requestsBadgeCount}
                      </span>
                    )}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('menu')}
                  aria-label="Menu"
                  aria-current={activeTab === 'menu' || activeTab === 'profile' ? 'page' : undefined}
                  className={`relative h-full flex flex-col items-center justify-center transition-colors cursor-pointer active:scale-95 ${
                    activeTab === 'menu' || activeTab === 'profile'
                      ? 'text-neutral-950 dark:text-white'
                      : 'text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'
                  }`}
                >
                  <Menu
                    className="w-[22px] h-[22px]"
                    strokeWidth={activeTab === 'menu' || activeTab === 'profile' ? 2.5 : 2}
                  />
                </button>
              </div>
            </nav>
          )}
        </div>

        {/* RIGHT STAGE (Active Chat Room / Empty Desktop State) */}
        <div
          className={`flex-1 h-full min-w-0 relative ${
            activePartner ? 'flex' : 'hidden md:flex'
          }`}
        >
          <AnimatePresence mode="wait">
            {activePartner && activeRoomId ? (
              <motion.div
                key={activePartner.userId}
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 18 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="w-full h-full"
              >
                <ChatRoom
                  currentUser={currentUser}
                  partner={activePartner}
                  allUsers={allUsers}
                  messages={activeMessages}
                  prefs={prefsMap[activeRoomId] || DEFAULT_PREFS}
                  liveMusic={liveMusicMap[activeRoomId] || null}
                  initialLiveCanvas={liveCanvasMap[activeRoomId] || null}
                  draft={draftsMap[activeRoomId] || ''}
                  isPartnerTyping={isPartnerTyping || Boolean(demoTypingMap[activeRoomId])}
                  darkMode={darkMode}
                  onBack={() => setActivePartnerId(null)}
                  onDraftChange={(text) => handleDraftChange(activeRoomId, text)}
                  onSendMessage={handleSendMessage}
                  onForwardMessage={handleForwardMessage}
                  onEditMessage={handleEditMessage}
                  onUnsendMessage={handleUnsendMessage}
                  onToggleReaction={handleToggleReaction}
                  onMarkViewOnceOpened={handleMarkViewOnceOpened}
                  onOpenGift={handleOpenGift}
                  onVotePoll={handleVotePoll}
                  onUpdateLiveMusic={handleUpdateLiveMusic}
                  onUpdatePrefs={(patch) => updateRoomPrefs(activeRoomId, patch)}
                  onClearChat={() => handleClearChat(activeRoomId)}
                  onStartAudioCall={handleStartAudioCall}
                />
              </motion.div>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center ambient-canvas text-center px-8">
                <div className="w-16 h-16 rounded-[22px] ig-gradient flex items-center justify-center text-white shadow-[0_12px_36px_rgba(139,92,246,0.32)] mb-5 border border-white/30">
                  <MessageCircle className="w-8 h-8" strokeWidth={2} />
                </div>
                <h2 className="font-display text-xl font-bold text-neutral-950 dark:text-white">
                  Your messages
                </h2>
                <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400 max-w-xs leading-relaxed">
                  Select a conversation from the left or discover someone by @username to start chatting.
                </p>
              </div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* WebRTC Noise-Suppressed Audio Call Overlay */}
      <AnimatePresence>
        {activeCall && (
          <AudioCallOverlay
            call={activeCall.call}
            currentUser={currentUser}
            role={activeCall.role}
            onEnd={(meta) => {
              const finishedCall = activeCall.call;
              setActiveCall(null);
              appendCallLog(finishedCall, meta.event, meta.duration);
            }}
          />
        )}
      </AnimatePresence>

      {/* Havyn Store Admin Control Overlays */}
      <ControlOverlays
        controls={controls}
        userId={currentUser.userId}
        deviceId={currentUser.deviceId}
        dismissedPopupIds={dismissedPopupIds}
        onDismissPopup={(id) => setDismissedPopupIds((prev) => [...prev, id])}
        dismissedUpdateVersion={dismissedUpdateVersion}
        onDismissUpdate={setDismissedUpdateVersion}
      />

      {/* Device App Lock Screen */}
      {appLocked && appLockPinHash && (
        <AppLockScreen
          pinHash={appLockPinHash}
          userName={currentUser.fullName}
          userAvatar={currentUser.avatar}
          onUnlock={() => setAppLocked(false)}
        />
      )}
    </div>
  );
}
