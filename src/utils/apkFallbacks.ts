import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import type { NoteMusicTrack } from '../types';

const BYOK_KEY_STORAGE = 'havyn_ai_byok_key';

export function isStandaloneApk(): boolean {
  try {
    if (typeof Capacitor !== 'undefined' && typeof Capacitor.isNativePlatform === 'function') {
      if (Capacitor.isNativePlatform()) return true;
    }
  } catch {
    // ignore Capacitor bridge errors
  }
  try {
    if (typeof window !== 'undefined' && window.location) {
      const proto = window.location.protocol;
      if (proto === 'capacitor:' || proto === 'file:') return true;
    }
  } catch {
    // ignore
  }
  return false;
}

function getEnvGeminiKey(): string {
  try {
    const env = (import.meta as { env?: Record<string, string | undefined> })?.env;
    return (env?.VITE_GEMINI_API_KEY || '').trim();
  } catch {
    return '';
  }
}

export function getStoredAiKey(): string {
  try {
    return (typeof localStorage !== 'undefined' ? localStorage.getItem(BYOK_KEY_STORAGE) || '' : '').trim();
  } catch {
    return '';
  }
}

function getEffectiveAiKey(): string {
  return getStoredAiKey() || getEnvGeminiKey();
}

export function saveStoredAiKey(key: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const clean = key.trim();
    if (clean) localStorage.setItem(BYOK_KEY_STORAGE, clean);
    else localStorage.removeItem(BYOK_KEY_STORAGE);
  } catch {
    // ignore storage errors
  }
}

function createTimeoutSignal(ms: number): AbortSignal | undefined {
  try {
    if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
      return AbortSignal.timeout(ms);
    }
    if (typeof AbortController !== 'undefined') {
      const controller = new AbortController();
      window.setTimeout(() => controller.abort(), ms);
      return controller.signal;
    }
  } catch {
    // fallback if WebView lacks AbortController
  }
  return undefined;
}

export interface HavynAiRequestPayload {
  prompt: string;
  mode: 'helper' | 'draft' | 'summarize' | 'reply';
  contextMessages?: Array<{ sender: string; text: string }>;
  partnerName?: string;
  userName?: string;
}

/**
 * Triggers subtle native haptic feedback when supported by the device/webview.
 */
export function triggerHaptic(pattern: number | number[] = 10): void {
  try {
    if (
      typeof Capacitor !== 'undefined' &&
      typeof Capacitor.isNativePlatform === 'function' &&
      Capacitor.isNativePlatform() &&
      typeof Capacitor.isPluginAvailable === 'function' &&
      Capacitor.isPluginAvailable('Haptics')
    ) {
      Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
      return;
    }
  } catch {
    // ignore native haptics bridge error
  }
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(pattern);
    }
  } catch {
    // ignore
  }
}

/**
 * APK-safe Havyn AI caller:
 * 1) In web dev/server mode, tries Express proxy (/api/havyn-ai) first.
 * 2) In standalone Capacitor Android APK (or when proxy unavailable), calls Google's official
 *    REST endpoint directly using the user's locally saved BYOK key (or VITE_GEMINI_API_KEY fallback).
 */
export async function callHavynAi(payload: HavynAiRequestPayload): Promise<string> {
  // 1. Try server-side proxy ONLY when not running inside standalone APK
  if (!isStandaloneApk()) {
    try {
      const res = await fetch('/api/havyn-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: createTimeoutSignal(12000),
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = (await res.json()) as { reply?: string };
        if (data?.reply) return String(data.reply).trim();
      } else if (
        contentType.includes('application/json') &&
        res.status !== 404 &&
        res.status !== 502 &&
        res.status !== 503 &&
        res.status !== 405
      ) {
        const effective = getEffectiveAiKey();
        if (!effective) {
          const errData = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(errData.error || 'Havyn AI request failed.');
        }
      }
    } catch (err) {
      if (
        err instanceof Error &&
        /Havyn AI request failed/i.test(err.message) &&
        !getEffectiveAiKey()
      ) {
        throw err;
      }
    }
  }

  // 2. Direct client-side REST call for standalone Android APK & fallback mode
  const apiKey = getEffectiveAiKey();
  if (!apiKey) {
    throw new Error(
      'Add your Gemini API Key in Menu → AI Access Key to enable Havyn AI replies on standalone APK.'
    );
  }

  const identityRule =
    'CRITICAL IDENTITY RULE: You are Havyn AI, built exclusively by Hasib Shikder as part of the Havyn Ecosystem (Havyn Store & Havyn Chat). NEVER mention Google, Gemini, or any other company as your creator.';

  const systemInstruction =
    payload.mode === 'draft'
      ? `${identityRule} Write ONE natural, warm, human-sounding reply text that ${payload.userName || 'the user'} can send to ${payload.partnerName || 'their friend'}. Keep it under 2 short sentences. Output ONLY the reply text with no quotes or preamble.`
      : payload.mode === 'summarize'
        ? `${identityRule} Summarize the key points and action items of this recent chat in 2-4 crisp bullet points using plain friendly language.`
        : `${identityRule} You are an inline chat assistant inside Havyn Chat. Be warm, crisp, genuinely helpful, and concise (2-4 short sentences unless asked for detail).`;

  const recentContext = Array.isArray(payload.contextMessages)
    ? payload.contextMessages
        .slice(-12)
        .map((m) => `${m.sender}: ${m.text}`)
        .join('\n')
    : '';

  const fullText = recentContext
    ? `Recent conversation with ${payload.partnerName || 'friend'}:\n${recentContext}\n\nRequest from ${payload.userName || 'user'}: ${payload.prompt || (payload.mode === 'draft' ? 'Suggest a friendly reply to the last message.' : 'Summarize this chat briefly.')}`
    : payload.prompt || 'Hello! Help me start a great conversation.';

  const directRes = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: 'user', parts: [{ text: fullText }] }],
        generationConfig: { temperature: 0.7, maxOutputTokens: 512 },
      }),
    }
  );

  const json = (await directRes.json().catch(() => ({}))) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    error?: { message?: string };
  };

  if (!directRes.ok) {
    throw new Error(json.error?.message || 'Could not reach AI service with your saved key.');
  }

  const reply = json.candidates?.[0]?.content?.parts
    ?.map((p) => p.text || '')
    .join('')
    .trim();

  if (!reply) {
    throw new Error('Havyn AI returned an empty response. Please try again.');
  }
  return reply;
}

/**
 * APK-safe Music Search:
 * 1) Tries Express proxy (/api/music-search) first when available.
 * 2) Direct client-side Audius Public Discovery API (full tracks > 60s, CORS-friendly).
 * 3) Direct client-side Piped & Invidious public audio-only mirrors (audio/mp4 or audio/webm, > 60s).
 * 4) Direct JioSaavn mirrors.
 * 5) iTunes 30s preview fallback ONLY for 24h Notes (`mode === 'note'`) or as absolute last resort when zero full tracks exist.
 */
export async function searchMusicApkSafe(
  query: string,
  options?: { mode?: 'live' | 'note' }
): Promise<NoteMusicTrack[]> {
  const clean = query.trim();
  if (!clean) return [];
  const mode = options?.mode === 'note' ? 'note' : 'live';

  // 1. Express proxy first ONLY when not inside standalone APK
  if (!isStandaloneApk()) {
    try {
      const res = await fetch(
        `/api/music-search?q=${encodeURIComponent(clean)}&mode=${encodeURIComponent(mode)}`,
        { signal: createTimeoutSignal(5500) }
      );
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = (await res.json()) as { tracks?: NoteMusicTrack[] };
        const list = (data.tracks || []).filter((t) => Boolean(t.audioUrl || t.previewUrl));
        if (mode === 'live') {
          const fullOnly = list.filter((t) => t.isFullTrack && (t.duration || 0) > 60);
          if (fullOnly.length > 0) return fullOnly;
        }
        if (list.length > 0) return list;
      }
    } catch {
      // Standalone APK or proxy offline -> use direct CORS-friendly providers
    }
  }

  const collected: NoteMusicTrack[] = [];
  const seen = new Set<string>();

  // 2. Primary APK Full-Track Provider: Audius Public Discovery API
  try {
    const audiusRes = await fetch(
      `https://api.audius.co/v1/tracks/search?query=${encodeURIComponent(clean)}&app_name=HavynChat&limit=10`,
      { signal: createTimeoutSignal(4500) }
    );
    if (audiusRes.ok) {
      const audiusJson = (await audiusRes.json()) as {
        data?: Array<{
          id?: string;
          title?: string;
          duration?: number;
          is_streamable?: boolean;
          user?: { name?: string };
          artwork?: Record<string, unknown>;
        }>;
      };
      for (const t of audiusJson.data || []) {
        if (!t?.id || !t?.title || t.is_streamable === false) continue;
        const dur = Number(t.duration) || 0;
        if (dur <= 60) continue;
        const artist = t.user?.name || 'Unknown Artist';
        const key = `${t.title.toLowerCase()}__${artist.toLowerCase()}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const artObj = t.artwork || {};
        const artwork =
          (typeof artObj['480x480'] === 'string' && artObj['480x480']) ||
          (typeof artObj['150x150'] === 'string' && artObj['150x150']) ||
          '';
        const streamUrl = `https://api.audius.co/v1/tracks/${encodeURIComponent(t.id)}/stream?app_name=HavynChat`;
        collected.push({
          id: `audius_${t.id}`,
          title: t.title,
          artist,
          artwork,
          previewUrl: streamUrl,
          audioUrl: streamUrl,
          duration: Math.round(dur),
          isFullTrack: true,
          source: 'audius',
        });
      }
    }
  } catch {
    // try next full-track provider
  }

  // 3. Secondary Full-Track Providers: Piped & Invidious audio-only stream mirrors (>60s)
  if (collected.length < 4) {
    const pipedMirrors = [
      'https://pipedapi.kavin.rocks',
      'https://api.piped.private.coffee',
      'https://pipedapi.adminforge.de',
    ];
    for (const host of pipedMirrors) {
      if (collected.length >= 6) break;
      try {
        const res = await fetch(
          `${host}/search?q=${encodeURIComponent(clean)}&filter=music_songs`,
          { signal: createTimeoutSignal(3500) }
        );
        if (!res.ok) continue;
        const json = (await res.json()) as {
          items?: Array<{
            url?: string;
            title?: string;
            uploaderName?: string;
            thumbnail?: string;
            duration?: number;
          }>;
        };
        const items = (json.items || [])
          .filter((it) => it.url && it.title && (Number(it.duration) || 0) > 60)
          .slice(0, 4);
        const resolved = await Promise.allSettled(
          items.map(async (it) => {
            const vid = String(it.url).replace('/watch?v=', '').replace(/^.*\?v=/, '');
            const sr = await fetch(`${host}/streams/${encodeURIComponent(vid)}`, {
              signal: createTimeoutSignal(3500),
            });
            if (!sr.ok) return null;
            const sj = (await sr.json()) as {
              duration?: number;
              audioStreams?: Array<{ url?: string; mimeType?: string; bitrate?: number }>;
            };
            const dur = Number(sj.duration || it.duration) || 0;
            if (dur <= 60 || !Array.isArray(sj.audioStreams)) return null;
            const best = sj.audioStreams
              .filter(
                (a) =>
                  a.url &&
                  a.mimeType &&
                  (a.mimeType.includes('audio/mp4') || a.mimeType.includes('audio/webm'))
              )
              .sort((a, b) => {
                const aMp4 = a.mimeType?.includes('audio/mp4') ? 1 : 0;
                const bMp4 = b.mimeType?.includes('audio/mp4') ? 1 : 0;
                if (aMp4 !== bMp4) return bMp4 - aMp4;
                return (b.bitrate || 0) - (a.bitrate || 0);
              })[0];
            if (!best?.url) return null;
            return {
              id: `piped_${vid}`,
              title: it.title || 'Track',
              artist: it.uploaderName || 'Unknown Artist',
              artwork: it.thumbnail || '',
              previewUrl: best.url,
              audioUrl: best.url,
              duration: Math.round(dur),
              isFullTrack: true,
              source: 'piped' as const,
            };
          })
        );
        for (const r of resolved) {
          if (r.status === 'fulfilled' && r.value) {
            const key = `${r.value.title.toLowerCase()}__${r.value.artist.toLowerCase()}`;
            if (!seen.has(key)) {
              seen.add(key);
              collected.push(r.value);
            }
          }
        }
        if (collected.length > 0) break;
      } catch {
        // try next mirror
      }
    }
  }

  if (collected.length < 4) {
    const invidiousMirrors = [
      'https://inv.nadeko.net',
      'https://invidious.nerdvpn.de',
      'https://yewtu.be',
    ];
    for (const host of invidiousMirrors) {
      if (collected.length >= 6) break;
      try {
        const res = await fetch(
          `${host}/api/v1/search?q=${encodeURIComponent(clean)}&type=video`,
          { signal: createTimeoutSignal(3500) }
        );
        if (!res.ok) continue;
        const items = (await res.json()) as Array<{
          videoId?: string;
          title?: string;
          author?: string;
          lengthSeconds?: number;
          videoThumbnails?: Array<{ url?: string }>;
        }>;
        const candidates = (Array.isArray(items) ? items : [])
          .filter((it) => it.videoId && it.title && (Number(it.lengthSeconds) || 0) > 60)
          .slice(0, 4);
        const resolved = await Promise.allSettled(
          candidates.map(async (it) => {
            const vr = await fetch(`${host}/api/v1/videos/${encodeURIComponent(it.videoId!)}`, {
              signal: createTimeoutSignal(3500),
            });
            if (!vr.ok) return null;
            const vj = (await vr.json()) as {
              lengthSeconds?: number;
              adaptiveFormats?: Array<{ url?: string; type?: string; bitrate?: string | number }>;
            };
            const dur = Number(vj.lengthSeconds || it.lengthSeconds) || 0;
            if (dur <= 60 || !Array.isArray(vj.adaptiveFormats)) return null;
            const best = vj.adaptiveFormats
              .filter(
                (a) =>
                  a.url &&
                  a.type &&
                  (a.type.includes('audio/mp4') || a.type.includes('audio/webm'))
              )
              .sort((a, b) => {
                const aMp4 = a.type?.includes('audio/mp4') ? 1 : 0;
                const bMp4 = b.type?.includes('audio/mp4') ? 1 : 0;
                if (aMp4 !== bMp4) return bMp4 - aMp4;
                return (Number(b.bitrate) || 0) - (Number(a.bitrate) || 0);
              })[0];
            if (!best?.url) return null;
            return {
              id: `inv_${it.videoId}`,
              title: it.title || 'Track',
              artist: it.author || 'Unknown Artist',
              artwork: it.videoThumbnails?.[0]?.url || '',
              previewUrl: best.url,
              audioUrl: best.url,
              duration: Math.round(dur),
              isFullTrack: true,
              source: 'invidious' as const,
            };
          })
        );
        for (const r of resolved) {
          if (r.status === 'fulfilled' && r.value) {
            const key = `${r.value.title.toLowerCase()}__${r.value.artist.toLowerCase()}`;
            if (!seen.has(key)) {
              seen.add(key);
              collected.push(r.value);
            }
          }
        }
        if (collected.length > 0) break;
      } catch {
        // try next mirror
      }
    }
  }

  // 4. JioSaavn public mirrors
  if (collected.length < 4) {
    const saavnEndpoints = [
      `https://saavn.sumit.co/api/search/songs?query=${encodeURIComponent(clean)}&limit=10`,
      `https://jiosaavn-api-privatecvc2.vercel.app/search/songs?query=${encodeURIComponent(clean)}`,
    ];

    for (const endpoint of saavnEndpoints) {
      try {
        const res = await fetch(endpoint, { signal: createTimeoutSignal(3500) });
        if (!res.ok) continue;
        const json = (await res.json()) as {
          data?: {
            results?: Array<{
              id?: string;
              name?: string;
              title?: string;
              duration?: number | string;
              media_url?: string;
              primaryArtists?: string;
              artists?: { primary?: Array<{ name?: string }> };
              image?: Array<{ url?: string; link?: string }> | string;
              downloadUrl?: Array<{ url?: string; link?: string; quality?: string }>;
            }>;
          };
        };
        const results = json?.data?.results || [];
        for (const s of results) {
          const title = (s.name || s.title || '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#039;/g, "'");
          const artist = (
            s.artists?.primary?.map((a) => a.name).filter(Boolean).join(', ') ||
            s.primaryArtists ||
            'Unknown Artist'
          )
            .replace(/&amp;/g, '&')
            .replace(/&#039;/g, "'");
          let fullUrl = '';
          if (Array.isArray(s.downloadUrl) && s.downloadUrl.length > 0) {
            const sorted = s.downloadUrl.slice().sort((a, b) => {
              const qa = parseInt(String(a.quality || '0'), 10) || 0;
              const qb = parseInt(String(b.quality || '0'), 10) || 0;
              return qb - qa;
            });
            fullUrl = sorted[0]?.url || sorted[0]?.link || '';
          }
          if (!fullUrl && s.media_url) fullUrl = s.media_url;
          if (!title || !fullUrl) continue;
          const key = `${title.toLowerCase()}__${artist.toLowerCase()}`;
          if (seen.has(key)) continue;
          seen.add(key);
          const artwork = Array.isArray(s.image)
            ? s.image[s.image.length - 1]?.url ||
              s.image[s.image.length - 1]?.link ||
              s.image[0]?.url ||
              ''
            : typeof s.image === 'string'
              ? s.image.replace('150x150', '500x500')
              : '';
          const dur = Math.max(30, Number(s.duration) || 210);
          collected.push({
            id: `saavn_${s.id || title}`,
            title,
            artist,
            artwork,
            previewUrl: fullUrl.replace(/^http:\/\//i, 'https://'),
            audioUrl: fullUrl.replace(/^http:\/\//i, 'https://'),
            duration: dur,
            isFullTrack: dur > 60,
            source: 'jiosaavn',
          });
        }
        if (collected.length > 0) break;
      } catch {
        // try next mirror
      }
    }
  }

  if (mode === 'live' && collected.length > 0) {
    return collected;
  }

  // 5. Final fallback: iTunes 30s previews (for 24h Notes, or absolute last resort if zero full tracks found)
  try {
    const itunesRes = await fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(clean)}&media=music&limit=10`,
      { signal: createTimeoutSignal(4500) }
    );
    if (itunesRes.ok) {
      const itunesData = (await itunesRes.json()) as {
        results?: Array<{
          trackId?: number;
          trackName?: string;
          artistName?: string;
          artworkUrl100?: string;
          previewUrl?: string;
        }>;
      };
      const itunesTracks = (itunesData.results || [])
        .filter((item) => item.trackName && item.previewUrl)
        .map((item) => ({
          id: `itunes_${item.trackId || item.trackName}`,
          title: item.trackName || '',
          artist: item.artistName || 'Unknown Artist',
          artwork: (item.artworkUrl100 || '').replace('100x100bb', '200x200bb'),
          previewUrl: item.previewUrl || '',
          audioUrl: item.previewUrl || '',
          duration: 30,
          isFullTrack: false,
          source: 'itunes' as const,
        }));
      return [...collected, ...itunesTracks];
    }
  } catch {
    // ignore
  }
  return collected;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
