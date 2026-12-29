import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { PushNotifications } from '@capacitor/push-notifications';
import { rtdb } from './firebaseRtdb';
import { playReceiveSound } from '../utils/soundEngine';

export const CHAT_MESSAGE_CATEGORY = 'CHAT_REPLY_CATEGORY';
export const CHAT_REPLY_ACTION_ID = 'REPLY_ACTION';
export const CHAT_MARK_READ_ACTION_ID = 'MARK_READ_ACTION';
export const INCOMING_CALL_ACTION_TYPE = 'INCOMING_CALL';
export const CALL_ANSWER_ACTION_ID = 'ANSWER_CALL';
export const CALL_DECLINE_ACTION_ID = 'DECLINE_CALL';

// Exact high-priority Android notification channels
export const URGENT_CHAT_CHANNEL_ID = 'havyn_urgent_chat';
export const INCOMING_CALL_CHANNEL_ID = 'havyn_incoming_call';

// Public OneSignal App ID (default fallback so push initializes out of the box)
export const DEFAULT_ONESIGNAL_APP_ID = '0f9629a3-5642-4b40-ac69-e2aadac6f560';

export function getOneSignalAppId(): string {
  return String(import.meta.env.VITE_ONESIGNAL_APP_ID || DEFAULT_ONESIGNAL_APP_ID).trim();
}

const BACKGROUND_RELIABILITY_KEY = 'havyn_bg_reliability_ack';
let oneSignalInitDone = false;

let initialized = false;
let nativeSetupDone = false;
let isAppActive = true;
let pushRegistered = false;
let latestFcmToken: string | null = null;
let latestOneSignalId: string | null = null;
let currentHandlers: NotificationHandlers | null = null;

function isNativePlatformSafe(): boolean {
  try {
    return (
      typeof Capacitor !== 'undefined' &&
      typeof Capacitor.isNativePlatform === 'function' &&
      Capacitor.isNativePlatform()
    );
  } catch {
    return false;
  }
}

function isPluginAvailableSafe(pluginName: string): boolean {
  try {
    return (
      typeof Capacitor !== 'undefined' &&
      typeof Capacitor.isPluginAvailable === 'function' &&
      Capacitor.isPluginAvailable(pluginName)
    );
  } catch {
    return false;
  }
}

export interface NotificationHandlers {
  onInlineReply: (roomId: string, senderId: string, replyText: string) => Promise<void> | void;
  onMarkRead?: (roomId: string, senderId: string) => Promise<void> | void;
  onOpenChat: (roomId: string, senderId: string) => void;
  onOpenCall?: (roomId: string, callId: string) => void;
  onDeclineCall?: (roomId: string, callId: string) => Promise<void> | void;
  onAppStateChange?: (active: boolean) => void;
  onFcmToken?: (token: string, oneSignalId?: string) => Promise<void> | void;
  getActiveRoomId?: () => string | null;
}

export interface BackgroundPushPayload {
  targetUserId: string;
  senderName: string;
  messageText: string;
  chatId: string;
  type: 'message' | 'call';
  senderId?: string;
  senderAvatar?: string;
  threadTitle?: string;
  callId?: string;
}

interface ThreadNotificationEntry {
  id: number;
  senderName: string;
  text: string;
  timestamp: number;
}

const roomThreadMap = new Map<string, ThreadNotificationEntry[]>();
const circularAvatarCache = new Map<string, string>();

function isRemoteImageUrl(url?: string): boolean {
  return Boolean(url && /^https?:\/\//i.test(url.trim()));
}

function getRoomThreadGroup(roomId: string): string {
  return `havyn_chat_${roomId}`;
}

function getRoomSummaryNotificationId(roomId: string): number {
  let hash = 0;
  for (let i = 0; i < roomId.length; i++) {
    hash = (hash * 31 + roomId.charCodeAt(i)) | 0;
  }
  return (Math.abs(hash) % 1000000000) + 1000000000;
}

async function buildCircularAvatarIcon(src?: string): Promise<string | undefined> {
  const clean = (src || '').trim();
  if (!clean) return undefined;
  const cached = circularAvatarCache.get(clean);
  if (cached) return cached;
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return isRemoteImageUrl(clean) || clean.startsWith('data:image/') ? clean : undefined;
  }

  return new Promise((resolve) => {
    const img = new Image();
    if (isRemoteImageUrl(clean)) {
      img.crossOrigin = 'anonymous';
    }
    const timer = window.setTimeout(() => {
      resolve(isRemoteImageUrl(clean) || clean.startsWith('data:image/') ? clean : undefined);
    }, 1200);

    img.onload = () => {
      window.clearTimeout(timer);
      try {
        const size = 96;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(clean);
          return;
        }
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();

        const minSide = Math.min(img.width || size, img.height || size);
        const sx = Math.max(0, ((img.width || size) - minSide) / 2);
        const sy = Math.max(0, ((img.height || size) - minSide) / 2);
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

        const out = canvas.toDataURL('image/png');
        if (circularAvatarCache.size > 40) {
          const firstKey = circularAvatarCache.keys().next().value;
          if (firstKey) circularAvatarCache.delete(firstKey);
        }
        circularAvatarCache.set(clean, out);
        resolve(out);
      } catch {
        resolve(clean);
      }
    };

    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(isRemoteImageUrl(clean) ? clean : undefined);
    };

    img.src = clean;
  });
}

export function getAppIsForeground(): boolean {
  return isAppActive && (typeof document === 'undefined' || !document.hidden);
}

export function getCachedPushTokens(): { pushToken: string | null; oneSignalId: string | null } {
  return { pushToken: latestFcmToken, oneSignalId: latestOneSignalId };
}

async function dismissNotificationById(notificationId?: number): Promise<void> {
  if (!notificationId || !isNativePlatformSafe() || !isPluginAvailableSafe('LocalNotifications')) {
    return;
  }
  const normalized = Math.abs(notificationId) % 2147483000;
  try {
    await LocalNotifications.cancel({
      notifications: [{ id: normalized }],
    });
    await LocalNotifications.removeDeliveredNotificationsById({ ids: [normalized] });
  } catch {
    // ignore cancel errors
  }
}

export async function clearRoomNotifications(roomId: string): Promise<void> {
  if (!roomId) return;
  const entries = roomThreadMap.get(roomId) || [];
  roomThreadMap.delete(roomId);
  if (!isNativePlatformSafe() || !isPluginAvailableSafe('LocalNotifications')) {
    return;
  }
  const summaryId = getRoomSummaryNotificationId(roomId);
  const ids = Array.from(new Set([...entries.map((e) => e.id), summaryId]));
  try {
    await LocalNotifications.cancel({
      notifications: ids.map((id) => ({ id })),
    });
  } catch {
    // ignore cancel errors
  }
  try {
    const delivered = await LocalNotifications.getDeliveredNotifications();
    const targetGroup = getRoomThreadGroup(roomId);
    const matching = (delivered?.notifications || []).filter(
      (n) => n.group === targetGroup || ids.includes(n.id)
    );
    if (matching.length > 0) {
      await LocalNotifications.removeDeliveredNotifications({ notifications: matching });
    } else if (ids.length > 0) {
      await LocalNotifications.removeDeliveredNotificationsById({ ids });
    }
  } catch {
    // ignore removeDelivered errors
  }
}

async function showReplyConfirmationNotification(params: {
  notificationId?: number;
  roomId: string;
  senderId: string;
  replyText: string;
}): Promise<void> {
  if (!isNativePlatformSafe() || !isPluginAvailableSafe('LocalNotifications')) return;
  const id = params.notificationId
    ? Math.abs(params.notificationId) % 2147483000
    : Math.abs(Date.now() % 2147483000);
  try {
    await LocalNotifications.schedule({
      notifications: [
        {
          id,
          title: 'Havyn Chat',
          body: `You replied: ${params.replyText}`,
          channelId: URGENT_CHAT_CHANNEL_ID,
          extra: {
            type: 'message',
            roomId: params.roomId,
            senderId: params.senderId,
            notificationId: id,
          },
          schedule: { at: new Date(Date.now() + 80) },
        },
      ],
    });
    window.setTimeout(() => {
      void dismissNotificationById(id);
    }, 2200);
  } catch {
    // ignore update errors
  }
}

/**
 * Zero-backend OneSignal REST API push dispatcher for instant killed-app delivery.
 * Uses DEFAULT_ONESIGNAL_APP_ID fallback with VITE_ONESIGNAL_REST_KEY from environment variables.
 * Enforces priority: 10, ttl: 0, and content_available: true to eliminate FCM batching delay.
 */
export async function sendBackgroundPushNotification(
  payload: BackgroundPushPayload
): Promise<boolean> {
  const appId = getOneSignalAppId();
  const restKey = String(import.meta.env.VITE_ONESIGNAL_REST_KEY || '').trim();

  if (!payload.targetUserId || !appId || !restKey) {
    return false;
  }

  try {
    const targets = await rtdb.getUserPushTargets(payload.targetUserId);
    const subscriptionIds = [targets.oneSignalId, targets.pushToken].filter(
      (v): v is string => Boolean(v && v.trim())
    );

    const isCall = payload.type === 'call';
    const channelId = isCall ? INCOMING_CALL_CHANNEL_ID : URGENT_CHAT_CHANNEL_ID;
    const threadGroup = getRoomThreadGroup(payload.chatId);
    const remoteAvatar = isRemoteImageUrl(payload.senderAvatar)
      ? payload.senderAvatar!.trim()
      : '';

    const body: Record<string, unknown> = {
      app_id: appId,
      target_channel: 'push',
      headings: { en: payload.threadTitle || payload.senderName || 'Havyn Chat' },
      contents: {
        en: isCall ? 'Incoming Havyn Audio Call...' : payload.messageText || 'New message',
      },
      priority: 10,
      content_available: true,
      mutable_content: true,
      android_channel_id: channelId,
      android_visibility: 1,
      android_category: isCall ? 'call' : 'msg',
      android_accent_color: 'FF007AFF',
      android_group: isCall ? `havyn_call_${payload.chatId}` : threadGroup,
      ...(!isCall
        ? {
            android_group_message: { en: '$[notif_count] new messages' },
            thread_id: threadGroup,
          }
        : {}),
      ...(remoteAvatar
        ? {
            large_icon: remoteAvatar,
            ios_attachments: { avatar: remoteAvatar },
          }
        : {}),
      // ttl: 0 forces immediate FCM high-priority delivery with zero batching/queue delay
      ttl: 0,
      data: {
        type: payload.type,
        roomId: payload.chatId,
        chatId: payload.chatId,
        senderId: payload.senderId || '',
        senderName: payload.senderName || 'Havyn Chat',
        callId: payload.callId || '',
      },
      buttons: isCall
        ? [
            { id: CALL_ANSWER_ACTION_ID, text: 'Answer' },
            { id: CALL_DECLINE_ACTION_ID, text: 'Decline' },
          ]
        : [
            { id: CHAT_REPLY_ACTION_ID, text: 'Reply' },
            { id: CHAT_MARK_READ_ACTION_ID, text: 'Mark as Read' },
          ],
    };

    if (subscriptionIds.length > 0) {
      body.include_subscription_ids = subscriptionIds;
      body.include_external_user_ids = [payload.targetUserId];
    } else {
      body.include_aliases = { external_id: [payload.targetUserId] };
    }

    const res = await fetch('https://api.onesignal.com/notifications', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Key ${restKey}`,
      },
      body: JSON.stringify(body),
    });

    return res.ok;
  } catch {
    return false;
  }
}

interface OneSignalBridge {
  initialize?: (appId: string) => void;
  login?: (externalId: string) => void;
  Notifications?: {
    requestPermission?: (fallbackToSettings?: boolean) => Promise<boolean> | void;
  };
  User?: {
    pushSubscription?: {
      id?: string;
      token?: string;
      addEventListener?: (
        event: string,
        cb: (ev: { current?: { id?: string; token?: string } }) => void
      ) => void;
    };
  };
}

export function initOneSignalBridge(
  userId?: string,
  onToken?: (token: string, oneSignalId?: string) => Promise<void> | void
): void {
  try {
    const appId = getOneSignalAppId();
    const os = (
      window as unknown as {
        plugins?: { OneSignal?: OneSignalBridge };
        OneSignal?: OneSignalBridge;
      }
    )?.plugins?.OneSignal || (window as unknown as { OneSignal?: OneSignalBridge })?.OneSignal;

    if (!os) return;

    if (!oneSignalInitDone && appId) {
      oneSignalInitDone = true;
      os.initialize?.(appId);
      try {
        void os.Notifications?.requestPermission?.(false);
      } catch {
        // ignore permission prompt error
      }
      os.User?.pushSubscription?.addEventListener?.('change', (ev) => {
        const nextId = ev?.current?.id;
        const nextToken = ev?.current?.token;
        if (nextId) latestOneSignalId = nextId;
        if (nextToken) latestFcmToken = nextToken;
        if (nextId || nextToken) {
          Promise.resolve(
            (onToken || currentHandlers?.onFcmToken)?.(
              nextToken || latestFcmToken || '',
              nextId || latestOneSignalId || undefined
            )
          ).catch(() => {});
        }
      });
    }

    if (userId) {
      os.login?.(userId);
    }

    const osId = os.User?.pushSubscription?.id;
    const osToken = os.User?.pushSubscription?.token;
    if (osId && typeof osId === 'string') latestOneSignalId = osId;
    if (osToken && typeof osToken === 'string') latestFcmToken = osToken;
    if ((osId || osToken) && (onToken || currentHandlers?.onFcmToken)) {
      Promise.resolve(
        (onToken || currentHandlers?.onFcmToken)?.(
          latestFcmToken || '',
          latestOneSignalId || undefined
        )
      ).catch(() => {});
    }
  } catch {
    // Safe no-op when running without native OneSignal plugin
  }
}

export async function registerPushNotifications(
  onToken?: (token: string, oneSignalId?: string) => Promise<void> | void
): Promise<void> {
  try {
    if (!isNativePlatformSafe() || !isPluginAvailableSafe('PushNotifications')) return;

    const nativeBridge = (window as unknown as {
      HavynNative?: { isFirebaseInitialized?: () => boolean };
    }).HavynNative;
    if (
      typeof nativeBridge?.isFirebaseInitialized === 'function' &&
      !nativeBridge.isFirebaseInitialized()
    ) {
      return;
    }

    if ((latestFcmToken || latestOneSignalId) && onToken) {
      try {
        await onToken(latestFcmToken || '', latestOneSignalId || undefined);
      } catch {
        // ignore transient network error
      }
    }

    if (pushRegistered) return;

    let status = await PushNotifications.checkPermissions();
    if (status?.receive === 'prompt') {
      status = await PushNotifications.requestPermissions();
    }
    if (status?.receive !== 'granted') return;
    await PushNotifications.register();
    pushRegistered = true;
  } catch {
    // FCM unavailable, missing google-services.json, FirebaseApp uninitialized, or permission denied
  }
}

async function handleNotificationAction(params: {
  actionId: string;
  inputValue?: string;
  data?: Record<string, unknown>;
  notificationId?: number;
}): Promise<void> {
  try {
    const { actionId, inputValue, data, notificationId } = params;
    const type = String(data?.type || 'message');
    const roomId = String(data?.roomId || data?.chatId || '');
    const senderId = String(data?.senderId || '');
    const callId = String(data?.callId || '');
    const numericId =
      typeof notificationId === 'number'
        ? notificationId
        : Number(data?.notificationId || 0) || undefined;

    if (actionId === CHAT_REPLY_ACTION_ID) {
      const reply = String(inputValue || '').trim();
      if (reply && roomId && currentHandlers?.onInlineReply) {
        try {
          await currentHandlers.onInlineReply(roomId, senderId, reply);
          await clearRoomNotifications(roomId);
          await showReplyConfirmationNotification({
            notificationId: numericId,
            roomId,
            senderId,
            replyText: reply,
          });
        } catch {
          // ignore transient write error
        }
      } else if (roomId && senderId) {
        await clearRoomNotifications(roomId);
        currentHandlers?.onOpenChat(roomId, senderId);
      }
      return;
    }

    if (actionId === CHAT_MARK_READ_ACTION_ID) {
      if (roomId && currentHandlers?.onMarkRead) {
        try {
          await currentHandlers.onMarkRead(roomId, senderId);
        } catch {
          // ignore
        }
      }
      await dismissNotificationById(numericId);
      if (roomId) {
        await clearRoomNotifications(roomId);
      }
      return;
    }

    if (actionId === CALL_DECLINE_ACTION_ID) {
      if (roomId && callId && currentHandlers?.onDeclineCall) {
        try {
          await currentHandlers.onDeclineCall(roomId, callId);
        } catch {
          // ignore
        }
      } else if (roomId) {
        await rtdb.patchCall(roomId, { status: 'declined', endedAt: Date.now() }).catch(() => {});
      }
      await dismissNotificationById(numericId);
      return;
    }

    if (actionId === CALL_ANSWER_ACTION_ID || (type === 'call' && roomId && callId)) {
      currentHandlers?.onOpenCall?.(roomId, callId);
      await dismissNotificationById(numericId);
      return;
    }

    if (roomId) {
      await clearRoomNotifications(roomId);
    }
    if (roomId && senderId) {
      currentHandlers?.onOpenChat(roomId, senderId);
    }
  } catch {
    // ignore native notification action handling errors
  }
}

async function setupNativeNotifications(): Promise<void> {
  if (nativeSetupDone || !isNativePlatformSafe()) return;
  nativeSetupDone = true;

  // 1. Android High-Priority Channels & Lock-Screen Action Categories
  if (isPluginAvailableSafe('LocalNotifications')) {
    try {
      await LocalNotifications.createChannel({
        id: URGENT_CHAT_CHANNEL_ID,
        name: 'Urgent Messages',
        description: 'Instant heads-up message notifications with Lock Screen inline reply',
        importance: 5,
        visibility: 1, // PUBLIC on lock screen
        vibration: true,
        lights: true,
        sound: 'default',
      });
    } catch {
      // channel may already exist or API < 26
    }

    try {
      await LocalNotifications.createChannel({
        id: INCOMING_CALL_CHANNEL_ID,
        name: 'Incoming Audio Calls',
        description: 'Full-priority incoming call ringtone alerts with Answer & Decline',
        importance: 5,
        visibility: 1, // PUBLIC on lock screen
        vibration: true,
        lights: true,
        sound: 'default',
      });
    } catch {
      // ignore
    }

    try {
      await LocalNotifications.registerActionTypes({
        types: [
          {
            id: CHAT_MESSAGE_CATEGORY,
            actions: [
              {
                id: CHAT_REPLY_ACTION_ID,
                title: 'Reply',
                input: true,
                inputPlaceholder: 'Type a reply...',
                inputButtonTitle: 'Send',
                foreground: false,
              },
              {
                id: CHAT_MARK_READ_ACTION_ID,
                title: 'Mark as Read',
                foreground: false,
              },
            ],
          },
          {
            id: INCOMING_CALL_ACTION_TYPE,
            actions: [
              {
                id: CALL_ANSWER_ACTION_ID,
                title: 'Answer',
                foreground: true,
              },
              {
                id: CALL_DECLINE_ACTION_ID,
                title: 'Decline',
                destructive: true,
                foreground: false,
              },
            ],
          },
        ],
      });
    } catch {
      // ignore if platform does not support registerActionTypes
    }

    try {
      await LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
        const extra = (event?.notification?.extra || {}) as Record<string, unknown>;
        void handleNotificationAction({
          actionId: event?.actionId || 'tap',
          inputValue: event?.inputValue,
          data: extra,
          notificationId: event?.notification?.id,
        });
      });
    } catch {
      // ignore listener errors
    }
  }

  // 2. Push Notifications listeners (safe even when google-services.json is absent)
  if (isPluginAvailableSafe('PushNotifications')) {
    try {
      await PushNotifications.addListener('registration', (token) => {
        const value = token?.value || '';
        if (!value) return;
        latestFcmToken = value;
        Promise.resolve(
          currentHandlers?.onFcmToken?.(value, latestOneSignalId || undefined)
        ).catch(() => {});
      });
    } catch {
      // ignore
    }

    try {
      await PushNotifications.addListener('registrationError', () => {
        // Safely ignore when FCM is not configured on device/APK
      });
    } catch {
      // ignore
    }

    try {
      await PushNotifications.addListener('pushNotificationReceived', (notification) => {
        const data = (notification?.data || {}) as Record<string, unknown>;
        const roomId = String(data.roomId || data.chatId || '');
        const activeRoom = currentHandlers?.getActiveRoomId?.();
        if (getAppIsForeground() && activeRoom && roomId && activeRoom === roomId) {
          return;
        }
        playReceiveSound();
      });
    } catch {
      // ignore
    }

    try {
      await PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
        const data = (action?.notification?.data || {}) as Record<string, unknown>;
        void handleNotificationAction({
          actionId: action?.actionId || 'tap',
          inputValue: action?.inputValue,
          data,
        });
      });
    } catch {
      // ignore
    }
  }

  // Initialize OneSignal SDK bridge & capture subscription ID if present
  initOneSignalBridge(undefined, currentHandlers?.onFcmToken);
}

export async function initNotificationSystem(handlers: NotificationHandlers): Promise<void> {
  currentHandlers = handlers;

  if (!initialized) {
    initialized = true;

    try {
      const onVis = () => {
        const active = !document.hidden;
        isAppActive = active;
        currentHandlers?.onAppStateChange?.(active);
      };
      document.addEventListener('visibilitychange', onVis);
    } catch {
      // ignore
    }

    if (isNativePlatformSafe() && isPluginAvailableSafe('App')) {
      try {
        await App.addListener('appStateChange', ({ isActive }) => {
          isAppActive = isActive;
          currentHandlers?.onAppStateChange?.(isActive);
        });
      } catch {
        // Running without Capacitor App plugin
      }
    }
  }

  try {
    if (isNativePlatformSafe()) {
      await setupNativeNotifications();
    }
  } catch {
    // ignore native setup failures
  }
}

export async function requestNotificationPermissions(): Promise<boolean> {
  try {
    if (isNativePlatformSafe()) {
      let granted = false;
      if (isPluginAvailableSafe('LocalNotifications')) {
        try {
          let status = await LocalNotifications.checkPermissions();
          if (status?.display === 'prompt' || status?.display === 'prompt-with-rationale') {
            status = await LocalNotifications.requestPermissions();
          }
          granted = status?.display === 'granted';
        } catch {
          // ignore permission prompt error
        }
      }
      await registerPushNotifications(currentHandlers?.onFcmToken);
      return granted;
    }

    if (typeof Notification !== 'undefined') {
      if (Notification.permission === 'granted') return true;
      if (Notification.permission === 'default') {
        try {
          const res = await Notification.requestPermission();
          return res === 'granted';
        } catch {
          return false;
        }
      }
    }
  } catch {
    // ignore permission errors
  }
  return false;
}

export interface BackgroundReliabilityStatus {
  permissionGranted: boolean;
  batteryAcknowledged: boolean;
  isNativeAndroid: boolean;
  oneSignalConfigured: boolean;
}

export async function getBackgroundReliabilityStatus(): Promise<BackgroundReliabilityStatus> {
  let permissionGranted = false;
  if (isNativePlatformSafe() && isPluginAvailableSafe('LocalNotifications')) {
    try {
      const status = await LocalNotifications.checkPermissions();
      permissionGranted = status?.display === 'granted';
    } catch {
      permissionGranted = false;
    }
  } else if (typeof Notification !== 'undefined') {
    permissionGranted = Notification.permission === 'granted';
  }

  let batteryAcknowledged = false;
  try {
    batteryAcknowledged = localStorage.getItem(BACKGROUND_RELIABILITY_KEY) === 'true';
  } catch {
    batteryAcknowledged = false;
  }

  const isNativeAndroid = (() => {
    try {
      return isNativePlatformSafe() && Capacitor.getPlatform() === 'android';
    } catch {
      return false;
    }
  })();

  const oneSignalConfigured = Boolean(
    getOneSignalAppId() && String(import.meta.env.VITE_ONESIGNAL_REST_KEY || '').trim()
  );

  return {
    permissionGranted,
    batteryAcknowledged,
    isNativeAndroid,
    oneSignalConfigured,
  };
}

/**
 * Checks/requests notification permissions and guides Android users to
 * "Unrestricted / Ignore Battery Optimizations" so Xiaomi/Redmi, Samsung,
 * and Realme OS managers never kill background messages or calls.
 */
export async function enableInstantBackgroundMessages(): Promise<BackgroundReliabilityStatus> {
  await requestNotificationPermissions();
  try {
    localStorage.setItem(BACKGROUND_RELIABILITY_KEY, 'true');
  } catch {
    // ignore storage errors
  }

  // Trigger native battery optimization intent if exposed by Capacitor bridge
  try {
    if (isNativePlatformSafe() && Capacitor.getPlatform() === 'android') {
      const bridge = (window as unknown as {
        HavynNative?: { requestIgnoreBatteryOptimizations?: () => void };
      }).HavynNative;
      if (typeof bridge?.requestIgnoreBatteryOptimizations === 'function') {
        bridge.requestIgnoreBatteryOptimizations();
      }
    }
  } catch {
    // Safe fallback: caller displays OEM guidance sheet
  }

  return getBackgroundReliabilityStatus();
}

export async function showIncomingMessageNotification(params: {
  id: number;
  senderName: string;
  senderAvatar?: string;
  threadTitle?: string;
  text: string;
  roomId: string;
  senderId: string;
  onOpen?: () => void;
}): Promise<void> {
  playReceiveSound();
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate([120, 60, 120]);
    }
  } catch {
    // ignore
  }

  const notifId = Math.abs(params.id) % 2147483000;
  const threadGroup = getRoomThreadGroup(params.roomId);
  const existing = roomThreadMap.get(params.roomId) || [];
  const nextEntries = [
    ...existing,
    {
      id: notifId,
      senderName: params.senderName,
      text: params.text,
      timestamp: Date.now(),
    },
  ].slice(-5);
  roomThreadMap.set(params.roomId, nextEntries);

  const remoteAvatar = isRemoteImageUrl(params.senderAvatar)
    ? params.senderAvatar!.trim()
    : undefined;

  if (isNativePlatformSafe() && isPluginAvailableSafe('LocalNotifications')) {
    try {
      const notificationsToSchedule: Array<Parameters<typeof LocalNotifications.schedule>[0]['notifications'][number]> = [
        {
          id: notifId,
          title: params.senderName,
          body: params.text,
          largeBody: params.text,
          summaryText: params.threadTitle || 'Havyn Chat',
          channelId: URGENT_CHAT_CHANNEL_ID,
          actionTypeId: CHAT_MESSAGE_CATEGORY,
          group: threadGroup,
          threadIdentifier: threadGroup,
          autoCancel: true,
          ...(remoteAvatar ? { largeIcon: remoteAvatar } : {}),
          extra: {
            type: 'message',
            roomId: params.roomId,
            senderId: params.senderId,
            senderName: params.senderName,
            notificationId: notifId,
          },
          schedule: { at: new Date(Date.now() + 50) },
          sound: 'default',
        },
      ];

      // Add / update grouped Android thread summary when multiple messages arrive in the conversation
      if (nextEntries.length >= 2) {
        const summaryId = getRoomSummaryNotificationId(params.roomId);
        notificationsToSchedule.push({
          id: summaryId,
          title: params.threadTitle || params.senderName,
          body: `${nextEntries.length} new messages`,
          summaryText: `${nextEntries.length} new messages`,
          inboxList: nextEntries.map((item) => `${item.senderName}: ${item.text}`),
          channelId: URGENT_CHAT_CHANNEL_ID,
          actionTypeId: CHAT_MESSAGE_CATEGORY,
          group: threadGroup,
          groupSummary: true,
          autoCancel: true,
          ...(remoteAvatar ? { largeIcon: remoteAvatar } : {}),
          extra: {
            type: 'message',
            roomId: params.roomId,
            senderId: params.senderId,
            senderName: params.senderName,
            notificationId: summaryId,
          },
          schedule: { at: new Date(Date.now() + 65) },
        });
      }

      await LocalNotifications.schedule({
        notifications: notificationsToSchedule,
      });
      return;
    } catch {
      // Fall back safely if LocalNotifications schedule fails
    }
  }

  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      const circularIcon = await buildCircularAvatarIcon(params.senderAvatar);
      const bodyPreview =
        nextEntries.length >= 2
          ? nextEntries
              .slice(-3)
              .map((item) => `${item.senderName}: ${item.text}`)
              .join('\n')
          : params.text;
      const n = new Notification(params.threadTitle || params.senderName, {
        body: bodyPreview,
        tag: `havyn-${params.roomId}`,
        ...(circularIcon ? { icon: circularIcon } : {}),
      });
      n.onclick = () => {
        window.focus();
        void clearRoomNotifications(params.roomId);
        params.onOpen?.();
        n.close();
      };
    } catch {
      // Ignore web notification errors
    }
  }
}

export async function showIncomingCallNotification(params: {
  callId: string;
  roomId: string;
  callerName: string;
  callerId: string;
  callerAvatar?: string;
  onOpen?: () => void;
}): Promise<void> {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate([320, 180, 320, 180, 320]);
    }
  } catch {
    // ignore
  }

  const remoteAvatar = isRemoteImageUrl(params.callerAvatar)
    ? params.callerAvatar!.trim()
    : undefined;

  if (isNativePlatformSafe() && isPluginAvailableSafe('LocalNotifications')) {
    try {
      await LocalNotifications.schedule({
        notifications: [
          {
            id: Math.abs(Date.now() % 2147483000),
            title: params.callerName,
            body: 'Incoming Havyn Audio Call...',
            channelId: INCOMING_CALL_CHANNEL_ID,
            actionTypeId: INCOMING_CALL_ACTION_TYPE,
            ongoing: true,
            autoCancel: true,
            ...(remoteAvatar ? { largeIcon: remoteAvatar } : {}),
            extra: {
              type: 'call',
              roomId: params.roomId,
              senderId: params.callerId,
              senderName: params.callerName,
              callId: params.callId,
            },
            schedule: { at: new Date(Date.now() + 30) },
            sound: 'default',
          },
        ],
      });
      return;
    } catch {
      // Fallback below
    }
  }

  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      const circularIcon = await buildCircularAvatarIcon(params.callerAvatar);
      const n = new Notification(params.callerName, {
        body: 'Incoming Havyn Audio Call...',
        tag: `havyn-call-${params.callId}`,
        requireInteraction: true,
        ...(circularIcon ? { icon: circularIcon } : {}),
      });
      n.onclick = () => {
        window.focus();
        params.onOpen?.();
        n.close();
      };
    } catch {
      // Ignore web notification errors
    }
  }
}
