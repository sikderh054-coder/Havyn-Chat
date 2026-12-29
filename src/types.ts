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
  | 'apple-classic'
  | 'warm-copper'
  | 'monochrome-graphite'
  | 'the-odyssey'
  | 'aurora-silk'
  | 'liquid-mesh'
  | 'moonlit-rain'
  | 'sakura-drift'
  | 'starlight-nebula'
  | 'golden-dust';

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
    name: 'Inter',
    sample: 'Meta & Apple system clarity',
    cssFamily: '"Inter", -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif',
    previewClass: 'tracking-[-0.005em]',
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
    name: 'Classic Blue',
    subtitle: 'Signature Messenger & iOS blue',
    swatch: 'linear-gradient(135deg, #0095F6 0%, #007AFF 100%)',
    lightGrad: 'linear-gradient(135deg, #0095F6 0%, #007AFF 100%)',
    darkGrad: 'linear-gradient(135deg, #3797F0 0%, #5B51D8 100%)',
  },
  {
    id: 'indigo',
    name: 'Indigo Dusk',
    subtitle: 'Velvety Meta indigo & slate blue',
    swatch: 'linear-gradient(135deg, #5B51D8 0%, #3797F0 100%)',
    lightGrad: 'linear-gradient(135deg, #5B51D8 0%, #3797F0 100%)',
    darkGrad: 'linear-gradient(135deg, #5B51D8 0%, #4338CA 100%)',
  },
  {
    id: 'rose',
    name: 'Warm Copper',
    subtitle: 'Muted terracotta & warm bronze',
    swatch: 'linear-gradient(135deg, #D95B26 0%, #C44D1C 100%)',
    lightGrad: 'linear-gradient(135deg, #D95B26 0%, #C44D1C 100%)',
    darkGrad: 'linear-gradient(135deg, #D95B26 0%, #B54518 100%)',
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
  id?: string;
  userId: string;
  havynId: string;
  deviceId: string;
  name?: string;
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
  pushToken?: string;
  oneSignalId?: string;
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
  doubleTapEmoji?: string;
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
  notice?: NoticeBannerPayload | null;
  banReason?: string;
  bans?: Record<string, unknown> | unknown[];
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
    id: 'apple-classic',
    name: 'Apple Liquid Glass',
    subtitle: 'Frosted crystal & sapphire glass',
    swatch: 'linear-gradient(135deg, #2563EB 0%, #4F46E5 55%, #A5B4FC 100%)',
    isDark: false,
    canvasClass: 'ambient-canvas text-[#0D1017] dark:text-[#F5F7FF]',
    myBubbleClass: 'glass-bubble-sent',
    theirBubbleClass: 'glass-bubble-recv',
    accentText: 'text-[#2563EB] dark:text-[#60A5FA]',
    previewSentBg: 'linear-gradient(135deg, rgba(37,99,235,0.88), rgba(79,70,229,0.9))',
    previewRecvBg: 'rgba(255,255,255,0.78)',
    previewSentText: '#FFFFFF',
    previewRecvText: '#0D1017',
  },
  {
    id: 'sky-garden',
    name: 'Sky Garden',
    subtitle: 'Floating 3D islands & bright azure sky',
    swatch: 'linear-gradient(135deg, #38BDF8 0%, #0EA5E9 100%)',
    isDark: false,
    canvasClass: 'bg-[#7DD3FC] text-[#0C1D2E]',
    myBubbleClass:
      'bg-gradient-to-br from-[#0EA5E9]/90 to-[#0284C7]/92 text-[#FFFFFF] border border-white/25',
    theirBubbleClass:
      'bg-white/85 text-[#0F172A] border border-white/80',
    accentText: 'text-[#0284C7]',
    previewSentBg: 'linear-gradient(135deg, #0EA5E9, #0284C7)',
    previewRecvBg: 'rgba(255,255,255,0.88)',
    previewRecvText: '#0F172A',
  },
  {
    id: 'pink-love',
    name: 'Love Hearts',
    subtitle: 'Glossy 3D rose glass hearts',
    swatch: 'linear-gradient(135deg, #FB7185 0%, #EC4899 100%)',
    isDark: false,
    canvasClass: 'bg-[#FFE4EC] text-[#3B1022]',
    myBubbleClass:
      'bg-gradient-to-br from-[#F43F5E]/90 to-[#EC4899]/92 text-[#FFFFFF] border border-white/25',
    theirBubbleClass:
      'bg-white/88 text-[#3B1022] border border-white/80',
    accentText: 'text-[#E11D48]',
    previewSentBg: 'linear-gradient(135deg, #F43F5E, #EC4899)',
    previewRecvBg: 'rgba(255,255,255,0.9)',
    previewRecvText: '#3B1022',
  },
  {
    id: 'pixel-dreamscape',
    name: 'Pixel Dreamscape',
    subtitle: 'Glowing 3D cyan & lavender portal',
    swatch: 'linear-gradient(135deg, #22D3EE 0%, #818CF8 100%)',
    isDark: false,
    canvasClass: 'bg-[#E6F2FF] text-[#1A1A3A]',
    myBubbleClass:
      'bg-gradient-to-br from-[#6366F1]/90 to-[#06B6D4]/92 text-[#FFFFFF] border border-white/25',
    theirBubbleClass:
      'bg-white/85 text-[#1E1B4B] border border-white/80',
    accentText: 'text-[#4F46E5]',
    previewSentBg: 'linear-gradient(135deg, #6366F1, #06B6D4)',
    previewRecvBg: 'rgba(255,255,255,0.88)',
    previewRecvText: '#1E1B4B',
  },
  {
    id: 'the-odyssey',
    name: 'The Odyssey',
    subtitle: 'Twilight misty slate peaks',
    swatch: 'linear-gradient(135deg, #475569 0%, #1E293B 100%)',
    isDark: true,
    canvasClass: 'bg-[#0F172A] text-[#F1F5F9]',
    myBubbleClass:
      'bg-gradient-to-br from-[#3B82F6]/88 to-[#1D4ED8]/92 text-[#FFFFFF] border border-white/20',
    theirBubbleClass:
      'bg-[#1E293B]/85 text-[#F1F5F9] border border-white/[0.12]',
    accentText: 'text-[#60A5FA]',
    previewSentBg: 'linear-gradient(135deg, #3B82F6, #1D4ED8)',
    previewRecvBg: 'rgba(30,41,59,0.88)',
    previewRecvText: '#F1F5F9',
  },
  {
    id: 'aurora-borealis',
    name: 'Cosmic Aurora',
    subtitle: 'Violet & emerald northern lights',
    swatch: 'linear-gradient(135deg, #10B981 0%, #7C3AED 100%)',
    isDark: true,
    canvasClass: 'bg-[#0B0718] text-[#F5F3FF]',
    myBubbleClass:
      'bg-gradient-to-br from-[#8B5CF6]/88 to-[#6D28D9]/92 text-[#FFFFFF] border border-white/20',
    theirBubbleClass:
      'bg-[#1E1B33]/85 text-[#F5F3FF] border border-white/[0.14]',
    accentText: 'text-[#A78BFA]',
    previewSentBg: 'linear-gradient(135deg, #8B5CF6, #6D28D9)',
    previewRecvBg: 'rgba(30,27,51,0.88)',
    previewRecvText: '#F5F3FF',
  },
  {
    id: 'basketball-court',
    name: 'Sunset Court',
    subtitle: 'Warm terracotta 3D hardwood court',
    swatch: 'linear-gradient(135deg, #EA580C 0%, #C2410C 100%)',
    isDark: false,
    canvasClass: 'bg-[#FFEDD5] text-[#431407]',
    myBubbleClass:
      'bg-gradient-to-br from-[#D95B26]/92 to-[#B45309]/92 text-[#FFFFFF] border border-white/25',
    theirBubbleClass:
      'bg-white/88 text-[#431407] border border-white/80',
    accentText: 'text-[#C2410C]',
    previewSentBg: 'linear-gradient(135deg, #D95B26, #B45309)',
    previewRecvBg: 'rgba(255,255,255,0.9)',
    previewRecvText: '#431407',
  },
  {
    id: 'cyber-neon',
    name: 'Cyber Neon',
    subtitle: 'Glowing magenta & cyan light rings',
    swatch: 'linear-gradient(135deg, #D946EF 0%, #06B6D4 100%)',
    isDark: true,
    canvasClass: 'bg-[#090612] text-[#F8FAFC]',
    myBubbleClass:
      'bg-gradient-to-br from-[#C026D3]/88 to-[#7C3AED]/92 text-[#FFFFFF] border border-white/20',
    theirBubbleClass:
      'bg-[#1B1530]/88 text-[#F8FAFC] border border-white/[0.14]',
    accentText: 'text-[#E879F9]',
    previewSentBg: 'linear-gradient(135deg, #C026D3, #7C3AED)',
    previewRecvBg: 'rgba(27,21,48,0.9)',
    previewRecvText: '#F8FAFC',
  },
  {
    id: 'cherry-blossom',
    name: 'Sakura Breeze',
    subtitle: 'Floating 3D cherry blossom petals',
    swatch: 'linear-gradient(135deg, #FDA4AF 0%, #F472B6 100%)',
    isDark: false,
    canvasClass: 'bg-[#FFF1F2] text-[#4C0519]',
    myBubbleClass:
      'bg-gradient-to-br from-[#FB7185]/92 to-[#E11D48]/92 text-[#FFFFFF] border border-white/25',
    theirBubbleClass:
      'bg-white/90 text-[#4C0519] border border-white/80',
    accentText: 'text-[#E11D48]',
    previewSentBg: 'linear-gradient(135deg, #FB7185, #E11D48)',
    previewRecvBg: 'rgba(255,255,255,0.92)',
    previewRecvText: '#4C0519',
  },
  {
    id: 'ocean-underwater',
    name: 'Ocean Abyss',
    subtitle: 'Bioluminescent teal underwater rays',
    swatch: 'linear-gradient(135deg, #06B6D4 0%, #0F766E 100%)',
    isDark: true,
    canvasClass: 'bg-[#041F2B] text-[#ECFEFF]',
    myBubbleClass:
      'bg-gradient-to-br from-[#06B6D4]/88 to-[#0E7490]/92 text-[#FFFFFF] border border-white/22',
    theirBubbleClass:
      'bg-[#0D3342]/86 text-[#ECFEFF] border border-white/[0.14]',
    accentText: 'text-[#22D3EE]',
    previewSentBg: 'linear-gradient(135deg, #06B6D4, #0E7490)',
    previewRecvBg: 'rgba(13,51,66,0.88)',
    previewRecvText: '#ECFEFF',
  },
  {
    id: 'golden-hour',
    name: 'Golden Hour',
    subtitle: 'Silky amber & peach 3D dunes',
    swatch: 'linear-gradient(135deg, #F59E0B 0%, #EA580C 100%)',
    isDark: false,
    canvasClass: 'bg-[#FEF3C7] text-[#451A03]',
    myBubbleClass:
      'bg-gradient-to-br from-[#F59E0B]/92 to-[#D97706]/92 text-[#FFFFFF] border border-white/25',
    theirBubbleClass:
      'bg-white/90 text-[#451A03] border border-white/80',
    accentText: 'text-[#D97706]',
    previewSentBg: 'linear-gradient(135deg, #F59E0B, #D97706)',
    previewRecvBg: 'rgba(255,255,255,0.92)',
    previewRecvText: '#451A03',
  },
  {
    id: 'obsidian-minimal',
    name: 'Classic Dark',
    subtitle: 'Smoked obsidian crystal dark mode',
    swatch: 'linear-gradient(135deg, #1E1F2B 0%, #050508 100%)',
    isDark: true,
    canvasClass: 'bg-[#050508] text-[#F5F7FF]',
    myBubbleClass: 'glass-bubble-sent',
    theirBubbleClass:
      'bg-white/[0.08] text-[#F5F7FF] border border-white/[0.14]',
    accentText: 'text-[#60A5FA]',
    previewSentBg: 'linear-gradient(135deg, rgba(37,99,235,0.88), rgba(79,70,229,0.9))',
    previewRecvBg: 'rgba(255,255,255,0.1)',
    previewRecvText: '#F5F7FF',
  },
  {
    id: 'aurora-silk',
    name: 'Aurora Silk',
    subtitle: 'Undulating emerald & violet northern lights',
    swatch: 'linear-gradient(135deg, #10B981 0%, #6D28D9 100%)',
    isDark: true,
    canvasClass: 'bg-[#060913] text-[#ECFDF5]',
    myBubbleClass:
      'bg-gradient-to-br from-[#10B981]/90 to-[#0D9488]/92 text-[#FFFFFF] border border-white/20',
    theirBubbleClass:
      'bg-[#11192C]/88 text-[#ECFDF5] border border-white/[0.14]',
    accentText: 'text-[#34D399]',
    previewSentBg: 'linear-gradient(135deg, #10B981, #0D9488)',
    previewRecvBg: 'rgba(17,25,44,0.88)',
    previewRecvText: '#ECFDF5',
  },
  {
    id: 'liquid-mesh',
    name: 'Liquid Mesh',
    subtitle: 'Drifting pastel lavender, azure & peach glass',
    swatch: 'linear-gradient(135deg, #60A5FA 0%, #C4B5FD 50%, #FDBA74 100%)',
    isDark: false,
    canvasClass: 'bg-[#EEF2FF] text-[#0F172A]',
    myBubbleClass:
      'bg-gradient-to-br from-[#2563EB]/92 to-[#4F46E5]/92 text-[#FFFFFF] border border-white/25',
    theirBubbleClass:
      'bg-white/88 text-[#0F172A] border border-white/90',
    accentText: 'text-[#2563EB]',
    previewSentBg: 'linear-gradient(135deg, #2563EB, #4F46E5)',
    previewRecvBg: 'rgba(255,255,255,0.9)',
    previewRecvText: '#0F172A',
  },
  {
    id: 'moonlit-rain',
    name: 'Moonlit Rain',
    subtitle: 'Soft moonlight & falling slate rain streaks',
    swatch: 'linear-gradient(135deg, #38BDF8 0%, #1E3A8A 100%)',
    isDark: true,
    canvasClass: 'bg-[#070D19] text-[#E0F2FE]',
    myBubbleClass:
      'bg-gradient-to-br from-[#38BDF8]/88 to-[#2563EB]/92 text-[#FFFFFF] border border-white/20',
    theirBubbleClass:
      'bg-[#132036]/88 text-[#E0F2FE] border border-white/[0.14]',
    accentText: 'text-[#7DD3FC]',
    previewSentBg: 'linear-gradient(135deg, #38BDF8, #2563EB)',
    previewRecvBg: 'rgba(19,32,54,0.88)',
    previewRecvText: '#E0F2FE',
  },
  {
    id: 'sakura-drift',
    name: 'Sakura Drift',
    subtitle: 'Blush sky with drifting 3D blossom petals',
    swatch: 'linear-gradient(135deg, #FB7185 0%, #FDA4AF 100%)',
    isDark: false,
    canvasClass: 'bg-[#FFF5F7] text-[#4C0519]',
    myBubbleClass:
      'bg-gradient-to-br from-[#FB7185]/92 to-[#E11D48]/92 text-[#FFFFFF] border border-white/25',
    theirBubbleClass:
      'bg-white/90 text-[#4C0519] border border-white/85',
    accentText: 'text-[#E11D48]',
    previewSentBg: 'linear-gradient(135deg, #FB7185, #E11D48)',
    previewRecvBg: 'rgba(255,255,255,0.92)',
    previewRecvText: '#4C0519',
  },
  {
    id: 'starlight-nebula',
    name: 'Starlight Nebula',
    subtitle: 'Twinkling cosmic stars & deep violet nebula',
    swatch: 'linear-gradient(135deg, #8B5CF6 0%, #312E81 100%)',
    isDark: true,
    canvasClass: 'bg-[#05060C] text-[#F5F3FF]',
    myBubbleClass:
      'bg-gradient-to-br from-[#8B5CF6]/90 to-[#6D28D9]/92 text-[#FFFFFF] border border-white/20',
    theirBubbleClass:
      'bg-[#17142B]/88 text-[#F5F3FF] border border-white/[0.14]',
    accentText: 'text-[#A78BFA]',
    previewSentBg: 'linear-gradient(135deg, #8B5CF6, #6D28D9)',
    previewRecvBg: 'rgba(23,20,43,0.9)',
    previewRecvText: '#F5F3FF',
  },
  {
    id: 'golden-dust',
    name: 'Golden Dust',
    subtitle: 'Warm sunset amber glow & golden sparkles',
    swatch: 'linear-gradient(135deg, #F59E0B 0%, #C44D1C 100%)',
    isDark: true,
    canvasClass: 'bg-[#1C0E07] text-[#FFF7ED]',
    myBubbleClass:
      'bg-gradient-to-br from-[#D95B26]/92 to-[#C44D1C]/92 text-[#FFFFFF] border border-white/22',
    theirBubbleClass:
      'bg-[#2E1910]/88 text-[#FFF7ED] border border-white/[0.14]',
    accentText: 'text-[#FBBF24]',
    previewSentBg: 'linear-gradient(135deg, #D95B26, #C44D1C)',
    previewRecvBg: 'rgba(46,25,16,0.9)',
    previewRecvText: '#FFF7ED',
  },
];

export const APP_ID = 'havyn-chat';
export const APP_VERSION = '2.4.0';
export const RTDB_BASE_URL = 'https://havyn-db-default-rtdb.firebaseio.com';
