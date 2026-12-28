import type { NoteMusicTrack } from '../types';

const FAVORITES_KEY = 'havyn_music_favorites';
const RECENT_KEY = 'havyn_music_recent';
const DRAFTS_KEY = 'havyn_chat_drafts';

export function getFavoriteTracks(): NoteMusicTrack[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? (parsed as NoteMusicTrack[]) : [];
  } catch {
    return [];
  }
}

export function isFavoriteTrack(trackId?: string): boolean {
  if (!trackId) return false;
  return getFavoriteTracks().some((t) => t.id === trackId);
}

export function toggleFavoriteTrack(track: NoteMusicTrack): NoteMusicTrack[] {
  const current = getFavoriteTracks();
  const exists = current.some((t) => t.id === track.id);
  const next = exists
    ? current.filter((t) => t.id !== track.id)
    : [track, ...current].slice(0, 40);
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function getRecentTracks(): NoteMusicTrack[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? (parsed as NoteMusicTrack[]) : [];
  } catch {
    return [];
  }
}

export function recordRecentTrack(track: NoteMusicTrack): NoteMusicTrack[] {
  const current = getRecentTracks().filter((t) => t.id !== track.id);
  const next = [track, ...current].slice(0, 25);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function getAllDrafts(): Record<string, string> {
  try {
    const raw = localStorage.getItem(DRAFTS_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : {};
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, string>)
      : {};
  } catch {
    return {};
  }
}

export function saveRoomDraft(roomId: string, text: string): Record<string, string> {
  const current = getAllDrafts();
  if (text.trim()) {
    current[roomId] = text;
  } else {
    delete current[roomId];
  }
  try {
    localStorage.setItem(DRAFTS_KEY, JSON.stringify(current));
  } catch {
    // ignore
  }
  return { ...current };
}
