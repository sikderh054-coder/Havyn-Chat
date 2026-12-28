import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type MouseEvent as ReactMouseEvent,
  type TouchEvent as ReactTouchEvent,
} from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import CryptoJS from 'crypto-js';
import {
  ArrowDown,
  ArrowLeft,
  Ban,
  BarChart3,
  Camera,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Copy,
  Download,
  Eye,
  EyeOff,
  ExternalLink,
  FileText,
  Forward,
  Gift,
  Globe,
  Heart,
  Image as ImageIcon,
  KeyRound,
  Languages,
  Link2,
  Lock,
  MapPin,
  Mic,
  MoreHorizontal,
  Music2,
  Palette,
  Pause,
  Pencil,
  Phone,
  PhoneMissed,
  PhoneOutgoing,
  Pin,
  PinOff,
  Play,
  Plus,
  Reply,
  RotateCcw,
  Search,
  Send,
  Smile,
  Sparkles,
  Square,
  Trash2,
  Undo2,
  Unlock,
  UserPen,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import {
  CHAT_FONTS,
  CHAT_THEMES,
  type ChatMessage,
  type ChatMetaPreferences,
  type ChatThemeId,
  type ChatUser,
  type DoodleLayerPayload,
  type LiveCanvasState,
  type LiveMusicState,
  type NoteMusicTrack,
  type ReplyReference,
  type SendEffectType,
} from '../types';
import { rtdb } from '../services/firebaseRtdb';
import {
  compressImageUnderLimit,
  formatActiveLabel,
  formatDateSeparator,
  formatDuration,
  formatMessagePreview,
  formatMessageTime,
  getRoomId,
  hashPin,
  isNoteActive24h,
} from '../utils/media';
import { Avatar } from './Avatar';
import { AppleEmojiGlyph, AppleEmojiText } from './AppleEmoji';
import { EmojiPicker } from './EmojiPicker';
import { DoodleCanvas, DoodleVectorLayer } from './DoodleCanvas';
import { LiveSketchModal } from './LiveSketchModal';
import { VoiceNoteBubble } from './VoiceNoteBubble';
import { LiveMusicSheet } from './LiveMusicSheet';
import { SendEffectsOverlay } from './SendEffectsOverlay';
import { ThemeArtwork, ThemeCustomizeSheet } from './ThemeArtwork';
import { useBackHandler } from '../utils/backNavigation';
import { HAVYN_AI_ID } from '../data/builtInContacts';
import {
  callHavynAi,
  formatFileSize,
  getStoredAiKey,
  saveStoredAiKey,
  triggerHaptic,
} from '../utils/apkFallbacks';

const QUICK_REACTIONS = ['❤️', '😂', '😮', '😢', '😡', '👍'];
const EXTRA_REACTION_EMOJIS = [
  '🔥', '😍', '🥳', '🤩', '😭', '🤯', '🙏', '💯', '✨', '🥰',
  '😎', '🤭', '💀', '👀', '🎉', '🫶', '💔', '🤗', '😅', '😴',
  '🤔', '😇', '🥺', '👏', '🤝', '💪', '🌟', '🌹', '☕', '🚀',
];
const DOUBLE_TAP_EMOJIS = ['❤️', '🔥', '😂', '😮', '😍', '👍', '🥹', '💀', '💯', '🙏', '✨', '😘'];

interface ChatRoomProps {
  currentUser: ChatUser;
  partner: ChatUser;
  allUsers: ChatUser[];
  messages: ChatMessage[];
  prefs: ChatMetaPreferences;
  liveMusic: LiveMusicState | null;
  initialLiveCanvas?: LiveCanvasState | null;
  draft?: string;
  isPartnerTyping: boolean;
  darkMode: boolean;
  onBack: () => void;
  onDraftChange?: (text: string) => void;
  onSendMessage: (msg: Omit<ChatMessage, 'id' | 'roomId' | 'senderId' | 'senderName' | 'timestamp' | 'status'>) => void;
  onForwardMessage: (targetPartner: ChatUser, msg: ChatMessage) => void;
  onEditMessage: (msgId: string, newText: string) => void;
  onUnsendMessage: (msgId: string) => void;
  onToggleReaction: (msgId: string, emoji: string) => void;
  onMarkViewOnceOpened: (msgId: string) => void;
  onOpenGift: (msgId: string) => void;
  onVotePoll: (msgId: string, optionId: string) => void;
  onUpdateLiveMusic: (state: LiveMusicState | null) => void;
  onUpdatePrefs: (patch: Partial<ChatMetaPreferences>) => void;
  onClearChat: () => void;
  onStartAudioCall: () => void;
}

export function ChatRoom({
  currentUser,
  partner,
  allUsers,
  messages,
  prefs,
  liveMusic,
  initialLiveCanvas,
  draft = '',
  isPartnerTyping,
  darkMode,
  onBack,
  onDraftChange,
  onSendMessage,
  onForwardMessage,
  onEditMessage,
  onUnsendMessage,
  onToggleReaction,
  onMarkViewOnceOpened,
  onOpenGift,
  onVotePoll,
  onUpdateLiveMusic,
  onUpdatePrefs,
  onClearChat,
  onStartAudioCall,
}: ChatRoomProps) {
  const roomId = useMemo(() => getRoomId(currentUser.userId, partner.userId), [currentUser.userId, partner.userId]);
  const activeTheme = CHAT_THEMES.find((t) => t.id === prefs.theme) || CHAT_THEMES[0];
  const activeFont = CHAT_FONTS.find((f) => f.id === (prefs.font || 'default')) || CHAT_FONTS[0];
  const isVanish = prefs.vanishMode;
  const partnerDisplayName = prefs.nickname?.trim() || partner.fullName;
  const doubleTapEmoji = prefs.doubleTapEmoji || '❤️';

  const [input, setInput] = useState(draft);
  const [replyTo, setReplyTo] = useState<ReplyReference | null>(null);
  const [editingMsg, setEditingMsg] = useState<ChatMessage | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [vvBox, setVvBox] = useState<{ height: number; top: number } | null>(null);
  const [showPlusMenu, setShowPlusMenu] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showThemes, setShowThemes] = useState(false);
  const [showGallery, setShowGallery] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMatchIdx, setSearchMatchIdx] = useState(0);
  const [showDoodle, setShowDoodle] = useState(false);
  const [showLiveSketch, setShowLiveSketch] = useState(false);
  const [doodleScrollY, setDoodleScrollY] = useState(0);
  const [showScrollDown, setShowScrollDown] = useState(false);

  // Floating Instagram long-press menu, super react, translation & double-tap heart burst
  const [actionMsgId, setActionMsgId] = useState<string | null>(null);
  const [actionMoreMsgId, setActionMoreMsgId] = useState<string | null>(null);
  const [reactionPickerMsgId, setReactionPickerMsgId] = useState<string | null>(null);
  const [superReactBurst, setSuperReactBurst] = useState<{ msgId: string; emoji: string; key: number } | null>(null);
  const superReactTimerRef = useRef<number | null>(null);
  const superReactTriggeredRef = useRef(false);
  const [translatedMap, setTranslatedMap] = useState<
    Record<string, { text: string; loading?: boolean; hidden?: boolean }>
  >({});
  const [deletedForMeIds, setDeletedForMeIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(`havyn_deleted_for_me_${roomId}`);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [heartBurstId, setHeartBurstId] = useState<string | null>(null);
  const lastTapRef = useRef<{ id: string; time: number }>({ id: '', time: 0 });
  const longPressTimerRef = useRef<number | null>(null);
  const swipeStartRef = useRef<{
    id: string;
    x: number;
    y: number;
    isMe: boolean;
    lockedAxis: 'none' | 'x' | 'y';
  } | null>(null);
  const swipeOffsetRef = useRef(0);
  const activeTouchRef = useRef(false);
  const [swipingId, setSwipingId] = useState<string | null>(null);
  const [swipeOffset, setSwipeOffset] = useState(0);

  // Voice Note recording & audition preview before sending
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [pendingVoiceNote, setPendingVoiceNote] = useState<{
    dataUrl: string;
    duration: number;
  } | null>(null);
  const [auditionPlaying, setAuditionPlaying] = useState(false);
  const voicePreviewAudioRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);

  // Secret Lock capsule composer & unlock modal
  const [showSecretComposer, setShowSecretComposer] = useState(false);
  const [secretQuestion, setSecretQuestion] = useState('');
  const [secretAnswer, setSecretAnswer] = useState('');
  const [secretText, setSecretText] = useState('');
  const [secretUnlockMsg, setSecretUnlockMsg] = useState<ChatMessage | null>(null);
  const [unlockInput, setUnlockInput] = useState('');
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [unlockedText, setUnlockedText] = useState<string | null>(null);

  // Havyn AI helper panel & one-tap key setup
  const [showAiPanel, setShowAiPanel] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResponse, setAiResponse] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiKeySaved, setAiKeySaved] = useState<boolean>(() => Boolean(getStoredAiKey()));
  const [aiKeyInput, setAiKeyInput] = useState('');
  const [aiKeyDismissed, setAiKeyDismissed] = useState(false);

  // Image lightbox & View Once viewer/preview
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);
  const [viewOnceViewingMsg, setViewOnceViewingMsg] = useState<ChatMessage | null>(null);
  const [pendingPhoto, setPendingPhoto] = useState<{
    dataUrl: string;
    sizeBytes: number;
    viewOnce: boolean;
    caption: string;
  } | null>(null);

  // Nickname & Custom Double-Tap Emoji modal
  const [showCustomize, setShowCustomize] = useState(false);
  const [nicknameDraft, setNicknameDraft] = useState(prefs.nickname || '');

  // In-chat Poll Creator
  const [showPollCreator, setShowPollCreator] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);

  // Live Shared Music ("Listen Together")
  const [showLiveMusicSheet, setShowLiveMusicSheet] = useState(false);
  const [liveMusicProgress, setLiveMusicProgress] = useState(0);
  const [liveMusicTime, setLiveMusicTime] = useState({ current: 0, duration: 0 });
  const liveAudioRef = useRef<HTMLAudioElement | null>(null);
  const lastLiveStartedAtRef = useRef<number>(0);
  const lastLiveUpdatedAtRef = useRef<number>(0);
  const isSeekingLiveRef = useRef(false);

  // Send Effects ("love" | "gift" | "fire" | "celebration")
  const [activeEffect, setActiveEffect] = useState<SendEffectType | null>(null);
  const [showEffectsBar, setShowEffectsBar] = useState(false);

  // Media & Links gallery tab
  const [galleryTab, setGalleryTab] = useState<'media' | 'files' | 'links'>('media');

  // Solid menu refs for global pointerdown outside-click dismissal
  const moreMenuRef = useRef<HTMLDivElement | null>(null);
  const moreBtnRef = useRef<HTMLButtonElement | null>(null);
  const plusMenuRef = useRef<HTMLDivElement | null>(null);
  const plusBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!showMoreMenu && !showPlusMenu) return;
    const handleOutside = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (
        showMoreMenu &&
        !moreMenuRef.current?.contains(target) &&
        !moreBtnRef.current?.contains(target)
      ) {
        setShowMoreMenu(false);
      }
      if (
        showPlusMenu &&
        !plusMenuRef.current?.contains(target) &&
        !plusBtnRef.current?.contains(target)
      ) {
        setShowPlusMenu(false);
      }
    };
    document.addEventListener('pointerdown', handleOutside, true);
    return () => document.removeEventListener('pointerdown', handleOutside, true);
  }, [showMoreMenu, showPlusMenu]);

  // Swipe-left timestamp reveal latch
  const [timeRevealMsgId, setTimeRevealMsgId] = useState<string | null>(null);
  const timeRevealTimerRef = useRef<number | null>(null);

  // Forward message friend-picker
  const [forwardingMsg, setForwardingMsg] = useState<ChatMessage | null>(null);
  const [forwardSearch, setForwardSearch] = useState('');

  // Hardware/browser Back closes any open ChatRoom overlay, drawer, or modal before leaving the room
  useBackHandler(showEffectsBar, () => setShowEffectsBar(false));
  useBackHandler(Boolean(actionMoreMsgId), () => setActionMoreMsgId(null));
  useBackHandler(Boolean(reactionPickerMsgId), () => setReactionPickerMsgId(null));
  useBackHandler(Boolean(actionMsgId), () => setActionMsgId(null));
  useBackHandler(showEmojiPicker, () => setShowEmojiPicker(false));
  useBackHandler(showPlusMenu, () => setShowPlusMenu(false));
  useBackHandler(showMoreMenu, () => setShowMoreMenu(false));
  useBackHandler(showSearch, () => setShowSearch(false));
  useBackHandler(showThemes, () => setShowThemes(false));
  useBackHandler(showGallery, () => setShowGallery(false));
  useBackHandler(showAiPanel, () => setShowAiPanel(false));
  useBackHandler(showCustomize, () => setShowCustomize(false));
  useBackHandler(showPollCreator, () => setShowPollCreator(false));
  useBackHandler(showSecretComposer, () => setShowSecretComposer(false));
  useBackHandler(Boolean(secretUnlockMsg), () => setSecretUnlockMsg(null));
  useBackHandler(showLiveMusicSheet, () => setShowLiveMusicSheet(false));
  useBackHandler(Boolean(forwardingMsg), () => setForwardingMsg(null));
  useBackHandler(Boolean(pendingPhoto), () => setPendingPhoto(null));
  useBackHandler(Boolean(viewOnceViewingMsg), () => setViewOnceViewingMsg(null));
  useBackHandler(Boolean(lightboxImg), () => setLightboxImg(null));
  useBackHandler(showDoodle, () => setShowDoodle(false));

  const [toast, setToast] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const wallpaperInputRef = useRef<HTMLInputElement | null>(null);
  const typingTimeoutRef = useRef<number | null>(null);
  const draftDebounceRef = useRef<number | null>(null);
  const lastTypingSentRef = useRef<number>(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const prevMsgCountRef = useRef(messages.length);

  const partnerStatus = formatActiveLabel(
    partner.isOnline,
    partner.lastSeen,
    partner.showActiveStatus,
    currentUser.showActiveStatus !== false
  );

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  // Auto-scroll to bottom & trigger subtle haptic feedback on newly received messages
  useEffect(() => {
    if (messages.length > prevMsgCountRef.current) {
      const latest = messages[messages.length - 1];
      if (latest && latest.senderId !== currentUser.userId && latest.type !== 'call') {
        triggerHaptic(8);
      }
    }
    prevMsgCountRef.current = messages.length;
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    if (distanceFromBottom < 200 || messages.length <= 1) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, isPartnerTyping, currentUser.userId]);

  // Smooth auto-scroll whenever Emoji/Sticker/GIF drawer or mobile soft keyboard opens
  useEffect(() => {
    if (!showEmojiPicker) return;
    const t = window.setTimeout(() => {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 120);
    return () => window.clearTimeout(t);
  }, [showEmojiPicker]);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const onVvResize = () => {
      setVvBox({ height: Math.round(vv.height), top: Math.round(vv.offsetTop) });
      const el = scrollRef.current;
      if (!el) return;
      const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
      if (dist < 280) {
        window.setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
      }
    };
    onVvResize();
    vv.addEventListener('resize', onVvResize);
    vv.addEventListener('scroll', onVvResize);
    return () => {
      vv.removeEventListener('resize', onVvResize);
      vv.removeEventListener('scroll', onVvResize);
    };
  }, []);

  // Typing indicator push
  const notifyTyping = (typing: boolean) => {
    rtdb.setTyping(roomId, currentUser.userId, typing).catch(() => {});
  };

  // Sync draft when switching rooms
  useEffect(() => {
    setInput(draft || '');
    setEditingMsg(null);
    setReplyTo(null);
    setPendingVoiceNote(null);
    setAuditionPlaying(false);
    voicePreviewAudioRef.current?.pause();
    voicePreviewAudioRef.current = null;
  }, [roomId]);

  const handleInputChange = (val: string) => {
    setInput(val);
    if (!editingMsg && onDraftChange) {
      if (draftDebounceRef.current) window.clearTimeout(draftDebounceRef.current);
      draftDebounceRef.current = window.setTimeout(() => {
        onDraftChange(val);
      }, 350);
    }
    if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
    if (val.trim()) {
      const now = Date.now();
      if (now - lastTypingSentRef.current > 2200) {
        lastTypingSentRef.current = now;
        notifyTyping(true);
      }
      typingTimeoutRef.current = window.setTimeout(() => {
        lastTypingSentRef.current = 0;
        notifyTyping(false);
      }, 2600);
    } else if (lastTypingSentRef.current !== 0) {
      lastTypingSentRef.current = 0;
      notifyTyping(false);
    }
  };

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
      if (draftDebounceRef.current) window.clearTimeout(draftDebounceRef.current);
      lastTypingSentRef.current = 0;
      voicePreviewAudioRef.current?.pause();
      notifyTyping(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId]);

  // Synchronize Live Shared Music playback (full-length tracks + live Play, Pause & Seek sync)
  useEffect(() => {
    const audio = liveAudioRef.current;
    if (!audio) return;
    if (!liveMusic?.audioUrl) {
      audio.pause();
      audio.removeAttribute('src');
      audio.src = '';
      audio.load();
      lastLiveStartedAtRef.current = 0;
      lastLiveUpdatedAtRef.current = 0;
      setLiveMusicProgress(0);
      setLiveMusicTime({ current: 0, duration: 0 });
      return;
    }

    const isNewTrack = audio.src !== liveMusic.audioUrl;
    if (isNewTrack) {
      audio.src = liveMusic.audioUrl;
      audio.load();
    }

    const syncStamp = liveMusic.updatedAt || liveMusic.startedAt || 0;
    const syncPosition = () => {
      if (isSeekingLiveRef.current) return;
      const dur =
        Number.isFinite(audio.duration) && audio.duration > 0
          ? audio.duration
          : liveMusic.duration || 0;
      const expectedPos = liveMusic.isPlaying
        ? Math.max(0, (Date.now() - (liveMusic.startedAt || Date.now())) / 1000)
        : Math.max(0, liveMusic.pausedAtPosition ?? 0);
      const clampedPos = dur > 0 ? Math.min(dur, expectedPos) : expectedPos;

      if (dur > 0) {
        setLiveMusicTime((prev) => ({
          current: Math.abs(prev.current - clampedPos) > 1.5 ? clampedPos : prev.current,
          duration: dur,
        }));
      }

      const stampChanged =
        syncStamp !== lastLiveUpdatedAtRef.current ||
        liveMusic.startedAt !== lastLiveStartedAtRef.current;

      if (isNewTrack || stampChanged) {
        lastLiveUpdatedAtRef.current = syncStamp;
        lastLiveStartedAtRef.current = liveMusic.startedAt || 0;
        const drift = Math.abs((audio.currentTime || 0) - clampedPos);
        if (drift > 1.5 && (dur === 0 || clampedPos < dur - 0.5)) {
          try {
            audio.currentTime = clampedPos;
            setLiveMusicTime({ current: clampedPos, duration: dur });
            if (dur > 0) setLiveMusicProgress(Math.min(1, clampedPos / dur));
          } catch {
            // ignore if seeking blocked before metadata
          }
        }
      }
    };

    if (audio.readyState >= 1) {
      syncPosition();
    } else {
      audio.addEventListener('loadedmetadata', syncPosition, { once: true });
    }

    if (liveMusic.isPlaying) {
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  }, [
    liveMusic?.audioUrl,
    liveMusic?.isPlaying,
    liveMusic?.startedAt,
    liveMusic?.pausedAtPosition,
    liveMusic?.updatedAt,
    liveMusic?.duration,
  ]);

  const handleSelectLiveTrack = (track: NoteMusicTrack) => {
    const streamUrl = track.audioUrl || track.previewUrl;
    if (!streamUrl) return;
    setShowLiveMusicSheet(false);
    const now = Date.now();
    lastLiveStartedAtRef.current = now;
    lastLiveUpdatedAtRef.current = now;
    onUpdateLiveMusic({
      trackTitle: track.title,
      artist: track.artist,
      coverArt: track.artwork,
      audioUrl: streamUrl,
      duration: track.duration,
      isFullTrack: track.isFullTrack,
      isPlaying: true,
      startedAt: now,
      pausedAtPosition: 0,
      updatedAt: now,
      startedBy: currentUser.userId,
      startedByName: currentUser.fullName,
      queue: liveMusic?.queue || [],
    });
    showToast(
      track.isFullTrack
        ? `Playing full song "${track.title}" together`
        : `Playing "${track.title}" together`
    );
  };

  const handleAddToLiveQueue = (track: NoteMusicTrack) => {
    const streamUrl = track.audioUrl || track.previewUrl;
    if (!streamUrl) return;
    if (!liveMusic) {
      handleSelectLiveTrack(track);
      return;
    }
    const nextQueue = [...(liveMusic.queue || []), track];
    onUpdateLiveMusic({
      ...liveMusic,
      updatedAt: Date.now(),
      queue: nextQueue,
    });
    showToast(`Added "${track.title}" to queue`);
  };

  const handleRemoveFromLiveQueue = (index: number) => {
    if (!liveMusic?.queue) return;
    const nextQueue = liveMusic.queue.filter((_, idx) => idx !== index);
    onUpdateLiveMusic({
      ...liveMusic,
      updatedAt: Date.now(),
      queue: nextQueue,
    });
  };

  const handleCopyMessage = async (msg: ChatMessage) => {
    const textToCopy = msg.type === 'text' || msg.type === 'ai' ? msg.text : formatMessagePreview(msg);
    if (!textToCopy) return;
    try {
      await navigator.clipboard.writeText(textToCopy);
      showToast('Copied to clipboard');
    } catch {
      showToast('Could not copy');
    }
  };

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollDown(distance > 260);
  };

  const handleSendText = () => {
    const trimmed = input.trim();
    if (!trimmed) return;
    if (editingMsg) {
      onEditMessage(editingMsg.id, trimmed);
      setEditingMsg(null);
      setInput('');
      return;
    }
    onSendMessage({
      type: 'text',
      text: trimmed,
      replyTo,
      vanish: isVanish,
      expiresAt: isVanish ? Date.now() + 30_000 : undefined,
    });
    triggerHaptic(10);
    setInput('');
    if (draftDebounceRef.current) window.clearTimeout(draftDebounceRef.current);
    onDraftChange?.('');
    setReplyTo(null);
    setShowEmojiPicker(false);
    setShowEffectsBar(false);
    lastTypingSentRef.current = 0;
    notifyTyping(false);
    requestAnimationFrame(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }));
  };

  const handleDocumentPick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const maxBytes = 2.5 * 1024 * 1024; // 2.5 MB limit safe for RTDB JSON
    if (file.size > maxBytes) {
      showToast('File must be under 2.5 MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (!dataUrl) return;
      const ext = (file.name.split('.').pop() || 'FILE').toUpperCase().slice(0, 5);
      onSendMessage({
        type: 'file',
        text: file.name,
        fileData: {
          name: file.name,
          size: file.size,
          mimeType: file.type || 'application/octet-stream',
          ext,
          dataUrl,
        },
        replyTo,
        vanish: isVanish,
        expiresAt: isVanish ? Date.now() + 30_000 : undefined,
      });
      triggerHaptic(12);
      setReplyTo(null);
      setShowPlusMenu(false);
      showToast(`Shared ${file.name}`);
      requestAnimationFrame(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }));
    };
    reader.onerror = () => showToast('Could not read selected file');
    reader.readAsDataURL(file);
  };

  const handleSendWithEffect = (effect: SendEffectType) => {
    const fallbackText: Record<SendEffectType, string> = {
      love: 'Sending love ❤️',
      gift: 'A special gift for you 🎁',
      fire: 'That’s fire! 🔥',
      celebration: 'Let’s celebrate! 🎉',
    };
    const trimmed = input.trim() || fallbackText[effect];
    onSendMessage({
      type: 'text',
      text: trimmed,
      effect,
      giftOpened: effect === 'gift' ? false : undefined,
      replyTo,
      vanish: isVanish,
      expiresAt: isVanish ? Date.now() + 30_000 : undefined,
    });
    setActiveEffect(effect === 'gift' ? 'celebration' : effect);
    setInput('');
    setReplyTo(null);
    setEditingMsg(null);
    setShowEmojiPicker(false);
    setShowEffectsBar(false);
    notifyTyping(false);
    requestAnimationFrame(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }));
  };

  const handleSendGif = (url: string, title?: string) => {
    onSendMessage({
      type: 'gif',
      text: title || 'GIF',
      mediaData: url,
      replyTo,
      vanish: isVanish,
      expiresAt: isVanish ? Date.now() + 30_000 : undefined,
    });
    setReplyTo(null);
    setShowEmojiPicker(false);
    requestAnimationFrame(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }));
  };

  const handleSendSticker = (url: string, title?: string) => {
    onSendMessage({
      type: 'sticker',
      text: title || 'Sticker',
      mediaData: url,
      replyTo,
      vanish: isVanish,
      expiresAt: isVanish ? Date.now() + 30_000 : undefined,
    });
    setReplyTo(null);
    setShowEmojiPicker(false);
    requestAnimationFrame(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }));
  };

  const handleImagePick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { dataUrl, sizeBytes } = await compressImageUnderLimit(file, 56 * 1024, 720);
      setPendingPhoto({
        dataUrl,
        sizeBytes,
        viewOnce: false,
        caption: '',
      });
    } catch {
      showToast('Could not compress image.');
    }
    e.target.value = '';
  };

  const handleSendPendingPhoto = () => {
    if (!pendingPhoto) return;
    onSendMessage({
      type: 'image',
      text: pendingPhoto.viewOnce ? '' : pendingPhoto.caption.trim(),
      mediaData: pendingPhoto.dataUrl,
      viewOnce: pendingPhoto.viewOnce || undefined,
      viewOnceOpened: pendingPhoto.viewOnce ? false : undefined,
      replyTo,
      vanish: isVanish,
      expiresAt: isVanish ? Date.now() + 30_000 : undefined,
    });
    const kb = Math.max(1, Math.round(pendingPhoto.sizeBytes / 1024));
    showToast(pendingPhoto.viewOnce ? `Sent view-once photo (${kb}KB)` : `Sent image (${kb}KB)`);
    setPendingPhoto(null);
    setReplyTo(null);
    requestAnimationFrame(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }));
  };

  const handleCreatePoll = () => {
    const q = pollQuestion.trim();
    const cleanedOpts = pollOptions.map((o) => o.trim()).filter(Boolean);
    if (!q || cleanedOpts.length < 2) {
      showToast('Enter a question and at least 2 options.');
      return;
    }
    onSendMessage({
      type: 'poll',
      text: q,
      poll: {
        question: q,
        options: cleanedOpts.map((text, idx) => ({
          id: `opt_${Date.now()}_${idx}`,
          text,
          votes: {},
        })),
      },
      vanish: isVanish,
    });
    setPollQuestion('');
    setPollOptions(['', '']);
    setShowPollCreator(false);
    requestAnimationFrame(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }));
  };

  const handleWallpaperPick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { dataUrl } = await compressImageUnderLimit(file, 110 * 1024, 1080);
      onUpdatePrefs({
        wallpaperUrl: dataUrl,
        wallpaperBlur: prefs.wallpaperBlur ?? 6,
        wallpaperDim: prefs.wallpaperDim ?? 35,
        vanishMode: false,
      });
      showToast('Wallpaper updated');
    } catch {
      showToast('Could not load wallpaper image.');
    }
    e.target.value = '';
  };

  const startVoiceRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          noiseSuppression: true,
          echoCancellation: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';
      const recorder = new MediaRecorder(
        stream,
        mimeType ? { mimeType, audioBitsPerSecond: 24000 } : { audioBitsPerSecond: 24000 }
      );
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
      setRecording(true);
      setRecordSeconds(0);
      recordTimerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      showToast('Microphone permission denied.');
    }
  };

  const stopVoiceRecording = (keepForPreview: boolean) => {
    const recorder = mediaRecorderRef.current;
    if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
    const dur = Math.max(1, recordSeconds);
    setRecording(false);
    setRecordSeconds(0);
    if (!recorder) return;

    recorder.onstop = () => {
      recorder.stream.getTracks().forEach((t) => t.stop());
      if (!keepForPreview || audioChunksRef.current.length === 0) return;
      const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
      const reader = new FileReader();
      reader.onload = () => {
        setPendingVoiceNote({
          dataUrl: String(reader.result),
          duration: dur,
        });
        setAuditionPlaying(false);
      };
      reader.readAsDataURL(blob);
    };
    recorder.stop();
    mediaRecorderRef.current = null;
  };

  const toggleVoiceAudition = () => {
    if (!pendingVoiceNote) return;
    if (auditionPlaying && voicePreviewAudioRef.current) {
      voicePreviewAudioRef.current.pause();
      setAuditionPlaying(false);
      return;
    }
    const audio = voicePreviewAudioRef.current || new Audio(pendingVoiceNote.dataUrl);
    if (audio.src !== pendingVoiceNote.dataUrl) {
      audio.src = pendingVoiceNote.dataUrl;
    }
    audio.onended = () => setAuditionPlaying(false);
    audio.onpause = () => setAuditionPlaying(false);
    audio.onplay = () => setAuditionPlaying(true);
    voicePreviewAudioRef.current = audio;
    audio.play().catch(() => setAuditionPlaying(false));
  };

  const handleDiscardPendingVoice = () => {
    voicePreviewAudioRef.current?.pause();
    voicePreviewAudioRef.current = null;
    setAuditionPlaying(false);
    setPendingVoiceNote(null);
  };

  const handleSendPendingVoice = () => {
    if (!pendingVoiceNote) return;
    voicePreviewAudioRef.current?.pause();
    voicePreviewAudioRef.current = null;
    setAuditionPlaying(false);
    onSendMessage({
      type: 'audio',
      text: '',
      mediaData: pendingVoiceNote.dataUrl,
      audioDuration: pendingVoiceNote.duration,
      replyTo,
      vanish: isVanish,
      expiresAt: isVanish ? Date.now() + 30_000 : undefined,
    });
    setPendingVoiceNote(null);
    setReplyTo(null);
    requestAnimationFrame(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }));
  };

  const handleSendSecretLock = async () => {
    const q = secretQuestion.trim();
    const ans = secretAnswer.trim().toLowerCase();
    const secret = secretText.trim();
    if (!q || !ans || !secret) {
      showToast('Enter a question, answer, and secret message.');
      return;
    }
    const answerHash = await hashPin(ans);
    const cipher = CryptoJS.AES.encrypt(secret, ans).toString();
    onSendMessage({
      type: 'secret',
      text: q,
      secretLock: {
        question: q,
        answerHash,
        cipher,
      },
      vanish: isVanish,
      expiresAt: isVanish ? Date.now() + 30_000 : undefined,
    });
    setShowSecretComposer(false);
    setSecretQuestion('');
    setSecretAnswer('');
    setSecretText('');
    requestAnimationFrame(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }));
  };

  const handleTryUnlockSecret = async () => {
    if (!secretUnlockMsg?.secretLock) return;
    const guess = unlockInput.trim().toLowerCase();
    if (!guess) return;
    const guessHash = await hashPin(guess);
    if (guessHash !== secretUnlockMsg.secretLock.answerHash) {
      setUnlockError('Incorrect answer. Try again.');
      return;
    }
    try {
      const bytes = CryptoJS.AES.decrypt(secretUnlockMsg.secretLock.cipher, guess);
      const plain = bytes.toString(CryptoJS.enc.Utf8);
      if (!plain) {
        setUnlockError('Could not unlock this message.');
        return;
      }
      setUnlockError(null);
      setUnlockedText(plain);
    } catch {
      setUnlockError('Could not unlock this message.');
    }
  };

  const handleShareLocation = () => {
    setShowPlusMenu(false);
    if (!navigator.geolocation) {
      showToast('Location unavailable on this device.');
      return;
    }
    showToast('Getting location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onSendMessage({
          type: 'location',
          text: 'Shared a live pin',
          location: {
            lat: Number(pos.coords.latitude.toFixed(5)),
            lng: Number(pos.coords.longitude.toFixed(5)),
            label: `${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`,
          },
          vanish: isVanish,
        });
      },
      () => {
        showToast('Location access denied.');
      },
      { enableHighAccuracy: false, timeout: 7000 }
    );
  };

  const handleSendDoodle = (doodleData: DoodleLayerPayload) => {
    setShowDoodle(false);
    onSendMessage({
      type: 'doodle',
      text: '',
      doodleData,
      replyTo,
      vanish: isVanish,
      expiresAt: isVanish ? Date.now() + 30_000 : undefined,
    });
    setReplyTo(null);
  };

  const runHavynAi = async (mode: 'helper' | 'draft' | 'summarize', customPrompt?: string) => {
    const promptText = (customPrompt ?? aiPrompt).trim();
    if (mode === 'helper' && !promptText) return;
    setAiLoading(true);
    setAiError(null);
    setAiResponse(null);
    try {
      const contextMessages = messages
        .filter((m) => !m.unsent && (m.text || m.type !== 'text'))
        .slice(-12)
        .map((m) => ({
          sender: m.senderId === currentUser.userId ? currentUser.fullName : partner.fullName,
          text: m.text || `[${m.type}]`,
        }));
      const reply = await callHavynAi({
        prompt: promptText,
        mode,
        contextMessages,
        partnerName: partner.fullName,
        userName: currentUser.fullName,
      });
      if (mode === 'draft') {
        setInput(reply);
        setShowAiPanel(false);
        inputRef.current?.focus();
      } else {
        setAiResponse(reply);
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to reach Havyn AI.');
    } finally {
      setAiLoading(false);
    }
  };

  // Native Touch & Mouse Swipe-to-Reply, Double-Tap Heart & Long-Press Menu
  const beginSwipe = (clientX: number, clientY: number, msg: ChatMessage, isMe: boolean) => {
    if (msg.unsent || msg.type === 'call') return;
    swipeStartRef.current = { id: msg.id, x: clientX, y: clientY, isMe, lockedAxis: 'none' };
    swipeOffsetRef.current = 0;
    if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = window.setTimeout(() => {
      triggerHaptic(18);
      setActionMsgId(msg.id);
    }, 420);
  };

  const handleDeleteForMe = (msgId: string) => {
    setDeletedForMeIds((prev) => {
      const next = prev.includes(msgId) ? prev : [...prev, msgId];
      try {
        localStorage.setItem(`havyn_deleted_for_me_${roomId}`, JSON.stringify(next));
      } catch {
        // ignore storage limits
      }
      return next;
    });
    showToast('Deleted for you');
  };

  const handleTranslateMessage = async (msg: ChatMessage) => {
    const raw = (msg.text || '').trim();
    if (!raw) {
      showToast('Nothing to translate');
      return;
    }
    if (translatedMap[msg.id]?.text) {
      setTranslatedMap((prev) => ({
        ...prev,
        [msg.id]: { ...prev[msg.id], hidden: !prev[msg.id].hidden },
      }));
      return;
    }
    setTranslatedMap((prev) => ({ ...prev, [msg.id]: { text: '', loading: true } }));
    const hasBangla = /[\u0980-\u09FF]/.test(raw);
    const targetLang = hasBangla ? 'English' : 'English (or simple clear English if already English)';
    const pair = hasBangla ? 'bn|en' : 'autodetect|en';

    try {
      const aiReply = await callHavynAi({
        mode: 'helper',
        prompt: `Translate the following chat message into natural ${targetLang}. If it is already in English, translate it into natural Bengali (Bangla). Output ONLY the translated text with no quotes or explanation:\n\n${raw}`,
        partnerName: partner.fullName,
        userName: currentUser.fullName,
      });
      if (aiReply && aiReply.trim()) {
        setTranslatedMap((prev) => ({
          ...prev,
          [msg.id]: { text: aiReply.trim(), loading: false, hidden: false },
        }));
        return;
      }
    } catch {
      // Fallback below when Havyn AI server/key is unavailable
    }

    try {
      const fallbackPair = hasBangla ? 'bn|en' : 'en|bn';
      const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(raw)}&langpair=${encodeURIComponent(pair === 'bn|en' ? 'bn|en' : fallbackPair)}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = (await res.json()) as { responseData?: { translatedText?: string } };
        const txt = data?.responseData?.translatedText?.trim();
        if (txt) {
          setTranslatedMap((prev) => ({
            ...prev,
            [msg.id]: { text: txt, loading: false, hidden: false },
          }));
          return;
        }
      }
    } catch {
      // ignore network error
    }

    setTranslatedMap((prev) => {
      const copy = { ...prev };
      delete copy[msg.id];
      return copy;
    });
    showToast('Could not translate right now');
  };

  const triggerSuperReact = (msgId: string, emoji: string) => {
    triggerHaptic([16, 40, 24]);
    onToggleReaction(msgId, emoji);
    setSuperReactBurst({ msgId, emoji, key: Date.now() });
    setActionMsgId(null);
    window.setTimeout(() => {
      setSuperReactBurst((cur) => (cur?.msgId === msgId ? null : cur));
    }, 950);
  };

  const moveSwipe = (clientX: number, clientY: number, msg: ChatMessage) => {
    const start = swipeStartRef.current;
    if (!start || start.id !== msg.id) return;
    const dx = clientX - start.x;
    const dy = clientY - start.y;

    if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
      if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
    }

    if (start.lockedAxis === 'none' && (Math.abs(dx) > 7 || Math.abs(dy) > 7)) {
      start.lockedAxis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
    }
    if (start.lockedAxis !== 'x') return;

    // Right swipe (dx > 0) = Swipe-to-Reply. Left swipe (dx < 0) = reveal Bangladesh Time.
    const clamped = Math.max(-78, Math.min(74, dx * 0.85));
    if (Math.abs(clamped) > 2) {
      swipeOffsetRef.current = clamped;
      setSwipingId(msg.id);
      setSwipeOffset(clamped);
    }
  };

  const endSwipe = (msg: ChatMessage, isMe: boolean) => {
    if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
    const start = swipeStartRef.current;
    const finalOffset = swipeOffsetRef.current;

    if (start && start.id === msg.id && finalOffset > 40) {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(14);
        } catch {
          // ignore
        }
      }
      setReplyTo({
        messageId: msg.id,
        senderId: msg.senderId,
        senderName: isMe ? 'You' : partnerDisplayName,
        preview: formatMessagePreview(msg),
        type: msg.type,
      });
      setActionMsgId(null);
      window.setTimeout(() => inputRef.current?.focus(), 60);
    } else if (start && start.id === msg.id && finalOffset < -30) {
      if (timeRevealTimerRef.current) window.clearTimeout(timeRevealTimerRef.current);
      setTimeRevealMsgId(msg.id);
      timeRevealTimerRef.current = window.setTimeout(() => {
        setTimeRevealMsgId((cur) => (cur === msg.id ? null : cur));
      }, 2800);
    } else if (start && start.id === msg.id && Math.abs(finalOffset) < 6) {
      const now = Date.now();
      if (lastTapRef.current.id === msg.id && now - lastTapRef.current.time < 290) {
        onToggleReaction(msg.id, doubleTapEmoji);
        setHeartBurstId(msg.id);
        setTimeout(() => setHeartBurstId(null), 650);
        lastTapRef.current = { id: '', time: 0 };
      } else {
        lastTapRef.current = { id: msg.id, time: now };
      }
    }

    swipeStartRef.current = null;
    swipeOffsetRef.current = 0;
    setSwipingId(null);
    setSwipeOffset(0);
  };

  const handleTouchStart = (e: ReactTouchEvent, msg: ChatMessage, isMe: boolean) => {
    activeTouchRef.current = true;
    const t = e.touches[0];
    if (!t) return;
    beginSwipe(t.clientX, t.clientY, msg, isMe);
  };

  const handleTouchMove = (e: ReactTouchEvent, msg: ChatMessage) => {
    const t = e.touches[0];
    if (!t) return;
    moveSwipe(t.clientX, t.clientY, msg);
  };

  const handleTouchEnd = (msg: ChatMessage, isMe: boolean) => {
    endSwipe(msg, isMe);
    window.setTimeout(() => {
      activeTouchRef.current = false;
    }, 350);
  };

  const handleMouseDown = (e: ReactMouseEvent, msg: ChatMessage, isMe: boolean) => {
    if (activeTouchRef.current || e.button !== 0) return;
    beginSwipe(e.clientX, e.clientY, msg, isMe);
  };

  const handleMouseMove = (e: ReactMouseEvent, msg: ChatMessage) => {
    if (activeTouchRef.current || !swipeStartRef.current) return;
    moveSwipe(e.clientX, e.clientY, msg);
  };

  const handleMouseUp = (msg: ChatMessage, isMe: boolean) => {
    if (activeTouchRef.current || !swipeStartRef.current) return;
    endSwipe(msg, isMe);
  };

  const searchMatchIds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return messages
      .filter((m) => !m.unsent && m.text?.toLowerCase().includes(q))
      .map((m) => m.id);
  }, [messages, searchQuery]);

  const activeSearchMatchId =
    searchMatchIds.length > 0
      ? searchMatchIds[Math.min(searchMatchIdx, searchMatchIds.length - 1)]
      : null;

  useEffect(() => {
    setSearchMatchIdx(searchMatchIds.length > 0 ? searchMatchIds.length - 1 : 0);
  }, [searchQuery, searchMatchIds.length]);

  useEffect(() => {
    if (!showSearch || !activeSearchMatchId) return;
    const el = document.getElementById(`msg-${activeSearchMatchId}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [showSearch, activeSearchMatchId]);

  const jumpSearchMatch = (delta: number) => {
    if (searchMatchIds.length === 0) return;
    setSearchMatchIdx((prev) => (prev + delta + searchMatchIds.length) % searchMatchIds.length);
  };

  const sharedMedia = useMemo(
    () =>
      messages.filter(
        (m) => !m.unsent && !m.viewOnce && (m.type === 'image' || m.type === 'doodle') && m.mediaData
      ),
    [messages]
  );

  const sharedFiles = useMemo(
    () => messages.filter((m) => !m.unsent && m.type === 'file' && m.fileData),
    [messages]
  );

  const sharedLinks = useMemo(() => {
    const urlRegex = /https?:\/\/[^\s<>"{}|\\^`[\]]+/gi;
    const found: Array<{
      id: string;
      url: string;
      host: string;
      timestamp: number;
      senderName: string;
      sourceMsg: ChatMessage;
    }> = [];
    for (const m of messages) {
      if (m.unsent || (m.type !== 'text' && m.type !== 'ai') || !m.text) continue;
      const matches = m.text.match(urlRegex);
      if (!matches) continue;
      for (const rawUrl of matches) {
        const cleanUrl = rawUrl.replace(/[),.;!?]+$/, '');
        let host = cleanUrl;
        try {
          host = new URL(cleanUrl).hostname.replace(/^www\./, '');
        } catch {
          // keep cleanUrl
        }
        found.push({
          id: `${m.id}_${found.length}`,
          url: cleanUrl,
          host,
          timestamp: m.timestamp,
          senderName: m.senderId === currentUser.userId ? 'You' : partnerDisplayName,
          sourceMsg: m,
        });
      }
    }
    return found.reverse();
  }, [messages, currentUser.userId, partnerDisplayName]);

  // Build list with smart Date Separators (exclude transparent vector doodles from bubble rows)
  const vectorDoodles = useMemo(
    () => messages.filter((m) => !m.unsent && m.type === 'doodle' && m.doodleData && m.doodleData.strokes?.length > 0),
    [messages]
  );

  const groupedItems = useMemo(() => {
    const hiddenSet = new Set(deletedForMeIds);
    const items: Array<{ kind: 'date'; label: string; key: string } | { kind: 'msg'; msg: ChatMessage; key: string }> = [];
    let lastDate = '';
    for (const msg of messages) {
      if (hiddenSet.has(msg.id)) continue;
      if (msg.type === 'doodle' && msg.doodleData) continue; // Rendered transparently over scroll stream!
      const label = formatDateSeparator(msg.timestamp);
      if (label !== lastDate) {
        items.push({ kind: 'date', label, key: `d-${label}-${msg.timestamp}` });
        lastDate = label;
      }
      items.push({ kind: 'msg', msg, key: msg.id });
    }
    return items;
  }, [messages, deletedForMeIds]);

  const renderMessageTextWithLinks = (raw: string, isMeBubble: boolean) => {
    const urlRegex = /(https?:\/\/[^\s<>"{}|\\^`[\]]+)/gi;
    const parts = raw.split(urlRegex);
    const urls: string[] = [];
    const inline = parts.map((part, idx) => {
      if (/^https?:\/\//i.test(part)) {
        const cleanUrl = part.replace(/[),.;!?]+$/, '');
        const trailing = part.slice(cleanUrl.length);
        urls.push(cleanUrl);
        return (
          <span key={`lnk-${idx}`}>
            <a
              href={cleanUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className={`underline underline-offset-2 font-medium break-all ${
                isMeBubble
                  ? 'text-white decoration-white/80 hover:text-white/90'
                  : 'text-[#007AFF] decoration-[#007AFF]/70 hover:text-[#005FCC]'
              }`}
            >
              {cleanUrl}
            </a>
            {trailing}
          </span>
        );
      }
      return <AppleEmojiText key={`txt-${idx}`} text={part} emojiSize="1.2em" />;
    });

    const firstUrl = urls[0];
    let firstHost = '';
    if (firstUrl) {
      try {
        firstHost = new URL(firstUrl).hostname.replace(/^www\./, '');
      } catch {
        firstHost = firstUrl;
      }
    }

    return (
      <>
        <span>{inline}</span>
        {firstUrl && (
          <a
            href={firstUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className={`mt-2 flex items-center gap-2.5 p-2 rounded-xl border transition-colors ${
              isMeBubble
                ? 'bg-black/20 border-white/20 text-white hover:bg-black/30'
                : 'bg-slate-100 dark:bg-black/45 border-slate-200/80 dark:border-white/10 text-slate-900 dark:text-white hover:bg-slate-200/70 dark:hover:bg-white/10'
            }`}
          >
            <span
              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                isMeBubble ? 'bg-white/20 text-white' : 'bg-[#007AFF]/12 text-[#007AFF]'
              }`}
            >
              <Globe className="w-4 h-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[11.5px] font-semibold truncate">{firstHost}</span>
              <span className="block text-[10px] opacity-75 truncate">{firstUrl}</span>
            </span>
            <ExternalLink className="w-3.5 h-3.5 opacity-65 shrink-0" />
          </a>
        )}
      </>
    );
  };

  const pinnedMessage = useMemo(
    () =>
      prefs.pinnedMessageId
        ? messages.find((m) => m.id === prefs.pinnedMessageId && !m.unsent) || null
        : null,
    [messages, prefs.pinnedMessageId]
  );

  // Lightweight 60fps AI Mood Aura ambient glow palette from recent conversation sentiment
  const moodAuraColors = useMemo(() => {
    if (!prefs.aiMoodAura || isVanish || prefs.wallpaperUrl) return null;
    const recentText = messages
      .slice(-8)
      .filter((m) => !m.unsent && m.text)
      .map((m) => m.text.toLowerCase())
      .join(' ');
    if (/love|heart|miss|cute|baby|kiss|❤️|🥰|😘|💗|🩷/.test(recentText)) {
      return {
        primary: 'rgba(236, 72, 153, 0.20)',
        secondary: 'rgba(244, 63, 94, 0.14)',
      };
    }
    if (/haha|lol|party|fire|awesome|win|😂|🔥|🎉|🥳/.test(recentText)) {
      return {
        primary: 'rgba(245, 158, 11, 0.18)',
        secondary: 'rgba(139, 92, 246, 0.16)',
      };
    }
    if (/night|sleep|chill|music|song|rain|🌙|🎧|☕/.test(recentText)) {
      return {
        primary: 'rgba(99, 102, 241, 0.20)',
        secondary: 'rgba(6, 182, 212, 0.14)',
      };
    }
    return {
      primary: 'rgba(59, 130, 246, 0.16)',
      secondary: 'rgba(124, 58, 237, 0.14)',
    };
  }, [prefs.aiMoodAura, isVanish, prefs.wallpaperUrl, messages]);

  const isDarkLoveTheme = !isVanish && prefs.theme === 'pink-love' && !prefs.wallpaperUrl;
  const isImmersiveDark = isVanish || activeTheme.isDark || Boolean(prefs.wallpaperUrl);

  return (
    <div
      style={
        vvBox
          ? { position: 'fixed', left: 0, right: 0, top: `${vvBox.top}px`, height: `${vvBox.height}px` }
          : { height: '100dvh' }
      }
      className={`relative flex flex-col w-full overflow-hidden transition-colors duration-300 ${
        isVanish
          ? 'bg-[#09090D] text-white'
          : activeTheme.canvasClass
      }`}
    >
      {/* Custom Photo Wallpaper Layer with Blur & Dim Sliders */}
      {!isVanish && prefs.wallpaperUrl && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden z-0">
          <img
            src={prefs.wallpaperUrl}
            alt="Chat wallpaper"
            className="w-full h-full object-cover scale-110 transition-all duration-150"
            style={{ filter: `blur(${prefs.wallpaperBlur ?? 6}px)` }}
          />
          <div
            className="absolute inset-0 bg-black transition-opacity duration-150"
            style={{ opacity: (prefs.wallpaperDim ?? 35) / 100 }}
          />
        </div>
      )}

      {/* Full-Bleed Layered SVG Theme Artwork (All 24 Instagram & Messenger Replicas) */}
      {!isVanish && !prefs.wallpaperUrl && (
        <ThemeArtwork themeId={prefs.theme} className="z-0" />
      )}

      {/* Subtle 60fps AI Mood Aura Ambient Glow */}
      {moodAuraColors && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden z-0 transition-all duration-700"
          style={{
            background: `radial-gradient(circle at 20% 18%, ${moodAuraColors.primary} 0%, transparent 52%), radial-gradient(circle at 82% 76%, ${moodAuraColors.secondary} 0%, transparent 54%)`,
          }}
        />
      )}

      {/* Atmospheric Top Gradient Fade behind Centered Floating Header */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute top-0 inset-x-0 h-32 z-20 ${
          isImmersiveDark
            ? 'bg-gradient-to-b from-black/55 via-black/22 to-transparent'
            : 'bg-gradient-to-b from-[#FBFBFD]/92 via-[#FBFBFD]/55 to-transparent dark:from-[#050507]/90 dark:via-[#050507]/45 dark:to-transparent'
        }`}
      />

      {/* Instagram Direct Centered Floating Header with Cloud-like Frosted Pill */}
      <header className="relative z-30 shrink-0 pt-safe px-3 pt-2 pb-1.5 flex items-start justify-between">
        {/* Top-Left Clean Floating Back Button */}
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to chats"
          className={`w-10 h-10 rounded-full flex items-center justify-center backdrop-blur-md active:scale-90 transition-all cursor-pointer shrink-0 ${
            isImmersiveDark
              ? 'bg-black/25 hover:bg-black/40 text-white border border-white/15'
              : 'bg-white/70 dark:bg-black/30 hover:bg-white dark:hover:bg-white/15 text-[#0F172A] dark:text-white border border-black/[0.06] dark:border-white/15 shadow-sm'
          }`}
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        {/* Top-Center: Circular Avatar Stacked Above Cloud-like Frosted Pill Card */}
        <button
          type="button"
          onClick={() => setShowGallery(true)}
          className="flex flex-col items-center min-w-0 max-w-[66%] cursor-pointer active:scale-[0.98] transition-transform"
        >
          <div className="relative -mb-2 z-10">
            <Avatar
              src={partner.avatar}
              name={partnerDisplayName}
              seed={partner.userId}
              size="md"
              active={!partner.isGroup && partnerStatus.active && !isVanish}
              className="!w-11 !h-11 !text-sm shadow-[0_6px_20px_rgba(0,0,0,0.28)]"
            />
            {partner.isGroup && (
              <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full havyn-accent-bg text-white flex items-center justify-center">
                <Users className="w-2.5 h-2.5" />
              </span>
            )}
          </div>

          <div
            className={`px-4 py-1.5 pt-2.5 rounded-2xl backdrop-blur-xl shadow-[0_8px_32px_rgba(0,0,0,0.18)] border text-center max-w-full ${
              isImmersiveDark
                ? 'bg-white/15 dark:bg-black/25 border-white/15 text-white'
                : 'bg-white/75 dark:bg-black/35 border-white/60 dark:border-white/15 text-[#0F172A] dark:text-white'
            }`}
          >
            <p className="text-[13.5px] font-display font-bold leading-tight truncate flex items-center justify-center gap-1">
              <span className="truncate">
                <AppleEmojiText text={partnerDisplayName} emojiSize="1.05em" />
              </span>
              {partner.isOfficial && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-[1px] rounded-full bg-gradient-to-r from-[#0EA5E9]/25 via-[#6366F1]/25 to-[#10B981]/25 border border-[#38BDF8]/40 text-[9px] font-display font-bold text-[#0284C7] dark:text-[#7DD3FC] shrink-0 leading-none">
                  <Sparkles className="w-2.5 h-2.5" />
                  <span>AI</span>
                </span>
              )}
              <ChevronRight className="w-3.5 h-3.5 opacity-75 shrink-0" />
            </p>
            <p
              className={`text-[10.5px] leading-tight truncate mt-0.5 ${
                isImmersiveDark ? 'text-white/80' : 'text-neutral-500 dark:text-white/75'
              }`}
            >
              {(() => {
                if (isVanish) return 'Vanish Mode · 30s';
                if (isPartnerTyping) return 'Typing...';
                if (partner.isGroup) return `${partner.memberIds?.length || 2} members`;
                const hasLiveNote =
                  !partner.isGroup &&
                  isNoteActive24h(partner.quickNoteUpdatedAt) &&
                  Boolean(partner.quickNote || partner.noteMusic);
                if (hasLiveNote) {
                  const noteSnippet = partner.noteMusic
                    ? `🎵 ${partner.noteMusic.title}${partner.quickNote ? ` · ${partner.quickNote}` : ''}`
                    : partner.quickNote;
                  return <span className="font-medium">Note: {noteSnippet}</span>;
                }
                return partnerStatus.label;
              })()}
            </p>
          </div>
        </button>

        {/* Top-Right Clean Call + Three-Dot Menu Buttons */}
        <div className="flex items-center gap-1 shrink-0">
          {!partner.isGroup && (
            <button
              type="button"
              onClick={onStartAudioCall}
              aria-label="Start audio call"
              className={`w-9 h-9 rounded-full flex items-center justify-center backdrop-blur-md active:scale-90 transition-all cursor-pointer ${
                isImmersiveDark
                  ? 'bg-black/25 hover:bg-black/40 text-white border border-white/15'
                  : 'bg-white/70 dark:bg-black/30 hover:bg-white dark:hover:bg-white/15 text-[#0F172A] dark:text-white border border-black/[0.06] dark:border-white/15 shadow-sm'
              }`}
            >
              <Phone className="w-[17px] h-[17px]" />
            </button>
          )}
          <button
            ref={moreBtnRef}
            type="button"
            onClick={() => setShowMoreMenu((v) => !v)}
            aria-label="Chat options"
            className={`w-9 h-9 rounded-full flex items-center justify-center backdrop-blur-md active:scale-90 transition-all cursor-pointer ${
              isImmersiveDark
                ? 'bg-black/25 hover:bg-black/40 text-white border border-white/15'
                : 'bg-white/70 dark:bg-black/30 hover:bg-white dark:hover:bg-white/15 text-[#0F172A] dark:text-white border border-black/[0.06] dark:border-white/15 shadow-sm'
            }`}
          >
            <MoreHorizontal className="w-5 h-5" />
          </button>
        </div>

        {/* Three-dot Chat Settings Popover Menu (100% Opaque Solid Surface) */}
        <AnimatePresence>
          {showMoreMenu && (
            <>
              <div
                className="fixed inset-0 z-40"
                onPointerDown={() => setShowMoreMenu(false)}
                onClick={() => setShowMoreMenu(false)}
              />
              <motion.div
                ref={moreMenuRef}
                initial={{ opacity: 0, scale: 0.94, y: -6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.94, y: -6 }}
                transition={{ duration: 0.16 }}
                className="absolute right-3 top-[60px] z-50 w-60 rounded-2xl bg-[#FFFFFF] dark:bg-[#181A20] shadow-2xl border border-slate-200 dark:border-white/15 p-1.5"
              >
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    setShowThemes(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  <Palette className="w-4 h-4 shrink-0 text-[#3B82F6]" />
                  <span>Theme & Wallpaper</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onUpdatePrefs({ aiMoodAura: !prefs.aiMoodAura });
                  }}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Wand2 className="w-4 h-4 shrink-0 text-[#7C3AED]" />
                    <span>AI Mood Aura</span>
                  </span>
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                      prefs.aiMoodAura
                        ? 'bg-[#7C3AED]/15 text-[#7C3AED] dark:text-[#C4B5FD]'
                        : 'bg-neutral-200/70 dark:bg-white/10 text-neutral-500'
                    }`}
                  >
                    {prefs.aiMoodAura ? 'On' : 'Off'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    setNicknameDraft(prefs.nickname || '');
                    setShowCustomize(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  <UserPen className="w-4 h-4 shrink-0" />
                  <span>Nicknames & Reaction</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    setGalleryTab('media');
                    setShowGallery(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  <ImageIcon className="w-4 h-4 shrink-0" />
                  <span>Media & Links ({sharedMedia.length + sharedFiles.length + sharedLinks.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    setShowSearch(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  <Search className="w-4 h-4 shrink-0" />
                  <span>Search in Chat</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    onUpdatePrefs({ vanishMode: !isVanish });
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  <EyeOff className="w-4 h-4 shrink-0" />
                  <span>{isVanish ? 'Turn Off Vanish' : 'Vanish Mode'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    onClearChat();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4 shrink-0" />
                  <span>Clear Chat</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    onUpdatePrefs({ blocked: !prefs.blocked });
                    showToast(prefs.blocked ? 'User unblocked' : 'User blocked');
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                >
                  <Ban className="w-4 h-4 shrink-0" />
                  <span>{prefs.blocked ? 'Unblock User' : 'Block User'}</span>
                </button>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </header>

      {/* Pinned Message Banner right under header */}
      <AnimatePresence>
        {pinnedMessage && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="relative z-25 px-3 py-1.5 bg-[#FFFFFF]/85 dark:bg-[#141519]/85 backdrop-blur-md border-b border-black/[0.05] dark:border-white/[0.06] flex items-center justify-between gap-2 shrink-0"
          >
            <button
              type="button"
              onClick={() => {
                document
                  .getElementById(`msg-${pinnedMessage.id}`)
                  ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }}
              className="flex-1 flex items-center gap-2 min-w-0 text-left cursor-pointer"
            >
              <Pin className="w-3.5 h-3.5 text-[#3B82F6] shrink-0 rotate-45" />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold text-[#3B82F6] leading-tight">
                  Pinned message
                </p>
                <p className="text-xs text-neutral-700 dark:text-neutral-200 truncate">
                  {formatMessagePreview(pinnedMessage)}
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => onUpdatePrefs({ pinnedMessageId: null })}
              aria-label="Unpin message"
              className="w-6 h-6 rounded-full flex items-center justify-center text-neutral-400 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hidden synced audio element for Live Shared Music (full-length tracks + Queue Auto-Next) */}
      <audio
        ref={liveAudioRef}
        preload="auto"
        onLoadedMetadata={(e) => {
          const el = e.currentTarget;
          const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : liveMusic?.duration || 0;
          if (dur > 0) {
            setLiveMusicTime({ current: el.currentTime || 0, duration: dur });
          }
        }}
        onDurationChange={(e) => {
          const el = e.currentTarget;
          if (Number.isFinite(el.duration) && el.duration > 0) {
            setLiveMusicTime((prev) => ({ current: prev.current, duration: el.duration }));
          }
        }}
        onTimeUpdate={(e) => {
          if (isSeekingLiveRef.current) return;
          const el = e.currentTarget;
          const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : liveMusic?.duration || 0;
          setLiveMusicTime({ current: el.currentTime || 0, duration: dur });
          if (dur > 0) {
            setLiveMusicProgress(Math.min(1, el.currentTime / dur));
          }
        }}
        onEnded={() => {
          setLiveMusicProgress(0);
          setLiveMusicTime({ current: 0, duration: 0 });
          if (!liveMusic || liveMusic.startedBy !== currentUser.userId) {
            return;
          }
          if (liveMusic.queue && liveMusic.queue.length > 0) {
            const [nextTrack, ...rest] = liveMusic.queue;
            const streamUrl = nextTrack.audioUrl || nextTrack.previewUrl;
            if (streamUrl) {
              const now = Date.now();
              lastLiveStartedAtRef.current = now;
              lastLiveUpdatedAtRef.current = now;
              onUpdateLiveMusic({
                trackTitle: nextTrack.title,
                artist: nextTrack.artist,
                coverArt: nextTrack.artwork,
                audioUrl: streamUrl,
                duration: nextTrack.duration,
                isFullTrack: nextTrack.isFullTrack,
                isPlaying: true,
                startedAt: now,
                pausedAtPosition: 0,
                updatedAt: now,
                startedBy: currentUser.userId,
                startedByName: currentUser.fullName,
                queue: rest,
              });
              return;
            }
          }
          onUpdateLiveMusic(null);
        }}
        className="hidden"
      />

      {/* Floating Glassmorphic Mini Music Player Bar ("Listen Together") */}
      <AnimatePresence>
        {liveMusic && (
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-25 mx-3 mt-1.5 mb-1 px-3 pt-2 pb-2.5 rounded-2xl liquid-glass overflow-hidden shrink-0"
          >
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowLiveMusicSheet(true)}
                className="relative w-9 h-9 rounded-full overflow-hidden bg-neutral-200 dark:bg-black shrink-0 ring-2 ring-[#7C3AED]/40 cursor-pointer"
              >
                {liveMusic.coverArt ? (
                  <img
                    src={liveMusic.coverArt}
                    alt={liveMusic.trackTitle}
                    className={`w-full h-full object-cover ${liveMusic.isPlaying ? 'animate-slow-spin' : ''}`}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-tr from-[#3B82F6] to-[#7C3AED] text-white">
                    <Music2 className="w-4 h-4" />
                  </div>
                )}
              </button>

              <div
                onClick={() => setShowLiveMusicSheet(true)}
                className="min-w-0 flex-1 cursor-pointer"
              >
                <p className="text-[13px] font-bold text-neutral-950 dark:text-white truncate leading-tight flex items-center gap-1.5">
                  <span className="truncate">{liveMusic.trackTitle}</span>
                  {liveMusic.queue && liveMusic.queue.length > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-[#3B82F6]/15 text-[#3B82F6] text-[9.5px] font-bold shrink-0">
                      +{liveMusic.queue.length}
                    </span>
                  )}
                </p>
                <p className="text-[11px] text-neutral-500 dark:text-[#A1A1AA] truncate leading-tight mt-0.5 flex items-center gap-1">
                  <span
                    className={`inline-block w-1.5 h-1.5 rounded-full shrink-0 ${
                      liveMusic.isPlaying ? 'bg-[#30D158] animate-pulse' : 'bg-neutral-400'
                    }`}
                  />
                  <span className="truncate">{liveMusic.artist}</span>
                  {liveMusicTime.duration > 0 && (
                    <span className="font-mono-tabular text-[10px] shrink-0 opacity-80">
                      · {formatDuration(Math.floor(liveMusicTime.current))} / {formatDuration(Math.floor(liveMusicTime.duration))}
                    </span>
                  )}
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const now = Date.now();
                    const audio = liveAudioRef.current;
                    if (liveMusic.isPlaying) {
                      const pos = audio ? audio.currentTime || 0 : liveMusicTime.current || 0;
                      lastLiveUpdatedAtRef.current = now;
                      onUpdateLiveMusic({
                        ...liveMusic,
                        isPlaying: false,
                        pausedAtPosition: pos,
                        updatedAt: now,
                      });
                    } else {
                      const pos =
                        liveMusic.pausedAtPosition ??
                        (audio ? audio.currentTime : liveMusicTime.current) ??
                        0;
                      const nextStartedAt = now - pos * 1000;
                      lastLiveStartedAtRef.current = nextStartedAt;
                      lastLiveUpdatedAtRef.current = now;
                      onUpdateLiveMusic({
                        ...liveMusic,
                        isPlaying: true,
                        startedAt: nextStartedAt,
                        pausedAtPosition: pos,
                        updatedAt: now,
                      });
                    }
                  }}
                  aria-label={liveMusic.isPlaying ? 'Pause shared music' : 'Play shared music'}
                  className="w-8 h-8 rounded-full bg-[#3B82F6] text-white flex items-center justify-center active:scale-90 transition-transform cursor-pointer"
                >
                  {liveMusic.isPlaying ? (
                    <Pause className="w-3.5 h-3.5 fill-current" />
                  ) : (
                    <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const audio = liveAudioRef.current;
                    if (audio) {
                      audio.pause();
                      audio.removeAttribute('src');
                      audio.src = '';
                      audio.load();
                    }
                    lastLiveStartedAtRef.current = 0;
                    lastLiveUpdatedAtRef.current = 0;
                    setLiveMusicProgress(0);
                    setLiveMusicTime({ current: 0, duration: 0 });
                    onUpdateLiveMusic(null);
                  }}
                  aria-label="Stop shared music"
                  className="w-7 h-7 rounded-full bg-black/[0.06] dark:bg-white/10 text-neutral-700 dark:text-neutral-200 flex items-center justify-center hover:bg-black/[0.12] dark:hover:bg-white/20 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Interactive Tappable / Draggable Live Progress Seek Bar */}
            <div
              role="slider"
              aria-label="Seek shared track"
              aria-valuemin={0}
              aria-valuemax={Math.round(liveMusicTime.duration || liveMusic.duration || 0)}
              aria-valuenow={Math.round(liveMusicTime.current || 0)}
              tabIndex={0}
              onPointerDown={(e) => {
                const dur =
                  liveAudioRef.current && Number.isFinite(liveAudioRef.current.duration) && liveAudioRef.current.duration > 0
                    ? liveAudioRef.current.duration
                    : liveMusic.duration || 0;
                if (dur <= 0) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                isSeekingLiveRef.current = true;
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
                setLiveMusicProgress(ratio);
                setLiveMusicTime({ current: ratio * dur, duration: dur });
              }}
              onPointerMove={(e) => {
                if (!isSeekingLiveRef.current) return;
                const dur =
                  liveAudioRef.current && Number.isFinite(liveAudioRef.current.duration) && liveAudioRef.current.duration > 0
                    ? liveAudioRef.current.duration
                    : liveMusic.duration || 0;
                if (dur <= 0) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
                setLiveMusicProgress(ratio);
                setLiveMusicTime({ current: ratio * dur, duration: dur });
              }}
              onPointerUp={(e) => {
                if (!isSeekingLiveRef.current) return;
                isSeekingLiveRef.current = false;
                const dur =
                  liveAudioRef.current && Number.isFinite(liveAudioRef.current.duration) && liveAudioRef.current.duration > 0
                    ? liveAudioRef.current.duration
                    : liveMusic.duration || 0;
                if (dur <= 0) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
                const seekSec = ratio * dur;
                if (liveAudioRef.current) {
                  try {
                    liveAudioRef.current.currentTime = seekSec;
                  } catch {
                    // ignore before metadata
                  }
                }
                const now = Date.now();
                const nextStartedAt = liveMusic.isPlaying ? now - seekSec * 1000 : liveMusic.startedAt;
                lastLiveStartedAtRef.current = nextStartedAt;
                lastLiveUpdatedAtRef.current = now;
                onUpdateLiveMusic({
                  ...liveMusic,
                  startedAt: nextStartedAt,
                  pausedAtPosition: liveMusic.isPlaying ? undefined : seekSec,
                  updatedAt: now,
                });
              }}
              onPointerCancel={() => {
                isSeekingLiveRef.current = false;
              }}
              style={{ touchAction: 'none' }}
              className="mt-1.5 h-3 flex items-center cursor-pointer group"
            >
              <div className="relative w-full h-[3px] rounded-full bg-black/[0.08] dark:bg-white/15 overflow-visible">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#3B82F6] via-[#7C3AED] to-[#EC4899] transition-[width] duration-75"
                  style={{ width: `${liveMusicProgress * 100}%` }}
                />
                <span
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-white shadow ring-2 ring-[#7C3AED] opacity-90 group-hover:scale-125 transition-transform"
                  style={{ left: `${liveMusicProgress * 100}%` }}
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Search in Conversation Bar with Match Counter & Up/Down Jump Arrows */}
      <AnimatePresence>
        {showSearch && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="relative z-20 px-3 pb-2 overflow-hidden"
          >
            <div className="flex items-center gap-1.5 h-10 pl-3.5 pr-1.5 rounded-full bg-[#FFFFFF] dark:bg-[#181A20] border border-slate-200 dark:border-white/15 shadow-md">
              <Search className="w-4 h-4 text-neutral-400 shrink-0" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') jumpSearchMatch(e.shiftKey ? -1 : 1);
                }}
                placeholder="Search messages..."
                className="flex-1 min-w-0 bg-transparent text-sm focus:outline-none text-neutral-950 dark:text-white"
              />
              {searchQuery.trim() && (
                <span className="text-[11px] font-mono-tabular text-neutral-500 dark:text-slate-400 px-1 shrink-0">
                  {searchMatchIds.length > 0
                    ? `${Math.min(searchMatchIdx + 1, searchMatchIds.length)}/${searchMatchIds.length}`
                    : '0/0'}
                </span>
              )}
              <button
                type="button"
                disabled={searchMatchIds.length === 0}
                onClick={() => jumpSearchMatch(-1)}
                aria-label="Previous match"
                className="w-7 h-7 rounded-full flex items-center justify-center text-neutral-600 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-white/10 disabled:opacity-35 cursor-pointer shrink-0"
              >
                <ChevronUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={searchMatchIds.length === 0}
                onClick={() => jumpSearchMatch(1)}
                aria-label="Next match"
                className="w-7 h-7 rounded-full flex items-center justify-center text-neutral-600 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-white/10 disabled:opacity-35 cursor-pointer shrink-0"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setShowSearch(false);
                }}
                aria-label="Close search"
                className="w-7 h-7 rounded-full flex items-center justify-center text-neutral-400 hover:text-neutral-700 dark:hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Messages Stream */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        onPointerDown={() => {
          setActionMsgId(null);
          setShowPlusMenu(false);
          setShowEmojiPicker(false);
        }}
        onClick={() => {
          setActionMsgId(null);
          setShowPlusMenu(false);
          setShowEmojiPicker(false);
        }}
        style={{ fontFamily: activeFont.cssFamily }}
        className={`relative z-10 flex-1 overflow-y-auto px-3 pt-2 flex flex-col gap-1 no-scrollbar transition-[padding] duration-150 ${
          showEmojiPicker ? 'pb-6' : 'pb-3'
        }`}
      >
        {/* Transparent Vector Scrolling Doodles Floating Directly Over Messages */}
        {vectorDoodles.map((dMsg) =>
          dMsg.doodleData ? (
            <div
              key={`vec-${dMsg.id}`}
              className="pointer-events-none absolute left-0 right-0 z-20"
              style={{ top: dMsg.doodleData.scrollY }}
            >
              <DoodleVectorLayer doodle={dMsg.doodleData} idPrefix={dMsg.id} />
            </div>
          ) : null
        )}

        {groupedItems.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6 py-12">
            <Avatar src={partner.avatar} name={partner.fullName} seed={partner.userId} size="xl" />
            <h3 className="mt-4 font-display text-lg font-bold text-neutral-950 dark:text-white flex items-center justify-center gap-1.5">
              <AppleEmojiText text={partnerDisplayName} emojiSize="1.1em" />
              {partner.isOfficial && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-gradient-to-r from-[#0EA5E9]/20 via-[#6366F1]/20 to-[#10B981]/20 border border-[#38BDF8]/40 text-[10px] font-display font-bold text-[#0284C7] dark:text-[#7DD3FC] leading-none">
                  <Sparkles className="w-3 h-3" />
                  <span>AI</span>
                </span>
              )}
            </h3>
            <p className="text-xs text-neutral-500 dark:text-[#A1A1AA] mt-0.5">
              @{partner.username}
              {partner.bio ? ` · ${partner.bio}` : ''}
            </p>
            <button
              type="button"
              onClick={() =>
                onSendMessage({ type: 'text', text: 'Hey! 👋', vanish: isVanish })
              }
              className="mt-5 h-10 px-5 rounded-full bg-[#007AFF] text-white text-sm font-semibold active:scale-95 transition-transform cursor-pointer flex items-center gap-1.5"
            >
              <span>Say hello</span>
              <AppleEmojiGlyph emoji="👋" size="1.15em" />
            </button>
          </div>
        ) : (
          groupedItems.map((entry, idx) => {
            if (entry.kind === 'date') {
              return (
                <div key={entry.key} className="flex justify-center py-3">
                  <span
                    className={`text-[11px] font-medium ${
                      isImmersiveDark ? 'text-white/60' : 'text-neutral-400 dark:text-neutral-500'
                    }`}
                  >
                    {entry.label}
                  </span>
                </div>
              );
            }
            const msg = entry.msg;
            const isMe = msg.senderId === currentUser.userId;
            const prevEntry = idx > 0 ? groupedItems[idx - 1] : null;
            const nextEntry = idx < groupedItems.length - 1 ? groupedItems[idx + 1] : null;
            const isSameAsPrev =
              prevEntry?.kind === 'msg' &&
              prevEntry.msg.type !== 'call' &&
              prevEntry.msg.type !== 'note_mention' &&
              prevEntry.msg.senderId === msg.senderId;
            const isSameAsNext =
              nextEntry?.kind === 'msg' &&
              nextEntry.msg.type !== 'call' &&
              nextEntry.msg.type !== 'note_mention' &&
              nextEntry.msg.senderId === msg.senderId;
            const isLastInReceivedGroup = !isMe && !isSameAsNext;

            // Instagram-Style In-Chat Audio Call Status Bubble
            if (msg.type === 'call') {
              const event = msg.callLog?.event || 'ended';
              const isStarted = event === 'started';
              const isMissedOrDeclined = event === 'missed' || event === 'declined';
              const title =
                event === 'started'
                  ? 'Audio call started'
                  : event === 'declined'
                    ? 'Audio call declined'
                    : event === 'missed'
                      ? 'Missed audio call'
                      : 'Audio call ended';
              const durationText =
                event === 'ended' && msg.callLog?.duration
                  ? formatDuration(msg.callLog.duration)
                  : null;

              return (
                <motion.div
                  key={msg.id}
                  layout="position"
                  initial={{ opacity: 0, y: 10, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  className={`flex py-1 ${isMe ? 'justify-end' : 'justify-start'}`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (!isStarted) onStartAudioCall();
                    }}
                    className={`flex items-center gap-3 px-4 py-3 rounded-[20px] border max-w-[260px] text-left transition-transform active:scale-[0.98] ${
                      isVanish
                        ? 'bg-[#17171D] border-white/10 text-white'
                        : 'bg-[#F3F4F6] dark:bg-[#1C1C1E] border-black/[0.04] dark:border-white/[0.08] text-neutral-950 dark:text-white'
                    } ${!isStarted ? 'cursor-pointer hover:brightness-95 dark:hover:brightness-110' : 'cursor-default'}`}
                  >
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                        isMissedOrDeclined
                          ? 'bg-red-500/15 text-[#FF3B30]'
                          : isStarted
                            ? 'bg-emerald-500/15 text-[#30D158]'
                            : 'bg-black/[0.06] dark:bg-white/10 text-neutral-800 dark:text-white'
                      }`}
                    >
                      {isMissedOrDeclined ? (
                        <PhoneMissed className="w-4.5 h-4.5" />
                      ) : isStarted ? (
                        <PhoneOutgoing className="w-4.5 h-4.5" />
                      ) : (
                        <Phone className="w-4.5 h-4.5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold leading-tight">{title}</p>
                      <p className="text-[11.5px] text-neutral-500 dark:text-[#A1A1AA] font-mono-tabular mt-0.5">
                        {durationText ? `${durationText} · ` : ''}
                        {formatMessageTime(msg.timestamp)}
                      </p>
                    </div>
                  </button>
                </motion.div>
              );
            }

            // Instagram-Style "Mentioned you in their note" Card
            if (msg.type === 'note_mention') {
              return (
                <motion.div
                  key={msg.id}
                  layout="position"
                  initial={{ opacity: 0, y: 10, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  className={`flex flex-col py-1 ${isMe ? 'items-end' : 'items-start'}`}
                >
                  <p className="text-[11px] font-medium text-neutral-500 dark:text-[#A1A1AA] mb-1 px-1">
                    {isMe ? `You mentioned ${partner.fullName.split(' ')[0]} in your note` : 'Mentioned you in their note'}
                  </p>
                  <div className="max-w-[260px] rounded-[22px] bg-[#F3F4F6] dark:bg-[#1C1C1E] border border-black/[0.05] dark:border-white/10 px-4 py-3 shadow-sm">
                    <p className="text-[14.5px] font-medium text-neutral-950 dark:text-white leading-snug">
                      <AppleEmojiText text={msg.noteMention?.noteText || msg.text} emojiSize="1.15em" />
                    </p>
                    {msg.noteMention?.musicTitle && (
                      <p className="mt-1.5 text-[11.5px] font-semibold text-[#007AFF] truncate">
                        ♪ {msg.noteMention.musicTitle}
                        {msg.noteMention.musicArtist ? ` · ${msg.noteMention.musicArtist}` : ''}
                      </p>
                    )}
                    <p className="mt-1 text-[10.5px] text-neutral-400 dark:text-[#A1A1AA] font-mono-tabular">
                      {formatMessageTime(msg.timestamp)}
                    </p>
                  </div>
                </motion.div>
              );
            }

            const reactionList = Object.entries(msg.reactions || {});
            const isLastMyMsg =
              isMe &&
              messages
                .slice()
                .reverse()
                .find((m) => m.senderId === currentUser.userId && m.type !== 'call')?.id === msg.id;
            const isSwipingThis = swipingId === msg.id;
            const dragRightAmt = isSwipingThis && swipeOffset > 0 ? swipeOffset : 0;
            const dragLeftAmt = isSwipingThis && swipeOffset < 0 ? Math.abs(swipeOffset) : 0;
            const isTimeRevealed = timeRevealMsgId === msg.id || dragLeftAmt > 22;
            const replyProgress = Math.min(1, dragRightAmt / 42);
            const replyTriggered = dragRightAmt > 40;
            const effectiveTranslateX = isSwipingThis
              ? swipeOffset
              : timeRevealMsgId === msg.id
              ? -64
              : 0;

            return (
              <motion.div
                id={`msg-${msg.id}`}
                key={msg.id}
                layout="position"
                initial={{ opacity: 0, y: 12, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className={`relative flex flex-col ${isMe ? 'items-end' : 'items-start'} group ${
                  isSameAsPrev ? 'mt-0' : 'mt-2.5'
                }`}
              >
                {/* Super React Flying Burst Animation */}
                <AnimatePresence>
                  {superReactBurst && superReactBurst.msgId === msg.id && (
                    <motion.div
                      key={superReactBurst.key}
                      initial={{ opacity: 0, scale: 0.4, y: 10 }}
                      animate={{ opacity: [0, 1, 1, 0], scale: [0.5, 1.85, 2.2, 2.6], y: -58 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.9, ease: 'easeOut' }}
                      className="pointer-events-none absolute -top-4 left-1/2 -translate-x-1/2 z-40"
                    >
                      <AppleEmojiGlyph emoji={superReactBurst.emoji} size={42} />
                    </motion.div>
                  )}
                </AnimatePresence>

                <div
                  className={`relative flex items-center max-w-full ${
                    isMe ? 'justify-end' : 'justify-start'
                  } w-full`}
                >
                  {/* Circular Reply Reveal Icon (swipe RIGHT) */}
                  {isSwipingThis && dragRightAmt > 6 && (
                    <div
                      className={`pointer-events-none absolute left-1.5 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full flex items-center justify-center shadow-sm transition-colors duration-100 ${
                        replyTriggered
                          ? 'bg-[#007AFF] text-white'
                          : 'bg-neutral-200/90 dark:bg-white/15 text-neutral-700 dark:text-white'
                      }`}
                      style={{
                        opacity: replyProgress,
                        transform: `translateY(-50%) scale(${0.55 + replyProgress * 0.45})`,
                      }}
                    >
                      <Reply className="w-4 h-4" />
                    </div>
                  )}

                  {/* Swipe-Left Exact Bangladesh Time & Status Rail */}
                  {isTimeRevealed && (
                    <div
                      className="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2 z-0 flex flex-col items-end text-[10px] leading-tight text-neutral-500 dark:text-[#A1A1AA] font-mono-tabular whitespace-nowrap"
                      style={{
                        opacity: timeRevealMsgId === msg.id ? 1 : Math.min(1, dragLeftAmt / 42),
                      }}
                    >
                      <span className="font-semibold text-neutral-700 dark:text-neutral-200">
                        {formatMessageTime(msg.timestamp)}
                      </span>
                      {isMe && !msg.unsent && (
                        <span className="text-[9.5px] opacity-80">
                          {msg.seenBy?.[partner.userId] ? 'Seen' : msg.status === 'sending' ? 'Sending' : 'Sent'}
                        </span>
                      )}
                    </div>
                  )}

                  <div
                    className={`flex items-end gap-2 max-w-[82%] sm:max-w-[70%] touch-pan-y ${
                      isMe ? 'flex-row-reverse' : 'flex-row'
                    }`}
                    style={{
                      transform: `translateX(${effectiveTranslateX}px)`,
                      transition: isSwipingThis
                        ? 'none'
                        : 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
                    }}
                    onTouchStart={(e) => handleTouchStart(e, msg, isMe)}
                    onTouchMove={(e) => handleTouchMove(e, msg)}
                    onTouchEnd={() => handleTouchEnd(msg, isMe)}
                    onTouchCancel={() => handleTouchEnd(msg, isMe)}
                    onMouseDown={(e) => handleMouseDown(e, msg, isMe)}
                    onMouseMove={(e) => handleMouseMove(e, msg)}
                    onMouseUp={() => handleMouseUp(msg, isMe)}
                    onMouseLeave={() => {
                      if (!activeTouchRef.current && swipeStartRef.current?.id === msg.id) {
                        endSwipe(msg, isMe);
                      }
                    }}
                  >
                    {/* Bottom-left circular avatar on last message of each received group */}
                    {!isMe && (
                      <div className="w-7 shrink-0 mb-0.5 flex items-end justify-center">
                        {isLastInReceivedGroup ? (
                          <Avatar
                            src={
                              partner.isGroup
                                ? allUsers.find((u) => u.userId === msg.senderId)?.avatar || ''
                                : partner.avatar
                            }
                            name={partner.isGroup ? msg.senderName : partnerDisplayName}
                            seed={msg.senderId}
                            className="!w-7 !h-7 !text-[10px]"
                          />
                        ) : null}
                      </div>
                    )}

                    {/* Bubble */}
                    <div className="relative">
                      {/* Sender name above first received bubble in group rooms */}
                      {partner.isGroup && !isMe && !msg.unsent && !isSameAsPrev && (
                        <p className="text-[11px] font-semibold text-neutral-500 dark:text-[#94A3B8] mb-0.5 ml-1.5">
                          {msg.senderName}
                        </p>
                      )}
                      {/* Double-tap floating heart burst */}
                      <AnimatePresence>
                        {heartBurstId === msg.id && (
                          <motion.div
                            initial={{ scale: 0.4, opacity: 0, y: 8 }}
                            animate={{ scale: 1.5, opacity: 1, y: -18 }}
                            exit={{ scale: 1.8, opacity: 0, y: -34 }}
                            transition={{ duration: 0.55 }}
                            className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 z-20"
                          >
                            <AppleEmojiGlyph emoji={doubleTapEmoji} size={34} />
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {msg.unsent ? (
                        <div className="px-3.5 py-2 rounded-[20px] border border-dashed border-neutral-300 dark:border-neutral-700 text-xs italic text-neutral-400">
                          {isMe ? (
                            'You unsent a message'
                          ) : (
                            <>
                              <AppleEmojiText text={partnerDisplayName} emojiSize="1.05em" /> unsent a message
                            </>
                          )}
                        </div>
                      ) : msg.type === 'sticker' && msg.mediaData ? (
                        <div className="flex flex-col gap-1 select-none cursor-pointer">
                          {msg.replyTo && (
                            <div
                              className={`px-2.5 py-1.5 rounded-xl text-[11.5px] bg-[#F3F4F6] dark:bg-[#1C1C1E] text-neutral-700 dark:text-neutral-200 border-l-2 border-[#007AFF] max-w-[200px] ${
                                isMe ? 'self-end' : 'self-start'
                              }`}
                            >
                              <p className="font-semibold text-[#007AFF]">{msg.replyTo.senderName}</p>
                              <p className="truncate">{msg.replyTo.preview}</p>
                            </div>
                          )}
                          <img
                            src={msg.mediaData}
                            alt={msg.text || 'Sticker'}
                            draggable={false}
                            className="w-[128px] h-[128px] bg-transparent object-contain"
                          />
                        </div>
                      ) : msg.type === 'gif' && msg.mediaData ? (
                        <div className="flex flex-col gap-1 select-none cursor-pointer">
                          {msg.replyTo && (
                            <div
                              className={`px-2.5 py-1.5 rounded-xl text-[11.5px] bg-[#F3F4F6] dark:bg-[#1C1C1E] text-neutral-700 dark:text-neutral-200 border-l-2 border-[#007AFF] max-w-[220px] ${
                                isMe ? 'self-end' : 'self-start'
                              }`}
                            >
                              <p className="font-semibold text-[#007AFF]">{msg.replyTo.senderName}</p>
                              <p className="truncate">{msg.replyTo.preview}</p>
                            </div>
                          )}
                          <div
                            onClick={(e) => {
                              e.stopPropagation();
                              setLightboxImg(msg.mediaData || null);
                            }}
                            className="relative rounded-[20px] overflow-hidden bg-neutral-100 dark:bg-[#1C1C1E]"
                          >
                            <img
                              src={msg.mediaData}
                              alt={msg.text || 'GIF'}
                              draggable={false}
                              className="max-w-[235px] max-h-[240px] w-full object-cover"
                            />
                          </div>
                        </div>
                      ) : msg.effect === 'gift' && !msg.giftOpened ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveEffect('gift');
                            onOpenGift(msg.id);
                          }}
                          className="relative w-[198px] rounded-[24px] p-4 bg-gradient-to-br from-[#FF3D8E] via-[#AF52DE] to-[#6366F1] text-white shadow-[0_10px_28px_rgba(175,82,222,0.38)] overflow-hidden text-center active:scale-95 transition-transform cursor-pointer select-none"
                        >
                          {/* Vertical & horizontal satin ribbon */}
                          <span className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-5 bg-white/25" />
                          <span className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-5 bg-white/25" />
                          <div className="relative z-10 flex flex-col items-center gap-1.5">
                            <span className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center shadow-inner animate-bounce">
                              <Gift className="w-6 h-6 text-white" strokeWidth={2.2} />
                            </span>
                            <span className="text-[13.5px] font-bold tracking-tight drop-shadow-sm">
                              Tap to open gift
                            </span>
                            <span className="text-[10.5px] text-white/85">
                              {isMe ? 'Sent with gift wrap' : 'A surprise message awaits'}
                            </span>
                          </div>
                        </button>
                      ) : (
                        <div
                          onClick={() => {
                            if (msg.effect && msg.effect !== 'gift') {
                              setActiveEffect(msg.effect);
                            }
                          }}
                          className={`rounded-[20px] ${
                            isMe ? 'rounded-br-[6px]' : 'rounded-bl-[6px]'
                          } overflow-hidden select-none cursor-pointer transition-transform ${
                            (msg.type === 'image' && !msg.viewOnce) || msg.type === 'doodle'
                              ? 'p-0'
                              : 'px-3.5 py-2.5'
                          } ${
                            msg.effect === 'love'
                              ? 'bg-gradient-to-br from-[#FF2D55] to-[#FF6B9E] text-white shadow-[0_6px_22px_rgba(255,45,85,0.34)]'
                              : msg.effect === 'fire'
                                ? 'bg-gradient-to-br from-[#FF6B00] to-[#FFB800] text-white shadow-[0_6px_22px_rgba(255,107,0,0.34)]'
                                : msg.effect === 'celebration'
                                  ? 'bg-gradient-to-br from-[#007AFF] via-[#8B5CF6] to-[#EC4899] text-white shadow-[0_6px_22px_rgba(139,92,246,0.34)]'
                                  : isVanish
                                    ? isMe
                                      ? 'bg-gradient-to-br from-neutral-700 to-neutral-800 text-white border border-white/15 border-dashed'
                                      : 'bg-[#17171D] text-neutral-200 border border-white/10 border-dashed'
                                    : isMe
                                      ? activeTheme.myBubbleClass
                                      : activeTheme.theirBubbleClass
                          }`}
                        >
                          {msg.effect === 'gift' && msg.giftOpened && (
                            <div className="mb-1 flex items-center gap-1 text-[10.5px] font-semibold opacity-80">
                              <Gift className="w-3 h-3" />
                              <span>Unwrapped gift</span>
                            </div>
                          )}
                          {/* Quoted Reply Block inside Bubble (100% readable contrast) */}
                          {msg.replyTo && (
                            <div
                              className={`mb-1.5 px-2.5 py-1.5 rounded-xl text-[11.5px] border-l-2 ${
                                isMe
                                  ? 'bg-black/25 border-white/80 text-white'
                                  : 'bg-black/5 dark:bg-white/10 border-[#3B82F6] text-neutral-800 dark:text-neutral-100'
                              }`}
                            >
                              <p className="font-semibold leading-tight">{msg.replyTo.senderName}</p>
                              <p className="truncate max-w-[210px] opacity-90 mt-0.5">
                                <AppleEmojiText text={msg.replyTo.preview} emojiSize="1.05em" />
                              </p>
                            </div>
                          )}

                          {msg.type === 'image' && msg.viewOnce && (
                            <button
                              type="button"
                              disabled={Boolean(msg.viewOnceOpened) || isMe}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (isMe) {
                                  showToast(msg.viewOnceOpened ? 'Already opened' : 'View-once photo sent');
                                  return;
                                }
                                if (msg.viewOnceOpened) return;
                                setViewOnceViewingMsg(msg);
                                onMarkViewOnceOpened(msg.id);
                              }}
                              className={`flex items-center gap-2.5 min-w-[168px] py-0.5 text-left ${
                                msg.viewOnceOpened || isMe ? 'opacity-75 cursor-default' : 'cursor-pointer'
                              }`}
                            >
                              <span
                                className={`w-7 h-7 rounded-full border-2 border-dashed flex items-center justify-center text-[11px] font-bold font-mono-tabular shrink-0 ${
                                  msg.viewOnceOpened
                                    ? 'border-current opacity-50'
                                    : isMe
                                      ? 'border-white text-white'
                                      : 'border-[#007AFF] text-[#007AFF]'
                                }`}
                              >
                                {msg.viewOnceOpened ? <Eye className="w-3.5 h-3.5" /> : '1'}
                              </span>
                              <div className="min-w-0">
                                <p className="text-[14px] font-semibold leading-tight">
                                  {msg.viewOnceOpened ? 'Opened' : 'Photo'}
                                </p>
                                <p className="text-[10.5px] opacity-75 leading-tight mt-0.5">
                                  {msg.viewOnceOpened
                                    ? 'View once'
                                    : isMe
                                      ? 'Sent · View once'
                                      : 'Tap to view once'}
                                </p>
                              </div>
                            </button>
                          )}

                          {msg.type === 'image' && !msg.viewOnce && msg.mediaData && (
                            <div className="relative group">
                              <img
                                src={msg.mediaData}
                                alt="Shared photo"
                                draggable={false}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setLightboxImg(msg.mediaData || null);
                                }}
                                className="max-w-[240px] max-h-[300px] w-full object-cover rounded-[22px]"
                              />
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setForwardingMsg(msg);
                                }}
                                aria-label="Forward photo"
                                title="Forward photo"
                                className={`absolute bottom-2 ${
                                  isMe ? 'left-2' : 'right-2'
                                } w-7 h-7 rounded-full bg-black/55 hover:bg-black/75 text-white backdrop-blur-sm flex items-center justify-center cursor-pointer active:scale-90 transition-transform`}
                              >
                                <Forward className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}

                          {msg.type === 'doodle' && msg.mediaData && (
                            <div
                              onClick={(e) => {
                                e.stopPropagation();
                                setLightboxImg(msg.mediaData || null);
                              }}
                              className="rounded-[22px] overflow-hidden bg-[#0B0B10] border border-white/10"
                            >
                              <img
                                src={msg.mediaData}
                                alt="Doodle"
                                className="max-w-[220px] max-h-[260px] object-contain"
                              />
                            </div>
                          )}

                          {msg.type === 'audio' && msg.mediaData && (
                            <VoiceNoteBubble
                              src={msg.mediaData}
                              duration={msg.audioDuration}
                              isMe={isMe}
                            />
                          )}

                          {msg.type === 'poll' && msg.poll && (
                            <div className="min-w-[235px] max-w-[270px] space-y-2 py-0.5" onClick={(e) => e.stopPropagation()}>
                              <div className="flex items-start gap-2">
                                <BarChart3 className="w-4 h-4 shrink-0 mt-0.5 opacity-85" />
                                <p className="text-[14.5px] font-bold leading-snug">
                                  {msg.poll.question}
                                </p>
                              </div>
                              <div className="space-y-1.5">
                                {(() => {
                                  const totalVotes = msg.poll!.options.reduce(
                                    (sum, o) => sum + Object.keys(o.votes || {}).length,
                                    0
                                  );
                                  return msg.poll!.options.map((opt) => {
                                    const voteCount = Object.keys(opt.votes || {}).length;
                                    const pct = totalVotes > 0 ? Math.round((voteCount / totalVotes) * 100) : 0;
                                    const picked = Boolean(opt.votes?.[currentUser.userId]);
                                    return (
                                      <button
                                        key={opt.id}
                                        type="button"
                                        onClick={() => onVotePoll(msg.id, opt.id)}
                                        className={`relative w-full overflow-hidden rounded-xl px-3 py-2 text-left transition-transform active:scale-[0.98] cursor-pointer border ${
                                          isMe
                                            ? picked
                                              ? 'border-white/60 bg-white/15'
                                              : 'border-white/25 bg-black/10'
                                            : picked
                                              ? 'border-[#007AFF] bg-[#007AFF]/10'
                                              : 'border-black/[0.08] dark:border-white/12 bg-black/[0.03] dark:bg-white/[0.04]'
                                        }`}
                                      >
                                        <span
                                          className={`pointer-events-none absolute inset-y-0 left-0 transition-all duration-300 ${
                                            isMe ? 'bg-white/22' : 'bg-[#007AFF]/18'
                                          }`}
                                          style={{ width: `${pct}%` }}
                                        />
                                        <div className="relative z-10 flex items-center justify-between gap-2 text-[13px] font-medium">
                                          <span className="truncate flex items-center gap-1.5">
                                            {picked && <Check className="w-3.5 h-3.5 shrink-0" />}
                                            <span className="truncate">{opt.text}</span>
                                          </span>
                                          <span className="text-[11px] font-mono-tabular opacity-85 shrink-0">
                                            {totalVotes > 0 ? `${pct}%` : '0'}
                                          </span>
                                        </div>
                                      </button>
                                    );
                                  });
                                })()}
                              </div>
                              <p className="text-[10.5px] opacity-70 font-mono-tabular">
                                {msg.poll.options.reduce((sum, o) => sum + Object.keys(o.votes || {}).length, 0)} vote
                                {msg.poll.options.reduce((sum, o) => sum + Object.keys(o.votes || {}).length, 0) === 1
                                  ? ''
                                  : 's'}{' '}
                                · Tap to vote
                              </p>
                            </div>
                          )}

                          {msg.type === 'location' && msg.location && (
                            <a
                              href={`https://www.google.com/maps?q=${msg.location.lat},${msg.location.lng}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="flex items-center gap-2.5 min-w-[190px]"
                            >
                              <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                                <MapPin className="w-4.5 h-4.5" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-[13.5px] font-semibold leading-tight">
                                  Location Pin
                                </p>
                                <p className="text-[11px] opacity-80 truncate font-mono-tabular">
                                  {msg.location.label}
                                </p>
                              </div>
                            </a>
                          )}

                          {msg.type === 'secret' && msg.secretLock && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setUnlockInput('');
                                setUnlockError(null);
                                setUnlockedText(null);
                                setSecretUnlockMsg(msg);
                              }}
                              className="flex items-center gap-2.5 min-w-[205px] max-w-[260px] text-left cursor-pointer"
                            >
                              <span
                                className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                                  isMe
                                    ? 'bg-white/20 text-white'
                                    : 'bg-[#3B82F6]/15 text-[#3B82F6]'
                                }`}
                              >
                                <Lock className="w-4 h-4" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="text-[13.5px] font-bold leading-tight">
                                  Tap to Unlock
                                </p>
                                <p className="text-[11.5px] opacity-85 truncate mt-0.5">
                                  {msg.secretLock.question}
                                </p>
                              </div>
                            </button>
                          )}

                          {msg.type === 'file' && msg.fileData && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="flex items-center gap-3 min-w-[220px] max-w-[270px] py-0.5"
                            >
                              <div
                                className={`w-10 h-11 rounded-xl flex flex-col items-center justify-center shrink-0 font-mono-tabular ${
                                  isMe
                                    ? 'bg-white/20 text-white'
                                    : 'bg-[var(--accent-soft)] havyn-accent-text'
                                }`}
                              >
                                <FileText className="w-4 h-4 mb-0.5" />
                                <span className="text-[8px] font-bold tracking-wider leading-none">
                                  {msg.fileData.ext}
                                </span>
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-[13.5px] font-semibold leading-tight truncate">
                                  {msg.fileData.name}
                                </p>
                                <p className="text-[11px] opacity-75 font-mono-tabular mt-0.5">
                                  {msg.fileData.ext} · {formatFileSize(msg.fileData.size)}
                                </p>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setForwardingMsg(msg);
                                  }}
                                  aria-label={`Forward ${msg.fileData.name}`}
                                  title="Forward file"
                                  className={`w-7.5 h-7.5 rounded-full flex items-center justify-center transition-transform active:scale-90 cursor-pointer ${
                                    isMe
                                      ? 'bg-white/20 text-white hover:bg-white/30'
                                      : 'bg-black/[0.06] dark:bg-white/10 text-[#0F172A] dark:text-white'
                                  }`}
                                >
                                  <Forward className="w-3.5 h-3.5" />
                                </button>
                                <a
                                  href={msg.fileData.dataUrl}
                                  download={msg.fileData.name}
                                  aria-label={`Download ${msg.fileData.name}`}
                                  className={`w-7.5 h-7.5 rounded-full flex items-center justify-center transition-transform active:scale-90 ${
                                    isMe
                                      ? 'bg-white/22 text-white hover:bg-white/30'
                                      : 'bg-black/[0.06] dark:bg-white/10 text-[#0F172A] dark:text-white'
                                  }`}
                                >
                                  <Download className="w-3.5 h-3.5" />
                                </a>
                              </div>
                            </div>
                          )}

                          {(msg.type === 'text' || msg.type === 'ai') && (
                            <>
                              <p
                                className={`text-[15px] leading-[1.38] whitespace-pre-wrap break-words rounded-md ${
                                  activeSearchMatchId === msg.id
                                    ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-transparent'
                                    : ''
                                }`}
                              >
                                {renderMessageTextWithLinks(msg.text, isMe)}
                              </p>
                              {translatedMap[msg.id] && !translatedMap[msg.id].hidden && (
                                <div
                                  onClick={(e) => e.stopPropagation()}
                                  className={`mt-1.5 pt-1.5 border-t text-[13px] leading-snug ${
                                    isMe
                                      ? 'border-white/25 text-white/95'
                                      : 'border-current/15 opacity-90'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2 text-[10px] opacity-75 mb-0.5">
                                    <span className="flex items-center gap-1 font-medium">
                                      <Languages className="w-3 h-3" />
                                      <span>{translatedMap[msg.id].loading ? 'Translating...' : 'Translated'}</span>
                                    </span>
                                    {!translatedMap[msg.id].loading && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setTranslatedMap((prev) => ({
                                            ...prev,
                                            [msg.id]: { ...prev[msg.id], hidden: true },
                                          }))
                                        }
                                        className="underline cursor-pointer"
                                      >
                                        Hide
                                      </button>
                                    )}
                                  </div>
                                  {!translatedMap[msg.id].loading && (
                                    <p className="whitespace-pre-wrap break-words">
                                      {translatedMap[msg.id].text}
                                    </p>
                                  )}
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      )}

                    {/* Reactions pill sitting at corner */}
                    {reactionList.length > 0 && !msg.unsent && (
                      <div
                        className={`flex items-center gap-0.5 -mt-2 relative z-10 px-1.5 py-0.5 rounded-full bg-white dark:bg-[#232326] shadow-sm border border-black/[0.06] dark:border-white/[0.1] w-fit ${
                          isMe ? 'ml-auto mr-1' : 'ml-1'
                        }`}
                      >
                        {Array.from(new Set(reactionList.map(([, e]) => e))).map((emoji) => (
                          <AppleEmojiGlyph key={emoji} emoji={emoji} size={13} />
                        ))}
                        {reactionList.length > 1 && (
                          <span className="text-[10px] font-mono-tabular text-neutral-500 ml-0.5">
                            {reactionList.length}
                          </span>
                        )}
                      </div>
                    )}
                      </div>
                    </div>
                  </div>

                  {/* Long-press menu is rendered in full-screen blurred Instagram overlay below */}

                {/* Timestamp + Ticks */}
                <div className="flex items-center gap-1 mt-0.5 px-1.5 text-[10.5px] text-neutral-400">
                  <span>{formatMessageTime(msg.timestamp)}</span>
                  {msg.editedAt && <span>· Edited</span>}
                  {isMe && !msg.unsent && (isLastMyMsg || msg.status === 'sending') && (
                    <span className="flex items-center gap-0.5 ml-0.5">
                      {msg.status === 'sending' ? (
                        <span>Sending</span>
                      ) : msg.seenBy?.[partner.userId] ? (
                        <>
                          <CheckCheck className="w-3 h-3 text-[#007AFF]" />
                          <span className="text-[#007AFF] font-medium">Seen</span>
                        </>
                      ) : (
                        <Check className="w-3 h-3" />
                      )}
                    </span>
                  )}
                </div>
              </motion.div>
            );
          })
        )}

        {/* Typing Indicator */}
        <AnimatePresence>
          {isPartnerTyping && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              className="flex items-center gap-2 pt-1 pl-1"
            >
              <div className="px-3.5 py-2.5 rounded-full bg-neutral-100 dark:bg-[#1C1C1E] flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-neutral-400 typing-dot-1" />
                <span className="w-1.5 h-1.5 rounded-full bg-neutral-400 typing-dot-2" />
                <span className="w-1.5 h-1.5 rounded-full bg-neutral-400 typing-dot-3" />
              </div>
              <span className="text-[11px] text-neutral-400">Typing...</span>
            </motion.div>
          )}
        </AnimatePresence>

        <div ref={bottomRef} />
      </div>

      {/* Scroll to bottom floating button */}
      <AnimatePresence>
        {showScrollDown && (
          <motion.button
            type="button"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85 }}
            onClick={() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' })}
            aria-label="Scroll to latest message"
            className="absolute right-4 bottom-24 z-30 w-10 h-10 rounded-full liquid-glass flex items-center justify-center text-neutral-800 dark:text-white cursor-pointer"
          >
            <ArrowDown className="w-4.5 h-4.5" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="absolute bottom-24 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-full bg-neutral-900/90 dark:bg-white/95 text-white dark:text-neutral-950 text-xs font-medium shadow-xl whitespace-nowrap"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Havyn AI Inline Helper Panel */}
      <AnimatePresence>
        {showAiPanel && (
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 18 }}
            className="relative z-30 mx-3 mb-2 p-3.5 rounded-3xl liquid-glass"
          >
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-gradient-to-br from-[#007AFF] to-[#AF52DE] flex items-center justify-center text-white">
                  <Sparkles className="w-3.5 h-3.5" />
                </div>
                <span className="text-xs font-display font-bold text-neutral-950 dark:text-white">
                  Havyn AI Helper
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowAiPanel(false);
                  setAiError(null);
                  setAiResponse(null);
                }}
                className="w-6 h-6 rounded-full flex items-center justify-center text-neutral-400 hover:bg-neutral-100 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {!aiKeySaved && !aiKeyDismissed && (
              <div className="mb-2.5 p-3 rounded-2xl bg-slate-50/95 dark:bg-[#15171C]/95 border border-slate-200/80 dark:border-white/12">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full havyn-accent-bg flex items-center justify-center text-white shrink-0">
                      <KeyRound className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[12px] font-semibold text-slate-900 dark:text-white leading-tight">
                        Unlock Direct Havyn AI
                      </p>
                      <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
                        Optional — normal chatting never needs a key.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAiKeyDismissed(true)}
                    className="text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white shrink-0 cursor-pointer"
                  >
                    Maybe Later
                  </button>
                </div>

                <a
                  href="https://aistudio.google.com/app/apikey"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mb-2 w-full h-8 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-[11.5px] font-semibold flex items-center justify-center gap-1.5 active:scale-[0.99] transition-transform"
                >
                  <span>Generate Free API Key</span>
                  <ExternalLink className="w-3 h-3" />
                </a>

                <div className="flex items-center gap-1.5">
                  <input
                    type="password"
                    value={aiKeyInput}
                    onChange={(e) => setAiKeyInput(e.target.value)}
                    placeholder="Paste key here..."
                    className="flex-1 h-8 px-3 rounded-xl bg-white dark:bg-black/60 border border-slate-200/80 dark:border-white/12 text-[11.5px] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={!aiKeyInput.trim()}
                    onClick={() => {
                      const clean = aiKeyInput.trim();
                      if (!clean) return;
                      saveStoredAiKey(clean);
                      setAiKeySaved(true);
                      setAiKeyInput('');
                      setAiError(null);
                      showToast('AI key saved!');
                    }}
                    className="h-8 px-3 rounded-xl havyn-accent-bg text-white text-[11.5px] font-semibold disabled:opacity-45 cursor-pointer shrink-0"
                  >
                    Save
                  </button>
                </div>
              </div>
            )}

            <div className="flex items-center gap-1.5 mb-2.5 flex-wrap">
              <button
                type="button"
                disabled={aiLoading}
                onClick={() => runHavynAi('draft')}
                className="h-7 px-3 rounded-full bg-neutral-100 dark:bg-white/10 text-[11.5px] font-medium hover:bg-[#007AFF] hover:text-white transition-colors cursor-pointer"
              >
                Draft Smart Reply
              </button>
              <button
                type="button"
                disabled={aiLoading}
                onClick={() => runHavynAi('summarize')}
                className="h-7 px-3 rounded-full bg-neutral-100 dark:bg-white/10 text-[11.5px] font-medium hover:bg-[#007AFF] hover:text-white transition-colors cursor-pointer"
              >
                Summarize Chat
              </button>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') runHavynAi('helper');
                }}
                placeholder="Ask Havyn AI anything..."
                className="flex-1 h-9 px-3.5 rounded-full bg-neutral-100 dark:bg-black/60 text-xs text-neutral-950 dark:text-white focus:outline-none"
              />
              <button
                type="button"
                disabled={aiLoading || !aiPrompt.trim()}
                onClick={() => runHavynAi('helper')}
                className="h-9 px-3.5 rounded-full bg-[#007AFF] text-white text-xs font-semibold disabled:opacity-45 cursor-pointer"
              >
                {aiLoading ? '...' : 'Ask'}
              </button>
            </div>

            {aiError && (
              <p className="mt-2 text-xs text-red-500">{aiError}</p>
            )}
            {aiResponse && (
              <div className="mt-2.5 p-2.5 rounded-2xl bg-neutral-100 dark:bg-black/45 text-xs text-neutral-800 dark:text-neutral-200 leading-relaxed">
                <p className="whitespace-pre-wrap">{aiResponse}</p>
                <div className="mt-2 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onSendMessage({ type: 'ai', text: aiResponse, vanish: isVanish });
                      setShowAiPanel(false);
                      setAiResponse(null);
                      setAiPrompt('');
                    }}
                    className="text-[11px] font-semibold text-[#007AFF] cursor-pointer"
                  >
                    Send to chat
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInput(aiResponse);
                      setShowAiPanel(false);
                    }}
                    className="text-[11px] font-medium text-neutral-500 cursor-pointer"
                  >
                    Insert in draft
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dismissible One-Tap API Key Card inside Havyn AI Chat */}
      <AnimatePresence>
        {partner.userId === HAVYN_AI_ID && !showAiPanel && !aiKeySaved && !aiKeyDismissed && !showDoodle && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="relative z-20 mx-3 mb-2 p-3 rounded-2xl bg-white/95 dark:bg-[#181A20]/95 backdrop-blur-2xl border border-slate-200/80 dark:border-white/15 shadow-lg"
          >
            <div className="flex items-start justify-between gap-2 mb-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 rounded-full havyn-accent-bg flex items-center justify-center text-white shrink-0">
                  <KeyRound className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[12.5px] font-semibold text-slate-900 dark:text-white leading-tight truncate">
                    Enable Havyn AI Replies
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Add a free key for direct replies in standalone apps.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAiKeyDismissed(true)}
                aria-label="Maybe later"
                className="w-6 h-6 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-2 mb-2">
              <a
                href="https://aistudio.google.com/app/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 h-8 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-[11.5px] font-semibold flex items-center justify-center gap-1.5 active:scale-[0.99] transition-transform"
              >
                <span>Generate Free API Key</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <button
                type="button"
                onClick={() => setAiKeyDismissed(true)}
                className="h-8 px-3 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 text-[11.5px] font-medium cursor-pointer shrink-0"
              >
                Maybe Later
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <input
                type="password"
                value={aiKeyInput}
                onChange={(e) => setAiKeyInput(e.target.value)}
                placeholder="Paste your API key..."
                className="flex-1 h-8 px-3 rounded-xl bg-slate-100 dark:bg-black/60 border border-slate-200/80 dark:border-white/10 text-[11.5px] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="button"
                disabled={!aiKeyInput.trim()}
                onClick={() => {
                  const clean = aiKeyInput.trim();
                  if (!clean) return;
                  saveStoredAiKey(clean);
                  setAiKeySaved(true);
                  setAiKeyInput('');
                  setAiError(null);
                  showToast('AI key saved!');
                }}
                className="h-8 px-3.5 rounded-xl havyn-accent-bg text-white text-[11.5px] font-semibold disabled:opacity-45 cursor-pointer shrink-0"
              >
                Save Key
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Composer Dock (hidden completely while Draw mode is active) */}
      {!showDoodle && (
      <div className="relative z-30 shrink-0 flex flex-col">
        <div className={`px-3 pt-1.5 ${showEmojiPicker ? 'pb-2' : 'pb-safe'}`}>
        {/* Quoted Reply / Edit Banner locked directly above the input pill */}
        <AnimatePresence>
          {(replyTo || editingMsg) && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className="mb-1.5 px-3 py-2 rounded-2xl bg-[#F3F4F6] dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.1] border-l-[3px] border-l-[#007AFF] flex items-center justify-between gap-2 shadow-sm"
            >
              <div className="min-w-0">
                <p className="text-[11.5px] font-semibold text-[#007AFF]">
                  {editingMsg ? (
                    'Editing message'
                  ) : (
                    <>
                      Replying to <AppleEmojiText text={replyTo?.senderName || ''} emojiSize="1.05em" />
                    </>
                  )}
                </p>
                <p className="text-xs text-neutral-600 dark:text-[#A1A1AA] truncate">
                  {editingMsg ? (
                    editingMsg.text
                  ) : (
                    <AppleEmojiText text={replyTo?.preview || ''} emojiSize="1.05em" />
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setReplyTo(null);
                  setEditingMsg(null);
                  if (editingMsg) setInput('');
                }}
                aria-label="Cancel reply"
                className="w-6 h-6 rounded-full flex items-center justify-center text-neutral-400 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Clean 7-Item Vertical "+" Action Menu (Anchored Bottom-Right above +) */}
        <AnimatePresence>
          {showPlusMenu && (
            <>
              <div
                className="fixed inset-0 z-40"
                onPointerDown={() => setShowPlusMenu(false)}
                onClick={() => setShowPlusMenu(false)}
              />
              <motion.div
                ref={plusMenuRef}
                initial={{ opacity: 0, y: 10, scale: 0.92 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.92 }}
                transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
                className="absolute right-3 bottom-[62px] z-50 w-48 rounded-2xl bg-[#FFFFFF] dark:bg-[#181A20] shadow-2xl border border-slate-200 dark:border-white/15 p-1.5"
              >
                {[
                  {
                    label: 'Document / PDF',
                    icon: FileText,
                    color: 'text-teal-500',
                    onClick: () => {
                      setShowPlusMenu(false);
                      fileInputRef.current?.click();
                    },
                  },
                  {
                    label: 'Location',
                    icon: MapPin,
                    color: 'text-emerald-500',
                    onClick: handleShareLocation,
                  },
                  {
                    label: 'Draw',
                    icon: Pencil,
                    color: 'text-[#EC4899]',
                    onClick: () => {
                      setShowPlusMenu(false);
                      setDoodleScrollY(scrollRef.current?.scrollTop || 0);
                      setShowDoodle(true);
                    },
                  },
                  {
                    label: 'Live Sketch',
                    icon: Users,
                    color: 'text-[#3B82F6]',
                    onClick: () => {
                      setShowPlusMenu(false);
                      setShowLiveSketch(true);
                    },
                  },
                  {
                    label: 'Live Music',
                    icon: Music2,
                    color: 'text-[#7C3AED]',
                    onClick: () => {
                      setShowPlusMenu(false);
                      setShowLiveMusicSheet(true);
                    },
                  },
                  {
                    label: 'Poll',
                    icon: BarChart3,
                    color: 'text-amber-500',
                    onClick: () => {
                      setShowPlusMenu(false);
                      setPollQuestion('');
                      setPollOptions(['', '']);
                      setShowPollCreator(true);
                    },
                  },
                  {
                    label: 'Secret Lock',
                    icon: Lock,
                    color: 'text-indigo-500',
                    onClick: () => {
                      setShowPlusMenu(false);
                      setSecretQuestion('');
                      setSecretAnswer('');
                      setSecretText('');
                      setShowSecretComposer(true);
                    },
                  },
                  {
                    label: 'Havyn AI',
                    icon: Sparkles,
                    color: 'text-[#3B82F6]',
                    onClick: () => {
                      setShowPlusMenu(false);
                      setShowAiPanel(true);
                    },
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={item.onClick}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[14.5px] font-medium text-neutral-950 dark:text-white hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      <Icon className={`w-[18px] h-[18px] shrink-0 ${item.color}`} />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </motion.div>
            </>
          )}
        </AnimatePresence>

        {prefs.blocked ? (
          <div className="h-[46px] rounded-full bg-[#F1F2F6] dark:bg-[#1E2025] flex items-center justify-center gap-3 px-4 text-xs text-neutral-500 dark:text-[#A1A1AA]">
            <span>You blocked {partner.fullName}.</span>
            <button
              type="button"
              onClick={() => onUpdatePrefs({ blocked: false })}
              className="font-semibold text-[#3B82F6] cursor-pointer"
            >
              Unblock
            </button>
          </div>
        ) : recording ? (
          <div className="h-[46px] rounded-full bg-red-500 text-white flex items-center justify-between px-3 shadow-lg">
            <button
              type="button"
              onClick={() => stopVoiceRecording(false)}
              aria-label="Cancel recording"
              className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
              <span className="font-mono-tabular text-sm font-semibold">
                {formatDuration(recordSeconds)}
              </span>
              <div className="flex items-center gap-0.5 ml-1">
                {[10, 18, 12, 22, 14, 20, 11].map((h, i) => (
                  <span
                    key={i}
                    className="w-0.5 rounded-full bg-white/85"
                    style={{ height: `${h}px` }}
                  />
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={() => stopVoiceRecording(true)}
              aria-label="Stop and preview voice note"
              className="w-8 h-8 rounded-full bg-white text-red-500 flex items-center justify-center cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
            </button>
          </div>
        ) : pendingVoiceNote ? (
          <div className="h-[46px] rounded-full liquid-glass-pill flex items-center justify-between gap-2 px-2">
            <button
              type="button"
              onClick={handleDiscardPendingVoice}
              aria-label="Delete voice note"
              className="w-8 h-8 rounded-full bg-red-500/12 text-red-500 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={toggleVoiceAudition}
              aria-label={auditionPlaying ? 'Pause voice preview' : 'Play voice preview'}
              className="w-8 h-8 rounded-full bg-[#3B82F6] text-white flex items-center justify-center shrink-0 cursor-pointer"
            >
              {auditionPlaying ? (
                <Pause className="w-3.5 h-3.5" />
              ) : (
                <Play className="w-3.5 h-3.5 ml-0.5" />
              )}
            </button>

            <div className="flex-1 flex items-center justify-between gap-2 min-w-0 px-1">
              <div className="flex items-center gap-[3px] flex-1 overflow-hidden">
                {[10, 16, 12, 20, 14, 22, 16, 12, 18, 14, 10, 16].map((h, i) => (
                  <span
                    key={i}
                    className={`w-[2.5px] rounded-full transition-colors ${
                      auditionPlaying ? 'bg-[#3B82F6]' : 'bg-neutral-400 dark:bg-white/35'
                    }`}
                    style={{ height: `${h}px` }}
                  />
                ))}
              </div>
              <span className="font-mono-tabular text-xs font-semibold text-neutral-700 dark:text-neutral-200 shrink-0">
                {formatDuration(pendingVoiceNote.duration)}
              </span>
            </div>

            <button
              type="button"
              onClick={handleSendPendingVoice}
              aria-label="Send voice note"
              className="h-8 px-3.5 rounded-full bg-gradient-to-r from-[#3B82F6] to-[#7C3AED] text-white text-xs font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-col">
            {/* Compact Send Effects Picker Bar (toggled by ✨ icon inside input pill while typing) */}
            <AnimatePresence>
              {showEffectsBar && input.trim() && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.96 }}
                  transition={{ duration: 0.14 }}
                  className="mb-1.5 flex items-center gap-1.5 px-2.5 py-2 rounded-2xl liquid-glass overflow-x-auto no-scrollbar"
                >
                  {(
                    [
                      { id: 'love', label: 'Love', emoji: '❤️', grad: 'from-[#FF2D55] to-[#FF6B9E]' },
                      { id: 'gift', label: 'Gift Box', emoji: '🎁', grad: 'from-[#AF52DE] to-[#FF3D8E]' },
                      { id: 'fire', label: 'Fire', emoji: '🔥', grad: 'from-[#FF6B00] to-[#FFB800]' },
                      { id: 'celebration', label: 'Party', emoji: '🎉', grad: 'from-[#0095F6] to-[#34C759]' },
                    ] as const
                  ).map((fx) => (
                    <button
                      key={fx.id}
                      type="button"
                      onClick={() => handleSendWithEffect(fx.id)}
                      className={`flex-1 min-w-[74px] h-9 px-2 rounded-full bg-gradient-to-r ${fx.grad} text-white text-[11.5px] font-semibold flex items-center justify-center gap-1 shadow-sm active:scale-95 transition-transform cursor-pointer shrink-0`}
                    >
                      <AppleEmojiGlyph emoji={fx.emoji} size={14} />
                      <span>{fx.label}</span>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Exact Instagram Direct Floating Pill Input Bar */}
            <div
              className={`flex items-center gap-1.5 h-11 pl-1.5 pr-1.5 rounded-full backdrop-blur-xl border shadow-lg transition-all duration-150 ${
                isImmersiveDark
                  ? 'bg-black/35 dark:bg-black/45 border-white/15 text-white'
                  : 'bg-white/85 dark:bg-black/45 border-black/[0.08] dark:border-white/15 text-neutral-950 dark:text-white'
              }`}
            >
              {/* Left Circular Camera Button */}
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                aria-label="Camera"
                className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 active:scale-90 transition-transform cursor-pointer shadow-sm ${
                  isDarkLoveTheme
                    ? 'bg-white text-[#D91B7A]'
                    : 'havyn-sent-gradient text-white'
                }`}
              >
                <Camera className="w-[17px] h-[17px] stroke-[2.2]" />
              </button>

              {/* Center Message... Input */}
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => handleInputChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendText();
                  }
                }}
                placeholder={isVanish ? 'Vanish message...' : 'Message...'}
                style={{ fontFamily: activeFont.cssFamily }}
                className={`flex-1 min-w-0 bg-transparent px-1 text-[15px] focus:outline-none ${
                  isImmersiveDark
                    ? 'text-white placeholder:text-white/65'
                    : 'text-neutral-950 dark:text-white placeholder:text-neutral-500 dark:placeholder:text-white/60'
                }`}
              />

              {/* Right Morph: Mic, Gallery, Emoji, + when empty <-> Vibrant Send Pill when typing */}
              <AnimatePresence mode="wait" initial={false}>
                {input.trim() ? (
                  <motion.div
                    key="ig-send-group"
                    initial={{ opacity: 0, scale: 0.85 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.85 }}
                    transition={{ duration: 0.14 }}
                    className="flex items-center gap-1 shrink-0"
                  >
                    <button
                      type="button"
                      onClick={() => setShowEffectsBar((v) => !v)}
                      aria-label="Send with effect"
                      className={`w-7.5 h-7.5 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                        showEffectsBar
                          ? 'bg-gradient-to-tr from-[#FF3D8E] to-[#AF52DE] text-white'
                          : isImmersiveDark
                            ? 'text-white/85 hover:bg-white/15'
                            : 'text-neutral-700 dark:text-white/85 hover:bg-black/5 dark:hover:bg-white/10'
                      }`}
                    >
                      <Sparkles className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleSendText}
                      aria-label="Send message"
                      className={`h-8 px-3.5 rounded-full text-white text-[13.5px] font-semibold flex items-center gap-1 shrink-0 active:scale-95 transition-transform cursor-pointer shadow-sm ${
                        isDarkLoveTheme ? 'bg-[#D91B7A]' : 'havyn-sent-gradient'
                      }`}
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send</span>
                    </button>
                  </motion.div>
                ) : (
                  <motion.div
                    key="ig-empty-actions"
                    initial={{ opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.92 }}
                    transition={{ duration: 0.14 }}
                    className="flex items-center gap-0.5 shrink-0 pr-0.5"
                  >
                    <button
                      type="button"
                      onClick={startVoiceRecording}
                      aria-label="Record voice note"
                      className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                        isImmersiveDark
                          ? 'text-white hover:bg-white/15'
                          : 'text-neutral-800 dark:text-white hover:bg-black/5 dark:hover:bg-white/10'
                      }`}
                    >
                      <Mic className="w-[19px] h-[19px] stroke-[1.9]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => galleryInputRef.current?.click()}
                      aria-label="Gallery photo"
                      className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                        isImmersiveDark
                          ? 'text-white hover:bg-white/15'
                          : 'text-neutral-800 dark:text-white hover:bg-black/5 dark:hover:bg-white/10'
                      }`}
                    >
                      <ImageIcon className="w-[19px] h-[19px] stroke-[1.9]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowPlusMenu(false);
                        setShowEmojiPicker((v) => !v);
                      }}
                      aria-label="Stickers, Emojis & GIFs"
                      className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                        showEmojiPicker
                          ? 'bg-white/25 text-white'
                          : isImmersiveDark
                            ? 'text-white hover:bg-white/15'
                            : 'text-neutral-800 dark:text-white hover:bg-black/5 dark:hover:bg-white/10'
                      }`}
                    >
                      <Smile className="w-[19px] h-[19px] stroke-[1.9]" />
                    </button>
                    <button
                      ref={plusBtnRef}
                      type="button"
                      onClick={() => {
                        setShowEmojiPicker(false);
                        setShowPlusMenu((v) => !v);
                      }}
                      aria-label="More actions"
                      className={`w-8 h-8 rounded-full flex items-center justify-center transition-transform cursor-pointer ${
                        showPlusMenu
                          ? 'rotate-45 bg-white text-black'
                          : isImmersiveDark
                            ? 'text-white hover:bg-white/15'
                            : 'text-neutral-800 dark:text-white hover:bg-black/5 dark:hover:bg-white/10'
                      }`}
                    >
                      <Plus className="w-[20px] h-[20px] stroke-[2.2]" />
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        )}

        {/* Hidden file inputs */}
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          onChange={handleImagePick}
          className="hidden"
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleImagePick}
          className="hidden"
        />
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.doc,.docx,.txt,.zip"
          onChange={handleDocumentPick}
          className="hidden"
        />
        </div>

        {/* Full-Width Instagram Bottom Sheet Drawer for Emojis, Stickers & GIFs (flush to bottom below input bar) */}
        <AnimatePresence>
          {showEmojiPicker && (
            <EmojiPicker
              darkMode={darkMode}
              onSelect={(emoji) => {
                setInput((prev) => prev + emoji);
              }}
              onSelectGif={handleSendGif}
              onSelectSticker={handleSendSticker}
              onSendWithEffect={handleSendWithEffect}
              hasDraftText={Boolean(input.trim())}
              onClose={() => setShowEmojiPicker(false)}
            />
          )}
        </AnimatePresence>
      </div>
      )}

      {/* Transparent Live Screen Draw Overlay (Unblurred) */}
      <AnimatePresence>
        {showDoodle && (
          <DoodleCanvas
            scrollY={doodleScrollY}
            onSend={handleSendDoodle}
            onClose={() => setShowDoodle(false)}
          />
        )}
      </AnimatePresence>

      {/* EXACT Instagram Long-Press Blurred Vertical Message Menu */}
      <AnimatePresence>
        {(() => {
          const targetMsg = actionMsgId
            ? messages.find((m) => m.id === actionMsgId && !m.unsent)
            : null;
          if (!targetMsg) return null;
          const isMeTarget = targetMsg.senderId === currentUser.userId;
          const isPinnedTarget = prefs.pinnedMessageId === targetMsg.id;

          return (
            <motion.div
              key="ig-longpress-overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onPointerDown={(e) => {
                if (e.target === e.currentTarget) setActionMsgId(null);
              }}
              onClick={(e) => {
                if (e.target === e.currentTarget) setActionMsgId(null);
              }}
              className="fixed inset-0 z-[75] backdrop-blur-md bg-black/45 flex flex-col justify-center px-4 py-8 overflow-y-auto"
            >
              <div
                onPointerDown={(e) => {
                  if (e.target === e.currentTarget) setActionMsgId(null);
                }}
                onClick={(e) => {
                  if (e.target === e.currentTarget) setActionMsgId(null);
                }}
                className={`w-full max-w-md mx-auto flex flex-col ${
                  isMeTarget ? 'items-end' : 'items-start'
                } gap-2.5`}
              >
                {/* Floating Dark Reaction Pill Above Bubble */}
                <motion.div
                  initial={{ opacity: 0, scale: 0.88, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.88, y: 8 }}
                  transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                  className="bg-[#262626] rounded-[28px] px-3.5 py-2 shadow-2xl border border-white/10 flex flex-col items-center gap-1"
                >
                  <span className="text-[10.5px] font-medium text-neutral-400 tracking-wide">
                    Tap and hold to super react
                  </span>
                  <div className="flex items-center gap-1">
                    {QUICK_REACTIONS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onPointerDown={() => {
                          superReactTriggeredRef.current = false;
                          if (superReactTimerRef.current) window.clearTimeout(superReactTimerRef.current);
                          superReactTimerRef.current = window.setTimeout(() => {
                            superReactTriggeredRef.current = true;
                            triggerSuperReact(targetMsg.id, emoji);
                          }, 420);
                        }}
                        onPointerUp={() => {
                          if (superReactTimerRef.current) window.clearTimeout(superReactTimerRef.current);
                        }}
                        onPointerLeave={() => {
                          if (superReactTimerRef.current) window.clearTimeout(superReactTimerRef.current);
                        }}
                        onClick={() => {
                          if (superReactTriggeredRef.current) {
                            superReactTriggeredRef.current = false;
                            return;
                          }
                          onToggleReaction(targetMsg.id, emoji);
                          setActionMsgId(null);
                        }}
                        className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/10 active:scale-125 transition-transform cursor-pointer"
                      >
                        <AppleEmojiGlyph emoji={emoji} size={25} />
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        setReactionPickerMsgId(targetMsg.id);
                        setActionMsgId(null);
                      }}
                      aria-label="More reactions"
                      className="w-8 h-8 rounded-full bg-white/12 hover:bg-white/20 text-white flex items-center justify-center active:scale-95 transition-transform cursor-pointer ml-0.5"
                    >
                      <Plus className="w-4.5 h-4.5" />
                    </button>
                  </div>
                </motion.div>

                {/* Sharply Focused Message Bubble */}
                <motion.div
                  initial={{ scale: 0.96, opacity: 0.85 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.96, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                  style={{ fontFamily: activeFont.cssFamily }}
                  className={`max-w-[82%] rounded-[20px] shadow-2xl overflow-hidden ${
                    targetMsg.type === 'image' && !targetMsg.viewOnce && targetMsg.mediaData
                      ? 'bg-black/40 p-1'
                      : isMeTarget
                        ? `px-4 py-2.5 ${activeTheme.myBubbleClass}`
                        : `px-4 py-2.5 ${activeTheme.theirBubbleClass}`
                  }`}
                >
                  {targetMsg.type === 'image' && !targetMsg.viewOnce && targetMsg.mediaData ? (
                    <img
                      src={targetMsg.mediaData}
                      alt="Selected photo"
                      className="max-h-48 max-w-[240px] rounded-[16px] object-cover"
                    />
                  ) : (
                    <p className="text-[15px] leading-[1.38] whitespace-pre-wrap break-words">
                      <AppleEmojiText
                        text={targetMsg.text || formatMessagePreview(targetMsg)}
                        emojiSize="1.15em"
                      />
                    </p>
                  )}
                </motion.div>

                {/* Vertical Action Card Below Bubble */}
                <motion.div
                  initial={{ opacity: 0, y: -8, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.94 }}
                  transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                  className="w-56 bg-[#262626]/95 rounded-2xl shadow-2xl border border-white/10 divide-y divide-white/10 text-white overflow-hidden"
                >
                  {/* Top Header Row: Muted Timestamp */}
                  <div className="px-4 py-2.5 text-[12px] text-neutral-400 font-mono-tabular">
                    {formatMessageTime(targetMsg.timestamp)}
                    {targetMsg.editedAt ? ' · Edited' : ''}
                  </div>

                  {/* Reply */}
                  <button
                    type="button"
                    onClick={() => {
                      setReplyTo({
                        messageId: targetMsg.id,
                        senderId: targetMsg.senderId,
                        senderName: isMeTarget ? 'You' : partnerDisplayName,
                        preview: formatMessagePreview(targetMsg),
                        type: targetMsg.type,
                      });
                      setActionMsgId(null);
                      inputRef.current?.focus();
                    }}
                    className="w-full px-4 py-3 flex items-center gap-3 text-[14.5px] font-medium hover:bg-white/[0.08] active:bg-white/[0.12] transition-colors cursor-pointer text-left"
                  >
                    <Reply className="w-4.5 h-4.5 text-white shrink-0" />
                    <span>Reply</span>
                  </button>

                  {/* Forward */}
                  <button
                    type="button"
                    onClick={() => {
                      setForwardSearch('');
                      setForwardingMsg(targetMsg);
                      setActionMsgId(null);
                    }}
                    className="w-full px-4 py-3 flex items-center gap-3 text-[14.5px] font-medium hover:bg-white/[0.08] active:bg-white/[0.12] transition-colors cursor-pointer text-left"
                  >
                    <Forward className="w-4.5 h-4.5 text-white shrink-0" />
                    <span>Forward</span>
                  </button>

                  {/* Copy */}
                  <button
                    type="button"
                    onClick={() => {
                      handleCopyMessage(targetMsg);
                      setActionMsgId(null);
                    }}
                    className="w-full px-4 py-3 flex items-center gap-3 text-[14.5px] font-medium hover:bg-white/[0.08] active:bg-white/[0.12] transition-colors cursor-pointer text-left"
                  >
                    <Copy className="w-4.5 h-4.5 text-white shrink-0" />
                    <span>Copy</span>
                  </button>

                  {/* Translate */}
                  {(targetMsg.type === 'text' || targetMsg.type === 'ai') && targetMsg.text.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        setActionMsgId(null);
                        handleTranslateMessage(targetMsg);
                      }}
                      className="w-full px-4 py-3 flex items-center gap-3 text-[14.5px] font-medium hover:bg-white/[0.08] active:bg-white/[0.12] transition-colors cursor-pointer text-left"
                    >
                      <Languages className="w-4.5 h-4.5 text-white shrink-0" />
                      <span>
                        {translatedMap[targetMsg.id]?.text && !translatedMap[targetMsg.id].hidden
                          ? 'Hide translation'
                          : 'Translate'}
                      </span>
                    </button>
                  )}

                  {/* Pin / Unpin */}
                  <button
                    type="button"
                    onClick={() => {
                      onUpdatePrefs({ pinnedMessageId: isPinnedTarget ? null : targetMsg.id });
                      setActionMsgId(null);
                      showToast(isPinnedTarget ? 'Message unpinned' : 'Message pinned');
                    }}
                    className="w-full px-4 py-3 flex items-center gap-3 text-[14.5px] font-medium hover:bg-white/[0.08] active:bg-white/[0.12] transition-colors cursor-pointer text-left"
                  >
                    {isPinnedTarget ? (
                      <PinOff className="w-4.5 h-4.5 text-white shrink-0" />
                    ) : (
                      <Pin className="w-4.5 h-4.5 text-white shrink-0" />
                    )}
                    <span>{isPinnedTarget ? 'Unpin' : 'Pin'}</span>
                  </button>

                  {/* Edit (own text messages) */}
                  {isMeTarget && targetMsg.type === 'text' && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingMsg(targetMsg);
                        setInput(targetMsg.text);
                        setActionMsgId(null);
                        inputRef.current?.focus();
                      }}
                      className="w-full px-4 py-3 flex items-center gap-3 text-[14.5px] font-medium hover:bg-white/[0.08] active:bg-white/[0.12] transition-colors cursor-pointer text-left"
                    >
                      <Pencil className="w-4.5 h-4.5 text-white shrink-0" />
                      <span>Edit</span>
                    </button>
                  )}

                  {/* Unsend (own messages, crimson #FF453A) / Delete for you */}
                  {isMeTarget ? (
                    <button
                      type="button"
                      onClick={() => {
                        onUnsendMessage(targetMsg.id);
                        setActionMsgId(null);
                      }}
                      className="w-full px-4 py-3 flex items-center gap-3 text-[14.5px] font-semibold text-[#FF453A] hover:bg-red-500/15 active:bg-red-500/20 transition-colors cursor-pointer text-left"
                    >
                      <Undo2 className="w-4.5 h-4.5 text-[#FF453A] shrink-0" />
                      <span>Unsend</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        handleDeleteForMe(targetMsg.id);
                        setActionMsgId(null);
                      }}
                      className="w-full px-4 py-3 flex items-center gap-3 text-[14.5px] font-semibold text-[#FF453A] hover:bg-red-500/15 active:bg-red-500/20 transition-colors cursor-pointer text-left"
                    >
                      <Trash2 className="w-4.5 h-4.5 text-[#FF453A] shrink-0" />
                      <span>Delete for you</span>
                    </button>
                  )}

                  {/* More > */}
                  <button
                    type="button"
                    onClick={() => {
                      setActionMoreMsgId(targetMsg.id);
                      setActionMsgId(null);
                    }}
                    className="w-full px-4 py-3 flex items-center justify-between text-[14.5px] font-medium hover:bg-white/[0.08] active:bg-white/[0.12] transition-colors cursor-pointer text-left"
                  >
                    <span className="flex items-center gap-3">
                      <MoreHorizontal className="w-4.5 h-4.5 text-white shrink-0" />
                      <span>More</span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                  </button>
                </motion.div>
              </div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* Extra Reaction Emoji Picker Sheet (triggered by + in long-press pill) */}
      <AnimatePresence>
        {reactionPickerMsgId && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setReactionPickerMsgId(null)}
            className="fixed inset-0 z-[78] bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-t-3xl sm:rounded-3xl bg-[#262626] border border-white/10 p-5 pb-7 text-white shadow-2xl"
            >
              <div className="flex items-center justify-between mb-3.5">
                <h3 className="text-sm font-bold">React with Emoji</h3>
                <button
                  type="button"
                  onClick={() => setReactionPickerMsgId(null)}
                  className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-6 gap-2">
                {EXTRA_REACTION_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => {
                      onToggleReaction(reactionPickerMsgId, emoji);
                      setReactionPickerMsgId(null);
                    }}
                    className="h-11 rounded-xl hover:bg-white/10 active:scale-115 flex items-center justify-center transition-transform cursor-pointer"
                  >
                    <AppleEmojiGlyph emoji={emoji} size={26} />
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Message Details & Reactors Sheet (triggered by ••• More >) */}
      <AnimatePresence>
        {(() => {
          const detailMsg = actionMoreMsgId
            ? messages.find((m) => m.id === actionMoreMsgId)
            : null;
          if (!detailMsg) return null;
          const reactors = Object.entries(detailMsg.reactions || {});
          const isMeDetail = detailMsg.senderId === currentUser.userId;

          return (
            <motion.div
              key="ig-msg-details"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setActionMoreMsgId(null)}
              className="fixed inset-0 z-[78] bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center"
            >
              <motion.div
                initial={{ y: 40, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 40, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-sm rounded-t-3xl sm:rounded-3xl bg-[#262626] border border-white/10 p-5 pb-7 text-white shadow-2xl space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-[15px] font-bold">Message Details</h3>
                  <button
                    type="button"
                    onClick={() => setActionMoreMsgId(null)}
                    className="w-7.5 h-7.5 rounded-full bg-white/10 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="rounded-2xl bg-white/[0.06] divide-y divide-white/10 text-sm">
                  <div className="px-3.5 py-2.5 flex justify-between">
                    <span className="text-neutral-400">Sent</span>
                    <span className="font-mono-tabular">
                      {formatDateSeparator(detailMsg.timestamp)} · {formatMessageTime(detailMsg.timestamp)}
                    </span>
                  </div>
                  {detailMsg.editedAt && (
                    <div className="px-3.5 py-2.5 flex justify-between">
                      <span className="text-neutral-400">Edited</span>
                      <span className="font-mono-tabular">{formatMessageTime(detailMsg.editedAt)}</span>
                    </div>
                  )}
                  <div className="px-3.5 py-2.5 flex justify-between">
                    <span className="text-neutral-400">Status</span>
                    <span>
                      {detailMsg.seenBy?.[partner.userId] ? 'Seen' : detailMsg.status === 'sending' ? 'Sending' : 'Delivered'}
                    </span>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-neutral-400 mb-2">
                    Reactions ({reactors.length})
                  </p>
                  {reactors.length === 0 ? (
                    <p className="text-xs text-neutral-500">No reactions yet.</p>
                  ) : (
                    <div className="space-y-2 max-h-36 overflow-y-auto no-scrollbar">
                      {reactors.map(([uid, emoji]) => {
                        const reactorUser =
                          uid === currentUser.userId
                            ? currentUser
                            : allUsers.find((u) => u.userId === uid) || partner;
                        return (
                          <div key={uid} className="flex items-center justify-between px-2 py-1.5 rounded-xl bg-white/[0.05]">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <Avatar
                                src={reactorUser.avatar}
                                name={reactorUser.fullName}
                                seed={uid}
                                size="sm"
                                className="!w-7 !h-7"
                              />
                              <span className="text-sm font-medium truncate">
                                {uid === currentUser.userId ? 'You' : reactorUser.fullName}
                              </span>
                            </div>
                            <AppleEmojiGlyph emoji={emoji} size={20} />
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {isMeDetail && (
                  <button
                    type="button"
                    onClick={() => {
                      handleDeleteForMe(detailMsg.id);
                      setActionMoreMsgId(null);
                    }}
                    className="w-full h-11 rounded-2xl bg-red-500/15 text-[#FF453A] text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Delete for you</span>
                  </button>
                )}
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* Full-Screen 3-Column Instagram & Messenger "Customize" Sheet (Theme | Font) */}
      <AnimatePresence>
        {showThemes && (
          <ThemeCustomizeSheet
            prefs={prefs}
            partnerName={partnerDisplayName}
            wallpaperInputRef={wallpaperInputRef}
            onUploadWallpaper={handleWallpaperPick}
            onApply={(patch) => {
              onUpdatePrefs(patch);
              showToast('Theme updated live');
            }}
            onReset={() => {
              onUpdatePrefs({
                theme: 'apple-classic',
                font: 'default',
                wallpaperUrl: '',
                wallpaperBlur: 6,
                wallpaperDim: 35,
                vanishMode: false,
              });
              showToast('Reset to Default');
            }}
            onClose={() => setShowThemes(false)}
          />
        )}
      </AnimatePresence>

      {/* Media & Links Gallery Sheet */}
      <AnimatePresence>
        {showGallery && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowGallery(false)}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-6"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md max-h-[82vh] rounded-t-3xl sm:rounded-3xl liquid-glass-sheet sm:border sm:border-white/40 dark:sm:border-white/10 p-6 overflow-y-auto no-scrollbar"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display text-lg font-bold text-neutral-950 dark:text-white">
                  Media & Links
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGallery(false)}
                  className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-white/10 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-center gap-3 pb-4 mb-4 border-b border-black/[0.06] dark:border-white/[0.08]">
                <Avatar src={partner.avatar} name={partner.fullName} seed={partner.userId} size="lg" />
                <div className="min-w-0">
                  <p className="font-display font-bold text-base truncate">{partner.fullName}</p>
                  <p className="text-xs text-neutral-500">@{partner.username} · {partner.havynId}</p>
                  {partner.bio && (
                    <p className="text-xs text-neutral-600 dark:text-neutral-300 mt-1">{partner.bio}</p>
                  )}
                </div>
              </div>

              {/* Photos | Files | Links Tabs */}
              <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#F3F4F6] dark:bg-black/60 mb-4">
                <button
                  type="button"
                  onClick={() => setGalleryTab('media')}
                  className={`h-9 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                    galleryTab === 'media'
                      ? 'bg-white dark:bg-[#27272A] text-neutral-950 dark:text-white shadow-sm'
                      : 'text-neutral-500 dark:text-[#A1A1AA]'
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Photos ({sharedMedia.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setGalleryTab('files')}
                  className={`h-9 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                    galleryTab === 'files'
                      ? 'bg-white dark:bg-[#27272A] text-neutral-950 dark:text-white shadow-sm'
                      : 'text-neutral-500 dark:text-[#A1A1AA]'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Files ({sharedFiles.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setGalleryTab('links')}
                  className={`h-9 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                    galleryTab === 'links'
                      ? 'bg-white dark:bg-[#27272A] text-neutral-950 dark:text-white shadow-sm'
                      : 'text-neutral-500 dark:text-[#A1A1AA]'
                  }`}
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>Links ({sharedLinks.length})</span>
                </button>
              </div>

              {galleryTab === 'media' ? (
                sharedMedia.length === 0 ? (
                  <p className="text-center py-8 text-sm text-neutral-400">
                    No photos or doodles shared yet.
                  </p>
                ) : (
                  <div className="grid grid-cols-3 gap-1.5">
                    {sharedMedia.map((m) => (
                      <div key={m.id} className="relative aspect-square rounded-xl overflow-hidden bg-neutral-100 dark:bg-black">
                        <button
                          type="button"
                          onClick={() => setLightboxImg(m.mediaData || null)}
                          className="w-full h-full cursor-pointer"
                        >
                          <img
                            src={m.mediaData}
                            alt={m.type}
                            className="w-full h-full object-cover"
                          />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowGallery(false);
                            setForwardingMsg(m);
                          }}
                          aria-label="Forward media"
                          className="absolute bottom-1.5 right-1.5 w-6.5 h-6.5 rounded-full bg-black/60 text-white flex items-center justify-center cursor-pointer"
                        >
                          <Forward className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )
              ) : galleryTab === 'files' ? (
                sharedFiles.length === 0 ? (
                  <p className="text-center py-8 text-sm text-neutral-400">
                    No documents or files shared yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {sharedFiles.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center gap-2.5 p-3 rounded-2xl bg-[#F7F7F9] dark:bg-black/50"
                      >
                        <a
                          href={m.fileData!.dataUrl}
                          download={m.fileData!.name}
                          className="flex-1 flex items-center gap-3 min-w-0"
                        >
                          <span className="w-9 h-9 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
                            <FileText className="w-4 h-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-neutral-950 dark:text-white truncate">
                              {m.fileData!.name}
                            </p>
                            <p className="text-[10.5px] text-neutral-400 mt-0.5 font-mono-tabular">
                              {m.fileData!.ext.toUpperCase()} · {formatFileSize(m.fileData!.size)} · {formatMessageTime(m.timestamp)}
                            </p>
                          </div>
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            setShowGallery(false);
                            setForwardingMsg(m);
                          }}
                          aria-label="Forward file"
                          className="w-7.5 h-7.5 rounded-full bg-black/[0.06] dark:bg-white/10 text-neutral-700 dark:text-white flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Forward className="w-3.5 h-3.5" />
                        </button>
                        <a
                          href={m.fileData!.dataUrl}
                          download={m.fileData!.name}
                          aria-label="Download file"
                          className="w-7.5 h-7.5 rounded-full bg-black/[0.06] dark:bg-white/10 text-neutral-700 dark:text-white flex items-center justify-center shrink-0"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    ))}
                  </div>
                )
              ) : sharedLinks.length === 0 ? (
                <p className="text-center py-8 text-sm text-neutral-400">
                  No links shared in this conversation yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {sharedLinks.map((lnk) => (
                    <div
                      key={lnk.id}
                      className="flex items-center gap-2 p-3 rounded-2xl bg-[#F7F7F9] dark:bg-black/50"
                    >
                      <a
                        href={lnk.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 flex items-center gap-3 min-w-0"
                      >
                        <span className="w-9 h-9 rounded-xl bg-[#007AFF]/12 text-[#007AFF] flex items-center justify-center shrink-0">
                          <Link2 className="w-4 h-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-neutral-950 dark:text-white truncate">
                            {lnk.host}
                          </p>
                          <p className="text-[11px] text-[#007AFF] truncate">{lnk.url}</p>
                          <p className="text-[10px] text-neutral-400 mt-0.5 font-mono-tabular">
                            {lnk.senderName} · {formatMessageTime(lnk.timestamp)}
                          </p>
                        </div>
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setShowGallery(false);
                          setForwardingMsg(lnk.sourceMsg);
                        }}
                        aria-label="Forward link"
                        className="w-7.5 h-7.5 rounded-full bg-black/[0.06] dark:bg-white/10 text-neutral-700 dark:text-white flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <Forward className="w-3.5 h-3.5" />
                      </button>
                      <a
                        href={lnk.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Open link"
                        className="w-7.5 h-7.5 rounded-full bg-black/[0.06] dark:bg-white/10 text-neutral-500 flex items-center justify-center shrink-0"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Full-Screen Photo Lightbox with Download Button */}
      <AnimatePresence>
        {lightboxImg && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxImg(null)}
            className="fixed inset-0 z-[70] bg-black/95 flex items-center justify-center p-4"
          >
            <div className="absolute top-5 right-5 flex items-center gap-2.5 z-10">
              <a
                href={lightboxImg}
                download={`havyn-photo-${Date.now()}.jpg`}
                onClick={(e) => e.stopPropagation()}
                aria-label="Download photo"
                className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <Download className="w-5 h-5" />
              </a>
              <button
                type="button"
                onClick={() => setLightboxImg(null)}
                aria-label="Close photo"
                className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <img
              src={lightboxImg}
              alt="Expanded view"
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-full rounded-2xl object-contain"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* View Once Photo Viewer (locks permanently on close) */}
      <AnimatePresence>
        {viewOnceViewingMsg && viewOnceViewingMsg.mediaData && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setViewOnceViewingMsg(null)}
            className="fixed inset-0 z-[80] bg-black flex flex-col items-center justify-center p-4 select-none"
          >
            <div className="absolute top-safe left-4 right-4 flex items-center justify-between pt-3">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/15 backdrop-blur-md text-white text-xs font-semibold">
                <span className="w-4 h-4 rounded-full border border-dashed border-white flex items-center justify-center text-[9.5px] font-mono-tabular">
                  1
                </span>
                <span>View Once · Closes permanently</span>
              </div>
              <button
                type="button"
                onClick={() => setViewOnceViewingMsg(null)}
                className="w-9 h-9 rounded-full bg-white/15 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <img
              src={viewOnceViewingMsg.mediaData}
              alt="View once photo"
              draggable={false}
              className="max-w-full max-h-[82vh] rounded-2xl object-contain"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Photo Preview Sheet with View Once (1) Toggle Pill */}
      <AnimatePresence>
        {pendingPhoto && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPendingPhoto(null)}
            className="fixed inset-0 z-[78] bg-black/85 backdrop-blur-md flex flex-col items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-3xl bg-[#18181B] border border-white/10 overflow-hidden shadow-2xl"
            >
              <div className="relative bg-black flex items-center justify-center max-h-[55vh] overflow-hidden">
                <img
                  src={pendingPhoto.dataUrl}
                  alt="Preview"
                  className="w-full max-h-[55vh] object-contain"
                />
                <button
                  type="button"
                  onClick={() => setPendingPhoto(null)}
                  className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setPendingPhoto((p) => (p ? { ...p, viewOnce: !p.viewOnce } : null))
                    }
                    className={`h-9 px-3.5 rounded-full text-xs font-semibold flex items-center gap-2 border transition-all cursor-pointer ${
                      pendingPhoto.viewOnce
                        ? 'bg-[#007AFF] border-[#007AFF] text-white shadow-sm'
                        : 'bg-white/10 border-white/15 text-neutral-200 hover:bg-white/15'
                    }`}
                  >
                    <span className="w-4.5 h-4.5 rounded-full border border-dashed border-current flex items-center justify-center text-[10px] font-mono-tabular">
                      1
                    </span>
                    <span>View Once (1)</span>
                  </button>
                  <span className="text-[11px] font-mono-tabular text-neutral-400">
                    {Math.max(1, Math.round(pendingPhoto.sizeBytes / 1024))}KB
                  </span>
                </div>

                {!pendingPhoto.viewOnce && (
                  <input
                    type="text"
                    value={pendingPhoto.caption}
                    onChange={(e) =>
                      setPendingPhoto((p) => (p ? { ...p, caption: e.target.value } : null))
                    }
                    placeholder="Add a caption..."
                    className="w-full h-10 px-3.5 rounded-full bg-white/10 text-sm text-white placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/50"
                  />
                )}

                <button
                  type="button"
                  onClick={handleSendPendingPhoto}
                  className="w-full h-11 rounded-full bg-gradient-to-r from-[#007AFF] to-[#4F46E5] text-white font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-transform cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>{pendingPhoto.viewOnce ? 'Send View Once' : 'Send Photo'}</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Nickname & Custom Double-Tap Emoji Modal */}
      <AnimatePresence>
        {showCustomize && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowCustomize(false)}
            className="fixed inset-0 z-[76] bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-t-3xl sm:rounded-3xl liquid-glass-sheet sm:border sm:border-white/40 dark:sm:border-white/10 p-6 pb-8 space-y-5"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-neutral-950 dark:text-white">
                  Chat Customization
                </h3>
                <button
                  type="button"
                  onClick={() => setShowCustomize(false)}
                  className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-white/10 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-500 dark:text-[#A1A1AA] mb-1.5">
                  Nickname for <AppleEmojiText text={partner.fullName} emojiSize="1.05em" />
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={nicknameDraft}
                    onChange={(e) => setNicknameDraft(e.target.value.slice(0, 32))}
                    placeholder={partner.fullName}
                    className="flex-1 h-11 px-4 rounded-2xl bg-[#F3F4F6] dark:bg-black/60 border border-transparent dark:border-white/10 text-sm text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]/50"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      onUpdatePrefs({ nickname: nicknameDraft.trim() });
                      showToast(nicknameDraft.trim() ? 'Nickname updated' : 'Nickname cleared');
                      setShowCustomize(false);
                    }}
                    className="h-11 px-4 rounded-2xl bg-[#007AFF] text-white text-sm font-semibold cursor-pointer"
                  >
                    Save
                  </button>
                </div>
                {nicknameDraft.trim() && (
                  <p className="mt-1.5 text-xs text-neutral-500 dark:text-[#A1A1AA] flex items-center gap-1">
                    <span>Preview:</span>
                    <span className="font-semibold text-neutral-900 dark:text-white">
                      <AppleEmojiText text={nicknameDraft.trim()} emojiSize="1.15em" />
                    </span>
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center gap-1.5 mb-2.5">
                  <Heart className="w-3.5 h-3.5 text-pink-500" />
                  <p className="text-xs font-semibold text-neutral-500 dark:text-[#A1A1AA]">
                    Double-Tap Quick Reaction
                  </p>
                </div>
                <div className="grid grid-cols-6 gap-2">
                  {DOUBLE_TAP_EMOJIS.map((emoji) => {
                    const selected = doubleTapEmoji === emoji;
                    return (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => {
                          onUpdatePrefs({ doubleTapEmoji: emoji });
                          showToast(`Double-tap set to ${emoji}`);
                        }}
                        className={`h-11 rounded-2xl flex items-center justify-center transition-all cursor-pointer ${
                          selected
                            ? 'bg-[#007AFF]/15 ring-2 ring-[#007AFF] scale-105'
                            : 'bg-[#F3F4F6] dark:bg-white/10 hover:scale-105'
                        }`}
                      >
                        <AppleEmojiGlyph emoji={emoji} size={24} />
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* In-Chat Poll Creator Modal */}
      <AnimatePresence>
        {showPollCreator && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowPollCreator(false)}
            className="fixed inset-0 z-[76] bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-t-3xl sm:rounded-3xl liquid-glass-sheet sm:border sm:border-white/40 dark:sm:border-white/10 p-6 pb-8 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-neutral-950 dark:text-white flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-amber-500" />
                  <span>Create Poll</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowPollCreator(false)}
                  className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-white/10 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-500 dark:text-[#A1A1AA] mb-1.5">
                  Question
                </label>
                <input
                  type="text"
                  autoFocus
                  value={pollQuestion}
                  onChange={(e) => setPollQuestion(e.target.value.slice(0, 120))}
                  placeholder="Ask a question..."
                  className="w-full h-11 px-4 rounded-2xl bg-[#F3F4F6] dark:bg-black/60 border border-transparent dark:border-white/10 text-sm text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]/50"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-neutral-500 dark:text-[#A1A1AA]">
                  Options
                </label>
                {pollOptions.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={opt}
                      onChange={(e) => {
                        const next = [...pollOptions];
                        next[idx] = e.target.value.slice(0, 60);
                        setPollOptions(next);
                      }}
                      placeholder={`Option ${idx + 1}`}
                      className="flex-1 h-10 px-3.5 rounded-xl bg-[#F3F4F6] dark:bg-black/60 border border-transparent dark:border-white/10 text-sm text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]/50"
                    />
                    {pollOptions.length > 2 && (
                      <button
                        type="button"
                        onClick={() => setPollOptions(pollOptions.filter((_, i) => i !== idx))}
                        className="w-8 h-8 rounded-full text-neutral-400 hover:bg-neutral-100 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
                {pollOptions.length < 4 && (
                  <button
                    type="button"
                    onClick={() => setPollOptions([...pollOptions, ''])}
                    className="text-xs font-semibold text-[#007AFF] flex items-center gap-1 pt-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add option</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={handleCreatePoll}
                className="w-full h-11 rounded-full bg-[#007AFF] hover:bg-[#0066D6] text-white font-semibold text-sm active:scale-[0.98] transition-all cursor-pointer"
              >
                Send Poll
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Live Shared Music Search Sheet ("Listen Together" with Favorites, Recent & Queue) */}
      <AnimatePresence>
        {showLiveMusicSheet && (
          <LiveMusicSheet
            queue={liveMusic?.queue || []}
            onSelectTrack={handleSelectLiveTrack}
            onAddToQueue={handleAddToLiveQueue}
            onRemoveFromQueue={handleRemoveFromLiveQueue}
            onClose={() => setShowLiveMusicSheet(false)}
          />
        )}
      </AnimatePresence>

      {/* Live Sketch Real-Time Co-Drawing Modal */}
      <AnimatePresence>
        {showLiveSketch && (
          <LiveSketchModal
            roomId={roomId}
            currentUserId={currentUser.userId}
            currentUserName={currentUser.fullName}
            partnerName={partnerDisplayName}
            isDemoRoom={Boolean(partner.isLocalDemo)}
            initialCanvas={initialLiveCanvas}
            onSendSnapshot={(doodleData) => {
              onSendMessage({
                type: 'doodle',
                text: '',
                doodleData: { ...doodleData, scrollY: scrollRef.current?.scrollTop || 0 },
                replyTo,
                vanish: isVanish,
                expiresAt: isVanish ? Date.now() + 30_000 : undefined,
              });
              setReplyTo(null);
            }}
            onClose={() => setShowLiveSketch(false)}
          />
        )}
      </AnimatePresence>

      {/* Secret Lock Message Composer Modal */}
      <AnimatePresence>
        {showSecretComposer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowSecretComposer(false)}
            className="fixed inset-0 z-[78] bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-t-3xl sm:rounded-3xl liquid-glass-sheet sm:border sm:border-white/40 dark:sm:border-white/10 p-6 pb-8 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-neutral-950 dark:text-white flex items-center gap-2">
                  <Lock className="w-4.5 h-4.5 text-indigo-500" />
                  <span>Secret Lock</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowSecretComposer(false)}
                  className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-white/10 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-500 dark:text-[#A1A1AA] mb-1">
                    Lock Question / Hint
                  </label>
                  <input
                    type="text"
                    autoFocus
                    value={secretQuestion}
                    onChange={(e) => setSecretQuestion(e.target.value.slice(0, 90))}
                    placeholder="e.g., Where did we first meet?"
                    className="w-full h-11 px-4 rounded-2xl bg-[#F1F2F6] dark:bg-black/60 border border-transparent dark:border-white/10 text-sm text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-500 dark:text-[#A1A1AA] mb-1">
                    Unlock Answer (case-insensitive)
                  </label>
                  <input
                    type="text"
                    value={secretAnswer}
                    onChange={(e) => setSecretAnswer(e.target.value.slice(0, 50))}
                    placeholder="Secret answer..."
                    className="w-full h-11 px-4 rounded-2xl bg-[#F1F2F6] dark:bg-black/60 border border-transparent dark:border-white/10 text-sm text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-500 dark:text-[#A1A1AA] mb-1">
                    Hidden Message
                  </label>
                  <textarea
                    rows={3}
                    value={secretText}
                    onChange={(e) => setSecretText(e.target.value.slice(0, 400))}
                    placeholder="Write your locked message..."
                    className="w-full p-3.5 rounded-2xl bg-[#F1F2F6] dark:bg-black/60 border border-transparent dark:border-white/10 text-sm text-neutral-950 dark:text-white resize-none focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/50"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={handleSendSecretLock}
                className="w-full h-11 rounded-full bg-gradient-to-r from-[#3B82F6] to-[#7C3AED] text-white font-semibold text-sm active:scale-[0.98] transition-all cursor-pointer"
              >
                Send Locked Capsule
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Secret Lock Unlock Modal */}
      <AnimatePresence>
        {secretUnlockMsg && secretUnlockMsg.secretLock && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSecretUnlockMsg(null)}
            className="fixed inset-0 z-[79] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center"
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0, y: 16 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0, y: 16 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-t-3xl sm:rounded-3xl liquid-glass-sheet sm:border sm:border-white/40 dark:sm:border-white/10 p-6 pb-8 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {unlockedText ? (
                    <Unlock className="w-5 h-5 text-emerald-500" />
                  ) : (
                    <Lock className="w-5 h-5 text-indigo-500" />
                  )}
                  <h3 className="font-display text-lg font-bold text-neutral-950 dark:text-white">
                    {unlockedText ? 'Secret Unlocked' : 'Unlock Secret'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSecretUnlockMsg(null)}
                  className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-white/10 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#F1F2F6] dark:bg-black/50">
                <p className="text-[11px] font-semibold text-neutral-500 dark:text-[#A1A1AA] uppercase tracking-wider">
                  Hint
                </p>
                <p className="mt-1 text-sm font-semibold text-neutral-950 dark:text-white">
                  {secretUnlockMsg.secretLock.question}
                </p>
              </div>

              {unlockedText ? (
                <div className="p-4 rounded-2xl bg-gradient-to-br from-[#3B82F6]/10 to-[#7C3AED]/10 border border-[#3B82F6]/25">
                  <p className="text-[15px] font-medium text-neutral-950 dark:text-white whitespace-pre-wrap leading-relaxed">
                    <AppleEmojiText text={unlockedText} emojiSize="1.15em" />
                  </p>
                </div>
              ) : (
                <>
                  <input
                    type="text"
                    autoFocus
                    value={unlockInput}
                    onChange={(e) => {
                      setUnlockInput(e.target.value);
                      setUnlockError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleTryUnlockSecret();
                    }}
                    placeholder="Type the answer to unlock..."
                    className="w-full h-11 px-4 rounded-2xl bg-[#F1F2F6] dark:bg-black/60 border border-transparent dark:border-white/10 text-sm text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/50"
                  />
                  {unlockError && <p className="text-xs text-red-500 font-medium">{unlockError}</p>}
                  <button
                    type="button"
                    onClick={handleTryUnlockSecret}
                    className="w-full h-11 rounded-full bg-gradient-to-r from-[#3B82F6] to-[#7C3AED] text-white font-semibold text-sm active:scale-[0.98] transition-all cursor-pointer"
                  >
                    Unlock Message
                  </button>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Forward Message Friend-Picker Bottom Sheet */}
      <AnimatePresence>
        {forwardingMsg && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setForwardingMsg(null)}
            className="fixed inset-0 z-[78] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center"
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 32, stiffness: 360 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md h-[65vh] rounded-t-3xl sm:rounded-3xl liquid-glass-sheet sm:border sm:border-white/40 dark:sm:border-white/10 flex flex-col overflow-hidden"
            >
              <div className="px-4 pt-3 pb-3 border-b-[0.5px] border-black/[0.06] dark:border-white/10 shrink-0">
                <div className="w-10 h-1 rounded-full bg-neutral-300 dark:bg-white/25 mx-auto mb-3 sm:hidden" />
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="font-display text-[16px] font-bold text-neutral-950 dark:text-white flex items-center gap-2">
                    <Forward className="w-4 h-4 text-[#007AFF]" />
                    <span>Forward message</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setForwardingMsg(null)}
                    className="w-8 h-8 rounded-full bg-[#F3F4F6] dark:bg-white/10 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="px-3 py-2 rounded-xl bg-[#F3F4F6] dark:bg-black/50 text-xs text-neutral-600 dark:text-[#A1A1AA] truncate mb-2.5">
                  <AppleEmojiText text={formatMessagePreview(forwardingMsg)} emojiSize="1.05em" />
                </div>
                <input
                  type="text"
                  value={forwardSearch}
                  onChange={(e) => setForwardSearch(e.target.value)}
                  placeholder="Search @username or name..."
                  className="w-full h-9 px-3.5 rounded-full bg-[#F3F4F6] dark:bg-black/60 text-sm text-neutral-950 dark:text-white placeholder:text-neutral-500 focus:outline-none"
                />
              </div>

              <div className="flex-1 overflow-y-auto px-3 py-2 no-scrollbar pb-safe space-y-1">
                {allUsers
                  .filter((u) => {
                    if (u.userId === currentUser.userId) return false;
                    const q = forwardSearch.trim().toLowerCase().replace(/^@/, '');
                    if (!q) return true;
                    return (
                      u.fullName.toLowerCase().includes(q) ||
                      u.username.toLowerCase().includes(q)
                    );
                  })
                  .map((target) => (
                    <div
                      key={target.userId}
                      className="flex items-center justify-between gap-3 p-2.5 rounded-2xl hover:bg-[#F3F4F6] dark:hover:bg-white/10 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar
                          src={target.avatar}
                          name={target.fullName}
                          seed={target.userId}
                          size="md"
                        />
                        <div className="min-w-0">
                          <p className="text-[14px] font-semibold text-neutral-950 dark:text-white truncate">
                            {target.fullName}
                          </p>
                          <p className="text-xs text-neutral-500 dark:text-[#A1A1AA] truncate">
                            @{target.username}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onForwardMessage(target, forwardingMsg);
                          setForwardingMsg(null);
                          showToast(`Forwarded to ${target.fullName.split(' ')[0]}`);
                        }}
                        className="h-8 px-3.5 rounded-full bg-[#007AFF] text-white text-xs font-semibold shrink-0 hover:bg-[#0066D6] cursor-pointer"
                      >
                        Send
                      </button>
                    </div>
                  ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* GPU-accelerated Send Effects Particle Burst Overlay */}
      <SendEffectsOverlay effect={activeEffect} onDone={() => setActiveEffect(null)} />
    </div>
  );
}
