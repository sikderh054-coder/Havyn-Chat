import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import EmojiPickerLib, { EmojiStyle, Theme, type EmojiClickData } from 'emoji-picker-react';
import { Search, X } from 'lucide-react';
import {
  VERIFIED_GIPHY_GIFS,
  VERIFIED_TRANSPARENT_STICKERS,
  type RealMediaItem,
} from '../data/localStickers';
import { AppleEmojiGlyph } from './AppleEmoji';
import type { SendEffectType } from '../types';

const SEND_EFFECTS: Array<{ id: SendEffectType; label: string; emoji: string; accent: string }> = [
  { id: 'love', label: 'Love', emoji: '❤️', accent: 'from-[#FF2D55] to-[#FF6B9E]' },
  { id: 'gift', label: 'Gift Box', emoji: '🎁', accent: 'from-[#AF52DE] to-[#FF3D8E]' },
  { id: 'fire', label: 'Fire', emoji: '🔥', accent: 'from-[#FF6B00] to-[#FFB800]' },
  { id: 'celebration', label: 'Celebrate', emoji: '🎉', accent: 'from-[#0095F6] to-[#34C759]' },
];

type MediaTab = 'emoji' | 'sticker' | 'gif';

const GIPHY_KEY = 'dc6zaTOxFJmzC';

const EMOJI_SEARCH_INDEX: Array<{ emoji: string; keywords: string }> = [
  { emoji: '😀', keywords: 'smile grin happy face' },
  { emoji: '😂', keywords: 'laugh cry tears lol funny' },
  { emoji: '🥹', keywords: 'holding back tears proud emotional cute' },
  { emoji: '😍', keywords: 'love heart eyes crush adore' },
  { emoji: '🥰', keywords: 'love hearts blush warm smiling' },
  { emoji: '😘', keywords: 'kiss heart love' },
  { emoji: '😊', keywords: 'blush smile happy shy' },
  { emoji: '😎', keywords: 'cool sunglasses vibe' },
  { emoji: '🤩', keywords: 'star struck excited amazed wow' },
  { emoji: '🥳', keywords: 'party celebrate birthday woo' },
  { emoji: '😢', keywords: 'cry sad tear' },
  { emoji: '😭', keywords: 'sob loud cry sad tears' },
  { emoji: '😡', keywords: 'angry mad rage' },
  { emoji: '😱', keywords: 'shock scared omg scream' },
  { emoji: '🤯', keywords: 'mind blown shocked crazy' },
  { emoji: '🤔', keywords: 'think hmm wonder' },
  { emoji: '🤫', keywords: 'shh quiet secret' },
  { emoji: '🤭', keywords: 'oops giggle cover mouth' },
  { emoji: '😴', keywords: 'sleep tired zzz night' },
  { emoji: '🤗', keywords: 'hug warm hands' },
  { emoji: '🥺', keywords: 'pleading puppy eyes please cute' },
  { emoji: '😌', keywords: 'relieved peaceful calm' },
  { emoji: '😏', keywords: 'smirk playful' },
  { emoji: '🙄', keywords: 'eye roll whatever' },
  { emoji: '❤️', keywords: 'red heart love romance' },
  { emoji: '💗', keywords: 'pink heart growing love' },
  { emoji: '💖', keywords: 'sparkle heart love' },
  { emoji: '💕', keywords: 'two hearts love' },
  { emoji: '💔', keywords: 'broken heart sad breakup' },
  { emoji: '🔥', keywords: 'fire lit hot amazing flame' },
  { emoji: '✨', keywords: 'sparkle magic shine stars' },
  { emoji: '💯', keywords: 'hundred perfect true facts' },
  { emoji: '⭐', keywords: 'star favorite gold' },
  { emoji: '🎉', keywords: 'party confetti celebrate congrats' },
  { emoji: '🎶', keywords: 'music song notes vibe' },
  { emoji: '🎧', keywords: 'headphones music listen song' },
  { emoji: '👍', keywords: 'thumbs up yes good ok like' },
  { emoji: '👎', keywords: 'thumbs down no bad dislike' },
  { emoji: '👏', keywords: 'clap bravo applause congrats' },
  { emoji: '🙌', keywords: 'hands up praise hooray celebrate' },
  { emoji: '🙏', keywords: 'pray please thanks grateful namaste' },
  { emoji: '🤝', keywords: 'handshake deal agree' },
  { emoji: '✌️', keywords: 'peace victory two chill' },
  { emoji: '🤞', keywords: 'fingers crossed luck hope' },
  { emoji: '🫶', keywords: 'heart hands love appreciate' },
  { emoji: '👋', keywords: 'wave hi hello bye hey' },
  { emoji: '💪', keywords: 'muscle strong gym flex' },
  { emoji: '☕', keywords: 'coffee cafe morning latte' },
  { emoji: '🍵', keywords: 'tea matcha drink' },
  { emoji: '🍕', keywords: 'pizza food slice dinner' },
  { emoji: '🎂', keywords: 'cake birthday party dessert' },
  { emoji: '🌹', keywords: 'rose flower love red' },
  { emoji: '🌸', keywords: 'cherry blossom flower pink spring' },
  { emoji: '🌙', keywords: 'moon night crescent sleep' },
  { emoji: '☀️', keywords: 'sun sunny morning bright' },
  { emoji: '🚀', keywords: 'rocket launch space fast' },
  { emoji: '📸', keywords: 'camera photo pic selfie' },
  { emoji: '🎁', keywords: 'gift present birthday box' },
  { emoji: '👑', keywords: 'crown king queen royalty' },
];

interface EmojiPickerProps {
  onSelect: (emoji: string) => void;
  onSelectGif?: (url: string, title?: string) => void;
  onSelectSticker?: (url: string, title?: string) => void;
  onSendWithEffect?: (effect: SendEffectType) => void;
  hasDraftText?: boolean;
  onClose: () => void;
  darkMode?: boolean;
}

export function EmojiPicker({
  onSelect,
  onSelectGif,
  onSelectSticker,
  onSendWithEffect,
  hasDraftText = false,
  onClose,
  darkMode = false,
}: EmojiPickerProps) {
  const [tab, setTab] = useState<MediaTab>('emoji');
  const [query, setQuery] = useState('');
  const [liveGifs, setLiveGifs] = useState<RealMediaItem[] | null>(null);
  const [liveStickers, setLiveStickers] = useState<RealMediaItem[] | null>(null);

  const q = query.trim().toLowerCase();

  // Attempt live Giphy API; seamlessly keep verified real animated GIFs / transparent WebP stickers if Giphy rejects public key
  useEffect(() => {
    if (tab === 'emoji') return;
    let cancelled = false;
    const isSticker = tab === 'sticker';
    const base = isSticker
      ? 'https://api.giphy.com/v1/stickers'
      : 'https://api.giphy.com/v1/gifs';
    const endpoint = q
      ? `${base}/search?api_key=${GIPHY_KEY}&q=${encodeURIComponent(q)}&limit=24&rating=pg-13`
      : `${base}/trending?api_key=${GIPHY_KEY}&limit=24&rating=pg-13`;

    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(endpoint);
        if (!res.ok) return; // Silently keep instant verified real animated GIFs/stickers
        const json = (await res.json()) as {
          data?: Array<{
            id: string;
            title?: string;
            images?: {
              fixed_width?: { url?: string; webp?: string };
              fixed_width_small?: { url?: string; webp?: string };
              original?: { url?: string; webp?: string };
            };
          }>;
        };
        const mapped: RealMediaItem[] = (json.data || [])
          .map((item) => {
            const previewUrl =
              (isSticker ? item.images?.fixed_width?.webp : item.images?.fixed_width?.url) ||
              item.images?.fixed_width?.url ||
              item.images?.fixed_width_small?.url ||
              item.images?.original?.url ||
              '';
            const url =
              (isSticker ? item.images?.original?.webp : item.images?.fixed_width?.url) ||
              previewUrl;
            if (!url) return null;
            return {
              id: item.id,
              title: item.title || (isSticker ? 'Sticker' : 'GIF'),
              keywords: (item.title || '').toLowerCase(),
              previewUrl,
              url,
            };
          })
          .filter((x): x is RealMediaItem => Boolean(x));

        if (!cancelled && mapped.length > 0) {
          if (isSticker) setLiveStickers(mapped);
          else setLiveGifs(mapped);
        } else if (!cancelled) {
          if (isSticker) setLiveStickers(null);
          else setLiveGifs(null);
        }
      } catch {
        // Silently keep instant verified real animated GIFs/stickers
      }
    }, 240);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [tab, q]);

  const filteredEmojis = useMemo(() => {
    if (!q) return [];
    const seen = new Set<string>();
    return EMOJI_SEARCH_INDEX.filter((item) => {
      if (seen.has(item.emoji)) return false;
      const hit = item.keywords.includes(q) || item.emoji === q;
      if (hit) seen.add(item.emoji);
      return hit;
    });
  }, [q]);

  const gifsToShow = useMemo(() => {
    if (liveGifs && liveGifs.length > 0) return liveGifs;
    if (!q) return VERIFIED_GIPHY_GIFS;
    const hits = VERIFIED_GIPHY_GIFS.filter(
      (g) => g.title.toLowerCase().includes(q) || g.keywords.includes(q)
    );
    return hits.length > 0 ? hits : VERIFIED_GIPHY_GIFS;
  }, [liveGifs, q]);

  const stickersToShow = useMemo(() => {
    if (liveStickers && liveStickers.length > 0) return liveStickers;
    if (!q) return VERIFIED_TRANSPARENT_STICKERS;
    const hits = VERIFIED_TRANSPARENT_STICKERS.filter(
      (s) => s.title.toLowerCase().includes(q) || s.keywords.includes(q)
    );
    return hits.length > 0 ? hits : VERIFIED_TRANSPARENT_STICKERS;
  }, [liveStickers, q]);

  const handleEmojiClick = (data: EmojiClickData) => {
    if (data?.emoji) onSelect(data.emoji);
  };

  return (
    <motion.div
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: 340, opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className="w-full h-[340px] rounded-t-3xl liquid-glass-sheet flex flex-col overflow-hidden"
    >
      {/* Top Drag Handle Pill */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close drawer"
        className="w-full pt-2 pb-1.5 flex items-center justify-center shrink-0 cursor-pointer"
      >
        <span className="w-9 h-1 rounded-full bg-neutral-300 dark:bg-white/25" />
      </button>

      {/* Full-width Rounded Search Bar */}
      <div className="px-3 pb-2 shrink-0 flex items-center gap-2">
        <div className="flex-1 flex items-center gap-2 h-9 px-3 rounded-full bg-[#F3F4F6] dark:bg-[#222226] border border-transparent dark:border-white/[0.08]">
          <Search className="w-4 h-4 text-neutral-400 shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search emojis, stickers & GIFs..."
            className="flex-1 min-w-0 bg-transparent text-[13.5px] text-neutral-950 dark:text-white placeholder:text-neutral-500 dark:placeholder:text-[#A1A1AA] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="w-5 h-5 rounded-full bg-neutral-300/80 dark:bg-white/15 flex items-center justify-center text-neutral-700 dark:text-white cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close media sheet"
          className="w-8 h-8 rounded-full bg-[#F3F4F6] dark:bg-[#222226] text-neutral-600 dark:text-neutral-200 flex items-center justify-center shrink-0 cursor-pointer hover:bg-neutral-200 dark:hover:bg-white/15"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Compact Send Effects Preview Row */}
      {onSendWithEffect && (
        <div className="px-3 pb-2 shrink-0">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10.5px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-[#A1A1AA]">
              Send effects
            </span>
            {!hasDraftText && (
              <span className="text-[10px] text-neutral-400 dark:text-neutral-500">
                Tap to send
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {SEND_EFFECTS.map((fx) => (
              <button
                key={fx.id}
                type="button"
                onClick={() => onSendWithEffect(fx.id)}
                className="h-8 pl-2 pr-2.5 rounded-full bg-[#F3F4F6] dark:bg-[#222226] hover:bg-neutral-200 dark:hover:bg-white/15 active:scale-95 transition-all flex items-center gap-1.5 shrink-0 cursor-pointer border border-black/[0.04] dark:border-white/[0.06]"
              >
                <span className={`w-5 h-5 rounded-full bg-gradient-to-tr ${fx.accent} flex items-center justify-center`}>
                  <AppleEmojiGlyph emoji={fx.emoji} size={12} />
                </span>
                <span className="text-[11.5px] font-semibold text-neutral-900 dark:text-white whitespace-nowrap">
                  {fx.label}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-h-0 overflow-hidden relative">
        {tab === 'emoji' && (
          q ? (
            <div className="h-full overflow-y-auto px-3 pb-2 no-scrollbar">
              {filteredEmojis.length === 0 ? (
                <p className="text-center text-xs text-neutral-400 py-10">
                  No Apple emojis matched “{query}”.
                </p>
              ) : (
                <div className="grid grid-cols-7 gap-1 pt-1">
                  {filteredEmojis.map((item) => (
                    <button
                      key={item.emoji}
                      type="button"
                      onClick={() => onSelect(item.emoji)}
                      className="aspect-square rounded-xl flex items-center justify-center hover:bg-neutral-100 dark:hover:bg-white/10 active:scale-90 transition-transform cursor-pointer"
                    >
                      <AppleEmojiGlyph emoji={item.emoji} size={28} />
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="w-full h-full ig-emoji-drawer">
              <EmojiPickerLib
                onEmojiClick={handleEmojiClick}
                emojiStyle={EmojiStyle.APPLE}
                theme={darkMode ? Theme.DARK : Theme.LIGHT}
                width="100%"
                height="100%"
                searchDisabled
                previewConfig={{ showPreview: false }}
                skinTonesDisabled
                lazyLoadEmojis
              />
            </div>
          )
        )}

        {/* Transparent Animated Stickers (3-column grid, zero colored boxes or labels) */}
        {tab === 'sticker' && (
          <div className="h-full overflow-y-auto px-3 pb-2 no-scrollbar">
            <div className="grid grid-cols-3 gap-2 pt-1">
              {stickersToShow.map((sticker) => (
                <button
                  key={sticker.id}
                  type="button"
                  onClick={() => onSelectSticker?.(sticker.url, sticker.title)}
                  aria-label={sticker.title}
                  className="aspect-square bg-transparent p-2 flex items-center justify-center active:scale-90 hover:scale-105 transition-transform cursor-pointer"
                >
                  <img
                    src={sticker.previewUrl}
                    alt={sticker.title}
                    loading="lazy"
                    draggable={false}
                    className="w-full h-full bg-transparent object-contain"
                  />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Real Animated GIFs (2-column grid, rounded-xl object-cover w-full h-28, zero text boxes or badges) */}
        {tab === 'gif' && (
          <div className="h-full overflow-y-auto px-2.5 pb-2 no-scrollbar">
            <div className="grid grid-cols-2 gap-1.5 pt-0.5">
              {gifsToShow.map((gif) => (
                <button
                  key={gif.id}
                  type="button"
                  onClick={() => onSelectGif?.(gif.url, gif.title)}
                  aria-label={gif.title}
                  className="rounded-xl overflow-hidden bg-neutral-100 dark:bg-[#222226] active:scale-[0.97] transition-transform cursor-pointer"
                >
                  <img
                    src={gif.previewUrl}
                    alt={gif.title}
                    loading="lazy"
                    draggable={false}
                    className="rounded-xl object-cover w-full h-28"
                  />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Sleek Floating Rounded-Pill Switcher: Emojis | Stickers | GIFs */}
      <div className="shrink-0 px-4 pt-2 pb-safe flex justify-center bg-transparent">
        <div className="w-full max-w-[300px] h-11 p-1 rounded-full bg-white dark:bg-[#181A20] border border-slate-200/80 dark:border-white/15 shadow-lg grid grid-cols-3 items-center mb-1.5">
          <button
            type="button"
            onClick={() => setTab('emoji')}
            className={`relative h-full rounded-full flex items-center justify-center gap-1 text-[12px] font-semibold transition-colors cursor-pointer ${
              tab === 'emoji'
                ? 'text-neutral-950 dark:text-white'
                : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200'
            }`}
          >
            {tab === 'emoji' && (
              <motion.span
                layoutId="media-sheet-tab-pill"
                transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                className="absolute inset-0 rounded-full bg-slate-100 dark:bg-white/12 shadow-sm"
              />
            )}
            <span className="relative z-10 flex items-center gap-1">
              <AppleEmojiGlyph emoji="😊" size={16} />
              <span>Emojis</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTab('sticker')}
            className={`relative h-full rounded-full flex items-center justify-center gap-1 text-[12px] font-semibold transition-colors cursor-pointer ${
              tab === 'sticker'
                ? 'text-neutral-950 dark:text-white'
                : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200'
            }`}
          >
            {tab === 'sticker' && (
              <motion.span
                layoutId="media-sheet-tab-pill"
                transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                className="absolute inset-0 rounded-full bg-slate-100 dark:bg-white/12 shadow-sm"
              />
            )}
            <span className="relative z-10 flex items-center gap-1">
              <AppleEmojiGlyph emoji="🎭" size={16} />
              <span>Stickers</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTab('gif')}
            className={`relative h-full rounded-full flex items-center justify-center gap-1 text-[12px] font-semibold transition-colors cursor-pointer ${
              tab === 'gif'
                ? 'text-neutral-950 dark:text-white'
                : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200'
            }`}
          >
            {tab === 'gif' && (
              <motion.span
                layoutId="media-sheet-tab-pill"
                transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                className="absolute inset-0 rounded-full bg-slate-100 dark:bg-white/12 shadow-sm"
              />
            )}
            <span className="relative z-10 flex items-center gap-1">
              <span
                className={`px-1 py-0.5 rounded border text-[9px] font-extrabold tracking-wide leading-none ${
                  tab === 'gif'
                    ? 'border-neutral-950 dark:border-white text-neutral-950 dark:text-white'
                    : 'border-neutral-400 dark:border-neutral-500 text-neutral-500 dark:text-neutral-400'
                }`}
              >
                GIF
              </span>
              <span>GIFs</span>
            </span>
          </button>
        </div>
      </div>
    </motion.div>
  );
}
