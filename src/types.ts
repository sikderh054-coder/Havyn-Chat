export type ChatThemeId =
  | 'pink-love'
  | 'sky-garden'
  | 'pixel-dreamscape'
  | 'cyber-neon'
  | 'astrology-zodiac'
  | 'lofi-study'
  | 'cherry-blossom'
  | 'ocean-underwater'
  | 'sunset-horizon'
  | 'interstellar-galaxy'
  | 'pride-rainbow'
  | 'basketball-court'
  | 'cats-cozy'
  | 'dogs-cozy'
  | 'strawberry-matcha'
  | 'lavender-mist'
  | 'forest-emerald'
  | 'golden-hour'
  | 'aurora-borealis'
  | 'heartbreak-midnight'
  | 'cottagecore'
  | 'obsidian-minimal'
  | 'cotton-candy'
  | 'apple-classic';

export type ChatFontId = 'default' | 'modern' | 'serif' | 'rounded' | 'mono';

export interface ChatFontMeta {
  id: ChatFontId;
  name: string;
  sample: string;
  cssFamily: string;
  previewClass: string;
}

export const CHAT_FONTS: ChatFontMeta[] = [
  {
    id: 'default',
    name: 'Default',
    sample: 'Clean & balanced',
    cssFamily: '"DM Sans", -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif',
    previewClass: 'tracking-normal',
  },
  {
    id: 'modern',
    name: 'Modern',
    sample: 'Crisp geometric sans',
    cssFamily: '"Urbanist", "Plus Jakarta Sans", -apple-system, sans-serif',
    previewClass: 'tracking-[-0.01em] font-medium',
  },
  {
    id: 'serif',
    name: 'Classic Serif',
    sample: 'Editorial elegance',
    cssFamily: '"Playfair Display", Georgia, serif',
    previewClass: 'tracking-[0.005em]',
  },
  {
    id: 'rounded',
    name: 'Rounded',
    sample: 'Soft & playful',
    cssFamily: '"Nunito", -apple-system, sans-serif',
    previewClass: 'tracking-normal font-medium',
  },
  {
    id: 'mono',
    name: 'Mono',
    sample: 'Minimal typewriter',
    cssFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
    previewClass: 'text-[13.5px] tracking-[-0.02em]',
  },
];

export type AccentPresetId = 'emerald' | 'indigo' | 'rose';

export interface AccentPresetMeta {
  id: AccentPresetId;
  name: string;
  subtitle: string;
  swatch: string;
  lightGrad: string;
  darkGrad: string;
}

export const ACCENT_PRESETS: AccentPresetMeta[] = [
  {
    id: 'emerald',
    name: 'Havyn Emerald',
    subtitle: 'Sapphire & deep teal signature',
    swatch: 'linear-gradient(135deg, #1E293B 0%, #0F766E 100%)',
    lightGrad: 'linear-gradient(135deg, #1E293B 0%, #0F766E 100%)',
    darkGrad: 'linear-gradient(135deg, #312E81 0%, #0D9488 100%)',
  },
  {
    id: 'indigo',
    name: 'Royal Indigo',
    subtitle: 'Deep cobalt & luminous indigo',
    swatch: 'linear-gradient(135deg, #1E3A8A 0%, #4F46E5 100%)',
    lightGrad: 'linear-gradient(135deg, #1E3A8A 0%, #4F46E5 100%)',
    darkGrad: 'linear-gradient(135deg, #312E81 0%, #6366F1 100%)',
  },
  {
    id: 'rose',
    name: 'Sunset Rose',
    subtitle: 'Velvet plum & crimson rose',
    swatch: 'linear-gradient(135deg, #881337 0%, #E11D48 100%)',
    lightGrad: 'linear-gradient(135deg, #881337 0%, #E11D48 100%)',
    darkGrad: 'linear-gradient(135deg, #4C1D95 0%, #E11D48 100%)',
  },
];

export type NoteAuraId = 'ocean' | 'emerald' | 'rose' | 'violet' | 'classic';
export type NoteTextStyleId = 'pearl' | 'rose' | 'obsidian' | 'serif' | 'mono';

export interface NoteAuraMeta {
  id: NoteAuraId;
  name: string;
  swatch: string;
  glowColor: string;
  glowSecondary: string;
  ringColor: string;
}

export const NOTE_AURAS: NoteAuraMeta[] = [
  {
    id: 'ocean',
    name: 'Ocean Blue',
    swatch: 'linear-gradient(135deg, #0EA5E9 0%, #2563EB 100%)',
    glowColor: 'rgba(14, 165, 233, 0.36)',
    glowSecondary: 'rgba(37, 99, 235, 0.22)',
    ringColor: 'ring-sky-400/70',
  },
  {
    id: 'emerald',
    name: 'Emerald Teal',
    swatch: 'linear-gradient(135deg, #10B981 0%, #0D9488 100%)',
    glowColor: 'rgba(16, 185, 129, 0.34)',
    glowSecondary: 'rgba(13, 148, 136, 0.22)',
    ringColor: 'ring-emerald-400/70',
  },
  {
    id: 'rose',
    name: 'Sunset Rose',
    swatch: 'linear-gradient(135deg, #FB7185 0%, #E11D48 100%)',
    glowColor: 'rgba(251, 113, 133, 0.36)',
    glowSecondary: 'rgba(225, 29, 72, 0.22)',
    ringColor: 'ring-rose-400/70',
  },
  {
    id: 'violet',
    name: 'Royal Violet',
    swatch: 'linear-gradient(135deg, #8B5CF6 0%, #6366F1 100%)',
    glowColor: 'rgba(139, 92, 246, 0.36)',
    glowSecondary: 'rgba(99, 102, 241, 0.22)',
    ringColor: 'ring-violet-400/70',
  },
  {
    id: 'classic',
    name: 'Classic Dark',
    swatch: 'linear-gradient(135deg, #334155 0%, #0F172A 100%)',
    glowColor: 'rgba(148, 163, 184, 0.22)',
    glowSecondary: 'rgba(15, 23, 42, 0.35)',
    ringColor: 'ring-slate-400/60',
  },
];

export interface NoteMusicTrack {
  id: string;
  title: string;
  artist: string;
  artwork: string;
  previewUrl?: string;
  audioUrl?: string;
  duration?: number;
  startTime?: number;
  endTime?: number;
  clipStart?: number;
  clipDuration?: number;
  isFullTrack?: boolean;
  source?: 'audius' | 'piped' | 'invidious' | 'jiosaavn' | 'itunes';
}

export type SendEffectType = 'love' | 'gift' | 'fire' | 'celebration';

export interface LiveMusicState {
  trackTitle: string;
  artist: string;
  coverArt: string;
  audioUrl: string;
  duration?: number;
  isFullTrack?: boolean;
  isPlaying: boolean;
  startedAt: number;
  pausedAtPosition?: number;
  updatedAt: number;
  startedBy: string;
  startedByName?: string;
  queue?: NoteMusicTrack[];
}

export interface NoteSeenEntry {
  userId: string;
  fullName: string;
  username: string;
  avatar?: string;
  seenAt: number;
}

export interface ChatUser {
  userId: string;
  havynId: string;
  deviceId: string;
  fullName: string;
  username: string;
  pinHash: string;
  bio: string;
  avatar: string; // data URL compressed <60KB or empty
  quickNote: string;
  quickNoteUpdatedAt?: number;
  noteMusic?: NoteMusicTrack | null;
  noteLocation?: string;
  noteAura?: NoteAuraId;
  noteTextStyle?: NoteTextStyleId;
  noteStickers?: string[];
  notePhoto?: string;
  noteGif?: string;
  noteSeenBy?: Record<string, NoteSeenEntry>;
  showActiveStatus: boolean;
  isOnline: boolean;
  lastSeen: number;
  createdAt: number;
  friends?: Record<string, boolean>;
  blocked?: Record<string, boolean>;
  isOfficial?: boolean;
  isLocalDemo?: boolean;
  isGroup?: boolean;
  memberIds?: string[];
  createdBy?: string;
}

export interface ChatGroup {
  groupId: string;
  name: string;
  avatar?: string;
  memberIds: string[];
  createdBy: string;
  createdAt: number;
}

export interface FileAttachmentPayload {
  name: string;
  size: number;
  mimeType: string;
  ext: string;
  dataUrl: string;
}

export interface FriendRequest {
  fromUserId: string;
  targetUserId: string;
  fromName: string;
  fromUsername: string;
  fromAvatar: string;
  status: 'pending' | 'accepted' | 'declined';
  timestamp: number;
}

export type MessageType =
  | 'text'
  | 'image'
  | 'audio'
  | 'doodle'
  | 'location'
  | 'ai'
  | 'gif'
  | 'sticker'
  | 'call'
  | 'note_mention'
  | 'poll'
  | 'secret'
  | 'file';

export interface SecretLockPayload {
  question: string;
  answerHash: string;
  cipher: string;
}

export interface PollOption {
  id: string;
  text: string;
  votes?: Record<string, boolean>; // userId -> true
}

export interface PollPayload {
  question: string;
  options: PollOption[];
}

export interface NoteMentionPayload {
  noteText: string;
  musicTitle?: string;
  musicArtist?: string;
  location?: string;
}

export interface CallLogPayload {
  event: 'started' | 'ended' | 'declined' | 'missed';
  duration?: number; // seconds
  callId?: string;
}

export interface ReplyReference {
  messageId: string;
  senderId: string;
  senderName: string;
  preview: string;
  type: MessageType;
}

export interface LocationPayload {
  lat: number;
  lng: number;
  label: string;
}

export type DoodleTool = 'pen' | 'arrow' | 'marker' | 'neon' | 'eraser';

export interface DoodlePoint {
  x: number;
  y: number;
}

export interface DoodleStroke {
  points: DoodlePoint[];
  color: string;
  width: number;
  glow?: boolean;
  isArrow?: boolean;
  tool?: DoodleTool;
}

export interface DoodleLayerPayload {
  strokes: DoodleStroke[];
  scrollY: number;
  width: number;
  height: number;
}

export interface LiveCanvasState {
  strokes: DoodleStroke[];
  updatedAt: number;
  updatedBy: string;
  updatedByName?: string;
}

export interface RoomSharedSettings {
  theme?: ChatThemeId;
  font?: ChatFontId;
  wallpaperUrl?: string;
  wallpaperBlur?: number;
  wallpaperDim?: number;
  vanishMode?: boolean;
  aiMoodAura?: boolean;
  pinnedMessageId?: string | null;
  updatedAt?: number;
  updatedBy?: string;
}

export interface ChatMessage {
  id: string;
  roomId: string;
  senderId: string;
  senderName: string;
  type: MessageType;
  text: string;
  mediaData?: string; // base64 image, compressed audio, GIF or sticker URL
  doodleData?: DoodleLayerPayload; // transparent vector strokes anchored to scrollY
  audioDuration?: number; // seconds
  location?: LocationPayload;
  callLog?: CallLogPayload;
  noteMention?: NoteMentionPayload;
  poll?: PollPayload;
  secretLock?: SecretLockPayload;
  fileData?: FileAttachmentPayload;
  viewOnce?: boolean;
  viewOnceOpened?: boolean;
  openedBy?: Record<string, number>;
  effect?: SendEffectType;
  giftOpened?: boolean;
  replyTo?: ReplyReference | null;
  reactions?: Record<string, string>; // userId -> emoji
  timestamp: number;
  editedAt?: number;
  unsent?: boolean;
  vanish?: boolean;
  expiresAt?: number;
  status?: 'sending' | 'sent' | 'seen' | 'failed';
  seenBy?: Record<string, number>;
}

export interface TypingState {
  userId: string;
  isTyping: boolean;
  timestamp: number;
}

export interface CallSignalCandidate {
  candidate: string;
  sdpMid?: string | null;
  sdpMLineIndex?: number | null;
  timestamp: number;
}

export interface CallSession {
  roomId: string;
  callId: string;
  callerId: string;
  callerName: string;
  callerAvatar: string;
  calleeId: string;
  calleeName: string;
  calleeAvatar: string;
  status: 'ringing' | 'accepted' | 'declined' | 'ended';
  offer?: { type: string; sdp: string };
  answer?: { type: string; sdp: string };
  callerCandidates?: Record<string, CallSignalCandidate>;
  calleeCandidates?: Record<string, CallSignalCandidate>;
  startedAt: number;
  answeredAt?: number;
  endedAt?: number;
}

export interface ControlPopup {
  id?: string;
  title?: string;
  message?: string;
  targetUserId?: string;
  targetDeviceId?: string;
  ctaText?: string;
  ctaUrl?: string;
  enabled?: boolean;
}

export interface AppUpdateInfo {
  latestVersion?: string;
  downloadUrl?: string;
  releaseNotes?: string;
  forceUpdate?: boolean;
}

export type NoticeBannerPayload =
  | string
  | {
      enabled?: boolean;
      text?: string;
      message?: string;
    };

export interface HavynControls {
  appEnabled?: boolean;
  maintenanceMode?: boolean;
  maintenanceMessage?: string;
  noticeBanner?: NoticeBannerPayload | null;
  banReason?: string;
  bans?: Record<string, unknown> | string[];
  bannedUsers?: string[];
  bannedDevices?: string[];
  popups?: Record<string, ControlPopup> | ControlPopup[];
  popup?: ControlPopup;
  appUpdate?: AppUpdateInfo;
}

export interface ChatMetaPreferences {
  pinned: boolean;
  muted: boolean;
  archived?: boolean;
  restricted?: boolean;
  manualUnread?: boolean;
  nickname?: string;
  doubleTapEmoji?: string;
  theme: ChatThemeId;
  font?: ChatFontId;
  blocked: boolean;
  vanishMode: boolean;
  aiMoodAura?: boolean;
  pinnedMessageId?: string | null;
  lastReadAt: number;
  wallpaperUrl?: string;
  wallpaperBlur?: number; // 0-20px
  wallpaperDim?: number; // 0-80%
}

export type ActiveTab = 'chats' | 'discover' | 'requests' | 'menu' | 'profile';

export interface ThemeMeta {
  id: ChatThemeId;
  name: string;
  subtitle: string;
  swatch: string;
  isDark: boolean;
  canvasClass: string;
  myBubbleClass: string;
  theirBubbleClass: string;
  accentText: string;
  previewSentBg: string;
  previewRecvBg: string;
  previewSentText?: string;
  previewRecvText?: string;
}

export const CHAT_THEMES: ThemeMeta[] = [
  {
    id: 'pink-love',
    name: 'Love',
    subtitle: 'Crimson-magenta with 3D hearts & sparkles',
    swatch: 'linear-gradient(135deg, #E11D84 0%, #9E0B4A 55%, #590528 100%)',
    isDark: true,
    canvasClass: 'bg-gradient-to-b from-[#9E0B4A] via-[#7A0738] to-[#590528] text-white',
    myBubbleClass: 'bg-[#E11D84] text-white shadow-[0_6px_22px_rgba(225,29,132,0.42)]',
    theirBubbleClass: 'bg-[rgba(38,6,22,0.72)] text-white border border-white/12 backdrop-blur-md',
    accentText: 'text-[#FF6BB5]',
    previewSentBg: '#E11D84',
    previewRecvBg: 'rgba(38,6,22,0.72)',
  },
  {
    id: 'sky-garden',
    name: 'Sky Garden',
    subtitle: 'Starry twilight & floating grassy islands',
    swatch: 'linear-gradient(135deg, #F59E0B 0%, #1E293B 55%, #0F172A 100%)',
    isDark: true,
    canvasClass: 'bg-gradient-to-b from-[#0F172A] via-[#1B2A4A] to-[#1E293B] text-white',
    myBubbleClass: 'bg-gradient-to-br from-[#F59E0B] to-[#D97706] text-white shadow-[0_6px_20px_rgba(245,158,11,0.34)]',
    theirBubbleClass: 'bg-[#1E293B]/85 text-slate-50 border border-amber-200/15 backdrop-blur-md',
    accentText: 'text-amber-300',
    previewSentBg: 'linear-gradient(135deg,#F59E0B,#D97706)',
    previewRecvBg: 'rgba(30,41,59,0.88)',
  },
  {
    id: 'pixel-dreamscape',
    name: 'Pixel Dreamscape',
    subtitle: 'Cosmic purple & teal moonlit portal',
    swatch: 'linear-gradient(135deg, #A855F7 0%, #0EA5E9 55%, #1E103A 100%)',
    isDark: true,
    canvasClass: 'bg-gradient-to-b from-[#170B33] via-[#1B1742] to-[#0B2235] text-white',
    myBubbleClass: 'bg-gradient-to-br from-[#A855F7] to-[#7C3AED] text-white shadow-[0_6px_20px_rgba(168,85,247,0.4)]',
    theirBubbleClass: 'bg-[#1E163D]/85 text-violet-50 border border-cyan-400/20 backdrop-blur-md',
    accentText: 'text-violet-300',
    previewSentBg: 'linear-gradient(135deg,#A855F7,#7C3AED)',
    previewRecvBg: 'rgba(30,22,61,0.85)',
  },
  {
    id: 'cyber-neon',
    name: 'Cyber Neon',
    subtitle: 'Electric cyan & midnight indigo grid',
    swatch: 'linear-gradient(135deg, #00E5FF 0%, #7C4DFF 100%)',
    isDark: true,
    canvasClass: 'bg-gradient-to-b from-[#040712] via-[#090822] to-[#02121D] text-white',
    myBubbleClass: 'bg-gradient-to-br from-[#00C6FF] to-[#6E48FF] text-white shadow-[0_6px_20px_rgba(0,198,255,0.34)]',
    theirBubbleClass: 'bg-[#0F172A]/88 text-cyan-50 border border-cyan-400/25 backdrop-blur-md',
    accentText: 'text-[#00E5FF]',
    previewSentBg: 'linear-gradient(135deg,#00C6FF,#6E48FF)',
    previewRecvBg: 'rgba(15,23,42,0.88)',
  },
  {
    id: 'astrology-zodiac',
    name: 'Astrology',
    subtitle: 'Golden constellations & crescent moon',
    swatch: 'linear-gradient(135deg, #7C3AED 0%, #1E1B4B 55%, #0A0D24 100%)',
    isDark: true,
    canvasClass: 'bg-gradient-to-b from-[#090C21] via-[#13133A] to-[#1D1645] text-white',
    myBubbleClass: 'bg-gradient-to-br from-[#7C3AED] to-[#5B21B6] text-white shadow-[0_6px_20px_rgba(124,58,237,0.38)]',
    theirBubbleClass: 'bg-[#17193B]/88 text-indigo-50 border border-amber-300/20 backdrop-blur-md',
    accentText: 'text-amber-300',
    previewSentBg: 'linear-gradient(135deg,#7C3AED,#5B21B6)',
    previewRecvBg: 'rgba(23,25,59,0.88)',
  },
  {
    id: 'lofi-study',
    name: 'Lofi Study',
    subtitle: 'Cozy twilight purple-blue window glow',
    swatch: 'linear-gradient(135deg, #818CF8 0%, #312E81 55%, #1E1B4B 100%)',
    isDark: true,
    canvasClass: 'bg-gradient-to-b from-[#1E1B4B] via-[#2B265F] to-[#1F294E] text-white',
    myBubbleClass: 'bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] text-white shadow-[0_6px_20px_rgba(99,102,241,0.34)]',
    theirBubbleClass: 'bg-[#1E1C3F]/82 text-indigo-50 border border-indigo-200/15 backdrop-blur-md',
    accentText: 'text-indigo-300',
    previewSentBg: 'linear-gradient(135deg,#6366F1,#8B5CF6)',
    previewRecvBg: 'rgba(30,28,63,0.82)',
  },
  {
    id: 'cherry-blossom',
    name: 'Cherry Blossom',
    subtitle: 'Soft pastel pink sky & drifting sakura',
    swatch: 'linear-gradient(135deg, #FB7185 0%, #FBCFE8 55%, #FFF1F2 100%)',
    isDark: false,
    canvasClass: 'bg-gradient-to-b from-[#FFE4EC] via-[#FDE8F1] to-[#FFF5F7] text-[#3F1727]',
    myBubbleClass: 'bg-gradient-to-br from-[#EC4899] to-[#F43F5E] text-white shadow-[0_6px_18px_rgba(244,63,94,0.28)]',
    theirBubbleClass: 'bg-white/88 text-[#4A1C2F] border border-pink-200/70 backdrop-blur-md',
    accentText: 'text-[#DB2777]',
    previewSentBg: 'linear-gradient(135deg,#EC4899,#F43F5E)',
    previewRecvBg: 'rgba(255,255,255,0.9)',
    previewRecvText: '#4A1C2F',
  },
  {
    id: 'ocean-underwater',
    name: 'Ocean',
    subtitle: 'Deep sapphire & turquoise sunbeams',
    swatch: 'linear-gradient(135deg, #06B6D4 0%, #0284C7 55%, #082F49 100%)',
    isDark: true,
    canvasClass: 'bg-gradient-to-b from-[#064E6B] via-[#073654] to-[#041E33] text-white',
    myBubbleClass: 'bg-gradient-to-br from-[#06B6D4] to-[#0284C7] text-white shadow-[0_6px_20px_rgba(6,182,212,0.34)]',
    theirBubbleClass: 'bg-[#082F49]/80 text-cyan-50 border border-cyan-300/18 backdrop-blur-md',
    accentText: 'text-cyan-300',
    previewSentBg: 'linear-gradient(135deg,#06B6D4,#0284C7)',
    previewRecvBg: 'rgba(8,47,73,0.82)',
  },
  {
    id: 'sunset-horizon',
    name: 'Sunset',
    subtitle: 'Warm coral, amber & magenta dusk',
    swatch: 'linear-gradient(135deg, #FB923C 0%, #EC4899 55%, #581C87 100%)',
    isDark: true,
    canvasClass: 'bg-gradient-to-b from-[#3B1D5E] via-[#9D2E64] to-[#EA580C] text-white',
    myBubbleClass: 'bg-gradient-to-br from-[#F97316] to-[#EC4899] text-white shadow-[0_6px_20px_rgba(249,115,22,0.36)]',
    theirBubbleClass: 'bg-[#2B1037]/72 text-white border border-orange-200/15 backdrop-blur-md',
    accentText: 'text-orange-200',
    previewSentBg: 'linear-gradient(135deg,#F97316,#EC4899)',
    previewRecvBg: 'rgba(43,16,55,0.74)',
  },
  {
    id: 'interstellar-galaxy',
    name: 'Interstellar',
    subtitle: 'Deep space starfield & violet nebula',
    swatch: 'linear-gradient(135deg, #6366F1 0%, #A855F7 50%, #05060F 100%)',
    isDark: true,
    canvasClass: 'bg-gradient-to-b from-[#04050E] via-[#0D0A28] to-[#080417] text-white',
    myBubbleClass: 'bg-gradient-to-br from-[#6366F1] to-[#C026D3] text-white shadow-[0_6px_22px_rgba(124,58,237,0.38)]',
    theirBubbleClass: 'bg-[#12102B]/84 text-slate-50 border border-violet-300/18 backdrop-blur-md',
    accentText: 'text-violet-300',
    previewSentBg: 'linear-gradient(135deg,#6366F1,#C026D3)',
    previewRecvBg: 'rgba(18,16,43,0.84)',
  },
  {
    id: 'pride-rainbow',
    name: 'Pride',
    subtitle: 'Vibrant spectrum gradient bubbles',
    swatch: 'linear-gradient(135deg, #EF4444 0%, #F59E0B 25%, #10B981 50%, #3B82F6 75%, #A855F7 100%)',
    isDark: false,
    canvasClass: 'bg-gradient-to-b from-[#FFF5F7] via-[#F7F9FF] to-[#F3FFF9] dark:from-[#120D19] dark:via-[#0D1020] dark:to-[#0C1618] text-neutral-950 dark:text-white',
    myBubbleClass: 'bg-gradient-to-r from-[#F43F5E] via-[#F59E0B] to-[#6366F1] text-white shadow-[0_6px_20px_rgba(244,63,94,0.28)]',
    theirBubbleClass: 'bg-white/90 dark:bg-[#1E1E28]/90 text-neutral-900 dark:text-white border border-black/[0.06] dark:border-white/10 backdrop-blur-md',
    accentText: 'text-rose-500',
    previewSentBg: 'linear-gradient(90deg,#F43F5E,#F59E0B,#10B981,#3B82F6,#8B5CF6)',
    previewRecvBg: 'rgba(255,255,255,0.92)',
    previewRecvText: '#111827',
  },
  {
    id: 'basketball-court',
    name: 'Basketball',
    subtitle: 'Matte charcoal court & burnt orange',
    swatch: 'linear-gradient(135deg, #EA580C 0%, #C2410C 50%, #1C1917 100%)',
    isDark: true,
    canvasClass: 'bg-gradient-to-b from-[#171717] via-[#1C1917] to-[#11100F] text-white',
    myBubbleClass: 'bg-gradient-to-br from-[#F97316] to-[#C2410C] text-white shadow-[0_6px_20px_rgba(234,88,12,0.34)]',
    theirBubbleClass: 'bg-[#292524]/90 text-stone-100 border border-orange-500/20',
    accentText: 'text-orange-400',
    previewSentBg: 'linear-gradient(135deg,#F97316,#C2410C)',
    previewRecvBg: 'rgba(41,37,36,0.9)',
  },
  {
    id: 'cats-cozy',
    name: 'Cats',
    subtitle: 'Warm espresso & playful silhouettes',
    swatch: 'linear-gradient(135deg, #C08457 0%, #5C3D2E 55%, #231914 100%)',
    isDark: true,
    canvasClass: 'bg-gradient-to-b from-[#2A1F1A] via-[#211713] to-[#19110E] text-white',
    myBubbleClass: 'bg-gradient-to-br from-[#B87D55] to-[#8B5A3C] text-white shadow-[0_6px_18px_rgba(184,125,85,0.32)]',
    theirBubbleClass: 'bg-[#362821]/88 text-amber-50 border border-amber-200/12',
    accentText: 'text-[#E3B590]',
    previewSentBg: 'linear-gradient(135deg,#B87D55,#8B5A3C)',
    previewRecvBg: 'rgba(54,40,33,0.88)',
  },
  {
    id: 'dogs-cozy',
    name: 'Dogs',
    subtitle: 'Deep slate charcoal & paw motifs',
    swatch: 'linear-gradient(135deg, #60A5FA 0%, #334155 55%, #18202B 100%)',
    isDark: true,
    canvasClass: 'bg-gradient-to-b from-[#1E2530] via-[#19202B] to-[#121720] text-white',
    myBubbleClass: 'bg-gradient-to-br from-[#5B8DB8] to-[#3B6B94] text-white shadow-[0_6px_18px_rgba(91,141,184,0.32)]',
    theirBubbleClass: 'bg-[#283140]/88 text-slate-100 border border-sky-200/12',
    accentText: 'text-sky-300',
    previewSentBg: 'linear-gradient(135deg,#5B8DB8,#3B6B94)',
    previewRecvBg: 'rgba(40,49,64,0.88)',
  },
  {
    id: 'strawberry-matcha',
    name: 'Strawberry Matcha',
    subtitle: 'Creamy matcha green & berry pink',
    swatch: 'linear-gradient(135deg, #F472B6 0%, #A7C99E 60%, #E7F0E2 100%)',
    isDark: false,
    canvasClass: 'bg-gradient-to-b from-[#EAF2E3] via-[#DFEBDA] to-[#F3F7EE] text-[#243222]',
    myBubbleClass: 'bg-gradient-to-br from-[#EC6A96] to-[#E11D64] text-white shadow-[0_6px_18px_rgba(225,29,100,0.24)]',
    theirBubbleClass: 'bg-white/88 text-[#243222] border border-[#8AB082]/35 backdrop-blur-md',
    accentText: 'text-[#C82862]',
    previewSentBg: 'linear-gradient(135deg,#EC6A96,#E11D64)',
    previewRecvBg: 'rgba(255,255,255,0.9)',
    previewRecvText: '#243222',
  },
  {
    id: 'lavender-mist',
    name: 'Lavender',
    subtitle: 'Dreamy lilac mist & amethyst ink',
    swatch: 'linear-gradient(135deg, #8B5CF6 0%, #DDD6FE 58%, #F5F3FF 100%)',
    isDark: false,
    canvasClass: 'bg-gradient-to-b from-[#EDE9FE] via-[#E4DDFF] to-[#F5F3FF] text-[#2E1065]',
    myBubbleClass: 'bg-gradient-to-br from-[#7C3AED] to-[#9333EA] text-white shadow-[0_6px_18px_rgba(124,58,237,0.26)]',
    theirBubbleClass: 'bg-white/86 text-[#2E1065] border border-violet-200/80 backdrop-blur-md',
    accentText: 'text-[#7C3AED]',
    previewSentBg: 'linear-gradient(135deg,#7C3AED,#9333EA)',
    previewRecvBg: 'rgba(255,255,255,0.88)',
    previewRecvText: '#2E1065',
  },
  {
    id: 'forest-emerald',
    name: 'Forest',
    subtitle: 'Deep pine canopy & luminous emerald',
    swatch: 'linear-gradient(135deg, #10B981 0%, #065F46 55%, #05201A 100%)',
    isDark: true,
    canvasClass: 'bg-gradient-to-b from-[#06241C] via-[#093226] to-[#041812] text-white',
    myBubbleClass: 'bg-gradient-to-br from-[#10B981] to-[#059669] text-white shadow-[0_6px_20px_rgba(16,185,129,0.32)]',
    theirBubbleClass: 'bg-[#0C2F24]/86 text-emerald-50 border border-emerald-400/18 backdrop-blur-md',
    accentText: 'text-emerald-300',
    previewSentBg: 'linear-gradient(135deg,#10B981,#059669)',
    previewRecvBg: 'rgba(12,47,36,0.86)',
  },
  {
    id: 'golden-hour',
    name: 'Golden Hour',
    subtitle: 'Warm bronze-amber sunbeam glow',
    swatch: 'linear-gradient(135deg, #FBBF24 0%, #B45309 55%, #2D180A 100%)',
    isDark: true,
    canvasClass: 'bg-gradient-to-b from-[#3A210D] via-[#5C3412] to-[#261408] text-white',
    myBubbleClass: 'bg-gradient-to-br from-[#D97706] to-[#92400E] text-white shadow-[0_6px_20px_rgba(217,119,6,0.35)]',
    theirBubbleClass: 'bg-[#2C180A]/82 text-amber-50 border border-amber-300/18 backdrop-blur-md',
    accentText: 'text-amber-300',
    previewSentBg: 'linear-gradient(135deg,#D97706,#92400E)',
    previewRecvBg: 'rgba(44,24,10,0.82)',
  },
  {
    id: 'aurora-borealis',
    name: 'Aurora',
    subtitle: 'Northern lights ribbons on pitch black',
    swatch: 'linear-gradient(135deg, #34D399 0%, #8B5CF6 55%, #02060D 100%)',
    isDark: true,
    canvasClass: 'bg-gradient-to-b from-[#02060D] via-[#041418] to-[#080614] text-white',
    myBubbleClass: 'bg-gradient-to-br from-[#10B981] via-[#0EA5E9] to-[#7C3AED] text-white shadow-[0_6px_22px_rgba(16,185,129,0.32)]',
    theirBubbleClass: 'bg-[#0C1921]/84 text-emerald-50 border border-emerald-300/16 backdrop-blur-md',
    accentText: 'text-emerald-300',
    previewSentBg: 'linear-gradient(135deg,#10B981,#0EA5E9,#7C3AED)',
    previewRecvBg: 'rgba(12,25,33,0.84)',
  },
  {
    id: 'heartbreak-midnight',
    name: 'Heartbreak',
    subtitle: 'Rain-streaked midnight indigo glass',
    swatch: 'linear-gradient(135deg, #64748B 0%, #1E293B 55%, #090D16 100%)',
    isDark: true,
    canvasClass: 'bg-gradient-to-b from-[#0B1020] via-[#131C30] to-[#080C18] text-white',
    myBubbleClass: 'bg-gradient-to-br from-[#475569] to-[#334155] text-slate-50 shadow-[0_6px_18px_rgba(15,23,42,0.45)] border border-slate-400/20',
    theirBubbleClass: 'bg-[#172033]/85 text-slate-100 border border-white/10 backdrop-blur-md',
    accentText: 'text-slate-300',
    previewSentBg: 'linear-gradient(135deg,#475569,#334155)',
    previewRecvBg: 'rgba(23,32,51,0.85)',
  },
  {
    id: 'cottagecore',
    name: 'Cottagecore',
    subtitle: 'Warm sage green & botanical cream',
    swatch: 'linear-gradient(135deg, #6B8E6E 0%, #D9E2D1 58%, #FAF6EE 100%)',
    isDark: false,
    canvasClass: 'bg-gradient-to-b from-[#F4EFE4] via-[#EAEFE3] to-[#F7F3EA] text-[#2A3327]',
    myBubbleClass: 'bg-gradient-to-br from-[#5B7D5E] to-[#446247] text-white shadow-[0_6px_16px_rgba(68,98,71,0.25)]',
    theirBubbleClass: 'bg-white/88 text-[#2A3327] border border-[#96AA90]/35 backdrop-blur-md',
    accentText: 'text-[#446247]',
    previewSentBg: 'linear-gradient(135deg,#5B7D5E,#446247)',
    previewRecvBg: 'rgba(255,255,255,0.9)',
    previewRecvText: '#2A3327',
  },
  {
    id: 'obsidian-minimal',
    name: 'Monochrome',
    subtitle: 'Editorial OLED black & crisp contrast',
    swatch: 'linear-gradient(135deg, #000000 0%, #27272A 60%, #FFFFFF 100%)',
    isDark: true,
    canvasClass: 'bg-[#000000] text-white',
    myBubbleClass: 'bg-white text-black shadow-[0_4px_16px_rgba(255,255,255,0.12)]',
    theirBubbleClass: 'bg-[#1C1C1E] text-white border border-white/10',
    accentText: 'text-white',
    previewSentBg: '#FFFFFF',
    previewSentText: '#000000',
    previewRecvBg: '#1C1C1E',
  },
  {
    id: 'cotton-candy',
    name: 'Cotton Candy',
    subtitle: 'Sky-blue & pastel pink fluffy clouds',
    swatch: 'linear-gradient(135deg, #60A5FA 0%, #F9A8D4 60%, #E0F2FE 100%)',
    isDark: false,
    canvasClass: 'bg-gradient-to-b from-[#DCEEFF] via-[#F9E3F3] to-[#E6F4FF] text-[#282040]',
    myBubbleClass: 'bg-gradient-to-br from-[#38BDF8] to-[#F472B6] text-white shadow-[0_6px_18px_rgba(244,114,182,0.28)]',
    theirBubbleClass: 'bg-white/88 text-[#282040] border border-white/75 backdrop-blur-md',
    accentText: 'text-[#EC4899]',
    previewSentBg: 'linear-gradient(135deg,#38BDF8,#F472B6)',
    previewRecvBg: 'rgba(255,255,255,0.9)',
    previewRecvText: '#282040',
  },
  {
    id: 'apple-classic',
    name: 'Classic Apple',
    subtitle: 'Pearlescent light / obsidian with Havyn gradient',
    swatch: 'linear-gradient(135deg, #1E293B 0%, #0F766E 100%)',
    isDark: false,
    canvasClass: 'bg-[#FBFBFD] dark:bg-[#050507]',
    myBubbleClass:
      'havyn-sent-gradient text-[#FFFFFF] shadow-[0_6px_20px_rgba(15,23,42,0.16)] dark:shadow-[0_6px_22px_rgba(13,148,136,0.22)]',
    theirBubbleClass:
      'bg-[#FFFFFF] dark:bg-[#15171C] text-[#0F172A] dark:text-[#F8FAFC] border border-[#E5E7EB] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(15,23,42,0.04)]',
    accentText: 'havyn-accent-text',
    previewSentBg: 'linear-gradient(135deg,#1E293B,#0F766E)',
    previewRecvBg: '#FFFFFF',
    previewRecvText: '#0F172A',
  },
];

export const APP_ID = 'havyn-chat';
export const APP_VERSION = '2.4.0';
export const RTDB_BASE_URL = 'https://havyn-db-default-rtdb.firebaseio.com';
