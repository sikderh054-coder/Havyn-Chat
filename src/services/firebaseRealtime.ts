import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getDatabase,
  limitToLast,
  onChildAdded,
  onChildChanged,
  onValue,
  push,
  query,
  ref,
  remove,
  serverTimestamp,
  set,
  update,
  type Database,
  type Unsubscribe,
} from 'firebase/database';
import {
  APP_ID,
  RTDB_BASE_URL,
  type CallSession,
  type CallSignalCandidate,
  type ChatMessage,
  type FriendRequest,
  type HavynControls,
  type LiveCanvasState,
  type LiveMusicState,
  type RoomSharedSettings,
  type TypingState,
} from '../types';

let firebaseAppInstance: FirebaseApp | null = null;
let databaseInstance: Database | null = null;

function getRtdb(): Database | null {
  if (databaseInstance) return databaseInstance;
  try {
    firebaseAppInstance =
      getApps().length > 0
        ? getApp()
        : initializeApp({
            databaseURL: RTDB_BASE_URL,
            projectId: 'havyn-db',
          });
    databaseInstance = getDatabase(firebaseAppInstance, RTDB_BASE_URL);
    return databaseInstance;
  } catch {
    return null;
  }
}

export function isRealtimeAvailable(): boolean {
  return Boolean(getRtdb());
}

function safeUnsub(unsub: Unsubscribe | null | undefined): void {
  try {
    unsub?.();
  } catch {
    // ignore listener cleanup errors
  }
}

/**
 * Send a chat message directly over Firebase RTDB WebSocket using serverTimestamp()
 * so all connected clients receive the message in <100ms with authoritative ordering.
 */
export async function sendMessageRealtime(
  roomId: string,
  msg: ChatMessage
): Promise<boolean> {
  const db = getRtdb();
  if (!db || !roomId || !msg?.id) return false;
  try {
    const msgRef = ref(db, `chats/${roomId}/messages/${msg.id}`);
    await set(msgRef, {
      ...msg,
      status: 'sent',
      timestamp: serverTimestamp(),
      clientTimestamp: msg.timestamp || Date.now(),
    });
    return true;
  } catch {
    return false;
  }
}

export async function patchMessageRealtime(
  roomId: string,
  msgId: string,
  patch: Partial<ChatMessage>
): Promise<boolean> {
  const db = getRtdb();
  if (!db || !roomId || !msgId) return false;
  try {
    await update(ref(db, `chats/${roomId}/messages/${msgId}`), patch as Record<string, unknown>);
    return true;
  } catch {
    return false;
  }
}

/**
 * Attach direct onChildAdded (limitToLast(50)) + onChildChanged listeners to a room.
 * Fires immediately for existing messages and in <100ms for new messages/reactions/edits.
 */
export function subscribeRoomMessages(
  roomId: string,
  handlers: {
    onMessage: (msg: ChatMessage, isUpdate: boolean) => void;
  }
): () => void {
  const db = getRtdb();
  if (!db || !roomId) return () => {};

  const messagesQuery = query(ref(db, `chats/${roomId}/messages`), limitToLast(50));
  const now = () => Date.now();

  const normalize = (key: string | null, raw: unknown): ChatMessage | null => {
    if (!raw || typeof raw !== 'object') return null;
    const obj = raw as ChatMessage & { clientTimestamp?: number };
    const id = obj.id || key || '';
    if (!id) return null;
    if (obj.expiresAt && obj.expiresAt <= now()) return null;
    const ts =
      typeof obj.timestamp === 'number' && Number.isFinite(obj.timestamp)
        ? obj.timestamp
        : typeof obj.clientTimestamp === 'number'
          ? obj.clientTimestamp
          : now();
    return {
      ...obj,
      id,
      roomId: obj.roomId || roomId,
      timestamp: ts,
    };
  };

  let unsubAdded: Unsubscribe | undefined;
  let unsubChanged: Unsubscribe | undefined;

  try {
    unsubAdded = onChildAdded(
      messagesQuery,
      (snap) => {
        const msg = normalize(snap.key, snap.val());
        if (msg) handlers.onMessage(msg, false);
      },
      () => {
        // Ignore transient permission/offline errors
      }
    );
    unsubChanged = onChildChanged(
      messagesQuery,
      (snap) => {
        const msg = normalize(snap.key, snap.val());
        if (msg) handlers.onMessage(msg, true);
      },
      () => {
        // Ignore transient permission/offline errors
      }
    );
  } catch {
    return () => {};
  }

  return () => {
    safeUnsub(unsubAdded);
    safeUnsub(unsubChanged);
  };
}

/**
 * Subscribe directly to /calls/{userId} via onValue for zero-latency incoming call wake-up.
 */
export function subscribeIncomingCallsForUser(
  userId: string,
  onIncoming: (call: CallSession | null) => void
): () => void {
  const db = getRtdb();
  if (!db || !userId) return () => {};
  try {
    const userCallRef = ref(db, `calls/${userId}`);
    return onValue(
      userCallRef,
      (snap) => {
        const val = snap.val();
        if (!val || typeof val !== 'object') {
          onIncoming(null);
          return;
        }
        // Handle either a direct CallSession object at /calls/{userId} or a map of calls under it
        if ('callId' in val && 'roomId' in val && 'status' in val) {
          const direct = val as CallSession;
          onIncoming(direct);
          return;
        }
        const entries = Object.values(val as Record<string, CallSession>);
        const ringing = entries.find(
          (c) =>
            c &&
            typeof c === 'object' &&
            c.calleeId === userId &&
            c.status === 'ringing' &&
            (!c.startedAt || Date.now() - c.startedAt < 45_000)
        );
        onIncoming(ringing || null);
      },
      () => {
        // ignore offline errors
      }
    );
  } catch {
    return () => {};
  }
}

/**
 * Subscribe to /calls/{roomId} directly via onValue so offer/answer/hangup/ICE
 * candidates exchange in <100ms with zero polling.
 */
export function subscribeRoomCall(
  roomId: string,
  onCall: (call: CallSession | null) => void
): () => void {
  const db = getRtdb();
  if (!db || !roomId) return () => {};
  try {
    return onValue(
      ref(db, `calls/${roomId}`),
      (snap) => {
        const val = snap.val() as CallSession | null;
        onCall(val && typeof val === 'object' ? val : null);
      },
      () => {
        // ignore offline errors
      }
    );
  } catch {
    return () => {};
  }
}

/**
 * Subscribe to /calls for backward compatibility with room-keyed calls where calleeId matches userId.
 */
export function subscribeAllCallsForUser(
  userId: string,
  onRingingCall: (call: CallSession) => void
): () => void {
  const db = getRtdb();
  if (!db || !userId) return () => {};
  try {
    return onValue(
      ref(db, 'calls'),
      (snap) => {
        const data = snap.val() as Record<string, CallSession> | null;
        if (!data || typeof data !== 'object') return;
        for (const c of Object.values(data)) {
          if (
            c &&
            typeof c === 'object' &&
            c.calleeId === userId &&
            c.status === 'ringing' &&
            (!c.startedAt || Date.now() - c.startedAt < 45_000)
          ) {
            onRingingCall(c);
            break;
          }
        }
      },
      () => {
        // ignore offline errors
      }
    );
  } catch {
    return () => {};
  }
}

export async function saveCallRealtime(
  roomId: string,
  call: CallSession
): Promise<boolean> {
  const db = getRtdb();
  if (!db || !roomId) return false;
  try {
    const payload = {
      ...call,
      startedAt: serverTimestamp(),
      clientStartedAt: call.startedAt || Date.now(),
    };
    const ops: Promise<void>[] = [set(ref(db, `calls/${roomId}`), payload)];
    // Also mirror directly at /calls/{calleeId} for zero-latency per-user onValue listeners
    if (call.calleeId && call.calleeId !== roomId) {
      ops.push(set(ref(db, `calls/${call.calleeId}`), payload));
    }
    await Promise.all(ops);
    return true;
  } catch {
    return false;
  }
}

export async function patchCallRealtime(
  roomId: string,
  patch: Partial<CallSession>,
  calleeId?: string
): Promise<boolean> {
  const db = getRtdb();
  if (!db || !roomId) return false;
  try {
    const ops: Promise<void>[] = [
      update(ref(db, `calls/${roomId}`), patch as Record<string, unknown>),
    ];
    if (calleeId && calleeId !== roomId) {
      ops.push(
        update(ref(db, `calls/${calleeId}`), patch as Record<string, unknown>).catch(() => {})
      );
    }
    await Promise.all(ops);
    return true;
  } catch {
    return false;
  }
}

export async function deleteCallRealtime(
  roomId: string,
  calleeId?: string
): Promise<void> {
  const db = getRtdb();
  if (!db || !roomId) return;
  const ops: Promise<void>[] = [remove(ref(db, `calls/${roomId}`)).catch(() => {})];
  if (calleeId && calleeId !== roomId) {
    ops.push(remove(ref(db, `calls/${calleeId}`)).catch(() => {}));
  }
  await Promise.allSettled(ops);
}

export async function addCallCandidateRealtime(
  roomId: string,
  role: 'caller' | 'callee',
  candidate: CallSignalCandidate
): Promise<boolean> {
  const db = getRtdb();
  if (!db || !roomId) return false;
  try {
    const bucket = role === 'caller' ? 'callerCandidates' : 'calleeCandidates';
    await push(ref(db, `calls/${roomId}/${bucket}`), candidate);
    return true;
  } catch {
    return false;
  }
}

export function subscribeRoomLiveState(
  roomId: string,
  handlers: {
    onTyping: (typing: Record<string, TypingState>) => void;
    onLiveMusic: (music: LiveMusicState | null) => void;
    onLiveCanvas: (canvas: LiveCanvasState | null) => void;
    onSettings: (settings: RoomSharedSettings | null) => void;
  }
): () => void {
  const db = getRtdb();
  if (!db || !roomId) return () => {};

  const unsubs: Unsubscribe[] = [];
  try {
    unsubs.push(
      onValue(
        ref(db, `chats/${roomId}/typing`),
        (snap) => {
          const val = snap.val();
          handlers.onTyping(val && typeof val === 'object' ? (val as Record<string, TypingState>) : {});
        },
        () => {}
      )
    );
    unsubs.push(
      onValue(
        ref(db, `chats/${roomId}/liveMusic`),
        (snap) => {
          const val = snap.val() as LiveMusicState | null;
          handlers.onLiveMusic(val && typeof val === 'object' && val.audioUrl ? val : null);
        },
        () => {}
      )
    );
    unsubs.push(
      onValue(
        ref(db, `chats/${roomId}/liveCanvas`),
        (snap) => {
          const val = snap.val() as LiveCanvasState | null;
          handlers.onLiveCanvas(val && typeof val === 'object' ? val : null);
        },
        () => {}
      )
    );
    unsubs.push(
      onValue(
        ref(db, `chats/${roomId}/settings`),
        (snap) => {
          const val = snap.val() as RoomSharedSettings | null;
          handlers.onSettings(val && typeof val === 'object' ? val : null);
        },
        () => {}
      )
    );
  } catch {
    // ignore listener errors
  }

  return () => {
    for (const u of unsubs) safeUnsub(u);
  };
}

export function subscribeControlsRealtime(
  onControls: (ctrl: HavynControls | null) => void
): () => void {
  const db = getRtdb();
  if (!db) return () => {};
  try {
    return onValue(
      ref(db, `controls/${APP_ID}`),
      (snap) => {
        const val = snap.val() as HavynControls | null;
        onControls(val && typeof val === 'object' ? val : null);
      },
      () => {}
    );
  } catch {
    return () => {};
  }
}

export function subscribeIncomingRequestsRealtime(
  userId: string,
  onRequests: (reqs: FriendRequest[]) => void
): () => void {
  const db = getRtdb();
  if (!db || !userId) return () => {};
  try {
    return onValue(
      ref(db, `friend_requests/${userId}`),
      (snap) => {
        const val = snap.val() as Record<string, FriendRequest> | null;
        if (!val || typeof val !== 'object') {
          onRequests([]);
          return;
        }
        onRequests(Object.values(val).filter((r) => r && r.fromUserId && r.status === 'pending'));
      },
      () => {}
    );
  } catch {
    return () => {};
  }
}
