import {
  APP_ID,
  RTDB_BASE_URL,
  type CallSignalCandidate,
  type CallSession,
  type ChatGroup,
  type ChatMessage,
  type ChatUser,
  type FriendRequest,
  type HavynControls,
  type LiveCanvasState,
  type LiveMusicState,
  type NoteSeenEntry,
  type RoomSharedSettings,
  type TypingState,
} from '../types';

const JSON_HEADERS = { 'Content-Type': 'application/json' };

async function rtdbRequest<T>(path: string, init?: RequestInit): Promise<T | null> {
  const url = `${RTDB_BASE_URL}${path}`;
  const res = await fetch(url, {
    ...init,
    headers: {
      ...(init?.body ? JSON_HEADERS : {}),
      ...(init?.headers || {}),
    },
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`RTDB ${res.status}: ${errText.slice(0, 120)}`);
  }
  const text = await res.text();
  if (!text || text === 'null') return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export const rtdb = {
  // ---------------- USERS ----------------
  async getAllUsers(): Promise<ChatUser[]> {
    const data = await rtdbRequest<Record<string, ChatUser>>('/chat_users.json');
    if (!data || typeof data !== 'object') return [];
    return Object.entries(data)
      .filter(([, u]) => Boolean(u && typeof u === 'object' && u.userId))
      .map(([key, u]) => ({
        ...u,
        userId: u.userId || key,
        fullName: typeof u.fullName === 'string' ? u.fullName : '',
        username: typeof u.username === 'string' ? u.username : '',
        avatar: typeof u.avatar === 'string' ? u.avatar : '',
        bio: typeof u.bio === 'string' ? u.bio : '',
        quickNote: typeof u.quickNote === 'string' ? u.quickNote : '',
        noteStickers: Array.isArray(u.noteStickers) ? u.noteStickers : [],
      }));
  },

  async getUser(userId: string): Promise<ChatUser | null> {
    return rtdbRequest<ChatUser>(`/chat_users/${encodeURIComponent(userId)}.json`);
  },

  async saveUser(user: ChatUser): Promise<void> {
    await rtdbRequest(`/chat_users/${encodeURIComponent(user.userId)}.json`, {
      method: 'PUT',
      body: JSON.stringify(user),
    });
  },

  async patchUser(userId: string, patch: Partial<ChatUser>): Promise<void> {
    await rtdbRequest(`/chat_users/${encodeURIComponent(userId)}.json`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  async markNoteSeen(ownerUserId: string, viewer: NoteSeenEntry): Promise<void> {
    await rtdbRequest(
      `/chat_users/${encodeURIComponent(ownerUserId)}/noteSeenBy/${encodeURIComponent(viewer.userId)}.json`,
      {
        method: 'PUT',
        body: JSON.stringify(viewer),
      }
    );
  },

  async addFriendEdge(userA: string, userB: string): Promise<void> {
    await Promise.all([
      rtdbRequest(`/chat_users/${encodeURIComponent(userA)}/friends/${encodeURIComponent(userB)}.json`, {
        method: 'PUT',
        body: JSON.stringify(true),
      }),
      rtdbRequest(`/chat_users/${encodeURIComponent(userB)}/friends/${encodeURIComponent(userA)}.json`, {
        method: 'PUT',
        body: JSON.stringify(true),
      }),
    ]);
  },

  // ---------------- FRIEND REQUESTS ----------------
  async sendFriendRequest(req: FriendRequest): Promise<void> {
    await rtdbRequest(
      `/friend_requests/${encodeURIComponent(req.targetUserId)}/${encodeURIComponent(req.fromUserId)}.json`,
      {
        method: 'PUT',
        body: JSON.stringify(req),
      }
    );
  },

  async getIncomingRequests(targetUserId: string): Promise<FriendRequest[]> {
    const data = await rtdbRequest<Record<string, FriendRequest>>(
      `/friend_requests/${encodeURIComponent(targetUserId)}.json`
    );
    if (!data || typeof data !== 'object') return [];
    return Object.values(data).filter((r) => r && r.fromUserId && r.status === 'pending');
  },

  async updateFriendRequestStatus(
    targetUserId: string,
    fromUserId: string,
    status: 'accepted' | 'declined'
  ): Promise<void> {
    if (status === 'accepted') {
      await rtdb.addFriendEdge(targetUserId, fromUserId);
    }
    await rtdbRequest(
      `/friend_requests/${encodeURIComponent(targetUserId)}/${encodeURIComponent(fromUserId)}.json`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }
    );
  },

  // ---------------- CHATS & MESSAGES ----------------
  async getRoomMessages(roomId: string): Promise<ChatMessage[]> {
    const data = await rtdbRequest<Record<string, ChatMessage>>(
      `/chats/${encodeURIComponent(roomId)}/messages.json`
    );
    if (!data || typeof data !== 'object') return [];
    const now = Date.now();
    return Object.entries(data)
      .filter(([, m]) => m && typeof m === 'object' && m.id && (!m.expiresAt || m.expiresAt > now))
      .map(([key, m]) => ({ ...m, id: m.id || key }))
      .sort((a, b) => a.timestamp - b.timestamp);
  },

  async getAllChatsSummary(): Promise<Record<string, Record<string, ChatMessage>>> {
    const data = await rtdbRequest<Record<string, { messages?: Record<string, ChatMessage> }>>(
      '/chats.json?shallow=false'
    );
    if (!data || typeof data !== 'object') return {};
    const out: Record<string, Record<string, ChatMessage>> = {};
    for (const [roomId, value] of Object.entries(data)) {
      if (value && value.messages && typeof value.messages === 'object') {
        out[roomId] = value.messages;
      }
    }
    return out;
  },

  async sendMessage(roomId: string, msg: ChatMessage): Promise<void> {
    const payload: ChatMessage = { ...msg, status: 'sent' };
    await rtdbRequest(
      `/chats/${encodeURIComponent(roomId)}/messages/${encodeURIComponent(msg.id)}.json`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    );
  },

  async patchMessage(roomId: string, msgId: string, patch: Partial<ChatMessage>): Promise<void> {
    await rtdbRequest(
      `/chats/${encodeURIComponent(roomId)}/messages/${encodeURIComponent(msgId)}.json`,
      {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }
    );
  },

  async setReaction(roomId: string, msgId: string, userId: string, emoji: string | null): Promise<void> {
    const path = `/chats/${encodeURIComponent(roomId)}/messages/${encodeURIComponent(msgId)}/reactions/${encodeURIComponent(userId)}.json`;
    if (emoji === null) {
      await rtdbRequest(path, { method: 'DELETE' });
    } else {
      await rtdbRequest(path, { method: 'PUT', body: JSON.stringify(emoji) });
    }
  },

  async clearRoomMessages(roomId: string): Promise<void> {
    await rtdbRequest(`/chats/${encodeURIComponent(roomId)}/messages.json`, {
      method: 'DELETE',
    });
  },

  async setTyping(roomId: string, userId: string, isTyping: boolean): Promise<void> {
    const state: TypingState = { userId, isTyping, timestamp: Date.now() };
    await rtdbRequest(
      `/chats/${encodeURIComponent(roomId)}/typing/${encodeURIComponent(userId)}.json`,
      {
        method: 'PUT',
        body: JSON.stringify(state),
      }
    );
  },

  async getTyping(roomId: string): Promise<Record<string, TypingState>> {
    const data = await rtdbRequest<Record<string, TypingState>>(
      `/chats/${encodeURIComponent(roomId)}/typing.json`
    );
    return data && typeof data === 'object' ? data : {};
  },

  async getLiveMusic(roomId: string, signal?: AbortSignal): Promise<LiveMusicState | null> {
    const data = await rtdbRequest<LiveMusicState>(
      `/chats/${encodeURIComponent(roomId)}/liveMusic.json`,
      signal ? { signal } : undefined
    );
    return data && typeof data === 'object' && data.audioUrl ? data : null;
  },

  async setLiveMusic(roomId: string, state: LiveMusicState | null): Promise<void> {
    const path = `/chats/${encodeURIComponent(roomId)}/liveMusic.json`;
    if (state === null) {
      await rtdbRequest(path, { method: 'DELETE' });
    } else {
      await rtdbRequest(path, {
        method: 'PUT',
        body: JSON.stringify(state),
      });
    }
  },

  async patchLiveMusic(roomId: string, patch: Partial<LiveMusicState>): Promise<void> {
    await rtdbRequest(`/chats/${encodeURIComponent(roomId)}/liveMusic.json`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  // ---------------- LIVE CO-DRAWING CANVAS ----------------
  async getLiveCanvas(roomId: string): Promise<LiveCanvasState | null> {
    const data = await rtdbRequest<LiveCanvasState>(
      `/chats/${encodeURIComponent(roomId)}/liveCanvas.json`
    );
    return data && typeof data === 'object' ? data : null;
  },

  async setLiveCanvas(roomId: string, state: LiveCanvasState | null): Promise<void> {
    const path = `/chats/${encodeURIComponent(roomId)}/liveCanvas.json`;
    if (state === null) {
      await rtdbRequest(path, { method: 'DELETE' });
    } else {
      await rtdbRequest(path, {
        method: 'PUT',
        body: JSON.stringify(state),
      });
    }
  },

  // ---------------- MUTUAL ROOM SETTINGS ----------------
  async getRoomSettings(roomId: string): Promise<RoomSharedSettings | null> {
    const data = await rtdbRequest<RoomSharedSettings>(
      `/chats/${encodeURIComponent(roomId)}/settings.json`
    );
    return data && typeof data === 'object' ? data : null;
  },

  async patchRoomSettings(roomId: string, patch: Partial<RoomSharedSettings>): Promise<void> {
    await rtdbRequest(`/chats/${encodeURIComponent(roomId)}/settings.json`, {
      method: 'PATCH',
      body: JSON.stringify({ ...patch, updatedAt: Date.now() }),
    });
  },

  // ---------------- WEBRTC CALLS ----------------
  async getAllCalls(): Promise<Record<string, CallSession>> {
    const data = await rtdbRequest<Record<string, CallSession>>('/calls.json');
    return data && typeof data === 'object' ? data : {};
  },

  async getCall(roomId: string): Promise<CallSession | null> {
    return rtdbRequest<CallSession>(`/calls/${encodeURIComponent(roomId)}.json`);
  },

  async saveCall(roomId: string, call: CallSession): Promise<void> {
    await rtdbRequest(`/calls/${encodeURIComponent(roomId)}.json`, {
      method: 'PUT',
      body: JSON.stringify(call),
    });
  },

  async patchCall(roomId: string, patch: Partial<CallSession>): Promise<void> {
    await rtdbRequest(`/calls/${encodeURIComponent(roomId)}.json`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  async addCallCandidate(
    roomId: string,
    role: 'caller' | 'callee',
    candidate: CallSignalCandidate
  ): Promise<void> {
    const bucket = role === 'caller' ? 'callerCandidates' : 'calleeCandidates';
    await rtdbRequest(`/calls/${encodeURIComponent(roomId)}/${bucket}.json`, {
      method: 'POST',
      body: JSON.stringify(candidate),
    });
  },

  async deleteCall(roomId: string): Promise<void> {
    await rtdbRequest(`/calls/${encodeURIComponent(roomId)}.json`, { method: 'DELETE' });
  },

  // ---------------- HAVYN STORE ADMIN SYNC ----------------
  async heartbeatLiveUser(payload: {
    userId: string;
    deviceId: string;
    fullName: string;
    status?: 'online' | 'offline';
  }): Promise<void> {
    const body = {
      appId: APP_ID,
      userId: payload.userId,
      id: payload.userId,
      deviceId: payload.deviceId,
      userName: payload.fullName,
      name: payload.fullName,
      status: payload.status || 'online',
      timestamp: Date.now(),
    };
    await rtdbRequest(`/live_users/${APP_ID}/${encodeURIComponent(payload.userId)}.json`, {
      method: 'PUT',
      body: JSON.stringify(body),
    });
  },

  async getLiveUsers(): Promise<Record<string, { userId: string; timestamp: number; status?: string }>> {
    const data = await rtdbRequest<Record<string, { userId: string; timestamp: number; status?: string }>>(
      `/live_users/${APP_ID}.json`
    );
    return data && typeof data === 'object' ? data : {};
  },

  // ---------------- GROUP CHATS ----------------
  async getAllGroups(): Promise<ChatGroup[]> {
    const data = await rtdbRequest<Record<string, ChatGroup>>('/groups.json');
    if (!data || typeof data !== 'object') return [];
    return Object.entries(data)
      .filter(([, g]) => Boolean(g && typeof g === 'object' && g.memberIds && typeof g.memberIds === 'object'))
      .map(([key, g]) => ({
        ...g,
        groupId: g.groupId || key,
        memberIds: Array.isArray(g.memberIds)
          ? g.memberIds
          : Object.values(g.memberIds as Record<string, string>).filter((id) => typeof id === 'string'),
      }));
  },

  async saveGroup(group: ChatGroup): Promise<void> {
    await rtdbRequest(`/groups/${encodeURIComponent(group.groupId)}.json`, {
      method: 'PUT',
      body: JSON.stringify(group),
    });
  },

  // ---------------- CROSS-DEVICE BLOCK SYNC ----------------
  async getUserBlocked(userId: string): Promise<Record<string, boolean>> {
    const data = await rtdbRequest<Record<string, boolean>>(
      `/users/${APP_ID}/${encodeURIComponent(userId)}/blocked.json`
    );
    return data && typeof data === 'object' ? data : {};
  },

  async setUserBlocked(userId: string, targetUserId: string, blocked: boolean): Promise<void> {
    const path = `/users/${APP_ID}/${encodeURIComponent(userId)}/blocked/${encodeURIComponent(targetUserId)}.json`;
    if (blocked) {
      await rtdbRequest(path, { method: 'PUT', body: JSON.stringify(true) });
    } else {
      await rtdbRequest(path, { method: 'DELETE' });
    }
  },

  async saveFcmToken(userId: string, token: string): Promise<void> {
    if (!userId || !token) return;
    await Promise.allSettled([
      rtdbRequest(`/users/${APP_ID}/${encodeURIComponent(userId)}/fcmToken.json`, {
        method: 'PUT',
        body: JSON.stringify(token),
      }),
      rtdbRequest(`/users/${encodeURIComponent(userId)}/pushToken.json`, {
        method: 'PUT',
        body: JSON.stringify(token),
      }),
    ]);
  },

  async savePushTokens(
    userId: string,
    tokens: { pushToken?: string; oneSignalId?: string }
  ): Promise<void> {
    if (!userId) return;
    const ops: Promise<unknown>[] = [];
    if (tokens.pushToken) {
      ops.push(
        rtdbRequest(`/users/${encodeURIComponent(userId)}/pushToken.json`, {
          method: 'PUT',
          body: JSON.stringify(tokens.pushToken),
        })
      );
      ops.push(
        rtdbRequest(`/users/${APP_ID}/${encodeURIComponent(userId)}/fcmToken.json`, {
          method: 'PUT',
          body: JSON.stringify(tokens.pushToken),
        })
      );
    }
    if (tokens.oneSignalId) {
      ops.push(
        rtdbRequest(`/users/${encodeURIComponent(userId)}/oneSignalId.json`, {
          method: 'PUT',
          body: JSON.stringify(tokens.oneSignalId),
        })
      );
      ops.push(
        rtdbRequest(`/users/${APP_ID}/${encodeURIComponent(userId)}/oneSignalId.json`, {
          method: 'PUT',
          body: JSON.stringify(tokens.oneSignalId),
        })
      );
    }
    if (ops.length > 0) await Promise.allSettled(ops);
  },

  async getUserPushTargets(
    userId: string
  ): Promise<{ pushToken?: string; oneSignalId?: string }> {
    if (!userId) return {};
    const [rootData, appData] = await Promise.all([
      rtdbRequest<{ pushToken?: string; oneSignalId?: string }>(
        `/users/${encodeURIComponent(userId)}.json`
      ).catch(() => null),
      rtdbRequest<{ fcmToken?: string; pushToken?: string; oneSignalId?: string }>(
        `/users/${APP_ID}/${encodeURIComponent(userId)}.json`
      ).catch(() => null),
    ]);
    return {
      pushToken: rootData?.pushToken || appData?.pushToken || appData?.fcmToken || undefined,
      oneSignalId: rootData?.oneSignalId || appData?.oneSignalId || undefined,
    };
  },

  async saveAdminRegistryUser(
    user: ChatUser,
    status: 'online' | 'offline' = 'online'
  ): Promise<void> {
    const registryId = user.id || user.havynId || user.userId;
    if (!registryId) return;
    let fallbackDeviceId = user.deviceId || '';
    if (!fallbackDeviceId) {
      try {
        fallbackDeviceId =
          (typeof localStorage !== 'undefined' && localStorage.getItem('havyn_device_id')) ||
          'DEV-UNKNOWN';
      } catch {
        fallbackDeviceId = 'DEV-UNKNOWN';
      }
    }
    const displayName = user.name || user.fullName || user.username || registryId;
    await rtdbRequest(`/users/${APP_ID}/${encodeURIComponent(registryId)}.json`, {
      method: 'PATCH',
      body: JSON.stringify({
        appId: APP_ID,
        userId: registryId,
        id: registryId,
        deviceId: fallbackDeviceId,
        userName: displayName,
        name: displayName,
        status,
        timestamp: Date.now(),
      }),
    });
  },

  async getControls(): Promise<HavynControls | null> {
    return rtdbRequest<HavynControls>(`/controls/${APP_ID}.json`);
  },
};
