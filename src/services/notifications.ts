import { App } from '@capacitor/app';
import { LocalNotifications } from '@capacitor/local-notifications';
import { playReceiveSound } from '../utils/soundEngine';

export const CHAT_REPLY_ACTION_TYPE = 'CHAT_REPLY';
export const INCOMING_CALL_ACTION_TYPE = 'INCOMING_CALL';
const HIGH_PRIORITY_CHANNEL_ID = 'havyn_messages_high';
const CALL_CHANNEL_ID = 'havyn_calls_high';

let initialized = false;
let isAppActive = true;

export interface NotificationHandlers {
  onInlineReply: (roomId: string, senderId: string, replyText: string) => Promise<void> | void;
  onOpenChat: (roomId: string, senderId: string) => void;
  onOpenCall?: (roomId: string, callId: string) => void;
  onAppStateChange?: (active: boolean) => void;
}

export function getAppIsForeground(): boolean {
  return isAppActive && !document.hidden;
}

export async function initNotificationSystem(handlers: NotificationHandlers): Promise<void> {
  if (initialized) return;
  initialized = true;

  // Web visibility fallback
  const onVis = () => {
    const active = !document.hidden;
    isAppActive = active;
    handlers.onAppStateChange?.(active);
  };
  document.addEventListener('visibilitychange', onVis);

  // Capacitor App state monitoring
  try {
    await App.addListener('appStateChange', ({ isActive }) => {
      isAppActive = isActive;
      handlers.onAppStateChange?.(isActive);
    });
  } catch {
    // Running in web browser without Capacitor bridge
  }

  // Create high-priority Android Notification Channels (heads-up banner + vibration)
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
    // Non-Android / web fallback
  }

  // Capacitor Local Notifications setup with inline reply & call actions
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
      const extra = (event.notification?.extra || {}) as {
        roomId?: string;
        senderId?: string;
        type?: 'message' | 'call';
        callId?: string;
      };
      if (!extra.roomId) return;

      if (extra.type === 'call' && extra.callId) {
        handlers.onOpenCall?.(extra.roomId, extra.callId);
        return;
      }

      if (!extra.senderId) return;
      if (event.actionId === 'reply' && event.inputValue && event.inputValue.trim()) {
        await handlers.onInlineReply(extra.roomId, extra.senderId, event.inputValue.trim());
      } else {
        handlers.onOpenChat(extra.roomId, extra.senderId);
      }
    });
  } catch {
    // Web browser environment fallback
  }
}

export async function requestNotificationPermissions(): Promise<void> {
  try {
    const status = await LocalNotifications.checkPermissions();
    if (status.display !== 'granted') {
      await LocalNotifications.requestPermissions();
    }
  } catch {
    // Standard Web Notification API fallback
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try {
        await Notification.requestPermission();
      } catch {
        // Ignore blocked permission prompt
      }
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

  try {
    await LocalNotifications.schedule({
      notifications: [
        {
          id: params.id % 2147483000,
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
          smallIcon: 'ic_stat_icon_config_sample',
        },
      ],
    });
  } catch {
    // Web browser notification fallback when app is backgrounded or in another chat
    if (
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted'
    ) {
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
          smallIcon: 'ic_stat_icon_config_sample',
        },
      ],
    });
  } catch {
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
}
