import type { ChatMessage } from '../types';

export function getOrCreateDeviceId(): string {
  const key = 'havyn_device_id';
  try {
    let existing = typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    if (!existing) {
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789';
      let suffix = '';
      for (let i = 0; i < 8; i++) {
        suffix += chars[Math.floor(Math.random() * chars.length)];
      }
      existing = `DEV-${suffix}`;
      if (typeof localStorage !== 'undefined') localStorage.setItem(key, existing);
    }
    return existing;
  } catch {
    return 'DEV-APKLOCAL';
  }
}

export function generateHavynId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `HVN-2026-${suffix}`;
}

export function generateUserId(username: string): string {
  const clean = username.toLowerCase().replace(/[^a-z0-9_]/g, '');
  const rand = Math.random().toString(36).slice(2, 6);
  return `u_${clean.slice(0, 14) || 'user'}_${rand}`;
}

export function isGroupId(id?: string | null): boolean {
  return Boolean(id && id.startsWith('grp_'));
}

export function getRoomId(userA: string, userB: string): string {
  if (isGroupId(userB)) return userB;
  if (isGroupId(userA)) return userA;
  return [userA, userB].sort().join('__');
}

export async function hashPin(pin: string): Promise<string> {
  const data = new TextEncoder().encode(`havyn-chat::${pin}`);
  if (window.crypto?.subtle) {
    const digest = await window.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic encoding for non-HTTPS local preview contexts
  let h = 0;
  for (let i = 0; i < pin.length; i++) {
    h = (h * 31 + pin.charCodeAt(i)) >>> 0;
  }
  return `fallback_${h.toString(16)}`;
}

export function getInitials(name: string): string {
  const parts = (name || '?').trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return (parts[0] || '?').slice(0, 2).toUpperCase();
}

const AVATAR_GRADIENTS = [
  'from-sky-500 to-blue-600',
  'from-rose-500 to-pink-600',
  'from-violet-500 to-indigo-600',
  'from-emerald-500 to-teal-600',
  'from-amber-500 to-orange-600',
  'from-cyan-500 to-sky-600',
  'from-fuchsia-500 to-purple-600',
];

export function getAvatarGradient(seed: string): string {
  let hash = 0;
  for (let i = 0; i < (seed || '').length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length];
}

const MAX_SAFE_INLINE_DATA_URI_LENGTH = 100_000;

export function sanitizeMediaUrl(
  src?: string | null,
  maxLength = MAX_SAFE_INLINE_DATA_URI_LENGTH
): string {
  if (!src || typeof src !== 'string') return '';
  if (src.startsWith('data:') && src.length > maxLength) {
    return '';
  }
  return src;
}

/**
 * Compresses any image File/Blob client-side to WebP/JPEG strictly under maxBytes (default 58KB).
 */
export async function compressImageUnderLimit(
  file: Blob,
  maxBytes = 58 * 1024,
  maxDim = 720
): Promise<{ dataUrl: string; sizeBytes: number; format: string }> {
  const bitmapUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read image file'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not decode image'));
    el.src = bitmapUrl;
  });

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  let scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  let quality = 0.82;
  let format: 'image/webp' | 'image/jpeg' = 'image/webp';
  let dataUrl = '';

  const estimateBytes = (url: string) => {
    const base64 = url.split(',')[1] || '';
    return Math.ceil((base64.length * 3) / 4);
  };

  for (let attempt = 0; attempt < 9; attempt++) {
    const w = Math.max(120, Math.round(img.width * scale));
    const h = Math.max(120, Math.round(img.height * scale));
    canvas.width = w;
    canvas.height = h;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    dataUrl = canvas.toDataURL(format, quality);
    if (!dataUrl.startsWith(`data:${format}`)) {
      format = 'image/jpeg';
      dataUrl = canvas.toDataURL(format, quality);
    }

    if (estimateBytes(dataUrl) <= maxBytes) {
      return { dataUrl, sizeBytes: estimateBytes(dataUrl), format };
    }

    if (quality > 0.42) {
      quality -= 0.12;
    } else {
      scale *= 0.78;
    }
  }

  return { dataUrl, sizeBytes: estimateBytes(dataUrl), format };
}

const DHAKA_TZ = 'Asia/Dhaka';

function getDhakaDateKey(ts: number): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: DHAKA_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(ts));
}

export function formatShortTime(ts?: number): string {
  if (!ts) return '';
  const now = Date.now();
  const msgDay = getDhakaDateKey(ts);
  const today = getDhakaDateKey(now);
  if (msgDay === today) {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: DHAKA_TZ,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(ts));
  }
  const yesterday = getDhakaDateKey(now - 86_400_000);
  if (msgDay === yesterday) return 'Yesterday';
  return new Intl.DateTimeFormat('en-US', {
    timeZone: DHAKA_TZ,
    month: 'short',
    day: 'numeric',
  }).format(new Date(ts));
}

export function isNoteActive24h(updatedAt?: number): boolean {
  if (!updatedAt || updatedAt <= 0) return true;
  return Date.now() - updatedAt <= 24 * 60 * 60 * 1000;
}

export function formatMessageTime(ts: number): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: DHAKA_TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(ts));
}

export function formatDateSeparator(ts: number): string {
  const now = Date.now();
  const msgDay = getDhakaDateKey(ts);
  if (msgDay === getDhakaDateKey(now)) return 'Today';
  if (msgDay === getDhakaDateKey(now - 86_400_000)) return 'Yesterday';
  return new Intl.DateTimeFormat('en-US', {
    timeZone: DHAKA_TZ,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(new Date(ts));
}

export function formatActiveLabel(
  isOnline: boolean,
  lastSeen?: number,
  showActiveStatus = true,
  viewerShowActiveStatus = true
): {
  label: string;
  active: boolean;
} {
  if (!showActiveStatus || !viewerShowActiveStatus) return { label: 'Havyn user', active: false };
  const now = Date.now();
  const recentlyActive = isOnline && (!lastSeen || now - lastSeen < 90_000);
  if (recentlyActive) return { label: 'Active now', active: true };
  if (!lastSeen) return { label: 'Offline', active: false };
  const mins = Math.max(1, Math.floor((now - lastSeen) / 60_000));
  if (mins < 60) return { label: `Active ${mins}m ago`, active: false };
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return { label: `Active ${hrs}h ago`, active: false };
  const days = Math.floor(hrs / 24);
  return { label: `Active ${days}d ago`, active: false };
}

export function formatMessagePreview(msg?: ChatMessage | null): string {
  if (!msg) return 'Say hello';
  if (msg.unsent) return 'Message unsent';
  switch (msg.type) {
    case 'image':
      if (msg.viewOnce) return msg.viewOnceOpened ? 'Opened photo' : 'Photo · View once';
      return msg.text ? `📷 ${msg.text}` : '📷 Photo';
    case 'audio':
      return `🎤 Voice note (${Math.max(1, Math.round(msg.audioDuration || 0))}s)`;
    case 'doodle':
      return '🎨 Sent a doodle';
    case 'location':
      return `📍 ${msg.location?.label || 'Shared location'}`;
    case 'gif':
      return 'GIF';
    case 'sticker':
      return 'Sticker';
    case 'poll':
      return `Poll: ${msg.poll?.question || msg.text || 'Vote now'}`;
    case 'call':
      if (msg.callLog?.event === 'started') return 'Audio call started';
      if (msg.callLog?.event === 'declined') return 'Audio call declined';
      if (msg.callLog?.event === 'missed') return 'Missed audio call';
      return msg.callLog?.duration
        ? `Audio call ended · ${formatDuration(msg.callLog.duration)}`
        : 'Audio call ended';
    case 'note_mention':
      return 'Mentioned you in their note';
    case 'secret':
      return '🔒 Locked secret message';
    case 'file':
      return `📎 ${msg.fileData?.name || msg.text || 'Document'}`;
    case 'ai':
      return `✨ ${msg.text || 'Havyn AI note'}`;
    default:
      return msg.text || '';
  }
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}
