import type { NoteMusicTrack } from '../types';

const BYOK_KEY_STORAGE = 'havyn_ai_byok_key';

export function getStoredAiKey(): string {
  try {
    return (localStorage.getItem(BYOK_KEY_STORAGE) || '').trim();
  } catch {
    return '';
  }
}

export function saveStoredAiKey(key: string): void {
  try {
    const clean = key.trim();
    if (clean) localStorage.setItem(BYOK_KEY_STORAGE, clean);
    else localStorage.removeItem(BYOK_KEY_STORAGE);
  } catch {
    // ignore storage errors
  }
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
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(pattern);
    }
  } catch {
    // ignore
  }
}

/**
 * APK-safe Havyn AI caller:
 * 1) Tries Express proxy (/api/havyn-ai) first.
 * 2) If unreachable (e.g., compiled static Android APK), falls back to calling
 *    Google's REST API directly using the user's locally saved BYOK key.
 */
export async function callHavynAi(payload: HavynAiRequestPayload): Promise<string> {
  // 1. Try server-side proxy first
  try {
    const res = await fetch('/api/havyn-ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const data = (await res.json()) as { reply?: string };
      if (data?.reply) return String(data.reply).trim();
    } else if (res.status !== 404 && res.status !== 502 && res.status !== 503 && res.status !== 405) {
      // Surface explicit validation errors if no BYOK key exists
      const byok = getStoredAiKey();
      if (!byok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || 'Havyn AI request failed.');
      }
    }
  } catch (err) {
    // Network error or static APK build — continue to BYOK direct fallback
    if (err instanceof Error && /Havyn AI request failed/i.test(err.message) && !getStoredAiKey()) {
      throw err;
    }
  }

  // 2. Direct client-side BYOK fallback for standalone Android APK builds
  const apiKey = getStoredAiKey();
  if (!apiKey) {
    throw new Error(
      'Havyn AI server is unavailable here. Add your AI Access Key in Menu → AI Access Key to enable direct replies.'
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
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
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
 * 1) Tries Express proxy (/api/music-search) first.
 * 2) If unreachable on mobile APK, falls back directly to public CORS-friendly
 *    JioSaavn mirrors, then iTunes Search API.
 */
export async function searchMusicApkSafe(query: string): Promise<NoteMusicTrack[]> {
  const clean = query.trim();
  if (!clean) return [];

  // 1. Server proxy first
  try {
    const res = await fetch(`/api/music-search?q=${encodeURIComponent(clean)}`);
    if (res.ok) {
      const data = (await res.json()) as { tracks?: NoteMusicTrack[] };
      const list = (data.tracks || []).filter((t) => Boolean(t.audioUrl || t.previewUrl));
      if (list.length > 0) return list;
    }
  } catch {
    // Fall through to client-side CORS-friendly search
  }

  // 2. Direct client-side JioSaavn public mirrors
  const saavnEndpoints = [
    `https://saavn.sumit.co/api/search/songs?query=${encodeURIComponent(clean)}&limit=10`,
    `https://jiosaavn-api-privatecvc2.vercel.app/search/songs?query=${encodeURIComponent(clean)}`,
  ];

  const collected: NoteMusicTrack[] = [];
  const seen = new Set<string>();

  for (const endpoint of saavnEndpoints) {
    try {
      const res = await fetch(endpoint, { signal: AbortSignal.timeout(4500) });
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
          isFullTrack: dur > 45,
          source: 'jiosaavn',
        });
      }
      if (collected.length > 0) return collected;
    } catch {
      // try next mirror
    }
  }

  // 3. Final fallback: iTunes Search API (CORS-friendly)
  try {
    const itunesRes = await fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(clean)}&media=music&limit=10`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (!itunesRes.ok) return [];
    const itunesData = (await itunesRes.json()) as {
      results?: Array<{
        trackId?: number;
        trackName?: string;
        artistName?: string;
        artworkUrl100?: string;
        previewUrl?: string;
      }>;
    };
    return (itunesData.results || [])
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
  } catch {
    return [];
  }
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
