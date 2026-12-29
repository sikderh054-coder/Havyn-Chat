import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Eye, MapPin, Music2, Pause, Play, Send, X } from 'lucide-react';
import { NOTE_AURAS, type ChatUser } from '../types';
import { Avatar } from './Avatar';
import { AppleEmojiGlyph, AppleEmojiText } from './AppleEmoji';
import { formatShortTime } from '../utils/media';
import { rtdb } from '../services/firebaseRtdb';

const QUICK_REACTIONS = ['❤️', '😆', '😮', '😢', '👍'];
const STICKER_SLOTS = [
  '-top-2 -left-4 -rotate-12',
  '-top-2 -right-4 rotate-12',
  'bottom-0 -left-5 rotate-6',
  'bottom-0 -right-5 -rotate-6',
];

const TEXT_BUBBLE_CLASSES: Record<string, { box: string; text: string; dot: string }> = {
  pearl: {
    box: 'bg-white/95 border-slate-200/80 shadow-lg',
    text: 'text-[#0F172A] font-medium',
    dot: 'bg-white border-slate-200/80',
  },
  rose: {
    box: 'bg-gradient-to-br from-[#FFF1F5] via-[#FFE4EC] to-[#FCE7F3] border-rose-200/80 shadow-lg',
    text: 'text-[#4C0519] font-medium',
    dot: 'bg-[#FFE4EC] border-rose-200/80',
  },
  obsidian: {
    box: 'bg-[#14161B]/95 border-white/15 shadow-xl',
    text: 'text-[#F8FAFC] font-medium',
    dot: 'bg-[#14161B] border-white/15',
  },
  serif: {
    box: 'bg-[#FFFDF8]/95 border-amber-200/70 shadow-lg',
    text: 'text-[#292524] font-serif italic font-medium',
    dot: 'bg-[#FFFDF8] border-amber-200/70',
  },
  mono: {
    box: 'bg-[#0F172A]/95 border-sky-400/25 shadow-xl',
    text: 'text-sky-100 font-mono font-medium',
    dot: 'bg-[#0F172A] border-sky-400/25',
  },
};

interface NoteViewerModalProps {
  user: ChatUser;
  viewerUser?: ChatUser | null;
  isOwnNote: boolean;
  onClose: () => void;
  onReply: (text: string, options?: { isReaction?: boolean; stayOpen?: boolean }) => void;
  onEditOwnNote: () => void;
}

export function NoteViewerModal({
  user,
  viewerUser,
  isOwnNote,
  onClose,
  onReply,
  onEditOwnNote,
}: NoteViewerModalProps) {
  const [replyText, setReplyText] = useState('');
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [expandedMedia, setExpandedMedia] = useState<string | null>(null);
  const [bursts, setBursts] = useState<Array<{ id: number; emoji: string; x: number }>>([]);
  const [vvBox, setVvBox] = useState<{ height: number; top: number } | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const burstIdRef = useRef(0);

  const aura = NOTE_AURAS.find((a) => a.id === user.noteAura) || NOTE_AURAS[0];
  const bubbleStyle = TEXT_BUBBLE_CLASSES[user.noteTextStyle || 'pearl'] || TEXT_BUBBLE_CLASSES.pearl;

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const sync = () => setVvBox({ height: Math.round(vv.height), top: Math.round(vv.offsetTop) });
    sync();
    vv.addEventListener('resize', sync);
    vv.addEventListener('scroll', sync);
    return () => {
      vv.removeEventListener('resize', sync);
      vv.removeEventListener('scroll', sync);
    };
  }, []);

  useEffect(() => {
    if (isOwnNote || user.isLocalDemo || !viewerUser) return;
    if (viewerUser.userId === user.userId) return;
    void rtdb
      .markNoteSeen(user.userId, {
        userId: viewerUser.userId,
        username: viewerUser.username,
        fullName: viewerUser.fullName,
        avatar: viewerUser.avatar,
        seenAt: Date.now(),
      })
      .catch(() => undefined);
  }, [isOwnNote, user.userId, user.isLocalDemo, viewerUser]);

  const noteViewers = user.noteSeenBy
    ? Object.values(user.noteSeenBy).filter((v) => v && v.userId !== user.userId)
    : [];

  const audioUrl = user.noteMusic?.audioUrl || user.noteMusic?.previewUrl;
  const clipStart = Math.max(0, user.noteMusic?.startTime ?? user.noteMusic?.clipStart ?? 0);
  const clipEndRaw = user.noteMusic?.endTime;
  const clipDuration =
    clipEndRaw && clipEndRaw > clipStart
      ? Math.round(clipEndRaw - clipStart)
      : user.noteMusic?.clipDuration || 30;
  const clipEnd = clipStart + clipDuration;

  const formatSec = (s: number) => {
    const clean = Math.max(0, Math.floor(s));
    return `${Math.floor(clean / 60)}:${(clean % 60).toString().padStart(2, '0')}`;
  };

  // Automatically play exact [startTime, endTime] clip while Note Viewer is open and loop cleanly
  useEffect(() => {
    if (!audioUrl) return;
    const audio = new Audio(audioUrl);
    audio.preload = 'none';
    audio.volume = 0.88;
    audio.loop = false;
    audioRef.current = audio;

    const seekToStart = () => {
      try {
        if (clipStart > 0 && (!Number.isFinite(audio.duration) || clipStart < audio.duration - 0.5)) {
          audio.currentTime = clipStart;
        }
      } catch {
        // ignore before ready
      }
    };

    const onTimeUpdate = () => {
      const elapsed = Math.max(0, audio.currentTime - clipStart);
      const effectiveLen =
        Number.isFinite(audio.duration) && audio.duration > clipStart
          ? Math.min(clipDuration, audio.duration - clipStart)
          : clipDuration;
      if (effectiveLen > 0) {
        setProgress(Math.min(100, (elapsed / effectiveLen) * 100));
      }
      if (audio.currentTime >= clipEnd - 0.15) {
        seekToStart();
        setProgress(0);
        audio.play().catch(() => setPlaying(false));
      }
    };

    const onEnded = () => {
      seekToStart();
      setProgress(0);
      audio.play().catch(() => setPlaying(false));
    };

    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onLoadedMeta = () => seekToStart();

    audio.addEventListener('loadedmetadata', onLoadedMeta);
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);

    audio.play().catch(() => setPlaying(false));

    return () => {
      audio.removeEventListener('loadedmetadata', onLoadedMeta);
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.pause();
      audio.src = '';
      audioRef.current = null;
    };
  }, [audioUrl, clipStart, clipDuration, clipEnd]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
    } else {
      if (audio.currentTime < clipStart || audio.currentTime >= clipEnd - 0.3) {
        try {
          audio.currentTime = clipStart;
        } catch {
          // ignore
        }
        setProgress(0);
      }
      audio.play().catch(() => setPlaying(false));
    }
  };

  const handleClose = () => {
    if (audioRef.current) audioRef.current.pause();
    onClose();
  };

  const handleSendReply = () => {
    const trimmed = replyText.trim();
    if (!trimmed) return;
    onReply(trimmed);
    setReplyText('');
    handleClose();
  };

  const handleQuickReaction = (emoji: string) => {
    const items = Array.from({ length: 6 }).map((_, i) => ({
      id: ++burstIdRef.current,
      emoji,
      x: 20 + Math.random() * 60 + (i % 2 === 0 ? -8 : 8),
    }));
    setBursts((prev) => [...prev, ...items]);
    window.setTimeout(() => {
      const ids = new Set(items.map((it) => it.id));
      setBursts((prev) => prev.filter((it) => !ids.has(it.id)));
    }, 1150);

    onReply(emoji, { isReaction: true, stayOpen: true });
  };

  const attachedMedia = user.noteGif || user.notePhoto || '';

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
      style={
        vvBox
          ? { top: `${vvBox.top}px`, height: `${vvBox.height}px`, bottom: 'auto' }
          : undefined
      }
      className="fixed inset-x-0 top-0 bottom-0 z-[75] bg-black/75 flex flex-col items-center justify-center p-0 sm:p-6 overflow-hidden"
    >
      <motion.div
        initial={{ y: 50, opacity: 0, scale: 0.96 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 50, opacity: 0, scale: 0.96 }}
        transition={{ type: 'spring', stiffness: 360, damping: 32 }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full h-full sm:h-auto sm:max-w-md sm:max-h-[86vh] flex flex-col bg-[#FBFBFD] dark:bg-[#090A0D] sm:rounded-[34px] sm:border sm:border-white/15 overflow-hidden shadow-2xl text-neutral-950 dark:text-white"
      >
        {/* Ambient Radial Color Aura Glow behind Avatar */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(circle at 50% 34%, ${aura.glowColor} 0%, ${aura.glowSecondary} 32%, transparent 68%)`,
          }}
        />

        {/* Animated Emoji Burst Layer */}
        <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
          <AnimatePresence>
            {bursts.map((b) => (
              <motion.span
                key={b.id}
                initial={{ opacity: 1, y: '82%', x: `${b.x}%`, scale: 0.7 }}
                animate={{ opacity: 0, y: '18%', scale: 1.45 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 1.05, ease: 'easeOut' }}
                className="absolute text-3xl"
                style={{ left: 0 }}
              >
                <AppleEmojiGlyph emoji={b.emoji} size={32} />
              </motion.span>
            ))}
          </AnimatePresence>
        </div>

        {/* Header Row */}
        <div className="relative z-10 px-4 pt-[max(env(safe-area-inset-top),28px)] min-h-[76px] pb-2 flex items-center justify-between shrink-0">
          <div className="min-w-0">
            <p className="font-display text-[15px] font-bold truncate">
              {isOwnNote ? 'Your note' : user.fullName}
            </p>
            <p className="text-[11px] text-neutral-500 dark:text-[#A1A1AA] truncate">
              @{user.username}
              {user.quickNoteUpdatedAt ? ` · ${formatShortTime(user.quickNoteUpdatedAt)}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close note viewer"
            className="w-9 h-9 rounded-full bg-black/[0.06] dark:bg-white/12 text-neutral-800 dark:text-white flex items-center justify-center shrink-0 cursor-pointer hover:bg-black/10 dark:hover:bg-white/20 transition-colors"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Centered Hero Stage */}
        <div className="relative z-10 flex-1 overflow-y-auto no-scrollbar px-5 py-4 flex flex-col items-center justify-center">
          {/* Text Bubble */}
          {user.quickNote && (
            <div className="relative max-w-[290px] flex flex-col items-center mb-1">
              <div className={`rounded-[24px] border px-5 py-3 text-center ${bubbleStyle.box}`}>
                <p className={`text-[17px] leading-snug ${bubbleStyle.text}`}>
                  <AppleEmojiText text={user.quickNote} emojiSize="1.2em" />
                </p>
              </div>
              <div className="flex flex-col items-start w-16 pl-2 -mt-1 gap-0.5">
                <span className={`w-3 h-3 rounded-full border shadow-sm ${bubbleStyle.dot}`} />
                <span className={`w-2 h-2 ml-2.5 rounded-full border shadow-sm ${bubbleStyle.dot}`} />
              </div>
            </div>
          )}

          {/* Glowing Avatar + Floating Stickers */}
          <div className="relative my-2 flex items-center justify-center">
            <motion.div
              animate={{ scale: [1, 1.08, 1], opacity: [0.75, 0.95, 0.75] }}
              transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
              className="pointer-events-none absolute -inset-5 rounded-full blur-2xl"
              style={{ background: aura.glowColor }}
            />
            <Avatar
              src={user.avatar}
              name={user.fullName}
              seed={user.userId}
              size="xl"
              className="!w-24 !h-24 !text-2xl shadow-2xl rounded-full"
            />

            {(user.noteStickers || []).map((emoji, idx) => (
              <motion.span
                key={`${emoji}_${idx}`}
                initial={{ scale: 0, rotate: -10 }}
                animate={{ scale: 1, rotate: 0 }}
                className={`absolute ${STICKER_SLOTS[idx % STICKER_SLOTS.length]} z-20 w-9 h-9 rounded-full bg-white dark:bg-[#181A20] border border-slate-200 dark:border-white/15 shadow-lg flex items-center justify-center`}
              >
                <AppleEmojiGlyph emoji={emoji} size={21} />
              </motion.span>
            ))}
          </div>

          {/* Attached Location */}
          {user.noteLocation && (
            <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/[0.05] dark:bg-white/10 text-xs font-medium text-[#007AFF]">
              <MapPin className="w-3.5 h-3.5" />
              <span>{user.noteLocation}</span>
            </div>
          )}

          {/* Attached Photo / GIF Card */}
          {attachedMedia && (
            <button
              type="button"
              onClick={() => setExpandedMedia(attachedMedia)}
              className="mt-3 relative rounded-2xl overflow-hidden border border-slate-200/80 dark:border-white/15 shadow-xl cursor-pointer active:scale-95 transition-transform"
            >
              <img
                src={attachedMedia}
                alt={user.noteGif ? 'Note GIF' : 'Note photo'}
                className="max-w-[200px] max-h-[150px] object-cover"
              />
              {user.noteGif && (
                <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/65 text-white text-[9.5px] font-bold">
                  GIF
                </span>
              )}
            </button>
          )}

          {/* Floating Music Card with Animated Equalizer Bars */}
          {user.noteMusic && (
            <div className="mt-4 w-full max-w-[320px] p-3 rounded-2xl bg-white/95 dark:bg-[#181A20]/95 border border-slate-200/80 dark:border-white/12 shadow-xl">
              <div className="flex items-center gap-3">
                {user.noteMusic.artwork ? (
                  <img
                    src={user.noteMusic.artwork}
                    alt={user.noteMusic.title}
                    className={`w-11 h-11 rounded-full object-cover shrink-0 ring-2 ring-white/20 ${
                      playing ? 'animate-slow-spin' : ''
                    }`}
                  />
                ) : (
                  <div className="w-11 h-11 rounded-full bg-[#007AFF]/15 text-[#007AFF] flex items-center justify-center shrink-0">
                    <Music2 className="w-5 h-5" />
                  </div>
                )}

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-[14px] font-semibold truncate text-neutral-950 dark:text-white">
                      {user.noteMusic.title}
                    </p>
                    {/* Animated Equalizer Bars */}
                    <span className="flex items-end gap-[2px] h-3 shrink-0" aria-hidden="true">
                      {[0, 0.2, 0.4].map((delay, i) => (
                        <motion.span
                          key={i}
                          animate={
                            playing
                              ? { height: ['30%', '100%', '45%', '85%', '30%'] }
                              : { height: '30%' }
                          }
                          transition={
                            playing
                              ? { duration: 0.9, repeat: Infinity, delay, ease: 'easeInOut' }
                              : { duration: 0.2 }
                          }
                          className="w-[2.5px] rounded-full bg-[#007AFF]"
                        />
                      ))}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 dark:text-[#A1A1AA] truncate">
                    {user.noteMusic.artist}
                  </p>
                </div>

                {audioUrl && (
                  <button
                    type="button"
                    onClick={togglePlay}
                    aria-label={playing ? 'Pause song' : 'Play song'}
                    className="w-9 h-9 rounded-full bg-[#007AFF] text-white flex items-center justify-center shrink-0 shadow-sm active:scale-90 transition-transform cursor-pointer"
                  >
                    {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                  </button>
                )}
              </div>

              {audioUrl && (
                <div className="mt-2.5">
                  <div className="h-1 w-full rounded-full bg-black/10 dark:bg-white/15 overflow-hidden">
                    <div
                      className="h-full bg-[#007AFF] rounded-full transition-all duration-150"
                      style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                    />
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[10px] font-mono-tabular text-neutral-500 dark:text-[#A1A1AA]">
                    <span>{formatSec(clipStart)}</span>
                    <span className="font-semibold text-[#007AFF]">{clipDuration}s cut</span>
                    <span>{formatSec(clipEnd)}</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Seen By Friends Indicator */}
          {(isOwnNote || noteViewers.length > 0) && (
            <div className="mt-4 flex items-center gap-1.5 text-xs text-neutral-500 dark:text-[#A1A1AA]">
              <Eye className="w-3.5 h-3.5 shrink-0" />
              <span>
                {noteViewers.length === 0
                  ? 'No views yet · Expires in 24h'
                  : noteViewers.length === 1
                    ? `Seen by ${noteViewers[0].fullName.split(' ')[0]} · 1 friend`
                    : `Seen by ${noteViewers.length} friends`}
              </span>
            </div>
          )}
        </div>

        {/* Docked Bottom Reply & Quick Reactions Bar */}
        <div className="relative z-20 px-3.5 pt-2.5 pb-[max(env(safe-area-inset-bottom),12px)] border-t border-black/[0.06] dark:border-white/10 bg-white dark:bg-[#14161B] shrink-0">
          {isOwnNote ? (
            <button
              type="button"
              onClick={() => {
                handleClose();
                onEditOwnNote();
              }}
              className="w-full h-11 rounded-full havyn-sent-gradient text-white text-sm font-semibold cursor-pointer transition-opacity hover:opacity-95 shadow-md"
            >
              Leave a new note
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <div className="flex-1 min-w-0 flex items-center gap-1.5 h-10 pl-3.5 pr-1.5 rounded-full bg-[#F1F2F6] dark:bg-black/70 border border-black/[0.04] dark:border-white/10">
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSendReply();
                  }}
                  placeholder="Send message..."
                  className="flex-1 min-w-0 bg-transparent text-[13.5px] text-neutral-950 dark:text-white placeholder:text-neutral-500 dark:placeholder:text-[#A1A1AA] focus:outline-none"
                />
                {replyText.trim() && (
                  <button
                    type="button"
                    onClick={handleSendReply}
                    aria-label="Send reply"
                    className="w-7.5 h-7.5 rounded-full bg-[#007AFF] text-white flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-0.5 shrink-0">
                {QUICK_REACTIONS.map((emoji) => (
                  <motion.button
                    key={emoji}
                    type="button"
                    whileTap={{ scale: 0.72 }}
                    onClick={() => handleQuickReaction(emoji)}
                    aria-label={`React ${emoji}`}
                    className="w-8.5 h-8.5 rounded-full flex items-center justify-center hover:bg-black/[0.06] dark:hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <AppleEmojiGlyph emoji={emoji} size={20} />
                  </motion.button>
                ))}
              </div>
            </div>
          )}
        </div>
      </motion.div>

      {/* Expand Attached Photo / GIF Preview */}
      <AnimatePresence>
        {expandedMedia && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={(e) => {
              e.stopPropagation();
              setExpandedMedia(null);
            }}
            className="fixed inset-0 z-[90] bg-black/95 flex items-center justify-center p-4"
          >
            <button
              type="button"
              onClick={() => setExpandedMedia(null)}
              className="absolute top-[max(env(safe-area-inset-top),28px)] right-5 w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={expandedMedia}
              alt="Expanded note media"
              className="max-w-full max-h-full rounded-2xl object-contain"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
