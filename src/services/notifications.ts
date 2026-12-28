import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { PushNotifications } from '@capacitor/push-notifications';
import { playReceiveSound } from '../utils/soundEngine';

export const CHAT_REPLY_ACTION_TYPE = 'CHAT_REPLY';
export const INCOMING_CALL_ACTION_TYPE = 'INCOMING_CALL';
const HIGH_PRIORITY_CHANNEL_ID = 'havyn_messages_high';
const CALL_CHANNEL_ID = 'havyn_calls_high';

let initialized = false;
let isAppActive = true;
let pushRegistered = false;
let latestFcmToken: string | null = null;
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
  onOpenChat: (roomId: string, senderId: string) => void;
  onOpenCall?: (roomId: string, callId: string) => void;
  onAppStateChange?: (active: boolean) => void;
  onFcmToken?: (token: string) => Promise<void> | void;
  getActiveRoomId?: () => string | null;
}

export function getAppIsForeground(): boolean {
  return isAppActive && !document.hidden;
}

export async function registerPushNotifications(
  onToken?: (token: string) => Promise<void> | void
): Promise<void> {
  if (!isNativePlatformSafe() || !isPluginAvailableSafe('PushNotifications')) return;

  if (latestFcmToken && onToken) {
    try {
      await onToken(latestFcmToken);
    } catch {
      // ignore transient network error
    }
  }

  try {
    let status = await PushNotifications.checkPermissions();
    if (status?.receive === 'prompt') {
      status = await PushNotifications.requestPermissions();
    }
    if (status?.receive !== 'granted') return;
    await PushNotifications.register();
    pushRegistered = true;
  } catch {
    // FCM unavailable or permission denied
  }
}

export async function initNotificationSystem(handlers: NotificationHandlers): Promise<void> {
  currentHandlers = handlers;

  // If already initialized (e.g., user changed), just ensure latest FCM token is saved for this user
  if (initialized) {
    if (latestFcmToken && handlers.onFcmToken) {
      Promise.resolve(handlers.onFcmToken(latestFcmToken)).catch(() => {});
    } else if (!pushRegistered) {
      void registerPushNotifications(handlers.onFcmToken);
    }
    return;
  }
  initialized = true;

  // Web visibility fallback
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

  // Capacitor App state monitoring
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

  // Capacitor Local Notifications setup (guarded by isNativePlatform + isPluginAvailable)
  if (isNativePlatformSafe() && isPluginAvailableSafe('LocalNotifications')) {
    try {
      await LocalNotifications.createChannel({
        id: HIGH_PRIORITY_CHANNEL_ID,
        name: 'Havyn Messages',
        description: 'New message alerts with sound and vibration',
        importance: 5,
        visibility: 1,
        vibration: true,
        sound: 'default',
      });
      await LocalNotifications.createChannel({
        id: CALL_CHANNEL_ID,
        name: 'Havyn Audio Calls',
        description: 'Incoming audio call alerts',
        importance: 5,
        visibility: 1,
        vibration: true,
        sound: 'default',
      });
    } catch {
      // Ignore Android channel errors on unsupported OS versions
    }

    try {
      await LocalNotifications.registerActionTypes({
        types: [
          {
            id: CHAT_REPLY_ACTION_TYPE,
            actions: [
              {
                id: 'reply',
                title: 'Reply',
                input: true,
                inputPlaceholder: 'Type a reply...',
                inputButtonTitle: 'Send',
              },
              {
                id: 'open',
                title: 'Open Chat',
                foreground: true,
              },
            ],
          },
          {
            id: INCOMING_CALL_ACTION_TYPE,
            actions: [
              {
                id: 'answer',
                title: 'Open Call',
                foreground: true,
              },
            ],
          },
        ],
      });

      await LocalNotifications.addListener('localNotificationActionPerformed', async (event) => {
        try {
          const extra = (event?.notification?.extra || {}) as {
            roomId?: string;
            senderId?: string;
            type?: 'message' | 'call';
            callId?: string;
          };
          if (!extra.roomId) return;

          if (extra.type === 'call' && extra.callId) {
            currentHandlers?.onOpenCall?.(extra.roomId, extra.callId);
            return;
          }

          if (!extra.senderId) return;
          if (event.actionId === 'reply' && event.inputValue && event.inputValue.trim()) {
            await currentHandlers?.onInlineReply(extra.roomId, extra.senderId, event.inputValue.trim());
          } else {
            currentHandlers?.onOpenChat(extra.roomId, extra.senderId);
          }
        } catch {
          // ignore malformed notification payloads
        }
      });
    } catch {
      // LocalNotifications actions unavailable
    }
  }

  // Capacitor Push Notifications (FCM) listeners & registration
  if (isNativePlatformSafe() && isPluginAvailableSafe('PushNotifications')) {
    try {
      await PushNotifications.addListener('registration', async (token) => {
        if (!token?.value) return;
        latestFcmToken = token.value;
        try {
          await currentHandlers?.onFcmToken?.(token.value);
        } catch {
          // ignore transient sync failure
        }
      });

      await PushNotifications.addListener('registrationError', () => {
        // Silently ignore if FCM registration fails on test device/emulator
      });

      await PushNotifications.addListener('pushNotificationReceived', (notification) => {
        try {
          const data = (notification?.data || {}) as Record<string, string | undefined>;
          const roomId = data.roomId || '';
          const senderId = data.senderId || data.userId || data.partnerId || '';
          const activeRoom = currentHandlers?.getActiveRoomId?.();

          if (data.type === 'call' && roomId && data.callId) {
            void showIncomingCallNotification({
              callId: data.callId,
              roomId,
              callerName: notification.title || data.callerName || 'Havyn Audio Call',
              callerId: senderId,
            });
            return;
          }

          if (roomId && activeRoom === roomId && getAppIsForeground()) {
            playReceiveSound();
            return;
          }

          void showIncomingMessageNotification({
            id: Math.abs(Date.now() % 2147483000),
            senderName: notification.title || data.senderName || 'Havyn Chat',
            text: notification.body || data.text || 'New message',
            roomId,
            senderId,
          });
        } catch {
          // ignore
        }
      });

      await PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
        try {
          const data = (action?.notification?.data || {}) as Record<string, string | undefined>;
          const roomId = data.roomId || '';
          const senderId = data.senderId || data.userId || data.partnerId || '';

          if (data.type === 'call' && roomId && data.callId) {
            currentHandlers?.onOpenCall?.(roomId, data.callId);
            return;
          }
          if (roomId || senderId) {
            currentHandlers?.onOpenChat(roomId, senderId);
          }
        } catch {
          // ignore
        }
      });

      await registerPushNotifications(handlers.onFcmToken);
    } catch {
      // Push plugin unavailable
    }
  }
}

export async function requestNotificationPermissions(): Promise<void> {
  if (isNativePlatformSafe() && isPluginAvailableSafe('LocalNotifications')) {
    try {
      const status = await LocalNotifications.checkPermissions();
      if (status?.display !== 'granted') {
        await LocalNotifications.requestPermissions();
      }
    } catch {
      // ignore missing Android 13+ notification permission error
    }
  } else if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
    try {
      await Notification.requestPermission();
    } catch {
      // Ignore blocked permission prompt
    }
  }

  try {
    await registerPushNotifications(currentHandlers?.onFcmToken);
  } catch {
    // ignore
  }
}

export async function showIncomingMessageNotification(params: {
  id: number;
  senderName: string;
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

  if (isNativePlatformSafe() && isPluginAvailableSafe('LocalNotifications')) {
    try {
      await LocalNotifications.schedule({
        notifications: [
          {
            id: Math.abs(params.id) % 2147483000,
            title: params.senderName,
            body: params.text,
            channelId: HIGH_PRIORITY_CHANNEL_ID,
            actionTypeId: CHAT_REPLY_ACTION_TYPE,
            extra: {
              type: 'message',
              roomId: params.roomId,
              senderId: params.senderId,
            },
            schedule: { at: new Date(Date.now() + 60) },
            sound: 'default',
          },
        ],
      });
      return;
    } catch {
      // Fall back safely if LocalNotifications schedule fails
    }
  }

  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      const n = new Notification(params.senderName, {
        body: params.text,
        tag: `havyn-${params.roomId}`,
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

export async function showIncomingCallNotification(params: {
  callId: string;
  roomId: string;
  callerName: string;
  callerId: string;
  onOpen?: () => void;
}): Promise<void> {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate([300, 180, 300, 180, 300]);
    }
  } catch {
    // ignore
  }

  if (isNativePlatformSafe() && isPluginAvailableSafe('LocalNotifications')) {
    try {
      await LocalNotifications.schedule({
        notifications: [
          {
            id: Math.abs(Date.now() % 2147483000),
            title: params.callerName,
            body: 'Incoming Havyn Audio Call...',
            channelId: CALL_CHANNEL_ID,
            actionTypeId: INCOMING_CALL_ACTION_TYPE,
            extra: {
              type: 'call',
              roomId: params.roomId,
              senderId: params.callerId,
              callId: params.callId,
            },
            schedule: { at: new Date(Date.now() + 40) },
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
      const n = new Notification(params.callerName, {
        body: 'Incoming Havyn Audio Call...',
        tag: `havyn-call-${params.callId}`,
        requireInteraction: true,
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
