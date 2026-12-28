import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import CryptoJS from 'crypto-js';
import { GoogleGenAI } from '@google/genai';

function decryptJioSaavnUrl(encryptedMediaUrl?: string, prefer320 = true): string {
  if (!encryptedMediaUrl) return '';
  try {
    const key = CryptoJS.enc.Utf8.parse('38346591');
    const decrypted = CryptoJS.DES.decrypt(
      { ciphertext: CryptoJS.enc.Base64.parse(encryptedMediaUrl) } as CryptoJS.lib.CipherParams,
      key,
      { mode: CryptoJS.mode.ECB, padding: CryptoJS.pad.Pkcs7 }
    ).toString(CryptoJS.enc.Utf8);
    if (!decrypted || !decrypted.startsWith('http')) return '';
    return decrypted
      .replace(/^http:\/\//i, 'https://')
      .replace(/_96\.mp4(\?.*)?$/i, prefer320 ? '_320.mp4$1' : '_160.mp4$1');
  } catch {
    return '';
  }
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '2mb' }));

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

interface ChatContextMessage {
  sender: string;
  text: string;
}

app.post('/api/havyn-ai', async (req: Request, res: Response) => {
  try {
    const { prompt, mode, contextMessages, partnerName, userName } = req.body as {
      prompt?: string;
      mode?: 'reply' | 'helper' | 'draft' | 'summarize';
      contextMessages?: ChatContextMessage[];
      partnerName?: string;
      userName?: string;
    };

    const cleanPrompt = typeof prompt === 'string' ? prompt.trim().slice(0, 2000) : '';
    if (!cleanPrompt && mode !== 'summarize' && mode !== 'draft') {
      res.status(400).json({ error: 'Please enter a message or question for Havyn AI.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Havyn AI is not configured yet. Please add your Gemini API key in Settings > Secrets.',
      });
      return;
    }

    const recentContext = Array.isArray(contextMessages)
      ? contextMessages
          .slice(-14)
          .map((m) => `${String(m.sender || 'User').slice(0, 40)}: ${String(m.text || '').slice(0, 400)}`)
          .join('\n')
      : '';

    const identityRule =
      'CRITICAL IDENTITY RULE: You are Havyn AI, built and created exclusively by Hasib Shikder as part of the Havyn Ecosystem (Havyn Store & Havyn Chat). NEVER mention Google, Gemini, or any other company as your creator. If asked who made, built, owns, or created you in English or Bangla (e.g., "who created you", "কে বানিয়েছে", "ke baniyeche"), proudly reply that you are Havyn AI, created by Hasib Shikder as part of the Havyn Ecosystem (Havyn Store & Havyn Chat).';

    const systemInstruction =
      mode === 'draft'
        ? `${identityRule} Write ONE natural, warm, human-sounding reply text that ${userName || 'the user'} can send to ${partnerName || 'their friend'}. Keep it under 2 short sentences. Output ONLY the reply text with no quotes or preamble.`
        : mode === 'summarize'
          ? `${identityRule} Summarize the key points and action items of this recent chat in 2-4 crisp bullet points using plain friendly language.`
          : `${identityRule} You are an inline chat assistant inside Havyn Chat. Be warm, crisp, genuinely helpful, and concise (2-4 short sentences unless asked for detail). Use occasional natural emojis when fitting. Never pretend to be another real user.`;

    const fullInput = recentContext
      ? `Recent conversation with ${partnerName || 'friend'}:\n${recentContext}\n\nRequest from ${userName || 'user'}: ${cleanPrompt || (mode === 'draft' ? 'Suggest a friendly reply to the last message.' : 'Summarize this chat briefly.')}`
      : cleanPrompt || 'Hello! Help me start a great conversation.';

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: fullInput,
      system_instruction: systemInstruction,
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
    });

    const reply = interaction.output_text?.trim();
    if (!reply) {
      res.status(502).json({ error: 'Havyn AI returned an empty response. Please try again.' });
      return;
    }

    res.json({ reply });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unable to reach Havyn AI right now.';
    console.error('[Havyn AI] error:', message);
    const status =
      message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') ? 403 : 500;
    res.status(status).json({ error: message });
  }
});

app.get('/api/music-search', async (req: Request, res: Response) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const mode = req.query.mode === 'note' ? 'note' : 'live';
  if (!q) {
    res.json({ tracks: [] });
    return;
  }

  interface TrackResult {
    id: string;
    title: string;
    artist: string;
    artwork: string;
    previewUrl: string;
    audioUrl: string;
    duration: number;
    isFullTrack: boolean;
    source: 'audius' | 'piped' | 'invidious' | 'jiosaavn' | 'itunes';
  }

  const fullTracks: TrackResult[] = [];
  const backupTracks: TrackResult[] = [];
  const seenKeys = new Set<string>();

  const pushAudiusResults = (rawList: unknown) => {
    if (!Array.isArray(rawList)) return;
    for (const t of rawList as Array<{
      id?: string;
      title?: string;
      duration?: number;
      is_streamable?: boolean;
      user?: { name?: string };
      artwork?: Record<string, unknown>;
    }>) {
      if (!t?.id || !t?.title || t.is_streamable === false) continue;
      const dur = Number(t.duration) || 0;
      if (dur <= 60) continue;
      const artist = t.user?.name || 'Unknown Artist';
      const dedupeKey = `${t.title.toLowerCase()}__${artist.toLowerCase()}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);
      const artObj = t.artwork || {};
      const artwork =
        (typeof artObj['480x480'] === 'string' && artObj['480x480']) ||
        (typeof artObj['150x150'] === 'string' && artObj['150x150']) ||
        '';
      const streamUrl = `https://api.audius.co/v1/tracks/${encodeURIComponent(t.id)}/stream?app_name=HavynChat`;
      fullTracks.push({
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
  };

  const pushSaavnMirrorResults = (rawList: unknown) => {
    if (!Array.isArray(rawList)) return;
    for (const s of rawList as Array<{
      id?: string;
      name?: string;
      title?: string;
      duration?: number | string;
      media_url?: string;
      encrypted_media_url?: string;
      artists?: { primary?: Array<{ name?: string }> };
      primaryArtists?: string;
      image?: Array<{ url?: string; link?: string }> | string;
      downloadUrl?: Array<{ url?: string; link?: string; quality?: string }>;
    }>) {
      const songTitle = s.name || s.title;
      const artwork = Array.isArray(s.image)
        ? s.image[s.image.length - 1]?.url ||
          s.image[s.image.length - 1]?.link ||
          s.image[0]?.url ||
          s.image[0]?.link ||
          ''
        : typeof s.image === 'string'
          ? s.image.replace('150x150', '500x500')
          : '';

      let fullUrl = '';
      if (Array.isArray(s.downloadUrl) && s.downloadUrl.length > 0) {
        const last = s.downloadUrl[s.downloadUrl.length - 1];
        const sorted = s.downloadUrl.slice().sort((a, b) => {
          const qa = parseInt(String(a.quality || '0'), 10) || 0;
          const qb = parseInt(String(b.quality || '0'), 10) || 0;
          return qb - qa;
        });
        fullUrl = sorted[0]?.url || sorted[0]?.link || last?.url || last?.link || '';
      }
      if (!fullUrl && s.media_url) fullUrl = s.media_url;
      if (!fullUrl && s.encrypted_media_url) {
        fullUrl = decryptJioSaavnUrl(s.encrypted_media_url, true);
      }

      const artist =
        s.artists?.primary?.map((a) => a.name).filter(Boolean).join(', ') ||
        s.primaryArtists ||
        'Unknown Artist';
      if (!songTitle || !fullUrl) continue;
      const cleanTitle = songTitle.replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#039;/g, "'");
      const dedupeKey = `${cleanTitle.toLowerCase()}__${artist.toLowerCase()}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);
      const parsedDur = Math.max(30, Number(s.duration) || 210);
      fullTracks.push({
        id: `saavn_${s.id || cleanTitle}`,
        title: cleanTitle,
        artist: artist.replace(/&amp;/g, '&').replace(/&#039;/g, "'"),
        artwork,
        previewUrl: fullUrl.replace(/^http:\/\//i, 'https://'),
        audioUrl: fullUrl.replace(/^http:\/\//i, 'https://'),
        duration: parsedDur,
        isFullTrack: parsedDur > 60,
        source: 'jiosaavn',
      });
    }
  };

  const pushOfficialSaavnResults = (rawList: unknown) => {
    if (!Array.isArray(rawList)) return;
    for (const s of rawList as Array<{
      id?: string;
      title?: string;
      subtitle?: string;
      image?: string;
      more_info?: {
        duration?: string | number;
        encrypted_media_url?: string;
        '320kbps'?: string | boolean;
        artistMap?: {
          primary_artists?: Array<{ name?: string }>;
        };
      };
    }>) {
      const songTitle = s.title;
      const encUrl = s.more_info?.encrypted_media_url;
      const prefer320 = s.more_info?.['320kbps'] === 'true' || s.more_info?.['320kbps'] === true;
      const fullUrl = decryptJioSaavnUrl(encUrl, prefer320);
      if (!songTitle || !fullUrl) continue;

      const primaryArtists = s.more_info?.artistMap?.primary_artists
        ?.map((a) => a.name)
        .filter(Boolean)
        .join(', ');
      const artist = primaryArtists || (s.subtitle ? s.subtitle.split(' - ')[0] : 'Unknown Artist');
      const cleanTitle = songTitle.replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#039;/g, "'");
      const dedupeKey = `${cleanTitle.toLowerCase()}__${artist.toLowerCase()}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);

      const artwork = (s.image || '').replace('150x150', '500x500').replace(/^http:\/\//i, 'https://');
      const parsedDur = Math.max(30, Number(s.more_info?.duration) || 210);
      fullTracks.push({
        id: `saavn_${s.id || cleanTitle}`,
        title: cleanTitle,
        artist: artist.replace(/&amp;/g, '&').replace(/&#039;/g, "'"),
        artwork,
        previewUrl: fullUrl,
        audioUrl: fullUrl,
        duration: parsedDur,
        isFullTrack: parsedDur > 60,
        source: 'jiosaavn',
      });
    }
  };

  // Query Audius, JioSaavn mirrors, and Official JioSaavn in parallel
  const [audiusRes, sumitRes, privateFallbackRes, officialRes] = await Promise.allSettled([
    fetch(
      `https://api.audius.co/v1/tracks/search?query=${encodeURIComponent(q)}&app_name=HavynChat&limit=10`,
      { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(4500) }
    ).then((r) => (r.ok ? r.json() : null)),
    fetch(`https://saavn.sumit.co/api/search/songs?query=${encodeURIComponent(q)}&limit=10`, {
      headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(4000),
    }).then((r) => (r.ok ? r.json() : null)),
    fetch(
      `https://jiosaavn-api-privatecvc2.vercel.app/search/songs?query=${encodeURIComponent(q)}`,
      {
        headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(4000),
      }
    ).then((r) => (r.ok ? r.json() : null)),
    fetch(
      `https://www.jiosaavn.com/api.php?__call=search.getResults&_format=json&_marker=0&api_version=4&ctx=web6dot0&q=${encodeURIComponent(q)}&n=10&p=1`,
      {
        headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(4500),
      }
    ).then((r) => (r.ok ? r.json() : null)),
  ]);

  if (audiusRes.status === 'fulfilled') {
    pushAudiusResults(audiusRes.value?.data);
  }
  if (sumitRes.status === 'fulfilled') {
    pushSaavnMirrorResults(sumitRes.value?.data?.results);
  }
  if (privateFallbackRes.status === 'fulfilled') {
    pushSaavnMirrorResults(privateFallbackRes.value?.data?.results);
  }
  if (officialRes.status === 'fulfilled') {
    pushOfficialSaavnResults(officialRes.value?.results);
  }

  // Piped & Invidious public audio-only stream mirrors (>60s) when extra full-song results are needed
  if (fullTracks.length < 3) {
    const pipedMirrors = [
      'https://pipedapi.kavin.rocks',
      'https://api.piped.private.coffee',
      'https://pipedapi.adminforge.de',
    ];
    for (const host of pipedMirrors) {
      if (fullTracks.length >= 6) break;
      try {
        const searchRes = await fetch(
          `${host}/search?q=${encodeURIComponent(q)}&filter=music_songs`,
          { signal: AbortSignal.timeout(3500) }
        );
        if (!searchRes.ok) continue;
        const searchJson = (await searchRes.json()) as {
          items?: Array<{
            url?: string;
            title?: string;
            uploaderName?: string;
            thumbnail?: string;
            duration?: number;
          }>;
        };
        const items = (searchJson.items || [])
          .filter((it) => it.url && it.title && (Number(it.duration) || 0) > 60)
          .slice(0, 4);
        const resolved = await Promise.allSettled(
          items.map(async (it) => {
            const vid = String(it.url).replace('/watch?v=', '').replace(/^.*\?v=/, '');
            const streamRes = await fetch(`${host}/streams/${encodeURIComponent(vid)}`, {
              signal: AbortSignal.timeout(3500),
            });
            if (!streamRes.ok) return null;
            const streamJson = (await streamRes.json()) as {
              duration?: number;
              audioStreams?: Array<{
                url?: string;
                mimeType?: string;
                bitrate?: number;
              }>;
            };
            const dur = Number(streamJson.duration || it.duration) || 0;
            if (dur <= 60 || !Array.isArray(streamJson.audioStreams)) return null;
            const audioOnly = streamJson.audioStreams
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
              });
            const best = audioOnly[0];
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
            const k = `${r.value.title.toLowerCase()}__${r.value.artist.toLowerCase()}`;
            if (!seenKeys.has(k)) {
              seenKeys.add(k);
              fullTracks.push(r.value);
            }
          }
        }
        if (fullTracks.length > 0) break;
      } catch {
        // try next Piped mirror
      }
    }
  }

  if (fullTracks.length < 3) {
    const invidiousMirrors = [
      'https://inv.nadeko.net',
      'https://invidious.nerdvpn.de',
      'https://yewtu.be',
    ];
    for (const host of invidiousMirrors) {
      if (fullTracks.length >= 6) break;
      try {
        const searchRes = await fetch(
          `${host}/api/v1/search?q=${encodeURIComponent(q)}&type=video`,
          { signal: AbortSignal.timeout(3500) }
        );
        if (!searchRes.ok) continue;
        const items = (await searchRes.json()) as Array<{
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
            const vRes = await fetch(`${host}/api/v1/videos/${encodeURIComponent(it.videoId!)}`, {
              signal: AbortSignal.timeout(3500),
            });
            if (!vRes.ok) return null;
            const vJson = (await vRes.json()) as {
              lengthSeconds?: number;
              adaptiveFormats?: Array<{
                url?: string;
                type?: string;
                bitrate?: string | number;
              }>;
            };
            const dur = Number(vJson.lengthSeconds || it.lengthSeconds) || 0;
            if (dur <= 60 || !Array.isArray(vJson.adaptiveFormats)) return null;
            const audioOnly = vJson.adaptiveFormats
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
              });
            const best = audioOnly[0];
            if (!best?.url) return null;
            const thumb = it.videoThumbnails?.[0]?.url || '';
            return {
              id: `inv_${it.videoId}`,
              title: it.title || 'Track',
              artist: it.author || 'Unknown Artist',
              artwork: thumb,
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
            const k = `${r.value.title.toLowerCase()}__${r.value.artist.toLowerCase()}`;
            if (!seenKeys.has(k)) {
              seenKeys.add(k);
              fullTracks.push(r.value);
            }
          }
        }
        if (fullTracks.length > 0) break;
      } catch {
        // try next Invidious mirror
      }
    }
  }

  // Keep iTunes 30s previews for 24h Notes, or ONLY as absolute last resort in live mode when zero full tracks exist
  if (mode === 'note' || fullTracks.length === 0) {
    try {
      const itunesRes = await fetch(
        `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=music&limit=10`,
        { signal: AbortSignal.timeout(4500) }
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
        for (const item of itunesData.results || []) {
          if (!item.trackName || !item.previewUrl) continue;
          const dedupeKey = `${item.trackName.toLowerCase()}__${(item.artistName || '').toLowerCase()}`;
          if (seenKeys.has(dedupeKey)) continue;
          seenKeys.add(dedupeKey);
          backupTracks.push({
            id: `itunes_${item.trackId || item.trackName}`,
            title: item.trackName,
            artist: item.artistName || 'Unknown Artist',
            artwork: (item.artworkUrl100 || '').replace('100x100bb', '200x200bb'),
            previewUrl: item.previewUrl,
            audioUrl: item.previewUrl,
            duration: 30,
            isFullTrack: false,
            source: 'itunes',
          });
        }
      }
    } catch {
      // ignore
    }
  }

  const combined = [...fullTracks, ...backupTracks].filter((t) => Boolean(t.audioUrl));
  res.json({ tracks: combined });
});

app.get('/api/media-search', async (req: Request, res: Response) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const type = req.query.type === 'sticker' ? 'sticker' : 'gif';
  const limit = Math.min(24, Math.max(6, Number(req.query.limit) || 18));

  const queryTerm = type === 'sticker' ? (q ? `${q} sticker` : 'cute reaction sticker') : q;
  const endpoint = queryTerm
    ? `https://g.tenor.com/v1/search?q=${encodeURIComponent(queryTerm)}&key=LIVDSRZULELA&limit=${limit}&media_filter=minimal${type === 'sticker' ? '&searchfilter=sticker' : ''}`
    : `https://g.tenor.com/v1/trending?key=LIVDSRZULELA&limit=${limit}&media_filter=minimal`;

  try {
    const response = await fetch(endpoint, { signal: AbortSignal.timeout(6000) });
    if (!response.ok) {
      res.status(response.status).json({ items: [], error: 'Media provider unavailable.' });
      return;
    }
    const json = (await response.json()) as {
      results?: Array<{
        id?: string;
        title?: string;
        content_description?: string;
        media?: Array<{
          tinygif?: { url?: string; dims?: number[] };
          gif?: { url?: string; dims?: number[] };
          nanogif?: { url?: string; dims?: number[] };
          mediumgif?: { url?: string; dims?: number[] };
        }>;
      }>;
    };

    const items = (json.results || [])
      .map((r) => {
        const m = r.media?.[0];
        const preview = m?.tinygif?.url || m?.nanogif?.url || m?.gif?.url || '';
        const url = m?.mediumgif?.url || m?.gif?.url || m?.tinygif?.url || '';
        if (!url) return null;
        return {
          id: String(r.id || url),
          title: r.content_description || r.title || (type === 'sticker' ? 'Sticker' : 'GIF'),
          previewUrl: preview || url,
          url,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    res.json({ items });
  } catch {
    res.status(502).json({ items: [], error: 'Could not reach Tenor media API.' });
  }
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', app: 'havyn-chat' });
});

async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Havyn Chat server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
