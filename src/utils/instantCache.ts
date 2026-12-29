import type { ChatGroup, ChatMessage, ChatUser } from '../types';

const USERS_CACHE_KEY = 'havyn_cache_users_v1';
const GROUPS_CACHE_KEY = 'havyn_cache_groups_v1';
const CHATS_CACHE_PREFIX = 'havyn_cache_chats_v1_';
const MAX_CACHED_MESSAGES_PER_ROOM = 40;
const MAX_INLINE_MEDIA_CHARS = 120_000;

function safeGet(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, value);
  } catch {
    // Gracefully skip if WebView storage quota is temporarily full
  }
}

export function loadCachedUsers(): ChatUser[] | null {
  try {
    const raw = safeGet(USERS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    return parsed.filter((u): u is ChatUser => Boolean(u && typeof u === 'object' && 'userId' in u));
  } catch {
    return null;
  }
}

export function saveCachedUsers(users: ChatUser[]): void {
  try {
    // Strip overly large base64 avatars/note photos only if oversized so cache writes stay instant
    const compact = users.map((u) => ({
      ...u,
      avatar: u.avatar && u.avatar.length > MAX_INLINE_MEDIA_CHARS ? '' : u.avatar,
      notePhoto: u.notePhoto && u.notePhoto.length > MAX_INLINE_MEDIA_CHARS ? '' : u.notePhoto,
    }));
    safeSet(USERS_CACHE_KEY, JSON.stringify(compact));
  } catch {
    // ignore
  }
}

export function loadCachedGroups(): ChatGroup[] | null {
  try {
    const raw = safeGet(GROUPS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return null;
    return parsed.filter((g): g is ChatGroup => Boolean(g && typeof g === 'object' && 'groupId' in g));
  } catch {
    return null;
  }
}

export function saveCachedGroups(groups: ChatGroup[]): void {
  try {
    safeSet(GROUPS_CACHE_KEY, JSON.stringify(groups));
  } catch {
    // ignore
  }
}

export function loadCachedChats(userId: string): Record<string, Record<string, ChatMessage>> | null {
  if (!userId) return null;
  try {
    const raw = safeGet(`${CHATS_CACHE_PREFIX}${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as Record<string, Record<string, ChatMessage>>;
  } catch {
    return null;
  }
}

export function saveCachedChats(
  userId: string,
  chatsMap: Record<string, Record<string, ChatMessage>>
): void {
  if (!userId) return;
  try {
    const compact: Record<string, Record<string, ChatMessage>> = {};
    for (const [roomId, msgs] of Object.entries(chatsMap)) {
      if (!msgs || typeof msgs !== 'object') continue;
      const entries = Object.entries(msgs)
        .filter(([, m]) => Boolean(m && typeof m === 'object' && m.id))
        .sort((a, b) => (a[1].timestamp || 0) - (b[1].timestamp || 0))
        .slice(-MAX_CACHED_MESSAGES_PER_ROOM);
      if (entries.length === 0) continue;
      const roomOut: Record<string, ChatMessage> = {};
      for (const [mId, msg] of entries) {
        // Keep text, metadata, and normal URLs; avoid blowing localStorage with multi-MB base64 blobs
        const keepMedia =
          !msg.mediaData || msg.mediaData.length <= MAX_INLINE_MEDIA_CHARS
            ? msg.mediaData
            : undefined;
        const keepFileData =
          msg.fileData && msg.fileData.dataUrl && msg.fileData.dataUrl.length > MAX_INLINE_MEDIA_CHARS
            ? { ...msg.fileData, dataUrl: '' }
            : msg.fileData;
        roomOut[mId] = {
          ...msg,
          mediaData: keepMedia,
          fileData: keepFileData,
        };
      }
      compact[roomId] = roomOut;
    }
    safeSet(`${CHATS_CACHE_PREFIX}${userId}`, JSON.stringify(compact));
  } catch {
    // ignore
  }
}
