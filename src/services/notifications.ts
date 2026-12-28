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

  // If already initialized (e.g., user changed), just refresh handlers without auto-registering push
  if (initialized) {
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
}

export async function requestNotificationPermissions(): Promise<void> {
  // Explicitly guarded: do not auto-trigger native LocalNotifications or PushNotifications prompts on boot
  if (!isNativePlatformSafe() && typeof Notification !== 'undefined' && Notification.permission === 'default') {
    try {
      await Notification.requestPermission();
    } catch {
      // Ignore blocked permission prompt
    }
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
