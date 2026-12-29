import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Bell, Compass, Menu, MessageCircle } from 'lucide-react';
import {
  CHAT_THEMES,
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
  patchCallRealtime,
  sendMessageRealtime,
  subscribeAllCallsForUser,
  subscribeControlsRealtime,
  subscribeIncomingCallsForUser,
  subscribeIncomingRequestsRealtime,
  subscribeRoomLiveState,
  subscribeRoomMessages,
} from './services/firebaseRealtime';
import {
  clearRoomNotifications,
  getAppIsForeground,
  initNotificationSystem,
  initOneSignalBridge,
  requestNotificationPermissions,
  sendBackgroundPushNotification,
  showIncomingCallNotification,
  showIncomingMessageNotification,
} from './services/notifications';
import { triggerLightHaptic } from './utils/haptics';
import { playReactionSound, playReceiveSound, playSendSound } from './utils/soundEngine';
import { getOrCreateDeviceId, getRoomId, isGroupId, sanitizeMediaUrl } from './utils/media';
import { getAllDrafts, saveRoomDraft } from './utils/musicPrefs';
import {
  loadCachedChats,
  loadCachedGroups,
  loadCachedUsers,
  saveCachedChats,
  saveCachedGroups,
  saveCachedUsers,
} from './utils/instantCache';
import { AuthScreen } from './components/AuthScreen';
import { InboxView } from './components/InboxView';
import { DiscoverView } from './components/DiscoverView';
import { RequestsView } from './components/RequestsView';
import { MenuView } from './components/MenuView';
import { ChatRoom } from './components/ChatRoom';
import { ProfileView } from './components/ProfileView';
import { AudioCallOverlay } from './components/AudioCallOverlay';
import {
  ControlOverlays,
  NoticeBanner,
  resolveNoticeBannerText,
} from './components/ControlOverlays';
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
      if (!parsed || typeof parsed !== 'object' || !parsed.userId) return null;
      return {
        ...parsed,
        id: parsed.id || parsed.havynId || parsed.userId,
        name: parsed.name || parsed.fullName,
        avatar: sanitizeMediaUrl(parsed.avatar),
        notePhoto: sanitizeMediaUrl(parsed.notePhoto),
      };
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
  const [allUsers, setAllUsers] = useState<ChatUser[]>(() => {
    const cached = loadCachedUsers();
    if (!cached || cached.length === 0) return BUILT_IN_CONTACTS;
    const seen = new Set(cached.map((u) => u.userId));
    return [...BUILT_IN_CONTACTS.filter((b) => !seen.has(b.userId)), ...cached];
  });
  const [groups, setGroups] = useState<ChatGroup[]>(() => loadCachedGroups() || []);
  const [chatsMap, setChatsMap] = useState<Record<string, Record<string, ChatMessage>>>(() => {
    try {
      const raw = safeGetItem(SESSION_KEY);
      if (raw) {
        const u = JSON.parse(raw) as ChatUser;
        if (u?.userId) {
          const seed = getSeedMessagesForUser(u.userId);
          const cached = loadCachedChats(u.userId);
          if (cached) {
            return { ...seed, ...cached };
          }
          return seed;
        }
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
  const sessionBootAtRef = useRef<number>(Date.now());
  const liveMusicWriteVersionRef = useRef<number>(0);
  const activeRoomIdRef = useRef<string | null>(null);
  const activePartnerIdRef = useRef<string | null>(null);
  const activeCallRef = useRef<{ call: CallSession; role: 'caller' | 'callee' } | null>(null);
  const prefsMapRef = useRef<Record<string, ChatMetaPreferences>>(prefsMap);
  const currentUserRef = useRef<ChatUser | null>(null);
  const allUsersRef = useRef<ChatUser[]>(allUsers);
  const chatsMapRef = useRef<Record<string, Record<string, ChatMessage>>>(chatsMap);

  useEffect(() => {
    activePartnerIdRef.current = activePartnerId;
  }, [activePartnerId]);

  useEffect(() => {
    activeCallRef.current = activeCall;
  }, [activeCall]);

  useEffect(() => {
    prefsMapRef.current = prefsMap;
  }, [prefsMap]);

  useEffect(() => {
    allUsersRef.current = allUsers;
  }, [allUsers]);

  useEffect(() => {
    chatsMapRef.current = chatsMap;
  }, [chatsMap]);

  // Sync Tailwind .dark class and data-accent preset
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    root.setAttribute('data-accent', accentPreset);
    safeSetItem(THEME_KEY, darkMode ? 'dark' : 'light');
    safeSetItem(ACCENT_KEY, accentPreset);
    const meta = document.getElementById('theme-color-meta');
    if (meta) meta.setAttribute('content', darkMode ? '#000000' : '#FFFFFF');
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

  // Debounced silent persistence of profiles, groups, and recent chats for 0ms startup
  useEffect(() => {
    const t = window.setTimeout(() => {
      saveCachedUsers(allUsers);
    }, 450);
    return () => window.clearTimeout(t);
  }, [allUsers]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      saveCachedGroups(groups);
    }, 450);
    return () => window.clearTimeout(t);
  }, [groups]);

  useEffect(() => {
    const uid = currentUser?.userId;
    if (!uid) return;
    const t = window.setTimeout(() => {
      saveCachedChats(uid, chatsMap);
    }, 450);
    return () => window.clearTimeout(t);
  }, [chatsMap, currentUser?.userId]);

  const persistUser = useCallback((u: ChatUser | null) => {
    if (u) {
      const sanitized: ChatUser = {
        ...u,
        id: u.id || u.havynId || u.userId,
        name: u.name || u.fullName,
        avatar: sanitizeMediaUrl(u.avatar),
        notePhoto: sanitizeMediaUrl(u.notePhoto),
      };
      setCurrentUser(sanitized);
      safeSetItem(SESSION_KEY, JSON.stringify(sanitized));
    } else {
      setCurrentUser(null);
      safeRemoveItem(SESSION_KEY);
    }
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

  const groupAsUsersRef = useRef<ChatUser[]>(groupAsUsers);
  useEffect(() => {
    groupAsUsersRef.current = groupAsUsers;
  }, [groupAsUsers]);

  useEffect(() => {
    activeRoomIdRef.current = activeRoomId;
  }, [activeRoomId]);

  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  const effectiveDarkStatusBar = useMemo(() => {
    if (darkMode || activeCall) return true;
    if (activePartner && activeRoomId) {
      const roomPref = prefsMap[activeRoomId];
      if (roomPref?.vanishMode || roomPref?.wallpaperUrl) return true;
      const themeMeta = CHAT_THEMES.find((t) => t.id === (roomPref?.theme || 'apple-classic'));
      if (themeMeta?.isDark) return true;
    }
    return false;
  }, [darkMode, activeCall, activePartner, activeRoomId, prefsMap]);

  useEffect(() => {
    try {
      if (
        typeof Capacitor !== 'undefined' &&
        typeof Capacitor.isNativePlatform === 'function' &&
        Capacitor.isNativePlatform() &&
        typeof Capacitor.isPluginAvailable === 'function' &&
        Capacitor.isPluginAvailable('StatusBar')
      ) {
        StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {});
        StatusBar.setStyle({ style: effectiveDarkStatusBar ? Style.Dark : Style.Light }).catch(() => {});
      }
    } catch {
      // ignore StatusBar plugin errors on unsupported devices/web
    }
  }, [effectiveDarkStatusBar]);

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
      const nextMap: Record<string, ChatMetaPreferences> = {
        ...prefsMapRef.current,
        [roomId]: { ...(prefsMapRef.current[roomId] || DEFAULT_PREFS), ...patch },
      };
      prefsMapRef.current = nextMap;
      safeSetItem(PREFS_KEY, JSON.stringify(nextMap));
      setPrefsMap(nextMap);

      // Sync to Firebase asynchronously in the background so theme/UI updates in 0ms
      window.setTimeout(() => {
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
          if ('doubleTapEmoji' in patch && patch.doubleTapEmoji !== undefined) {
            sharedPatch.doubleTapEmoji = patch.doubleTapEmoji;
          }
          if ('pinnedMessageId' in patch) {
            sharedPatch.pinnedMessageId = patch.pinnedMessageId ?? null;
          }

          if (Object.keys(sharedPatch).length > 0) {
            if (currentUser?.userId) sharedPatch.updatedBy = currentUser.userId;
            rtdb.patchRoomSettings(roomId, sharedPatch).catch(() => {});
          }
        }
      }, 0);
    },
    [currentUser]
  );

  // Mark messages seen & dismiss thread notifications when viewing an active room
  useEffect(() => {
    if (!currentUser || !activeRoomId) return;
    void clearRoomNotifications(activeRoomId);
    if (!activeMessages.length) return;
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

  // Deferred notification channel, inline-reply action & permission init (safe boot)
  useEffect(() => {
    if (!currentUser?.userId) return;
    let cancelled = false;
    const bootTimer = window.setTimeout(() => {
      if (cancelled) return;
      void initNotificationSystem({
        getActiveRoomId: () => activeRoomIdRef.current,
        onOpenChat: (roomId, senderId) => {
          if (cancelled) return;
          if (senderId) {
            setActivePartnerId(senderId);
            setActiveTab('chats');
          } else if (roomId && currentUserRef.current) {
            const partnerId = isGroupId(roomId)
              ? roomId
              : roomId.split('__').find((p) => p !== currentUserRef.current?.userId) || '';
            if (partnerId) {
              setActivePartnerId(partnerId);
              setActiveTab('chats');
            }
          }
        },
        onInlineReply: async (roomId, _senderId, replyText) => {
          const me = currentUserRef.current;
          const clean = replyText.trim();
          if (!me || !roomId || !clean) return;
          const now = Date.now();
          const msg: ChatMessage = {
            id: `msg_${now}_${Math.random().toString(36).slice(2, 8)}`,
            roomId,
            senderId: me.userId,
            senderName: me.fullName || me.name || me.username,
            type: 'text',
            text: clean,
            timestamp: now,
            status: 'sent',
            seenBy: { [me.userId]: now },
          };
          const sentWs = await sendMessageRealtime(roomId, msg);
          if (!sentWs) {
            await rtdb.sendMessage(roomId, msg);
          }
          const existingRoomMsgs = chatsMapRef.current[roomId] || {};
          const unseenToMark = Object.values(existingRoomMsgs).filter(
            (m) => m.senderId !== me.userId && !m.unsent && !m.seenBy?.[me.userId]
          );
          for (const unseen of unseenToMark.slice(-8)) {
            rtdb
              .patchMessage(roomId, unseen.id, {
                seenBy: { ...(unseen.seenBy || {}), [me.userId]: now },
              })
              .catch(() => {});
          }
          setChatsMap((prev) => ({
            ...prev,
            [roomId]: { ...(prev[roomId] || {}), [msg.id]: msg },
          }));
          updateRoomPrefs(roomId, { lastReadAt: now, manualUnread: false });
          void clearRoomNotifications(roomId);
          if (_senderId && _senderId !== me.userId && !isBuiltInContact(_senderId)) {
            void sendBackgroundPushNotification({
              targetUserId: _senderId,
              senderName: me.fullName || me.name || me.username,
              senderAvatar: me.avatar || '',
              messageText: clean,
              chatId: roomId,
              type: 'message',
              senderId: me.userId,
            });
          }
        },
        onMarkRead: (roomId) => {
          if (!roomId) return;
          const now = Date.now();
          updateRoomPrefs(roomId, { lastReadAt: now, manualUnread: false });
          void clearRoomNotifications(roomId);
          const me = currentUserRef.current;
          if (me) {
            const roomMsgs = chatsMapRef.current[roomId] || {};
            const unseen = Object.values(roomMsgs).filter(
              (m) => m.senderId !== me.userId && !m.unsent && !m.seenBy?.[me.userId]
            );
            for (const m of unseen.slice(-8)) {
              rtdb
                .patchMessage(roomId, m.id, {
                  seenBy: { ...(m.seenBy || {}), [me.userId]: now },
                })
                .catch(() => {});
            }
          }
        },
        onDeclineCall: async (roomId, callId) => {
          const myId = currentUserRef.current?.userId;
          if (roomId) {
            const ok = await patchCallRealtime(
              roomId,
              { status: 'declined', endedAt: Date.now() },
              myId
            );
            if (!ok) {
              await rtdb.patchCall(roomId, { status: 'declined', endedAt: Date.now() }).catch(() => {});
            }
          }
          setActiveCall((prev) =>
            prev && (!callId || prev.call.callId === callId) ? null : prev
          );
        },
        onFcmToken: async (token, oneSignalId) => {
          const me = currentUserRef.current;
          if (!me || (!token && !oneSignalId)) return;
          const uid = me.id || me.userId;
          await rtdb.savePushTokens(uid, {
            pushToken: token || undefined,
            oneSignalId,
          });
          persistUser({
            ...me,
            ...(token ? { pushToken: token } : {}),
            ...(oneSignalId ? { oneSignalId } : {}),
          });
        },
      }).then(() => {
        if (!cancelled) {
          initOneSignalBridge(currentUser.userId);
          void requestNotificationPermissions();
        }
      });
    }, 3000);

    return () => {
      cancelled = true;
      window.clearTimeout(bootTimer);
    };
  }, [currentUser?.userId, updateRoomPrefs, persistUser]);

  // Initialize OneSignal immediately on app launch (even before login)
  useEffect(() => {
    initOneSignalBridge(currentUser?.userId);
  }, [currentUser?.userId]);

  // Instant WebSocket listener for Havyn Store controls (/controls/havyn-chat) — works pre- and post-login
  useEffect(() => {
    rtdb.getControls().then((ctrl) => {
      if (ctrl && typeof ctrl === 'object') setControls(ctrl);
    }).catch(() => {});
    const unsub = subscribeControlsRealtime((ctrl) => {
      if (ctrl && typeof ctrl === 'object') setControls(ctrl);
    });
    return () => unsub();
  }, []);

  // Instant WebSocket listener for incoming friend requests
  useEffect(() => {
    if (!currentUser?.userId) return;
    return subscribeIncomingRequestsRealtime(currentUser.userId, setRequests);
  }, [currentUser?.userId]);

  // Instant WebSocket listeners for incoming audio calls (/calls/{userId} + /calls fallback)
  useEffect(() => {
    if (!currentUser?.userId) return;
    const myUserId = currentUser.userId;

    const handleIncomingCall = (incoming: CallSession | null) => {
      if (
        !incoming ||
        incoming.calleeId !== myUserId ||
        incoming.status !== 'ringing' ||
        (incoming.startedAt && Date.now() - incoming.startedAt >= 45_000)
      ) {
        return;
      }
      if (prefsMapRef.current[incoming.roomId]?.blocked) {
        void patchCallRealtime(
          incoming.roomId,
          { status: 'declined', endedAt: Date.now() },
          myUserId
        ).then((ok) => {
          if (!ok) {
            return rtdb.patchCall(incoming.roomId, { status: 'declined', endedAt: Date.now() }).catch(() => {});
          }
        });
        return;
      }
      if (activeCallRef.current?.call.callId === incoming.callId) return;
      setActiveCall((prev) => prev || { call: incoming, role: 'callee' });
      if (!notifiedCallIdsRef.current.has(incoming.callId)) {
        notifiedCallIdsRef.current.add(incoming.callId);
        if (!getAppIsForeground() || incoming.callerId !== activePartnerIdRef.current) {
          showIncomingCallNotification({
            callId: incoming.callId,
            roomId: incoming.roomId,
            callerName: incoming.callerName,
            callerId: incoming.callerId,
            callerAvatar: incoming.callerAvatar,
            onOpen: () => {
              setActiveTab('chats');
              setActivePartnerId(incoming.callerId);
              setActiveCall({ call: incoming, role: 'callee' });
            },
          });
        }
      }
    };

    const unsubUserCall = subscribeIncomingCallsForUser(myUserId, handleIncomingCall);
    const unsubAllCalls = subscribeAllCallsForUser(myUserId, handleIncomingCall);

    return () => {
      unsubUserCall();
      unsubAllCalls();
    };
  }, [currentUser?.userId]);

  // Stable key list of non-demo rooms to subscribe with direct onChildAdded (limitToLast(50))
  const realtimeRoomIds = useMemo(() => {
    if (!currentUser?.userId) return [] as string[];
    const ids = new Set<string>();
    for (const g of groupAsUsers) {
      if (g?.userId) ids.add(g.userId);
    }
    for (const u of allUsers) {
      if (!u?.userId || u.userId === currentUser.userId || isBuiltInContact(u.userId)) continue;
      ids.add(getRoomId(currentUser.userId, u.userId));
    }
    if (activeRoomId && !BUILT_IN_CONTACTS.some((b) => activeRoomId.includes(b.userId))) {
      ids.add(activeRoomId);
    }
    return Array.from(ids).sort();
  }, [currentUser?.userId, groupAsUsers, allUsers, activeRoomId]);

  const realtimeRoomsKey = realtimeRoomIds.join('|');

  // Zero-latency direct WebSocket onChildAdded (limitToLast(50)) + onChildChanged message listeners
  useEffect(() => {
    if (!currentUser?.userId || !realtimeRoomsKey) return;
    const myUserId = currentUser.userId;
    const rooms = realtimeRoomsKey.split('|').filter(Boolean);
    const unsubs: Array<() => void> = [];

    for (const roomId of rooms) {
      const unsub = subscribeRoomMessages(roomId, {
        onMessage: (m, isUpdate) => {
          if (
            !isUpdate &&
            m.senderId !== myUserId &&
            !isGroupId(roomId) &&
            prefsMapRef.current[roomId]?.blocked
          ) {
            return;
          }
          setChatsMap((prev) => {
            const roomMsgs = prev[roomId] || {};
            const existing = roomMsgs[m.id];
            if (
              existing &&
              existing.status === m.status &&
              existing.text === m.text &&
              existing.unsent === m.unsent &&
              existing.editedAt === m.editedAt &&
              existing.viewOnceOpened === m.viewOnceOpened &&
              existing.giftOpened === m.giftOpened &&
              JSON.stringify(existing.reactions || null) === JSON.stringify(m.reactions || null) &&
              JSON.stringify(existing.seenBy || null) === JSON.stringify(m.seenBy || null) &&
              JSON.stringify(existing.poll || null) === JSON.stringify(m.poll || null)
            ) {
              return prev;
            }
            return {
              ...prev,
              [roomId]: {
                ...roomMsgs,
                [m.id]: m,
              },
            };
          });

          // Trigger instant sound / notification only for new live incoming messages after boot
          if (
            !isUpdate &&
            m.senderId !== myUserId &&
            !m.unsent &&
            m.timestamp >= sessionBootAtRef.current - 2000 &&
            !notifiedMsgIdsRef.current.has(m.id)
          ) {
            const pref = prefsMapRef.current[roomId] || DEFAULT_PREFS;
            if (pref.muted || pref.blocked) return;
            notifiedMsgIdsRef.current.add(m.id);
            const isOpenRoom = activeRoomIdRef.current === roomId;
            if (!getAppIsForeground() || !isOpenRoom) {
              const senderUser = allUsersRef.current.find((u) => u.userId === m.senderId);
              const groupObj = isGroupId(roomId)
                ? groupAsUsersRef.current.find((g) => g.userId === roomId)
                : null;
              showIncomingMessageNotification({
                id: Math.floor(m.timestamp / 100),
                senderName: m.senderName || senderUser?.fullName || 'Havyn Chat',
                senderAvatar: senderUser?.avatar || groupObj?.avatar || '',
                threadTitle: groupObj ? groupObj.fullName : m.senderName || senderUser?.fullName || 'Havyn Chat',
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
                  setActivePartnerId(isGroupId(roomId) ? roomId : m.senderId);
                },
              });
            } else {
              playReceiveSound();
            }
          }
        },
      });
      unsubs.push(unsub);
    }

    return () => {
      for (const u of unsubs) u();
    };
  }, [currentUser?.userId, realtimeRoomsKey]);

  // Lightweight directory, presence, groups & blocked metadata sync (zero message/call polling)
  useEffect(() => {
    if (!currentUser) return;
    let stopped = false;

    const syncDirectoryAndPresence = async () => {
      try {
        const [users, liveUsers, remoteGroups, remoteBlocked] = await Promise.all([
          rtdb.getAllUsers().catch(() => null),
          rtdb.getLiveUsers().catch(() => null),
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
              const safeUser: ChatUser = {
                ...u,
                avatar: sanitizeMediaUrl(u.avatar),
                notePhoto: sanitizeMediaUrl(u.notePhoto),
              };
              const live = liveUsers?.[u.userId];
              if (live?.timestamp && Date.now() - live.timestamp < 90_000) {
                return {
                  ...safeUser,
                  isOnline: true,
                  lastSeen: Math.max(safeUser.lastSeen || 0, live.timestamp),
                };
              }
              return safeUser;
            });
          const seenIds = new Set(merged.map((u) => u.userId));
          setAllUsers([
            ...BUILT_IN_CONTACTS.filter((b) => !seenIds.has(b.userId)),
            ...merged,
          ]);

          const refreshedSelf = merged.find((u) => u.userId === currentUser.userId);
          if (
            refreshedSelf &&
            JSON.stringify(refreshedSelf.friends) !== JSON.stringify(currentUser.friends)
          ) {
            persistUser({ ...currentUser, friends: refreshedSelf.friends || {} });
          }
        }
      } catch {
        // Keep app responsive during offline/transient hiccups
      }
    };

    let interval = 0;
    const initialSyncTimer = window.setTimeout(() => {
      if (stopped) return;
      void syncDirectoryAndPresence();
      interval = window.setInterval(syncDirectoryAndPresence, 15_000);
    }, 3000);
    return () => {
      stopped = true;
      window.clearTimeout(initialSyncTimer);
      if (interval) window.clearInterval(interval);
    };
  }, [currentUser?.userId, persistUser]);

  // Direct WebSocket listeners for typing indicator, Live Music, Live Sketch canvas & mutual Room Settings
  useEffect(() => {
    if (!currentUser || !activeRoomId || !activePartner) {
      setIsPartnerTyping(false);
      return;
    }
    const isDemo = isBuiltInContact(activePartner.userId);
    if (isDemo) {
      setIsPartnerTyping(false);
      return;
    }

    const unsub = subscribeRoomLiveState(activeRoomId, {
      onTyping: (safeTyping) => {
        if (activePartner.isGroup) {
          const anyoneTyping = Object.entries(safeTyping).some(
            ([uid, st]) =>
              uid !== currentUser.userId && st?.isTyping && Date.now() - (st.timestamp || 0) < 5000
          );
          setIsPartnerTyping(anyoneTyping);
        } else {
          const t = safeTyping[activePartner.userId];
          setIsPartnerTyping(Boolean(t?.isTyping && Date.now() - (t.timestamp || 0) < 5000));
        }
      },
      onLiveMusic: (liveMusic) => {
        const versionAtStart = liveMusicWriteVersionRef.current;
        if (versionAtStart !== liveMusicWriteVersionRef.current) return;
        setLiveMusicMap((prev) => {
          const cur = prev[activeRoomId];
          if (JSON.stringify(cur || null) === JSON.stringify(liveMusic || null)) return prev;
          return { ...prev, [activeRoomId]: liveMusic };
        });
      },
      onLiveCanvas: (liveCanvas) => {
        setLiveCanvasMap((prev) => {
          const cur = prev[activeRoomId];
          if (JSON.stringify(cur || null) === JSON.stringify(liveCanvas || null)) return prev;
          return { ...prev, [activeRoomId]: liveCanvas };
        });
      },
      onSettings: (roomSettings) => {
        if (!roomSettings) return;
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
            doubleTapEmoji:
              roomSettings.doubleTapEmoji !== undefined
                ? roomSettings.doubleTapEmoji
                : current.doubleTapEmoji,
            pinnedMessageId:
              'pinnedMessageId' in roomSettings
                ? roomSettings.pinnedMessageId ?? null
                : current.pinnedMessageId,
          };
          if (JSON.stringify(current) === JSON.stringify(next)) return prev;
          return { ...prev, [activeRoomId]: next };
        });
      },
    });

    return () => unsub();
  }, [currentUser?.userId, activeRoomId, activePartner?.userId, activePartner?.isGroup]);

  // Sync active user to Havyn Store Admin Panel registry (deferred 3000ms after login, then every 15s)
  useEffect(() => {
    if (!currentUser) return;
    let stopped = false;
    const syncRegistry = () => {
      if (stopped) return;
      rtdb.saveAdminRegistryUser(currentUser, 'online').catch(() => {});
    };
    let interval = 0;
    const startTimer = window.setTimeout(() => {
      if (stopped) return;
      syncRegistry();
      interval = window.setInterval(syncRegistry, 15_000);
    }, 3000);
    return () => {
      stopped = true;
      window.clearTimeout(startTimer);
      if (interval) window.clearInterval(interval);
    };
  }, [currentUser]);

  const handleAuthenticated = async (user: ChatUser) => {
    persistUser(user);
    setChatsMap((prev) => ({ ...getSeedMessagesForUser(user.userId), ...prev }));
    window.setTimeout(() => {
      rtdb.saveAdminRegistryUser(user, 'online').catch(() => {});
      rtdb
        .heartbeatLiveUser({
          userId: user.userId,
          deviceId: user.deviceId,
          fullName: user.fullName,
          status: 'online',
        })
        .catch(() => {});
    }, 3000);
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
    sessionBootAtRef.current = Date.now();
    notifiedMsgIdsRef.current.clear();
    notifiedCallIdsRef.current.clear();
    persistUser(null);
  };

  const handleSendMessage = async (
    payload: Omit<ChatMessage, 'id' | 'roomId' | 'senderId' | 'senderName' | 'timestamp' | 'status'>
  ) => {
    if (!currentUser || !activeRoomId || prefsMap[activeRoomId]?.blocked) return;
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
      const sentWs = await sendMessageRealtime(activeRoomId, msg);
      if (!sentWs) {
        await rtdb.sendMessage(activeRoomId, msg);
      }
      setChatsMap((prev) => ({
        ...prev,
        [activeRoomId]: {
          ...(prev[activeRoomId] || {}),
          [msg.id]: { ...msg, status: 'sent' },
        },
      }));
      triggerLightHaptic();

      // Dispatch true background / killed-app push notification (gracefully falls back if OneSignal unset)
      const pushPreview =
        msg.type === 'text'
          ? msg.text
          : msg.type === 'image'
            ? 'Sent a photo'
            : msg.type === 'doodle'
              ? 'Sent a doodle'
              : msg.type === 'audio'
                ? 'Sent a voice note'
                : msg.type === 'file'
                  ? `Sent a file: ${msg.fileData?.name || msg.text || 'Document'}`
                  : msg.type === 'poll'
                    ? `Poll: ${msg.poll?.question || 'Tap to vote'}`
                    : msg.type === 'location'
                      ? 'Shared a location'
                      : 'Sent a message';
      if (activePartner?.isGroup && Array.isArray(activePartner.memberIds)) {
        for (const memberId of activePartner.memberIds) {
          if (memberId && memberId !== currentUser.userId && !isBuiltInContact(memberId)) {
            void sendBackgroundPushNotification({
              targetUserId: memberId,
              senderName: `${currentUser.fullName} · ${activePartner.fullName}`,
              senderAvatar: currentUser.avatar || '',
              threadTitle: activePartner.fullName,
              messageText: pushPreview,
              chatId: activeRoomId,
              type: 'message',
              senderId: currentUser.userId,
            });
          }
        }
      } else if (activePartner && !isBuiltInContact(activePartner.userId)) {
        void sendBackgroundPushNotification({
          targetUserId: activePartner.userId,
          senderName: currentUser.fullName,
          senderAvatar: currentUser.avatar || '',
          messageText: pushPreview,
          chatId: activeRoomId,
          type: 'message',
          senderId: currentUser.userId,
        });
      }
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
    if (prefsMap[targetRoomId]?.blocked) return;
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
      if (prefsMap[roomId]?.blocked) continue;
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
    if (prefsMap[roomId]?.blocked) return;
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

    const sentWs = await sendMessageRealtime(roomId, msg);
    if (!sentWs) {
      await rtdb.sendMessage(roomId, msg).catch(() => {});
    }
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

  const handleStartAudioCall = async () => {
    if (!currentUser || !activePartner || !activeRoomId || prefsMap[activeRoomId]?.blocked) return;
    if (!activePartner.isGroup && !isBuiltInContact(activePartner.userId)) {
      const partnerBlocked = await rtdb
        .getUserBlocked(activePartner.userId)
        .catch(() => ({} as Record<string, boolean>));
      if (partnerBlocked[currentUser.userId]) return;
    }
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
    triggerLightHaptic();
    if (!activePartner.isGroup && !isBuiltInContact(activePartner.userId)) {
      void sendBackgroundPushNotification({
        targetUserId: activePartner.userId,
        senderName: currentUser.fullName,
        senderAvatar: currentUser.avatar || '',
        messageText: 'Incoming Havyn Audio Call...',
        chatId: activeRoomId,
        type: 'call',
        senderId: currentUser.userId,
        callId: call.callId,
      });
    }
  };

  const hasNoticeBanner = Boolean(resolveNoticeBannerText(controls));

  if (!currentUser) {
    return (
      <div
        className={`h-full w-full flex flex-col ${hasNoticeBanner ? 'notice-banner-offset' : ''}`}
      >
        <NoticeBanner controls={controls} />
        <div className="flex-1 overflow-hidden">
          <AuthScreen
            darkMode={darkMode}
            onToggleTheme={() => setDarkMode((d) => !d)}
            onAuthenticated={handleAuthenticated}
          />
        </div>
        <ControlOverlays
          controls={controls}
          currentUser={null}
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
    <div
      className={`h-full w-full flex flex-col ambient-canvas text-neutral-950 dark:text-white overflow-hidden ${
        hasNoticeBanner ? 'notice-banner-offset' : ''
      }`}
    >
      <NoticeBanner controls={controls} />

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
                <div className="flex items-center gap-2 px-3 pt-[max(env(safe-area-inset-top),28px)] min-h-[76px] pb-2 liquid-glass-bar border-b border-white/45 dark:border-white/10 shrink-0">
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

          {/* Floating Apple Liquid Glass Bottom Navigation Dock */}
          {!(activeTab === 'chats' && isSearchFocused) && (
            <div className="pointer-events-none absolute bottom-0 left-0 right-0 z-20 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex justify-center">
              <nav
                aria-label="Inbox navigation"
                className="pointer-events-auto w-full max-w-[360px] h-[62px] rounded-full glass-dock p-1.5 grid grid-cols-4 items-center gap-1"
              >
                {[
                  {
                    id: 'chats' as const,
                    label: 'Chats',
                    icon: MessageCircle,
                    badge: totalUnread,
                    badgeColor: 'bg-[#2563EB]',
                    active: activeTab === 'chats',
                    filled: activeTab === 'chats',
                  },
                  {
                    id: 'discover' as const,
                    label: 'Discover',
                    icon: Compass,
                    badge: 0,
                    badgeColor: '',
                    active: activeTab === 'discover',
                    filled: false,
                  },
                  {
                    id: 'requests' as const,
                    label: 'Alerts',
                    icon: Bell,
                    badge: requestsBadgeCount,
                    badgeColor: 'bg-[#FF3B30]',
                    active: activeTab === 'requests',
                    filled: activeTab === 'requests',
                  },
                  {
                    id: 'menu' as const,
                    label: 'Menu',
                    icon: Menu,
                    badge: 0,
                    badgeColor: '',
                    active: activeTab === 'menu' || activeTab === 'profile',
                    filled: false,
                  },
                ].map((tabItem) => {
                  const Icon = tabItem.icon;
                  return (
                    <button
                      key={tabItem.id}
                      type="button"
                      onClick={() => {
                        triggerLightHaptic();
                        setActiveTab(tabItem.id);
                      }}
                      aria-label={tabItem.label}
                      aria-current={tabItem.active ? 'page' : undefined}
                      className={`relative h-full rounded-full flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer active:scale-[0.94] ${
                        tabItem.active
                          ? 'bg-white/90 dark:bg-white/[0.16] text-[#2563EB] dark:text-[#FFFFFF] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_10px_rgba(15,23,42,0.1)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_4px_14px_rgba(0,0,0,0.45)]'
                          : 'text-[#5E6675] dark:text-[#9AA3B8] hover:text-[#0D1017] dark:hover:text-[#F5F7FF]'
                      }`}
                    >
                      <span className="relative flex items-center justify-center">
                        <Icon
                          className="w-[19px] h-[19px]"
                          strokeWidth={tabItem.active ? 2.1 : 1.75}
                          fill={tabItem.filled ? 'currentColor' : 'none'}
                        />
                        {tabItem.badge > 0 && (
                          <span
                            className={`absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full ${tabItem.badgeColor} text-white text-[9px] font-bold font-mono-tabular flex items-center justify-center ring-2 ring-white/90 dark:ring-[#12141E]`}
                          >
                            {tabItem.badge > 99 ? '99+' : tabItem.badge}
                          </span>
                        )}
                      </span>
                      <span className="text-[10px] font-semibold leading-none tracking-[-0.01em] whitespace-nowrap">
                        {tabItem.label}
                      </span>
                    </button>
                  );
                })}
              </nav>
            </div>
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
              <div className="w-full h-full flex flex-col items-center justify-center bg-[#FFFFFF] dark:bg-[#000000] text-center px-8">
                <div className="w-16 h-16 rounded-[20px] bg-gradient-to-br from-[#0095F6] to-[#007AFF] dark:from-[#3797F0] dark:to-[#5B51D8] flex items-center justify-center text-white mb-5">
                  <MessageCircle className="w-8 h-8" strokeWidth={1.75} />
                </div>
                <h2 className="font-display text-xl font-bold tracking-[-0.015em] text-[#0F0F0F] dark:text-[#F5F5F7]">
                  Your messages
                </h2>
                <p className="mt-2 text-sm text-[#737373] dark:text-[#8E8E93] max-w-xs leading-relaxed">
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
        currentUser={currentUser}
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
