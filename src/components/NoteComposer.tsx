import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronRight,
  Clock,
  Heart,
  Image as ImageIcon,
  MapPin,
  Music2,
  Palette,
  Pause,
  Play,
  Search,
  Smile,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  NOTE_AURAS,
  type ChatUser,
  type NoteAuraId,
  type NoteMusicTrack,
  type NoteTextStyleId,
} from '../types';
import { Avatar } from './Avatar';
import { AppleEmojiGlyph } from './AppleEmoji';
import { VERIFIED_GIPHY_GIFS } from '../data/localStickers';
import { useBackHandler } from '../utils/backNavigation';
import { searchMusicApkSafe } from '../utils/apkFallbacks';
import { compressImageUnderLimit } from '../utils/media';
import {
  getFavoriteTracks,
  getRecentTracks,
  isFavoriteTrack,
  recordRecentTrack,
  toggleFavoriteTrack,
} from '../utils/musicPrefs';

const QUICK_EMOJIS = ['✨', '🎧', '☕', '❤️', '🌙', '🔥', '🥹', '😊', '🫶', '🌸', '😎', '🎵'];
const AUDIENCE_OPTIONS = ['Share with friends', 'Close friends', 'Mutual followers'];
const TEXT_STYLES: Array<{
  id: NoteTextStyleId;
  label: string;
  bubble: string;
  text: string;
  dot: string;
  preview: string;
}> = [
  {
    id: 'pearl',
    label: 'Pearl',
    bubble: 'bg-white/95 border-slate-200/80 shadow-lg shadow-slate-900/10',
    text: 'text-[#0F172A] placeholder:text-slate-400 font-medium',
    dot: 'bg-white border-slate-200/80',
    preview: 'bg-white border-slate-300 text-slate-900',
  },
  {
    id: 'rose',
    label: 'Rose',
    bubble: 'bg-gradient-to-br from-[#FFF1F5] via-[#FFE4EC] to-[#FCE7F3] border-rose-200/80 shadow-lg shadow-rose-500/10',
    text: 'text-[#4C0519] placeholder:text-rose-400/85 font-medium',
    dot: 'bg-[#FFE4EC] border-rose-200/80',
    preview: 'bg-gradient-to-br from-[#FFF1F5] to-[#FBCFE8] border-rose-300 text-rose-900',
  },
  {
    id: 'obsidian',
    label: 'Obsidian',
    bubble: 'bg-[#14161B]/95 border-white/15 shadow-xl shadow-black/40',
    text: 'text-[#F8FAFC] placeholder:text-slate-400/80 font-medium',
    dot: 'bg-[#14161B] border-white/15',
    preview: 'bg-[#14161B] border-white/25 text-white',
  },
  {
    id: 'serif',
    label: 'Serif',
    bubble: 'bg-[#FFFDF8]/95 border-amber-200/70 shadow-lg shadow-amber-900/10',
    text: 'text-[#292524] placeholder:text-stone-400 font-serif italic font-medium',
    dot: 'bg-[#FFFDF8] border-amber-200/70',
    preview: 'bg-[#FFFDF8] border-amber-300 text-stone-900 font-serif italic',
  },
  {
    id: 'mono',
    label: 'Mono',
    bubble: 'bg-[#0F172A]/95 border-sky-400/25 shadow-xl shadow-sky-900/25',
    text: 'text-sky-100 placeholder:text-sky-300/60 font-mono font-medium',
    dot: 'bg-[#0F172A] border-sky-400/25',
    preview: 'bg-[#0F172A] border-sky-400/40 text-sky-200 font-mono',
  },
];

const STICKER_SLOTS = [
  '-top-2 -left-4 -rotate-12',
  '-top-2 -right-4 rotate-12',
  'bottom-1 -left-5 rotate-6',
  'bottom-1 -right-5 -rotate-6',
];

const SMART_SECTIONS = [
  { id: 'intro', label: 'Intro', ratio: 0.0 },
  { id: 'verse1', label: 'Verse 1', ratio: 0.18 },
  { id: 'chorus', label: 'Chorus', ratio: 0.36 },
  { id: 'hook', label: 'Hook', ratio: 0.6 },
  { id: 'bridge', label: 'Bridge', ratio: 0.8 },
];

const WAVE_BARS = [
  16, 26, 20, 34, 24, 18, 30, 38, 22, 16, 28, 36, 26, 20, 32, 40,
  28, 18, 24, 34, 30, 20, 16, 28, 36, 22, 26, 32, 18, 24, 30, 20,
  28, 36, 24, 18, 30, 38, 22, 16, 26, 34, 20, 28, 32, 24, 18, 26,
];

function formatClipTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

interface NoteComposerProps {
  user: ChatUser;
  friends?: ChatUser[];
  onShare: (payload: {
    quickNote: string;
    noteMusic: NoteMusicTrack | null;
    noteLocation: string;
    noteAura?: NoteAuraId;
    noteTextStyle?: NoteTextStyleId;
    noteStickers?: string[];
    notePhoto?: string;
    noteGif?: string;
    mentionedUsers: ChatUser[];
  }) => void;
  onClose: () => void;
}

export function NoteComposer({ user, friends = [], onShare, onClose }: NoteComposerProps) {
  const initialStart = user.noteMusic?.startTime ?? user.noteMusic?.clipStart ?? 0;
  const initialDur =
    user.noteMusic?.endTime && user.noteMusic.endTime > initialStart
      ? Math.round(user.noteMusic.endTime - initialStart)
      : user.noteMusic?.clipDuration || 30;

  const [noteText, setNoteText] = useState(user.quickNote || '');
  const [selectedMusic, setSelectedMusic] = useState<NoteMusicTrack | null>(user.noteMusic || null);
  const [noteLocation, setNoteLocation] = useState(user.noteLocation || '');
  const [noteAura, setNoteAura] = useState<NoteAuraId>(user.noteAura || 'ocean');
  const [textStyle, setTextStyle] = useState<NoteTextStyleId>(user.noteTextStyle || 'pearl');
  const [stickers, setStickers] = useState<string[]>(user.noteStickers || []);
  const [notePhoto, setNotePhoto] = useState<string>(user.notePhoto || '');
  const [noteGif, setNoteGif] = useState<string>(user.noteGif || '');
  const [audienceIdx, setAudienceIdx] = useState(0);

  // Panels / sheets
  const [showAuraPicker, setShowAuraPicker] = useState(false);
  const [showStyleBar, setShowStyleBar] = useState(false);
  const [showStickerBar, setShowStickerBar] = useState(false);
  const [showMusicSheet, setShowMusicSheet] = useState(false);
  const [showLocationPrompt, setShowLocationPrompt] = useState(false);
  const [showGifSheet, setShowGifSheet] = useState(false);
  const [gifSearch, setGifSearch] = useState('');
  const [locationInput, setLocationInput] = useState(user.noteLocation || '');
  const [photoBusy, setPhotoBusy] = useState(false);

  useBackHandler(showLocationPrompt, () => setShowLocationPrompt(false));
  useBackHandler(showGifSheet, () => setShowGifSheet(false));
  useBackHandler(showMusicSheet, () => {
    audioRef.current?.pause();
    setPlayingTrackId(null);
    setShowMusicSheet(false);
  });

  // Live @mention state
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionRange, setMentionRange] = useState<{ start: number; end: number } | null>(null);

  // Track visualViewport so mobile soft keyboard never pushes bubble behind header
  const [vvBox, setVvBox] = useState<{ height: number; top: number } | null>(null);

  // Live Music Search state
  const [musicTab, setMusicTab] = useState<'search' | 'favorites' | 'recent'>('search');
  const [musicQuery, setMusicQuery] = useState('');
  const [tracks, setTracks] = useState<NoteMusicTrack[]>([]);
  const [favTracks, setFavTracks] = useState<NoteMusicTrack[]>(() => getFavoriteTracks());
  const [recentTracks, setRecentTracks] = useState<NoteMusicTrack[]>(() => getRecentTracks());
  const [musicLoading, setMusicLoading] = useState(false);
  const [musicError, setMusicError] = useState<string | null>(null);
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  // Full-Song Music Trimmer state with Start/End handles, Smart Section Dots & Zoom
  const [trackTotalDuration, setTrackTotalDuration] = useState<number>(
    user.noteMusic?.duration || (user.noteMusic?.isFullTrack ? 210 : 30)
  );
  const [startTime, setStartTime] = useState<number>(initialStart);
  const [endTime, setEndTime] = useState<number>(Math.max(initialStart + 5, initialStart + initialDur));
  const [waveZoom, setWaveZoom] = useState<1 | 2>(1);
  const [activeSectionLabel, setActiveSectionLabel] = useState<string>('');
  const [isAuditioning, setIsAuditioning] = useState(false);
  const [auditionCurrent, setAuditionCurrent] = useState<number>(initialStart);

  const auditionRef = useRef<HTMLAudioElement | null>(null);
  const waveformTrackRef = useRef<HTMLDivElement | null>(null);
  const dragModeRef = useRef<'none' | 'start' | 'end' | 'window'>('none');
  const dragOriginRef = useRef<{ x: number; start: number; end: number }>({ x: 0, start: 0, end: 30 });
  const startTimeRef = useRef<number>(startTime);
  const endTimeRef = useRef<number>(endTime);
  const durationRef = useRef<number>(trackTotalDuration);

  startTimeRef.current = startTime;
  endTimeRef.current = endTime;
  durationRef.current = trackTotalDuration;

  const activeAura = NOTE_AURAS.find((a) => a.id === noteAura) || NOTE_AURAS[0];
  const activeStyle = TEXT_STYLES.find((s) => s.id === textStyle) || TEXT_STYLES[0];

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const sync = () => {
      setVvBox({ height: Math.round(vv.height), top: Math.round(vv.offsetTop) });
    };
    sync();
    vv.addEventListener('resize', sync);
    vv.addEventListener('scroll', sync);
    return () => {
      vv.removeEventListener('resize', sync);
      vv.removeEventListener('scroll', sync);
    };
  }, []);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      audioRef.current = null;
      auditionRef.current?.pause();
      auditionRef.current = null;
    };
  }, []);

  const stopAudition = () => {
    if (auditionRef.current) auditionRef.current.pause();
    setIsAuditioning(false);
  };

  // Preload persistent audio element & probe real full-track duration
  useEffect(() => {
    if (auditionRef.current) {
      auditionRef.current.pause();
      auditionRef.current.removeAttribute('src');
      auditionRef.current = null;
    }
    setIsAuditioning(false);

    if (!selectedMusic) return;
    const url = selectedMusic.audioUrl || selectedMusic.previewUrl;
    const fallbackDur =
      selectedMusic.duration && selectedMusic.duration > 5
        ? Math.floor(selectedMusic.duration)
        : selectedMusic.isFullTrack
          ? 210
          : 30;
    setTrackTotalDuration(fallbackDur);
    setEndTime((prevEnd) => {
      const clampedStart = Math.min(startTimeRef.current, Math.max(0, fallbackDur - 5));
      if (prevEnd <= clampedStart + 2 || prevEnd > fallbackDur) {
        return Math.min(fallbackDur, clampedStart + Math.min(30, fallbackDur));
      }
      return prevEnd;
    });
    if (!url) return;

    const audio = new Audio();
    audio.preload = 'none';
    audio.volume = 0.88;
    audio.src = url;
    auditionRef.current = audio;

    const onMeta = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 5) {
        const realDur = Math.floor(audio.duration);
        setTrackTotalDuration(realDur);
        setEndTime((prevEnd) => {
          const s = Math.min(startTimeRef.current, Math.max(0, realDur - 5));
          if (s !== startTimeRef.current) setStartTime(s);
          if (prevEnd <= s + 2 || prevEnd > realDur) {
            return Math.min(realDur, s + Math.min(30, realDur));
          }
          return prevEnd;
        });
      }
    };

    const onTimeUpdate = () => {
      const cur = audio.currentTime || 0;
      setAuditionCurrent(cur);
      const s = startTimeRef.current;
      const e = endTimeRef.current;
      // Seamless live loop inside exact [startTime, endTime] segment
      if (cur >= e - 0.15) {
        try {
          audio.currentTime = s;
        } catch {
          // ignore
        }
        setAuditionCurrent(s);
        if (!audio.paused) {
          audio.play().catch(() => setIsAuditioning(false));
        }
      }
    };

    const onEnded = () => {
      try {
        audio.currentTime = startTimeRef.current;
      } catch {
        // ignore
      }
      setAuditionCurrent(startTimeRef.current);
      audio.play().catch(() => setIsAuditioning(false));
    };

    const onPause = () => setIsAuditioning(false);
    const onPlay = () => setIsAuditioning(true);

    audio.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('durationchange', onMeta);
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('play', onPlay);
    audio.load();

    return () => {
      audio.removeEventListener('loadedmetadata', onMeta);
      audio.removeEventListener('durationchange', onMeta);
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('play', onPlay);
      audio.pause();
      audio.removeAttribute('src');
      if (auditionRef.current === audio) auditionRef.current = null;
    };
  }, [selectedMusic?.id, selectedMusic?.audioUrl, selectedMusic?.previewUrl]);

  const safeDur = Math.max(5, trackTotalDuration);
  const safeStart = Math.max(0, Math.min(startTime, safeDur - 3));
  const safeEnd = Math.max(safeStart + 3, Math.min(endTime, safeDur));
  const activeClipLen = Math.round(safeEnd - safeStart);

  const playSegmentFrom = (seekSec: number, shouldPlay = true) => {
    const url = selectedMusic?.audioUrl || selectedMusic?.previewUrl;
    if (!url) return;
    audioRef.current?.pause();
    setPlayingTrackId(null);

    const target = Math.max(0, Math.min(seekSec, Math.max(0, durationRef.current - 0.5)));
    setAuditionCurrent(target);

    let audio = auditionRef.current;
    if (!audio) {
      audio = new Audio(url);
      audio.preload = 'none';
      audio.volume = 0.88;
      auditionRef.current = audio;
    }

    const doPlay = () => {
      try {
        if (!Number.isFinite(audio!.duration) || target < audio!.duration - 0.25) {
          audio!.currentTime = target;
        }
      } catch {
        // ignore before ready
      }
      if (shouldPlay) {
        audio!.play().then(() => setIsAuditioning(true)).catch(() => setIsAuditioning(false));
      }
    };

    if (audio.readyState >= 1) doPlay();
    else {
      audio.addEventListener('loadedmetadata', doPlay, { once: true });
      audio.load();
    }
  };

  const toggleAudition = () => {
    if (!selectedMusic) return;
    if (isAuditioning) stopAudition();
    else playSegmentFrom(safeStart, true);
  };

  const applyPresetLength = (lenSec: 15 | 30 | 45) => {
    const targetLen = Math.min(lenSec, safeDur);
    const nextStart = Math.max(0, Math.min(safeStart, safeDur - targetLen));
    const nextEnd = Math.min(safeDur, nextStart + targetLen);
    setStartTime(nextStart);
    setEndTime(nextEnd);
    startTimeRef.current = nextStart;
    endTimeRef.current = nextEnd;
    setActiveSectionLabel('');
    playSegmentFrom(nextStart, true);
  };

  const jumpToSmartSection = (secLabel: string, ratio: number) => {
    const len = Math.max(5, Math.min(activeClipLen || 30, safeDur));
    const rawStart = Math.round(safeDur * ratio);
    const nextStart = Math.max(0, Math.min(rawStart, Math.max(0, safeDur - Math.min(len, safeDur))));
    const nextEnd = Math.min(safeDur, nextStart + Math.min(len, safeDur));
    setStartTime(nextStart);
    setEndTime(nextEnd);
    startTimeRef.current = nextStart;
    endTimeRef.current = nextEnd;
    setActiveSectionLabel(secLabel);
    playSegmentFrom(nextStart, true);
  };

  const updateRangeFromPointer = (clientX: number, finalize: boolean) => {
    const el = waveformTrackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dxSec = ((clientX - dragOriginRef.current.x) / Math.max(1, rect.width)) * safeDur;
    const minLen = Math.min(5, safeDur);

    if (dragModeRef.current === 'start') {
      const nextS = Math.round(
        Math.max(0, Math.min(dragOriginRef.current.end - minLen, dragOriginRef.current.start + dxSec))
      );
      setStartTime(nextS);
      startTimeRef.current = nextS;
      setActiveSectionLabel('');
      if (finalize) playSegmentFrom(nextS, true);
    } else if (dragModeRef.current === 'end') {
      const nextE = Math.round(
        Math.max(dragOriginRef.current.start + minLen, Math.min(safeDur, dragOriginRef.current.end + dxSec))
      );
      setEndTime(nextE);
      endTimeRef.current = nextE;
      setActiveSectionLabel('');
      if (finalize) playSegmentFrom(Math.max(startTimeRef.current, nextE - 4), true);
    } else if (dragModeRef.current === 'window') {
      const winLen = dragOriginRef.current.end - dragOriginRef.current.start;
      const nextS = Math.round(
        Math.max(0, Math.min(safeDur - winLen, dragOriginRef.current.start + dxSec))
      );
      const nextE = Math.min(safeDur, nextS + winLen);
      setStartTime(nextS);
      setEndTime(nextE);
      startTimeRef.current = nextS;
      endTimeRef.current = nextE;
      setActiveSectionLabel('');
      if (finalize) playSegmentFrom(nextS, true);
    }
  };

  const updateMentionTrigger = (text: string, caret: number) => {
    const before = text.slice(0, caret);
    const match = before.match(/(?:^|\s)@([a-zA-Z0-9._]*)$/);
    if (match) {
      const q = match[1];
      setMentionQuery(q.toLowerCase());
      setMentionRange({ start: caret - q.length - 1, end: caret });
    } else {
      setMentionQuery(null);
      setMentionRange(null);
    }
  };

  const mentionMatches =
    mentionQuery !== null
      ? friends
          .filter((f) => f.userId !== user.userId)
          .filter(
            (f) =>
              !mentionQuery ||
              f.username.toLowerCase().includes(mentionQuery) ||
              f.fullName.toLowerCase().includes(mentionQuery)
          )
          .slice(0, 5)
      : [];

  const handleInsertMention = (friend: ChatUser) => {
    if (!mentionRange) return;
    const prefix = noteText.slice(0, mentionRange.start);
    const suffix = noteText.slice(mentionRange.end);
    const next = `${prefix}@${friend.username} ${suffix}`.slice(0, 60);
    setNoteText(next);
    setMentionQuery(null);
    setMentionRange(null);
    window.setTimeout(() => {
      const el = textareaRef.current;
      if (el) {
        const pos = Math.min(next.length, prefix.length + friend.username.length + 2);
        el.focus();
        el.setSelectionRange(pos, pos);
      }
    }, 20);
  };

  // Live search full-length songs via /api/music-search + client JioSaavn/iTunes fallback
  useEffect(() => {
    if (!showMusicSheet) return;
    const q = musicQuery.trim();
    if (!q) {
      setTracks([]);
      setMusicError(null);
      return;
    }

    const timer = window.setTimeout(async () => {
      setMusicLoading(true);
      setMusicError(null);
      try {
        const list = await searchMusicApkSafe(q, { mode: 'note' });
        setTracks(list);
      } catch {
        setMusicError('Could not load songs right now. Try again.');
      } finally {
        setMusicLoading(false);
      }
    }, 300);

    return () => window.clearTimeout(timer);
  }, [musicQuery, showMusicSheet]);

  const togglePreview = (track: NoteMusicTrack) => {
    const src = track.audioUrl || track.previewUrl;
    if (!src) return;
    if (playingTrackId === track.id) {
      audioRef.current?.pause();
      setPlayingTrackId(null);
      return;
    }
    stopAudition();
    audioRef.current?.pause();
    const audio = new Audio(src);
    audio.preload = 'none';
    audio.volume = 0.85;
    audio.onended = () => setPlayingTrackId(null);
    audio.onerror = () => setPlayingTrackId(null);
    audio.play().catch(() => setPlayingTrackId(null));
    audioRef.current = audio;
    setPlayingTrackId(track.id);
  };

  const handlePhotoPicked = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoBusy(true);
    try {
      const { dataUrl } = await compressImageUnderLimit(file, 48 * 1024);
      setNotePhoto(dataUrl);
      setNoteGif('');
    } catch {
      // ignore invalid photo
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setShowLocationPrompt(true);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const label = `${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)}`;
        setNoteLocation(label);
        setLocationInput(label);
        setShowLocationPrompt(false);
      },
      () => {
        setShowLocationPrompt(true);
      },
      { timeout: 6000 }
    );
  };

  const toggleSticker = (emoji: string) => {
    setStickers((prev) => {
      if (prev.includes(emoji)) return prev.filter((item) => item !== emoji);
      if (prev.length >= 4) return [...prev.slice(1), emoji];
      return [...prev, emoji];
    });
  };

  const filteredGifs = useMemo(() => {
    const q = gifSearch.trim().toLowerCase();
    if (!q) return VERIFIED_GIPHY_GIFS;
    const hits = VERIFIED_GIPHY_GIFS.filter(
      (g) => g.title.toLowerCase().includes(q) || g.keywords.toLowerCase().includes(q)
    );
    return hits.length > 0 ? hits : VERIFIED_GIPHY_GIFS;
  }, [gifSearch]);

  const handleShare = () => {
    audioRef.current?.pause();
    stopAudition();
    const cleanText = noteText.trim().slice(0, 60);
    const lowerText = cleanText.toLowerCase();
    const mentionedUsers = friends.filter(
      (f) =>
        f.userId !== user.userId &&
        f.username &&
        new RegExp(`(^|\\s)@${f.username.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\b|$)`, 'i').test(
          lowerText
        )
    );
    const enrichedMusic: NoteMusicTrack | null = selectedMusic
      ? {
          ...selectedMusic,
          audioUrl: selectedMusic.audioUrl || selectedMusic.previewUrl,
          duration: safeDur,
          startTime: safeStart,
          endTime: safeEnd,
          clipStart: safeStart,
          clipDuration: activeClipLen,
        }
      : null;
    onShare({
      quickNote: cleanText,
      noteMusic: enrichedMusic,
      noteLocation: noteLocation.trim(),
      noteAura,
      noteTextStyle: textStyle,
      noteStickers: stickers,
      notePhoto,
      noteGif,
      mentionedUsers,
    });
    onClose();
  };

  const canShare = Boolean(
    noteText.trim() ||
      selectedMusic ||
      noteLocation.trim() ||
      notePhoto ||
      noteGif ||
      stickers.length > 0
  );

  const startPct = Math.max(0, Math.min(100, (safeStart / safeDur) * 100));
  const widthPct = Math.max(4, Math.min(100 - startPct, ((safeEnd - safeStart) / safeDur) * 100));
  const playheadPct = Math.max(
    startPct,
    Math.min(startPct + widthPct, (auditionCurrent / safeDur) * 100)
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      style={
        vvBox
          ? { top: `${vvBox.top}px`, height: `${vvBox.height}px`, bottom: 'auto' }
          : undefined
      }
      className="fixed inset-x-0 top-0 bottom-0 z-[75] flex flex-col bg-[#FBFBFD] dark:bg-[#050507] text-neutral-950 dark:text-white overflow-hidden"
    >
      {/* Hidden Photo Input */}
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        onChange={handlePhotoPicked}
        className="hidden"
      />

      {/* Ambient Radial Aura Backdrop */}
      <div
        className="pointer-events-none absolute inset-0 transition-all duration-500"
        style={{
          background: `radial-gradient(circle at 50% 34%, ${activeAura.glowColor} 0%, ${activeAura.glowSecondary} 30%, transparent 66%)`,
        }}
      />

      {/* Sticky Header with Top Color-Wheel Aura Toggle */}
      <header className="relative z-20 pt-[max(env(safe-area-inset-top),28px)] min-h-[74px] pb-2 shrink-0 flex items-center justify-between px-3 liquid-glass-bar border-b">
        <button
          type="button"
          onClick={() => {
            audioRef.current?.pause();
            stopAudition();
            onClose();
          }}
          aria-label="Close note editor"
          className="w-10 h-10 rounded-full flex items-center justify-center text-neutral-900 dark:text-white hover:bg-black/[0.05] dark:hover:bg-white/10 active:scale-90 transition-all cursor-pointer"
        >
          <X className="w-5.5 h-5.5" />
        </button>

        <div className="flex items-center gap-2">
          <h2 className="font-display text-[15.5px] font-bold tracking-tight">New note</h2>
          <button
            type="button"
            onClick={() => setShowAuraPicker((v) => !v)}
            aria-label="Change ambient aura color"
            title="Ambient glow color"
            className="w-7 h-7 rounded-full flex items-center justify-center border border-black/10 dark:border-white/20 shadow-sm active:scale-90 transition-transform cursor-pointer"
            style={{ background: activeAura.swatch }}
          >
            <Palette className="w-3.5 h-3.5 text-white drop-shadow" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            stopAudition();
            setNoteText('');
            setSelectedMusic(null);
            setStartTime(0);
            setEndTime(30);
            setActiveSectionLabel('');
            setNoteLocation('');
            setStickers([]);
            setNotePhoto('');
            setNoteGif('');
            setMentionQuery(null);
            textareaRef.current?.focus();
          }}
          className="text-xs font-semibold text-neutral-500 dark:text-[#A1A1AA] hover:text-neutral-900 dark:hover:text-white px-2.5 py-1.5 cursor-pointer"
        >
          Clear
        </button>
      </header>

      {/* Expandable 5-Swatch Ambient Aura Bar */}
      <AnimatePresence>
        {showAuraPicker && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            className="relative z-20 mx-auto mt-2 px-3 py-2 rounded-full bg-white dark:bg-[#181A20] border border-slate-200 dark:border-white/15 shadow-xl flex items-center gap-2.5"
          >
            {NOTE_AURAS.map((aura) => {
              const selected = noteAura === aura.id;
              return (
                <button
                  key={aura.id}
                  type="button"
                  onClick={() => {
                    setNoteAura(aura.id);
                    setShowAuraPicker(false);
                  }}
                  title={aura.name}
                  aria-label={aura.name}
                  className={`w-7 h-7 rounded-full transition-transform cursor-pointer ${
                    selected ? 'ring-2 ring-[#007AFF] ring-offset-2 ring-offset-white dark:ring-offset-[#181A20] scale-110' : 'opacity-85 hover:opacity-100'
                  }`}
                  style={{ background: aura.swatch }}
                />
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Centered Scrollable Composer Canvas */}
      <div className="relative z-10 flex-1 min-h-0 overflow-y-auto no-scrollbar px-4 pt-3 pb-2 flex flex-col items-center justify-start sm:justify-center">
        {/* Cloud Thought Bubble */}
        <div className="relative w-full max-w-[292px] flex flex-col items-center">
          <div
            className={`w-full min-h-[78px] max-h-[104px] flex flex-col justify-between rounded-[24px] px-4 pt-2.5 pb-2 border transition-all duration-200 ${activeStyle.bubble}`}
          >
            <div className="flex items-start gap-1.5 min-h-[34px]">
              <textarea
                ref={textareaRef}
                rows={1}
                value={noteText}
                onChange={(e) => {
                  const next = e.target.value.slice(0, 60);
                  setNoteText(next);
                  updateMentionTrigger(next, e.target.selectionStart ?? next.length);
                }}
                onClick={(e) => {
                  const el = e.currentTarget;
                  updateMentionTrigger(el.value, el.selectionStart ?? el.value.length);
                }}
                onKeyUp={(e) => {
                  const el = e.currentTarget;
                  updateMentionTrigger(el.value, el.selectionStart ?? el.value.length);
                }}
                placeholder="Share a thought or @mention..."
                maxLength={60}
                className={`flex-1 min-w-0 max-h-[50px] bg-transparent resize-none text-center text-[15.5px] leading-snug focus:outline-none overflow-y-auto no-scrollbar ${activeStyle.text}`}
              />
            </div>

            {/* Compact Docked Pill Row inside Bubble */}
            <div className="flex items-center justify-center gap-1.5 pt-1 min-w-0">
              {selectedMusic && (
                <div
                  className={`flex items-center gap-1.5 pl-1 pr-1.5 py-0.5 rounded-full border max-w-[196px] min-w-0 ${
                    textStyle === 'obsidian' || textStyle === 'mono'
                      ? 'bg-black/60 border-white/15 text-white'
                      : 'bg-slate-100/95 border-slate-200/80 text-slate-900'
                  }`}
                >
                  {selectedMusic.artwork ? (
                    <img
                      src={selectedMusic.artwork}
                      alt={selectedMusic.title}
                      className={`w-4 h-4 rounded-full object-cover shrink-0 ${
                        isAuditioning ? 'animate-slow-spin' : ''
                      }`}
                    />
                  ) : (
                    <Music2 className="w-3 h-3 text-[#007AFF] shrink-0" />
                  )}
                  <span className="text-[10.5px] font-semibold truncate">
                    {selectedMusic.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      stopAudition();
                      setSelectedMusic(null);
                    }}
                    aria-label="Remove song"
                    className="w-3.5 h-3.5 rounded-full bg-slate-300/90 dark:bg-white/25 text-slate-800 dark:text-white flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </div>
              )}

              {!selectedMusic && noteLocation && (
                <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-[10.5px] font-medium text-emerald-600 dark:text-emerald-400 max-w-[180px] min-w-0">
                  <MapPin className="w-3 h-3 shrink-0" />
                  <span className="truncate">{noteLocation}</span>
                  <button
                    type="button"
                    onClick={() => setNoteLocation('')}
                    className="shrink-0 cursor-pointer"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </div>
              )}

              <span
                className={`text-[10px] font-mono-tabular shrink-0 ${
                  textStyle === 'obsidian' || textStyle === 'mono'
                    ? 'text-slate-400'
                    : 'text-slate-400'
                }`}
              >
                {noteText.length}/60
              </span>
            </div>
          </div>

          {/* Matching Thought-Bubble Trail Dots */}
          <div className="flex flex-col items-start w-20 pl-2 -mt-1 mb-0.5 gap-0.5">
            <span className={`w-3 h-3 rounded-full border shadow-sm transition-colors ${activeStyle.dot}`} />
            <span className={`w-2 h-2 ml-2.5 rounded-full border shadow-sm transition-colors ${activeStyle.dot}`} />
          </div>

          {/* Live @username Friend Mention Autocomplete */}
          <AnimatePresence>
            {mentionQuery !== null && mentionMatches.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 4, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.97 }}
                transition={{ duration: 0.14 }}
                className="w-full mb-2 rounded-2xl bg-white dark:bg-[#1C1C1F] border border-black/[0.08] dark:border-white/12 shadow-xl overflow-hidden py-1 z-30"
              >
                {mentionMatches.map((friend) => (
                  <button
                    key={friend.userId}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleInsertMention(friend);
                    }}
                    onClick={() => handleInsertMention(friend)}
                    className="w-full flex items-center gap-2.5 px-3 py-1.5 text-left hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <Avatar src={friend.avatar} name={friend.fullName} seed={friend.userId} size="sm" />
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-semibold text-neutral-950 dark:text-white truncate">
                        {friend.fullName}
                      </p>
                      <p className="text-[11px] text-[#007AFF] truncate">@{friend.username}</p>
                    </div>
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Glowing Avatar with Floating Emoji Stickers */}
        <div className="relative my-1.5 flex items-center justify-center">
          <div
            className="pointer-events-none absolute -inset-4 rounded-full blur-xl opacity-85 transition-all duration-500"
            style={{ background: activeAura.glowColor }}
          />
          <Avatar
            src={user.avatar}
            name={user.fullName}
            seed={user.userId}
            size="xl"
            className="!w-20 !h-20 !text-xl shadow-2xl rounded-full"
          />

          {/* Floating Attached Emoji Stickers Around Avatar */}
          {stickers.map((emoji, idx) => (
            <motion.button
              key={`${emoji}_${idx}`}
              type="button"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              onClick={() => toggleSticker(emoji)}
              title="Tap to remove sticker"
              className={`absolute ${STICKER_SLOTS[idx % STICKER_SLOTS.length]} z-20 w-8 h-8 rounded-full bg-white dark:bg-[#181A20] border border-slate-200 dark:border-white/15 shadow-lg flex items-center justify-center cursor-pointer active:scale-90 transition-transform`}
            >
              <AppleEmojiGlyph emoji={emoji} size={19} />
            </motion.button>
          ))}
        </div>

        {/* Mini Attached Photo / GIF Card with × Remove */}
        {(notePhoto || noteGif) && (
          <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative mt-2 rounded-2xl overflow-hidden border border-slate-200 dark:border-white/15 shadow-xl bg-black/5 dark:bg-black/40"
          >
            <img
              src={noteGif || notePhoto}
              alt={noteGif ? 'Attached GIF' : 'Attached photo'}
              className="w-28 h-24 object-cover"
            />
            <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-black/60 text-white text-[9.5px] font-bold uppercase tracking-wider">
              {noteGif ? 'GIF' : 'Photo'}
            </span>
            <button
              type="button"
              onClick={() => {
                setNotePhoto('');
                setNoteGif('');
              }}
              aria-label="Remove attachment"
              className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/75 text-white flex items-center justify-center cursor-pointer hover:bg-black"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}

        {/* Attached Location Pill when Music is also active */}
        {selectedMusic && noteLocation && (
          <div className="mt-1.5 flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
            <MapPin className="w-3 h-3" />
            <span className="truncate max-w-[180px]">{noteLocation}</span>
            <button
              type="button"
              onClick={() => setNoteLocation('')}
              className="cursor-pointer"
            >
              <X className="w-2.5 h-2.5" />
            </button>
          </div>
        )}

        {/* Full-Song Music Trimmer with Smart Section Dots & Start/End Drag Handles */}
        {selectedMusic && (
          <div className="mt-2.5 w-full max-w-[348px] rounded-2xl bg-white dark:bg-[#14161B] border border-slate-200/80 dark:border-white/12 shadow-xl p-2.5 shrink-0">
            {/* Top Track Info + Play + Zoom Toggle */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleAudition}
                aria-label={isAuditioning ? 'Pause clip preview' : 'Play clip preview'}
                className="w-9 h-9 rounded-full bg-[#007AFF] text-white flex items-center justify-center shrink-0 active:scale-90 transition-transform cursor-pointer shadow-sm"
              >
                {isAuditioning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
              </button>

              <div className="flex-1 min-w-0">
                <p className="text-[12.5px] font-semibold text-neutral-950 dark:text-white truncate">
                  {selectedMusic.title}
                </p>
                <p className="text-[10.5px] font-mono-tabular text-neutral-500 dark:text-[#A1A1AA]">
                  {formatClipTime(safeStart)} – {formatClipTime(safeEnd)} ({activeClipLen}s)
                  {activeSectionLabel ? ` · ${activeSectionLabel}` : selectedMusic.isFullTrack ? ' · Full song' : ''}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setWaveZoom((z) => (z === 1 ? 2 : 1))}
                title={waveZoom === 1 ? 'Zoom in waveform' : 'Zoom out waveform'}
                aria-label="Toggle waveform zoom"
                className="w-7 h-7 rounded-full bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 cursor-pointer"
              >
                {waveZoom === 1 ? <ZoomIn className="w-3.5 h-3.5" /> : <ZoomOut className="w-3.5 h-3.5" />}
              </button>
            </div>

            {/* Quick Length Pills (15s / 30s / 45s) + Smart Section Dots Row */}
            <div className="mt-2 flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1 p-0.5 rounded-full bg-slate-100 dark:bg-black/60 shrink-0">
                {([15, 30, 45] as const).map((dur) => (
                  <button
                    key={dur}
                    type="button"
                    onClick={() => applyPresetLength(dur)}
                    className={`h-5.5 px-2 rounded-full text-[10px] font-semibold transition-all cursor-pointer ${
                      Math.abs(activeClipLen - dur) <= 1
                        ? 'bg-white dark:bg-[#27272A] text-neutral-950 dark:text-white shadow-sm'
                        : 'text-neutral-500 dark:text-[#A1A1AA]'
                    }`}
                  >
                    {dur}s
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {SMART_SECTIONS.map((sec) => {
                  const isActive = activeSectionLabel === sec.label;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => jumpToSmartSection(sec.label, sec.ratio)}
                      className={`h-5.5 px-2 rounded-full text-[9.5px] font-semibold whitespace-nowrap flex items-center gap-1 transition-all cursor-pointer shrink-0 ${
                        isActive
                          ? 'bg-[#007AFF] text-white'
                          : 'bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/15'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-white' : 'bg-[#007AFF]'}`}
                      />
                      <span>{sec.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scrollable / Zoomable Full-Song Waveform with Dual Start/End Handles & Section Dots */}
            <div className="mt-2 overflow-x-auto no-scrollbar">
              <div
                ref={waveformTrackRef}
                style={{ width: waveZoom === 2 ? '190%' : '100%' }}
                onPointerMove={(e) => {
                  if (dragModeRef.current === 'none') return;
                  updateRangeFromPointer(e.clientX, false);
                }}
                onPointerUp={(e) => {
                  if (dragModeRef.current === 'none') return;
                  updateRangeFromPointer(e.clientX, true);
                  dragModeRef.current = 'none';
                }}
                onPointerCancel={() => {
                  dragModeRef.current = 'none';
                }}
                className="relative h-12 rounded-xl flex items-center select-none touch-none bg-slate-100 dark:bg-black/55 overflow-hidden"
              >
                {/* Waveform Bars */}
                <div className="w-full h-8 flex items-center justify-between gap-[2px] px-1.5 pointer-events-none">
                  {WAVE_BARS.map((h, i) => {
                    const barPct = (i / (WAVE_BARS.length - 1)) * 100;
                    const active = barPct >= startPct && barPct <= startPct + widthPct;
                    return (
                      <span
                        key={i}
                        style={{ height: `${Math.max(20, h * 2.1)}%` }}
                        className={`flex-1 rounded-full transition-colors duration-100 ${
                          active ? 'bg-[#007AFF]' : 'bg-slate-300 dark:bg-white/20'
                        }`}
                      />
                    );
                  })}
                </div>

                {/* Clickable Smart Section Dots along the Scrubber Track */}
                {SMART_SECTIONS.map((sec) => (
                  <button
                    key={`dot-${sec.id}`}
                    type="button"
                    title={`Jump to ${sec.label} (${formatClipTime(safeDur * sec.ratio)})`}
                    onClick={(e) => {
                      e.stopPropagation();
                      jumpToSmartSection(sec.label, sec.ratio);
                    }}
                    style={{ left: `${Math.max(2, Math.min(98, sec.ratio * 100))}%` }}
                    className="absolute bottom-1 -translate-x-1/2 z-20 w-2.5 h-2.5 rounded-full bg-amber-400 border border-white dark:border-[#14161B] shadow-sm hover:scale-125 transition-transform cursor-pointer"
                  />
                ))}

                {/* Draggable Window + Dual Left/Right Handles */}
                <div
                  style={{ left: `${startPct}%`, width: `${widthPct}%` }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    dragModeRef.current = 'window';
                    dragOriginRef.current = { x: e.clientX, start: safeStart, end: safeEnd };
                    try {
                      e.currentTarget.setPointerCapture(e.pointerId);
                    } catch {
                      // ignore
                    }
                  }}
                  className="absolute top-0.5 bottom-0.5 z-10 rounded-lg border-2 border-[#007AFF] bg-[#007AFF]/12 cursor-grab active:cursor-grabbing flex items-center justify-between"
                >
                  {/* Left (Start Line) Handle */}
                  <div
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      dragModeRef.current = 'start';
                      dragOriginRef.current = { x: e.clientX, start: safeStart, end: safeEnd };
                      try {
                        e.currentTarget.setPointerCapture(e.pointerId);
                      } catch {
                        // ignore
                      }
                    }}
                    title="Drag start line"
                    className="-ml-1.5 w-3.5 h-full rounded-l-lg bg-[#007AFF] flex items-center justify-center cursor-ew-resize shadow-md"
                  >
                    <span className="w-0.5 h-4 rounded-full bg-white" />
                  </div>

                  {/* Right (End Line) Handle */}
                  <div
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      dragModeRef.current = 'end';
                      dragOriginRef.current = { x: e.clientX, start: safeStart, end: safeEnd };
                      try {
                        e.currentTarget.setPointerCapture(e.pointerId);
                      } catch {
                        // ignore
                      }
                    }}
                    title="Drag end line"
                    className="-mr-1.5 w-3.5 h-full rounded-r-lg bg-[#007AFF] flex items-center justify-center cursor-ew-resize shadow-md"
                  >
                    <span className="w-0.5 h-4 rounded-full bg-white" />
                  </div>
                </div>

                {/* Live Playhead */}
                {isAuditioning && (
                  <span
                    className="pointer-events-none absolute top-0 bottom-0 z-20 w-[2px] bg-white shadow-[0_0_8px_rgba(0,122,255,0.95)]"
                    style={{ left: `${playheadPct}%` }}
                  />
                )}
              </div>
            </div>

            <div className="mt-1 flex items-center justify-between text-[10px] font-mono-tabular text-neutral-500 dark:text-[#A1A1AA] px-0.5">
              <span>0:00</span>
              <span className="font-sans font-medium text-[#007AFF]">
                Drag edges or tap dots · Loops live
              </span>
              <span>{formatClipTime(safeDur)}</span>
            </div>
          </div>
        )}

        {/* Inline Aa Text Style Picker */}
        <AnimatePresence>
          {showStyleBar && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              className="mt-2.5 flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white dark:bg-[#181A20] border border-slate-200 dark:border-white/15 shadow-lg"
            >
              {TEXT_STYLES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setTextStyle(st.id)}
                  className={`h-7 px-2.5 rounded-full border text-[11px] font-semibold transition-all cursor-pointer ${st.preview} ${
                    textStyle === st.id ? 'ring-2 ring-[#007AFF] scale-105' : 'opacity-80'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Inline Emoji / Avatar Sticker Picker */}
        <AnimatePresence>
          {showStickerBar && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              className="mt-2.5 flex flex-col items-center gap-1.5 px-3 py-2 rounded-2xl bg-white dark:bg-[#181A20] border border-slate-200 dark:border-white/15 shadow-lg max-w-full"
            >
              <span className="text-[10px] font-semibold text-neutral-500 dark:text-slate-400">
                Tap sticker to float around avatar (up to 4)
              </span>
              <div className="flex items-center gap-1.5 overflow-x-auto max-w-full no-scrollbar">
                {QUICK_EMOJIS.map((emoji) => {
                  const pinned = stickers.includes(emoji);
                  return (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => toggleSticker(emoji)}
                      className={`w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer shrink-0 ${
                        pinned
                          ? 'bg-[#007AFF]/15 ring-2 ring-[#007AFF] scale-105'
                          : 'hover:bg-slate-100 dark:hover:bg-white/10'
                      }`}
                    >
                      <AppleEmojiGlyph emoji={emoji} size={19} />
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Messenger-Style 6-Icon Creative Toolbar above Share Footer */}
      <div className="relative z-20 px-3 pt-2 pb-1 flex items-center justify-center gap-2 shrink-0">
        {[
          {
            id: 'style',
            label: 'Aa',
            title: 'Text style',
            active: showStyleBar,
            isText: true,
            onClick: () => {
              setShowStickerBar(false);
              setShowStyleBar((v) => !v);
            },
          },
          {
            id: 'location',
            icon: MapPin,
            title: 'Location',
            active: Boolean(noteLocation),
            onClick: () => {
              setLocationInput(noteLocation);
              setShowLocationPrompt(true);
            },
          },
          {
            id: 'stickers',
            icon: Smile,
            title: 'Stickers',
            active: showStickerBar || stickers.length > 0,
            onClick: () => {
              setShowStyleBar(false);
              setShowStickerBar((v) => !v);
            },
          },
          {
            id: 'music',
            icon: Music2,
            title: 'Music',
            active: Boolean(selectedMusic),
            onClick: () => setShowMusicSheet(true),
          },
          {
            id: 'photo',
            icon: ImageIcon,
            title: photoBusy ? 'Compressing...' : 'Photo',
            active: Boolean(notePhoto),
            onClick: () => photoInputRef.current?.click(),
          },
          {
            id: 'gif',
            label: 'GIF',
            title: 'GIF',
            active: Boolean(noteGif),
            isGif: true,
            onClick: () => setShowGifSheet(true),
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              title={item.title}
              aria-label={item.title}
              className={`h-10 min-w-[44px] px-2.5 rounded-2xl flex items-center justify-center border active:scale-90 transition-all cursor-pointer ${
                item.active
                  ? 'bg-[#007AFF] border-[#007AFF] text-white shadow-md shadow-blue-500/25'
                  : 'bg-white dark:bg-[#181A20] border-slate-200/80 dark:border-white/12 text-neutral-900 dark:text-white'
              }`}
            >
              {item.isText ? (
                <span className="text-[13.5px] font-bold tracking-tight">Aa</span>
              ) : item.isGif ? (
                <span className="text-[10.5px] font-extrabold tracking-wide border border-current rounded px-1 leading-tight">
                  GIF
                </span>
              ) : Icon ? (
                <Icon className="w-4.5 h-4.5" />
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Fixed Bottom Share Footer */}
      <footer className="relative z-20 px-4 pt-2.5 pb-[max(env(safe-area-inset-bottom),12px)] border-t flex items-center justify-between shrink-0 liquid-glass-bar">
        <button
          type="button"
          onClick={() => setAudienceIdx((i) => (i + 1) % AUDIENCE_OPTIONS.length)}
          className="flex items-center gap-1 text-[13px] font-medium text-neutral-700 dark:text-[#A1A1AA] hover:text-neutral-950 dark:hover:text-white cursor-pointer"
        >
          <span>{AUDIENCE_OPTIONS[audienceIdx]}</span>
          <ChevronRight className="w-4 h-4 opacity-70" />
        </button>

        <button
          type="button"
          onClick={handleShare}
          disabled={!canShare}
          className="h-9 px-6 rounded-full bg-[#007AFF] hover:bg-[#0066D6] disabled:opacity-40 text-white text-[14px] font-semibold shadow-sm active:scale-95 transition-all cursor-pointer"
        >
          Share
        </button>
      </footer>

      {/* Location Input Bottom Sheet */}
      <AnimatePresence>
        {showLocationPrompt && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowLocationPrompt(false)}
            className="fixed inset-0 z-[80] bg-black/60 flex items-end justify-center"
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 360 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-t-3xl bg-white dark:bg-[#181A20] border-t border-slate-200 dark:border-white/15 px-5 pt-5 pb-[calc(max(env(safe-area-inset-bottom),12px)+8px)]"
            >
              <div className="w-10 h-1 rounded-full bg-neutral-300 dark:bg-white/20 mx-auto mb-4" />
              <h3 className="font-display text-base font-bold text-neutral-950 dark:text-white mb-3">
                Add location
              </h3>
              <input
                type="text"
                autoFocus
                value={locationInput}
                onChange={(e) => setLocationInput(e.target.value.slice(0, 32))}
                placeholder="City, cafe, or neighborhood..."
                className="w-full h-11 px-4 rounded-2xl bg-[#F3F4F6] dark:bg-black border border-transparent dark:border-white/10 text-sm text-neutral-950 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/50"
              />
              <div className="flex gap-2 mt-3.5">
                <button
                  type="button"
                  onClick={handleUseMyLocation}
                  className="flex-1 h-10 rounded-full bg-[#F3F4F6] dark:bg-white/10 text-xs font-semibold text-neutral-900 dark:text-white cursor-pointer"
                >
                  Use GPS
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNoteLocation(locationInput.trim());
                    setShowLocationPrompt(false);
                  }}
                  className="flex-1 h-10 rounded-full bg-[#007AFF] text-white text-xs font-semibold cursor-pointer"
                >
                  Attach
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* GIF Picker Bottom Sheet */}
      <AnimatePresence>
        {showGifSheet && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowGifSheet(false)}
            className="fixed inset-0 z-[80] bg-black/60 flex items-end justify-center"
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 32, stiffness: 360 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md h-[68vh] flex flex-col rounded-t-[30px] bg-white dark:bg-[#181A20] border-t border-slate-200 dark:border-white/15 overflow-hidden"
            >
              <div className="px-4 pt-3 pb-2.5 shrink-0 border-b border-slate-200/70 dark:border-white/10">
                <div className="w-10 h-1 rounded-full bg-neutral-300 dark:bg-white/20 mx-auto mb-2.5" />
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-display text-base font-bold text-neutral-950 dark:text-white">
                    Attach GIF
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowGifSheet(false)}
                    className="w-8 h-8 rounded-full bg-[#F3F4F6] dark:bg-white/10 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="relative flex items-center">
                  <Search className="w-4 h-4 text-neutral-400 absolute left-3 pointer-events-none" />
                  <input
                    type="text"
                    value={gifSearch}
                    onChange={(e) => setGifSearch(e.target.value)}
                    placeholder="Filter GIFs..."
                    className="w-full h-9 pl-9 pr-3 rounded-full bg-[#F3F4F6] dark:bg-black text-sm focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex-1 overflow-y-auto p-3 grid grid-cols-2 gap-2 no-scrollbar pb-safe">
                {filteredGifs.map((gif) => (
                  <button
                    key={gif.id}
                    type="button"
                    onClick={() => {
                      setNoteGif(gif.url);
                      setNotePhoto('');
                      setShowGifSheet(false);
                    }}
                    className="rounded-xl overflow-hidden bg-black/5 dark:bg-black/40 aspect-[4/3] cursor-pointer active:scale-95 transition-transform"
                  >
                    <img
                      src={gif.previewUrl}
                      alt={gif.title}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Music Search Bottom Sheet (Full-Length JioSaavn + iTunes Fallback) */}
      <AnimatePresence>
        {showMusicSheet && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              audioRef.current?.pause();
              setPlayingTrackId(null);
              setShowMusicSheet(false);
            }}
            className="fixed inset-0 z-[80] bg-black/60 flex items-end justify-center"
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 32, stiffness: 360 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg h-[78vh] flex flex-col rounded-t-[30px] bg-white dark:bg-[#181A20] border-t border-slate-200 dark:border-white/15 overflow-hidden"
            >
              <div className="px-5 pt-3 pb-3 shrink-0 border-b border-black/[0.05] dark:border-white/10">
                <div className="w-10 h-1 rounded-full bg-neutral-300 dark:bg-white/20 mx-auto mb-3" />
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-display text-lg font-bold text-neutral-950 dark:text-white">
                    Pick a song
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      audioRef.current?.pause();
                      setPlayingTrackId(null);
                      setShowMusicSheet(false);
                    }}
                    className="w-8 h-8 rounded-full bg-[#F3F4F6] dark:bg-white/10 flex items-center justify-center text-neutral-600 dark:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Search / Favorites / Recent Switcher */}
                <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#F1F2F6] dark:bg-black/60 mb-2.5">
                  {[
                    { id: 'search' as const, label: 'Search' },
                    { id: 'favorites' as const, label: `Favorites (${favTracks.length})` },
                    { id: 'recent' as const, label: 'Recent' },
                  ].map((tabItem) => (
                    <button
                      key={tabItem.id}
                      type="button"
                      onClick={() => setMusicTab(tabItem.id)}
                      className={`h-8 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                        musicTab === tabItem.id
                          ? 'bg-white dark:bg-[#1E2025] text-neutral-950 dark:text-white shadow-sm'
                          : 'text-neutral-500 dark:text-[#A1A1AA]'
                      }`}
                    >
                      {tabItem.label}
                    </button>
                  ))}
                </div>

                {musicTab === 'search' && (
                  <>
                    <div className="relative flex items-center">
                      <Search className="w-4 h-4 text-neutral-400 dark:text-[#A1A1AA] absolute left-3.5 pointer-events-none" />
                      <input
                        type="text"
                        autoFocus
                        value={musicQuery}
                        onChange={(e) => setMusicQuery(e.target.value)}
                        placeholder="Search Bangla, Hindi, or English songs..."
                        className="w-full h-11 pl-10 pr-4 rounded-full bg-[#F3F4F6] dark:bg-black border border-transparent dark:border-white/10 text-sm text-neutral-950 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-[#A1A1AA] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/50"
                      />
                    </div>

                    {!musicQuery && (
                      <div className="flex gap-1.5 mt-2.5 overflow-x-auto no-scrollbar">
                        {['Arijit Singh', 'Coke Studio Bangla', 'The Weeknd', 'Shreya Ghoshal', 'Artcell'].map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => setMusicQuery(chip)}
                            className="px-3 py-1 rounded-full bg-[#F3F4F6] dark:bg-black border border-black/[0.04] dark:border-white/10 text-xs font-medium text-neutral-700 dark:text-[#A1A1AA] hover:text-neutral-950 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="flex-1 overflow-y-auto px-3 py-2 no-scrollbar pb-safe">
                {(() => {
                  const activeList =
                    musicTab === 'favorites'
                      ? favTracks
                      : musicTab === 'recent'
                        ? recentTracks
                        : tracks;

                  if (musicTab === 'search' && musicLoading) {
                    return (
                      <div className="py-12 text-center text-sm text-neutral-500 dark:text-[#A1A1AA]">
                        Searching full-length tracks...
                      </div>
                    );
                  }
                  if (musicTab === 'search' && musicError) {
                    return <div className="py-12 text-center text-sm text-red-500">{musicError}</div>;
                  }
                  if (musicTab === 'search' && !musicQuery.trim()) {
                    return (
                      <div className="py-14 text-center">
                        <Music2 className="w-8 h-8 mx-auto text-neutral-300 dark:text-white/20 mb-2" />
                        <p className="text-sm text-neutral-500 dark:text-[#A1A1AA]">
                          Search any song to trim the exact line
                        </p>
                      </div>
                    );
                  }
                  if (activeList.length === 0) {
                    return (
                      <div className="py-12 text-center text-sm text-neutral-500 dark:text-[#A1A1AA]">
                        {musicTab === 'favorites' ? (
                          <div className="flex flex-col items-center gap-2">
                            <Heart className="w-7 h-7 text-neutral-300 dark:text-white/20" />
                            <span>No favorite songs yet</span>
                          </div>
                        ) : musicTab === 'recent' ? (
                          <div className="flex flex-col items-center gap-2">
                            <Clock className="w-7 h-7 text-neutral-300 dark:text-white/20" />
                            <span>No recent tracks yet</span>
                          </div>
                        ) : (
                          <span>No tracks found for “{musicQuery}”</span>
                        )}
                      </div>
                    );
                  }
                  return (
                    <div className="space-y-1">
                      {activeList.map((track) => {
                        const isPlaying = playingTrackId === track.id;
                        const isSelected = selectedMusic?.id === track.id;
                        const fav = isFavoriteTrack(track.id);
                        return (
                          <div
                            key={track.id}
                            className={`flex items-center gap-2.5 p-2 rounded-2xl transition-colors ${
                              isSelected
                                ? 'bg-[#007AFF]/12'
                                : 'hover:bg-neutral-100 dark:hover:bg-white/5'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                audioRef.current?.pause();
                                stopAudition();
                                setPlayingTrackId(null);
                                setRecentTracks(recordRecentTrack(track));
                                setSelectedMusic(track);
                                const d =
                                  track.duration && track.duration > 5
                                    ? Math.floor(track.duration)
                                    : track.isFullTrack
                                      ? 210
                                      : 30;
                                setTrackTotalDuration(d);
                                setStartTime(0);
                                setEndTime(Math.min(30, d));
                                setActiveSectionLabel('');
                                setShowMusicSheet(false);
                              }}
                              className="flex-1 flex items-center gap-3 min-w-0 text-left cursor-pointer"
                            >
                              {track.artwork ? (
                                <img
                                  src={track.artwork}
                                  alt={track.title}
                                  className="w-12 h-12 rounded-xl object-cover shrink-0 bg-neutral-200 dark:bg-black"
                                />
                              ) : (
                                <div className="w-12 h-12 rounded-xl bg-neutral-200 dark:bg-black flex items-center justify-center shrink-0">
                                  <Music2 className="w-5 h-5 text-neutral-500" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="text-[14.5px] font-semibold text-neutral-950 dark:text-white truncate">
                                  {track.title}
                                </p>
                                <p className="text-xs text-neutral-500 dark:text-[#A1A1AA] truncate">
                                  {track.artist}
                                  {track.duration ? ` · ${formatClipTime(track.duration)}` : ''}
                                </p>
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={() => setFavTracks(toggleFavoriteTrack(track))}
                              aria-label={fav ? 'Remove favorite' : 'Favorite song'}
                              className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer ${
                                fav ? 'text-[#FF3040] bg-pink-500/10' : 'text-neutral-400'
                              }`}
                            >
                              <Heart className={`w-4 h-4 ${fav ? 'fill-current' : ''}`} />
                            </button>

                            {(track.audioUrl || track.previewUrl) && (
                              <button
                                type="button"
                                onClick={() => togglePreview(track)}
                                aria-label={isPlaying ? 'Pause preview' : 'Play preview'}
                                className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                                  isPlaying
                                    ? 'bg-[#007AFF] text-white'
                                    : 'bg-[#F3F4F6] dark:bg-black border border-black/[0.05] dark:border-white/10 text-neutral-800 dark:text-white'
                                }`}
                              >
                                {isPlaying ? (
                                  <Pause className="w-4 h-4" />
                                ) : (
                                  <Play className="w-4 h-4 ml-0.5" />
                                )}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
