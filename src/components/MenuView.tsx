import { useEffect, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Ban,
  BatteryCharging,
  Bell,
  Check,
  ChevronRight,
  CircleCheck,
  Inbox,
  KeyRound,
  Lock,
  LogOut,
  MessageCircle,
  MessageSquareDashed,
  Moon,
  Palette,
  Pencil,
  Play,
  ShieldAlert,
  Sparkles,
  Square,
  Sun,
  UserPlus,
  Volume2,
  X,
} from 'lucide-react';
import {
  ACCENT_PRESETS,
  type AccentPresetId,
  type ChatMessage,
  type ChatMetaPreferences,
  type ChatUser,
  type FriendRequest,
} from '../types';
import { formatMessagePreview, formatShortTime, getRoomId, hashPin } from '../utils/media';
import { getStoredAiKey, saveStoredAiKey } from '../utils/apkFallbacks';
import {
  RINGTONE_OPTIONS,
  getSelectedRingtone,
  getSoundEffectsEnabled,
  previewRingtone,
  setSelectedRingtone,
  setSoundEffectsEnabled,
  stopRingtone,
  type RingtoneId,
} from '../utils/soundEngine';
import {
  enableInstantBackgroundMessages,
  getBackgroundReliabilityStatus,
  type BackgroundReliabilityStatus,
} from '../services/notifications';
import { triggerLightHaptic } from '../utils/haptics';
import { Avatar } from './Avatar';
import { AppleEmojiText } from './AppleEmoji';
import { useBackHandler } from '../utils/backNavigation';

interface MenuViewProps {
  currentUser: ChatUser;
  allUsers: ChatUser[];
  chatsMap: Record<string, Record<string, ChatMessage>>;
  prefsMap: Record<string, ChatMetaPreferences>;
  requests: FriendRequest[];
  darkMode: boolean;
  accentPreset: AccentPresetId;
  onSelectAccent: (preset: AccentPresetId) => void;
  onToggleTheme: () => void;
  onToggleActiveStatus: (enabled: boolean) => void;
  onEditProfile: () => void;
  onOpenRequests: () => void;
  onOpenDiscover: () => void;
  onOpenChat: (partner: ChatUser) => void;
  onUnarchive: (roomId: string) => void;
  onUnblock: (roomId: string) => void;
  appLockEnabled: boolean;
  onSetAppLock: (enabled: boolean, pinHash?: string) => void;
  onChangePin: (newPinHash: string) => Promise<void> | void;
  onSignOut: () => void;
}

type MenuSubView = 'main' | 'archived' | 'blocked' | 'sound';

export function MenuView({
  currentUser,
  allUsers,
  chatsMap,
  prefsMap,
  requests,
  darkMode,
  accentPreset,
  onSelectAccent,
  onToggleTheme,
  onToggleActiveStatus,
  onEditProfile,
  onOpenRequests,
  onOpenDiscover,
  onOpenChat,
  onUnarchive,
  onUnblock,
  appLockEnabled,
  onSetAppLock,
  onChangePin,
  onSignOut,
}: MenuViewProps) {
  const [subView, setSubView] = useState<MenuSubView>('main');
  const [recentlyUnblockedIds, setRecentlyUnblockedIds] = useState<string[]>([]);

  // Change Login PIN modal state
  const [showChangePin, setShowChangePin] = useState(false);
  const [currentPinInput, setCurrentPinInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [pinSuccess, setPinSuccess] = useState('');
  const [pinSaving, setPinSaving] = useState(false);

  // App Lock setup modal state
  const [showAppLockSetup, setShowAppLockSetup] = useState(false);
  const [lockPinInput, setLockPinInput] = useState('');
  const [lockPinConfirm, setLockPinConfirm] = useState('');
  const [lockPinError, setLockPinError] = useState('');

  // APK BYOK AI Key modal state
  const [showAiKeyModal, setShowAiKeyModal] = useState(false);
  const [aiKeyInput, setAiKeyInput] = useState(() => getStoredAiKey());
  const [aiKeySavedNotice, setAiKeySavedNotice] = useState('');
  const hasSavedAiKey = Boolean(getStoredAiKey());

  // Sound & Ringtones state
  const [selectedRingtone, setSelectedRingtoneState] = useState<RingtoneId>(() => getSelectedRingtone());
  const [soundFxEnabled, setSoundFxEnabledState] = useState<boolean>(() => getSoundEffectsEnabled());
  const [previewingRingtone, setPreviewingRingtone] = useState<RingtoneId | null>(null);

  // Instant Background Messages / Battery Reliability state
  const [bgStatus, setBgStatus] = useState<BackgroundReliabilityStatus>({
    permissionGranted: false,
    batteryAcknowledged: false,
    isNativeAndroid: false,
    oneSignalConfigured: false,
  });
  const [bgChecking, setBgChecking] = useState(false);
  const [showBatteryGuide, setShowBatteryGuide] = useState(false);

  useEffect(() => {
    let active = true;
    void getBackgroundReliabilityStatus().then((st) => {
      if (active) setBgStatus(st);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleEnableInstantBackground = async () => {
    triggerLightHaptic();
    setBgChecking(true);
    try {
      const next = await enableInstantBackgroundMessages();
      setBgStatus(next);
      setShowBatteryGuide(true);
    } finally {
      setBgChecking(false);
    }
  };

  useBackHandler(subView !== 'main', () => {
    stopRingtone();
    setPreviewingRingtone(null);
    setRecentlyUnblockedIds([]);
    setSubView('main');
  });
  useBackHandler(showChangePin, () => setShowChangePin(false));
  useBackHandler(showAppLockSetup, () => setShowAppLockSetup(false));
  useBackHandler(showAiKeyModal, () => setShowAiKeyModal(false));
  useBackHandler(showBatteryGuide, () => setShowBatteryGuide(false));

  const handleSaveNewLoginPin = async () => {
    setPinError('');
    setPinSuccess('');
    if (!/^\d{4}$/.test(newPinInput)) {
      setPinError('New PIN must be exactly 4 digits.');
      return;
    }
    if (newPinInput !== confirmPinInput) {
      setPinError('New PINs do not match.');
      return;
    }
    setPinSaving(true);
    try {
      if (currentUser.pinHash) {
        if (!/^\d{4}$/.test(currentPinInput)) {
          setPinError('Enter your current 4-digit PIN.');
          setPinSaving(false);
          return;
        }
        const curHash = await hashPin(currentPinInput);
        if (curHash !== currentUser.pinHash) {
          setPinError('Current PIN is incorrect.');
          setPinSaving(false);
          return;
        }
      }
      const nextHash = await hashPin(newPinInput);
      await onChangePin(nextHash);
      setPinSuccess('Login PIN updated!');
      setCurrentPinInput('');
      setNewPinInput('');
      setConfirmPinInput('');
      window.setTimeout(() => {
        setShowChangePin(false);
        setPinSuccess('');
      }, 900);
    } finally {
      setPinSaving(false);
    }
  };

  const handleEnableAppLock = async () => {
    setLockPinError('');
    if (!/^\d{4}$/.test(lockPinInput)) {
      setLockPinError('Enter a 4-digit passcode.');
      return;
    }
    if (lockPinInput !== lockPinConfirm) {
      setLockPinError('Passcodes do not match.');
      return;
    }
    const hashed = await hashPin(lockPinInput);
    onSetAppLock(true, hashed);
    setLockPinInput('');
    setLockPinConfirm('');
    setShowAppLockSetup(false);
  };

  const otherUsers = allUsers.filter((u) => u.userId !== currentUser.userId);

  const archivedItems = otherUsers
    .map((partner) => {
      const roomId = getRoomId(currentUser.userId, partner.userId);
      const prefs = prefsMap[roomId];
      if (!prefs?.archived) return null;
      const msgs = Object.values(chatsMap[roomId] || {})
        .filter((m) => m && m.id && (!m.expiresAt || m.expiresAt > Date.now()))
        .sort((a, b) => a.timestamp - b.timestamp);
      return { partner, roomId, prefs, lastMessage: msgs[msgs.length - 1] };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const blockedItems = otherUsers
    .map((partner) => {
      const roomId = getRoomId(currentUser.userId, partner.userId);
      const prefs = prefsMap[roomId] || {
        pinned: false,
        muted: false,
        theme: 'apple-classic' as const,
        blocked: false,
        vanishMode: false,
        lastReadAt: 0,
      };
      const justUnblocked = recentlyUnblockedIds.includes(partner.userId);
      if (!prefs.blocked && !justUnblocked) return null;
      return { partner, roomId, prefs, isUnblocked: !prefs.blocked && justUnblocked };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const restrictedCount = otherUsers.filter((u) => {
    const rId = getRoomId(currentUser.userId, u.userId);
    return Boolean(prefsMap[rId]?.restricted && !prefsMap[rId]?.blocked);
  }).length;

  const activeStatusOn = currentUser.showActiveStatus !== false;

  if (subView === 'archived') {
    return (
      <div className="h-full w-full flex flex-col ambient-canvas text-[#0D1017] dark:text-[#F5F7FF] overflow-hidden">
        <header className="px-3 pt-[max(env(safe-area-inset-top),28px)] min-h-[76px] pb-2.5 flex items-center gap-2 shrink-0 border-b-[0.5px] border-black/[0.06] dark:border-white/[0.08] bg-white/95 dark:bg-[#121214]/95">
          <button
            type="button"
            onClick={() => {
              setRecentlyUnblockedIds([]);
              setSubView('main');
            }}
            aria-label="Back to menu"
            className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[#F3F4F6] dark:hover:bg-[#18181B] cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="font-display text-[18px] font-bold tracking-tight">Archived Chats</h1>
        </header>

        <div className="flex-1 overflow-y-auto no-scrollbar px-4 pt-3 pb-24">
          {archivedItems.length === 0 ? (
            <div className="py-20 text-center">
              <div className="w-14 h-14 rounded-full bg-[#F3F4F6] dark:bg-[#18181B] flex items-center justify-center mx-auto mb-3 text-neutral-400">
                <Archive className="w-6 h-6" />
              </div>
              <p className="font-display text-base font-semibold">No archived chats</p>
              <p className="mt-1 text-xs text-neutral-500 dark:text-[#A1A1AA] max-w-[230px] mx-auto">
                Long-press any chat on your inbox and tap Archive to tuck it away here.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {archivedItems.map(({ partner, roomId, prefs, lastMessage }) => (
                <div
                  key={roomId}
                  className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#FAFAFA] dark:bg-[#141416] border border-black/[0.04] dark:border-white/[0.08]"
                >
                  <button
                    type="button"
                    onClick={() => onOpenChat(partner)}
                    className="flex-1 flex items-center gap-3 min-w-0 text-left cursor-pointer"
                  >
                    <Avatar
                      src={partner.avatar}
                      name={prefs.nickname || partner.fullName}
                      seed={partner.userId}
                      size="md"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[14.5px] font-semibold truncate">
                          <AppleEmojiText text={prefs.nickname || partner.fullName} emojiSize="1.08em" />
                        </p>
                        <span className="text-[11px] text-neutral-400 font-mono-tabular shrink-0">
                          {formatShortTime(lastMessage?.timestamp)}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-500 dark:text-[#A1A1AA] truncate">
                        {formatMessagePreview(lastMessage)}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onUnarchive(roomId)}
                    className="h-8 px-3 rounded-full bg-[#007AFF]/12 text-[#007AFF] text-xs font-semibold flex items-center gap-1 shrink-0 hover:bg-[#007AFF]/20 transition-colors cursor-pointer"
                  >
                    <ArchiveRestore className="w-3.5 h-3.5" />
                    <span>Unarchive</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (subView === 'blocked') {
    return (
      <div className="h-full w-full flex flex-col ambient-canvas text-[#0D1017] dark:text-[#F5F7FF] overflow-hidden">
        <header className="px-3 pt-[max(env(safe-area-inset-top),28px)] min-h-[76px] pb-2.5 flex items-center gap-2 shrink-0 border-b-[0.5px] border-black/[0.06] dark:border-white/[0.08] bg-white/95 dark:bg-[#121214]/95">
          <button
            type="button"
            onClick={() => {
              setRecentlyUnblockedIds([]);
              setSubView('main');
            }}
            aria-label="Back to menu"
            className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[#F3F4F6] dark:hover:bg-[#18181B] cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="font-display text-[18px] font-bold tracking-tight">Blocked Users</h1>
        </header>

        <div className="flex-1 overflow-y-auto no-scrollbar px-4 pt-3 pb-24">
          {blockedItems.length === 0 ? (
            <div className="py-20 text-center">
              <div className="w-14 h-14 rounded-full bg-[#F3F4F6] dark:bg-[#18181B] flex items-center justify-center mx-auto mb-3 text-neutral-400">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <p className="font-display text-base font-semibold">No blocked users</p>
              <p className="mt-1 text-xs text-neutral-500 dark:text-[#A1A1AA] max-w-[230px] mx-auto">
                Anyone you block from a chat or inbox menu will appear here so you can unblock them anytime.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {blockedItems.map(({ partner, roomId, prefs, isUnblocked }) => (
                <div
                  key={roomId}
                  className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#FAFAFA] dark:bg-[#141416] border border-black/[0.04] dark:border-white/[0.08]"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <Avatar
                      src={partner.avatar}
                      name={prefs.nickname || partner.fullName}
                      seed={partner.userId}
                      size="md"
                    />
                    <div className="min-w-0">
                      <p className="text-[14.5px] font-semibold truncate">
                        <AppleEmojiText text={prefs.nickname || partner.fullName} emojiSize="1.08em" />
                      </p>
                      <p className="text-xs text-neutral-500 dark:text-[#A1A1AA] truncate">
                        {isUnblocked ? `Unblocked · @${partner.username}` : `@${partner.username}`}
                      </p>
                    </div>
                  </div>
                  {isUnblocked ? (
                    <button
                      type="button"
                      onClick={() => onOpenChat(partner)}
                      className="h-8 px-3.5 rounded-full bg-[#30D158] text-white text-xs font-semibold flex items-center gap-1.5 hover:brightness-95 transition-all shrink-0 cursor-pointer"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Message</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setRecentlyUnblockedIds((prev) =>
                          prev.includes(partner.userId) ? prev : [...prev, partner.userId]
                        );
                        onUnblock(roomId);
                      }}
                      className="h-8 px-3.5 rounded-full bg-[#007AFF] text-white text-xs font-semibold hover:bg-[#0066D6] transition-colors shrink-0 cursor-pointer"
                    >
                      Unblock
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (subView === 'sound') {
    return (
      <div className="h-full w-full flex flex-col ambient-canvas text-[#0D1017] dark:text-[#F5F7FF]">
        <header className="shrink-0 pt-[max(env(safe-area-inset-top),28px)] min-h-[76px] pb-2.5 px-3 flex items-center gap-2 border-b-[0.5px] border-black/[0.06] dark:border-white/[0.08] bg-white/95 dark:bg-[#121214]/95">
          <button
            type="button"
            onClick={() => {
              stopRingtone();
              setPreviewingRingtone(null);
              setSubView('main');
            }}
            aria-label="Back"
            className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer active:scale-[0.96]"
          >
            <ArrowLeft className="w-5 h-5" strokeWidth={1.75} />
          </button>
          <h1 className="font-display text-lg font-bold tracking-[-0.015em]">Sound & Ringtones</h1>
        </header>

        <div className="flex-1 overflow-y-auto no-scrollbar px-4 py-4 pb-24 space-y-5">
          {/* Sound Effects Toggle Card */}
          <div className="rounded-3xl bg-[#F5F5F7] dark:bg-[#121214] border-[0.5px] border-black/[0.06] dark:border-white/[0.08] p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-full bg-sky-500/12 text-sky-500 flex items-center justify-center shrink-0">
                <Volume2 className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[15px] font-semibold leading-tight">In-App Sound Effects</p>
                <p className="text-xs text-neutral-500 dark:text-[#94A3B8] mt-0.5">
                  Pop on send, chime on receive & reaction bubble pop
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={soundFxEnabled}
              onClick={() => {
                const next = !soundFxEnabled;
                setSoundFxEnabledState(next);
                setSoundEffectsEnabled(next);
              }}
              className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                soundFxEnabled ? 'bg-[#30D158]' : 'bg-neutral-300 dark:bg-neutral-700'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  soundFxEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* 4 Selectable Incoming Call Ringtones */}
          <div>
            <p className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-neutral-400 dark:text-[#71717A] px-2 mb-2">
              Incoming Call Ringtone
            </p>
            <div className="rounded-3xl bg-[#F5F5F7] dark:bg-[#121214] border-[0.5px] border-black/[0.06] dark:border-white/[0.08] divide-y divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden">
              {RINGTONE_OPTIONS.map((tone) => {
                const isSelected = selectedRingtone === tone.id;
                const isPreviewing = previewingRingtone === tone.id;
                return (
                  <div
                    key={tone.id}
                    className="flex items-center justify-between gap-3 px-4 py-3.5"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedRingtoneState(tone.id);
                        setSelectedRingtone(tone.id);
                      }}
                      className="flex-1 flex items-center gap-3 text-left min-w-0 cursor-pointer"
                    >
                      <span
                        className={`w-5.5 h-5.5 rounded-full flex items-center justify-center border shrink-0 transition-colors ${
                          isSelected
                            ? 'bg-[#007AFF] border-[#007AFF] text-white'
                            : 'border-neutral-300 dark:border-white/25'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </span>
                      <div className="min-w-0">
                        <p className="text-[15px] font-semibold leading-tight truncate">
                          {tone.name}
                          {tone.id === 'havyn-signature' && (
                            <span className="ml-1.5 text-[11px] font-normal text-neutral-400">
                              Default
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-neutral-500 dark:text-[#94A3B8] truncate mt-0.5">
                          {tone.subtitle}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (isPreviewing) {
                          stopRingtone();
                          setPreviewingRingtone(null);
                        } else {
                          setSelectedRingtoneState(tone.id);
                          setSelectedRingtone(tone.id);
                          setPreviewingRingtone(tone.id);
                          previewRingtone(tone.id);
                          window.setTimeout(() => {
                            setPreviewingRingtone((cur) => (cur === tone.id ? null : cur));
                          }, tone.durationMs);
                        }
                      }}
                      aria-label={isPreviewing ? `Stop ${tone.name}` : `Preview ${tone.name}`}
                      className={`h-8.5 px-3 rounded-full text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
                        isPreviewing
                          ? 'bg-[#FF3B30] text-white'
                          : 'bg-[#007AFF]/12 text-[#007AFF] hover:bg-[#007AFF]/20'
                      }`}
                    >
                      {isPreviewing ? (
                        <>
                          <Square className="w-3 h-3 fill-current" />
                          <span>Stop</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3 h-3 fill-current" />
                          <span>Preview</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
            <p className="mt-2.5 px-2 text-xs text-neutral-500 dark:text-[#94A3B8]">
              Plays instantaneously using built-in audio — works completely offline with zero delay.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full w-full overflow-y-auto no-scrollbar ambient-canvas text-[#0D1017] dark:text-[#F5F7FF] px-4 pt-[max(env(safe-area-inset-top),28px)] pb-[calc(max(env(safe-area-inset-bottom),12px)+96px)]">
      <div className="pt-3 pb-2 flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold tracking-[-0.015em]">Menu</h1>
        <button
          type="button"
          onClick={() => {
            triggerLightHaptic();
            onToggleTheme();
          }}
          aria-label="Toggle theme"
          className="h-9 px-3 rounded-full bg-[#F5F5F7] dark:bg-[#121214] border-[0.5px] border-black/[0.06] dark:border-white/[0.08] text-xs font-semibold flex items-center gap-1.5 cursor-pointer active:scale-[0.96] transition-transform"
        >
          {darkMode ? <Sun className="w-3.5 h-3.5 text-amber-400" strokeWidth={1.75} /> : <Moon className="w-3.5 h-3.5" strokeWidth={1.75} />}
          <span>{darkMode ? 'Light' : 'OLED Dark'}</span>
        </button>
      </div>

      {/* Top Profile Card */}
      <div className="mt-2 p-4 rounded-3xl bg-[#F5F5F7] dark:bg-[#121214] border-[0.5px] border-black/[0.06] dark:border-white/[0.08] flex items-center gap-3.5">
        <Avatar
          src={currentUser.avatar}
          name={currentUser.fullName}
          seed={currentUser.userId}
          size="lg"
          active={activeStatusOn}
        />
        <div className="min-w-0 flex-1">
          <p className="font-display text-[17px] font-bold tracking-[-0.015em] truncate leading-tight">
            {currentUser.fullName}
          </p>
          <p className="text-xs text-[#737373] dark:text-[#8E8E93] truncate mt-0.5">
            @{currentUser.username} · {currentUser.havynId}
          </p>
          <button
            type="button"
            onClick={() => {
              triggerLightHaptic();
              onEditProfile();
            }}
            className="mt-2 h-7 px-3 rounded-full bg-[#0084FF] dark:bg-[#3797F0] text-white text-[11.5px] font-semibold inline-flex items-center gap-1.5 hover:brightness-95 active:scale-[0.96] transition-all cursor-pointer"
          >
            <Pencil className="w-3 h-3" strokeWidth={1.75} />
            <span>Edit Profile</span>
          </button>
        </div>
      </div>

      {/* Folders & Requests Shortcuts */}
      <div className="mt-5">
        <p className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#737373] dark:text-[#8E8E93] px-2 mb-2">
          Chats & Requests
        </p>
        <div className="rounded-3xl bg-[#F5F5F7] dark:bg-[#121214] border-[0.5px] border-black/[0.06] dark:border-white/[0.08] divide-y divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden">
          <button
            type="button"
            onClick={() => setSubView('archived')}
            className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-black/[0.03] dark:hover:bg-white/[0.04] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-indigo-500/12 text-indigo-500 flex items-center justify-center">
                <Archive className="w-4.5 h-4.5" />
              </span>
              <span className="text-[15px] font-medium">Archived Chats</span>
            </div>
            <div className="flex items-center gap-2 text-neutral-400">
              {archivedItems.length > 0 && (
                <span className="text-xs font-mono-tabular font-semibold text-neutral-600 dark:text-[#A1A1AA]">
                  {archivedItems.length}
                </span>
              )}
              <ChevronRight className="w-4 h-4" />
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenRequests}
            className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-black/[0.03] dark:hover:bg-white/[0.04] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-[#007AFF]/12 text-[#007AFF] flex items-center justify-center">
                <MessageSquareDashed className="w-4.5 h-4.5" />
              </span>
              <span className="text-[15px] font-medium">Message Requests</span>
            </div>
            <div className="flex items-center gap-2 text-neutral-400">
              {restrictedCount > 0 && (
                <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#007AFF] text-white text-[10.5px] font-bold font-mono-tabular flex items-center justify-center">
                  {restrictedCount}
                </span>
              )}
              <ChevronRight className="w-4 h-4" />
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenRequests}
            className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-black/[0.03] dark:hover:bg-white/[0.04] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-emerald-500/12 text-emerald-500 flex items-center justify-center">
                <UserPlus className="w-4.5 h-4.5" />
              </span>
              <span className="text-[15px] font-medium">Friend Requests</span>
            </div>
            <div className="flex items-center gap-2 text-neutral-400">
              {requests.length > 0 && (
                <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#FF3B30] text-white text-[10.5px] font-bold font-mono-tabular flex items-center justify-center">
                  {requests.length}
                </span>
              )}
              <ChevronRight className="w-4 h-4" />
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenDiscover}
            className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-black/[0.03] dark:hover:bg-white/[0.04] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-pink-500/12 text-pink-500 flex items-center justify-center">
                <Inbox className="w-4.5 h-4.5" />
              </span>
              <span className="text-[15px] font-medium">Discover People</span>
            </div>
            <ChevronRight className="w-4 h-4 text-neutral-400" />
          </button>
        </div>
      </div>

      {/* Settings & Privacy */}
      <div className="mt-5">
        <p className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#737373] dark:text-[#8E8E93] px-2 mb-2">
          Settings & Privacy
        </p>
        <div className="rounded-3xl bg-[#F5F5F7] dark:bg-[#121214] border-[0.5px] border-black/[0.06] dark:border-white/[0.08] divide-y divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden">
          <button
            type="button"
            disabled={bgChecking}
            onClick={() => void handleEnableInstantBackground()}
            className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-black/[0.03] dark:hover:bg-white/[0.04] transition-colors cursor-pointer active:scale-[0.99] disabled:opacity-60"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-full bg-[#0084FF]/12 dark:bg-[#3797F0]/18 text-[#0084FF] dark:text-[#3797F0] flex items-center justify-center shrink-0">
                <BatteryCharging className="w-[18px] h-[18px]" strokeWidth={1.75} />
              </span>
              <div className="text-left min-w-0">
                <p className="text-[15px] font-medium leading-tight truncate">
                  Enable Instant Background Messages
                </p>
                <p className="text-[11.5px] text-[#737373] dark:text-[#8E8E93] truncate">
                  {bgStatus.permissionGranted && bgStatus.batteryAcknowledged
                    ? 'Active · Unrestricted delivery enabled'
                    : bgStatus.permissionGranted
                      ? 'Tap to allow Unrestricted battery mode'
                      : 'Allow alerts & ignore battery limits'}
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#737373] dark:text-[#8E8E93] shrink-0" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={() => setSubView('blocked')}
            className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-black/[0.03] dark:hover:bg-white/[0.04] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-red-500/12 text-red-500 flex items-center justify-center">
                <Ban className="w-4.5 h-4.5" />
              </span>
              <span className="text-[15px] font-medium">Blocked Users</span>
            </div>
            <div className="flex items-center gap-2 text-neutral-400">
              {blockedItems.length > 0 && (
                <span className="text-xs font-mono-tabular font-semibold text-red-500">
                  {blockedItems.length}
                </span>
              )}
              <ChevronRight className="w-4 h-4" />
            </div>
          </button>

          <div className="flex items-center justify-between px-4 py-3.5">
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-[#30D158]/15 text-[#30D158] flex items-center justify-center">
                <CircleCheck className="w-4.5 h-4.5" />
              </span>
              <div>
                <p className="text-[15px] font-medium leading-tight">Active Status</p>
                <p className="text-[11.5px] text-neutral-500 dark:text-[#A1A1AA]">
                  {activeStatusOn ? 'Visible to friends' : 'Hidden'}
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={activeStatusOn}
              onClick={() => onToggleActiveStatus(!activeStatusOn)}
              className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
                activeStatusOn ? 'bg-[#30D158]' : 'bg-neutral-300 dark:bg-neutral-700'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  activeStatusOn ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setCurrentPinInput('');
              setNewPinInput('');
              setConfirmPinInput('');
              setPinError('');
              setPinSuccess('');
              setShowChangePin(true);
            }}
            className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-black/[0.03] dark:hover:bg-white/[0.04] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-[#007AFF]/12 text-[#007AFF] flex items-center justify-center">
                <KeyRound className="w-4.5 h-4.5" />
              </span>
              <div className="text-left">
                <p className="text-[15px] font-medium leading-tight">Change Login PIN</p>
                <p className="text-[11.5px] text-neutral-500 dark:text-[#A1A1AA]">
                  Update your 4-digit account PIN
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-neutral-400" />
          </button>

          <div className="flex items-center justify-between px-4 py-3.5">
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-violet-500/12 text-violet-500 flex items-center justify-center">
                <Lock className="w-4.5 h-4.5" />
              </span>
              <div>
                <p className="text-[15px] font-medium leading-tight">App Lock</p>
                <p className="text-[11.5px] text-neutral-500 dark:text-[#A1A1AA]">
                  {appLockEnabled ? '4-digit PIN required on open' : 'Off'}
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={appLockEnabled}
              onClick={() => {
                if (appLockEnabled) {
                  onSetAppLock(false);
                } else {
                  setLockPinInput('');
                  setLockPinConfirm('');
                  setLockPinError('');
                  setShowAppLockSetup(true);
                }
              }}
              className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
                appLockEnabled ? 'bg-violet-500' : 'bg-neutral-300 dark:bg-neutral-700'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  appLockEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSubView('sound')}
            className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-black/[0.03] dark:hover:bg-white/[0.04] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-sky-500/12 text-sky-500 flex items-center justify-center">
                <Bell className="w-4.5 h-4.5" />
              </span>
              <div className="text-left">
                <p className="text-[15px] font-medium leading-tight">Sound & Ringtones</p>
                <p className="text-[11.5px] text-neutral-500 dark:text-[#94A3B8]">
                  {RINGTONE_OPTIONS.find((r) => r.id === selectedRingtone)?.name || 'Havyn Signature'} · {soundFxEnabled ? 'Effects On' : 'Effects Off'}
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-neutral-400" />
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-black/[0.03] dark:hover:bg-white/[0.04] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-amber-500/12 text-amber-500 flex items-center justify-center">
                {darkMode ? <Sun className="w-4.5 h-4.5" /> : <Moon className="w-4.5 h-4.5" />}
              </span>
              <span className="text-[15px] font-medium">Appearance</span>
            </div>
            <span className="text-xs font-semibold text-[#737373] dark:text-[#8E8E93]">
              {darkMode ? 'OLED Dark' : 'Pure Light'}
            </span>
          </button>

          {/* 3 Selectable Accent Presets */}
          <div className="px-4 py-3.5">
            <div className="flex items-center gap-3 mb-2.5">
              <span className="w-9 h-9 rounded-full bg-teal-500/12 text-teal-600 dark:text-teal-400 flex items-center justify-center">
                <Palette className="w-4.5 h-4.5" />
              </span>
              <div>
                <p className="text-[15px] font-medium leading-tight">Accent Preset</p>
                <p className="text-[11.5px] text-neutral-500 dark:text-[#94A3B8]">
                  Sent bubbles, badges & ambient glow
                </p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {ACCENT_PRESETS.map((preset) => {
                const selected = accentPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onSelectAccent(preset.id)}
                    className={`flex flex-col items-center gap-1.5 p-2 rounded-2xl border transition-all cursor-pointer active:scale-95 ${
                      selected
                        ? 'border-neutral-900 dark:border-white bg-black/[0.03] dark:bg-white/[0.08]'
                        : 'border-[#E5E7EB] dark:border-white/[0.08] hover:bg-black/[0.02] dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    <span
                      className="w-full h-7 rounded-xl shadow-sm"
                      style={{ backgroundImage: darkMode ? preset.darkGrad : preset.lightGrad }}
                    />
                    <span className="text-[11px] font-semibold truncate w-full text-center">
                      {preset.name.replace('Havyn ', '')}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* APK-Safe BYOK AI Access Key */}
          <button
            type="button"
            onClick={() => {
              setAiKeyInput(getStoredAiKey());
              setAiKeySavedNotice('');
              setShowAiKeyModal(true);
            }}
            className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-black/[0.03] dark:hover:bg-white/[0.04] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-indigo-500/12 text-indigo-500 flex items-center justify-center">
                <Sparkles className="w-4.5 h-4.5" />
              </span>
              <div className="text-left">
                <p className="text-[15px] font-medium leading-tight">AI Access Key</p>
                <p className="text-[11.5px] text-neutral-500 dark:text-[#94A3B8]">
                  {hasSavedAiKey ? 'Custom key saved for APK mode' : 'Optional BYOK for standalone APK'}
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-neutral-400" />
          </button>
        </div>
      </div>

      {/* Sign Out */}
      <button
        type="button"
        onClick={() => {
          triggerLightHaptic();
          onSignOut();
        }}
        className="w-full h-11 mt-6 rounded-2xl bg-[#F5F5F7] dark:bg-[#121214] border-[0.5px] border-black/[0.06] dark:border-white/[0.08] text-red-500 font-semibold text-sm flex items-center justify-center gap-2 hover:bg-red-50 dark:hover:bg-red-950/30 transition-all active:scale-[0.98] cursor-pointer"
      >
        <LogOut className="w-4 h-4" strokeWidth={1.75} />
        <span>Sign Out</span>
      </button>

      {/* Change Login PIN Modal */}
      {showChangePin && (
        <div
          onClick={() => setShowChangePin(false)}
          className="fixed inset-0 z-[120] bg-black/60 flex items-end sm:items-center justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-t-3xl sm:rounded-3xl liquid-glass-sheet sm:border sm:border-white/40 dark:sm:border-white/10 p-5 pb-8 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">Change Login PIN</h3>
              <button
                type="button"
                onClick={() => setShowChangePin(false)}
                className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-white/10 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {currentUser.pinHash && (
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={currentPinInput}
                onChange={(e) => setCurrentPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="Current 4-digit PIN"
                className="w-full h-11 px-4 rounded-2xl bg-[#F3F4F6] dark:bg-black/60 text-sm tracking-[0.25em] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/50"
              />
            )}
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={newPinInput}
              onChange={(e) => setNewPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="New 4-digit PIN"
              className="w-full h-11 px-4 rounded-2xl bg-[#F3F4F6] dark:bg-black/60 text-sm tracking-[0.25em] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/50"
            />
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={confirmPinInput}
              onChange={(e) => setConfirmPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="Confirm new PIN"
              className="w-full h-11 px-4 rounded-2xl bg-[#F3F4F6] dark:bg-black/60 text-sm tracking-[0.25em] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/50"
            />
            {pinError && <p className="text-xs font-medium text-red-500">{pinError}</p>}
            {pinSuccess && <p className="text-xs font-medium text-emerald-500">{pinSuccess}</p>}
            <button
              type="button"
              disabled={pinSaving}
              onClick={handleSaveNewLoginPin}
              className="w-full h-11 rounded-full bg-[#007AFF] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
            >
              {pinSaving ? 'Saving...' : 'Save New PIN'}
            </button>
          </div>
        </div>
      )}

      {/* App Lock Setup Modal */}
      {showAppLockSetup && (
        <div
          onClick={() => setShowAppLockSetup(false)}
          className="fixed inset-0 z-[120] bg-black/60 flex items-end sm:items-center justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-t-3xl sm:rounded-3xl liquid-glass-sheet sm:border sm:border-white/40 dark:sm:border-white/10 p-5 pb-8 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">Enable App Lock</h3>
              <button
                type="button"
                onClick={() => setShowAppLockSetup(false)}
                className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-white/10 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-neutral-500 dark:text-[#A1A1AA]">
              Set a 4-digit passcode that will be requested whenever Havyn Chat opens on this device.
            </p>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={lockPinInput}
              onChange={(e) => setLockPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="Choose 4-digit passcode"
              className="w-full h-11 px-4 rounded-2xl bg-[#F3F4F6] dark:bg-black/60 text-sm tracking-[0.25em] focus:outline-none focus:ring-2 focus:ring-violet-500/50"
            />
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={lockPinConfirm}
              onChange={(e) => setLockPinConfirm(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="Confirm passcode"
              className="w-full h-11 px-4 rounded-2xl bg-[#F3F4F6] dark:bg-black/60 text-sm tracking-[0.25em] focus:outline-none focus:ring-2 focus:ring-violet-500/50"
            />
            {lockPinError && <p className="text-xs font-medium text-red-500">{lockPinError}</p>}
            <button
              type="button"
              onClick={handleEnableAppLock}
              className="w-full h-11 rounded-full bg-violet-600 text-white text-sm font-semibold cursor-pointer"
            >
              Turn On App Lock
            </button>
          </div>
        </div>
      )}

      {/* AI Access Key Modal (BYOK stored locally for Android APK builds) */}
      {showAiKeyModal && (
        <div
          onClick={() => setShowAiKeyModal(false)}
          className="fixed inset-0 z-[120] bg-black/60 flex items-end sm:items-center justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-t-3xl sm:rounded-3xl liquid-glass-sheet sm:border sm:border-white/40 dark:sm:border-white/10 p-5 pb-8 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">AI Access Key</h3>
              <button
                type="button"
                onClick={() => setShowAiKeyModal(false)}
                className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-white/10 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-neutral-500 dark:text-[#94A3B8] leading-relaxed">
              Stored privately on this device only. Used automatically as a direct fallback when running Havyn Chat inside a standalone Android APK without the web proxy.
            </p>
            <input
              type="password"
              value={aiKeyInput}
              onChange={(e) => setAiKeyInput(e.target.value)}
              placeholder="Paste your access key..."
              className="w-full h-11 px-4 rounded-2xl bg-[#F1F5F9] dark:bg-black/60 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/40"
            />
            {aiKeySavedNotice && (
              <p className="text-xs font-medium text-emerald-500">{aiKeySavedNotice}</p>
            )}
            <div className="flex gap-2">
              {getStoredAiKey() && (
                <button
                  type="button"
                  onClick={() => {
                    saveStoredAiKey('');
                    setAiKeyInput('');
                    setAiKeySavedNotice('Saved key removed.');
                  }}
                  className="h-11 px-4 rounded-full bg-red-500/12 text-red-500 text-sm font-semibold cursor-pointer"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  saveStoredAiKey(aiKeyInput);
                  setAiKeySavedNotice(aiKeyInput.trim() ? 'Key saved locally!' : 'Key cleared.');
                  window.setTimeout(() => setShowAiKeyModal(false), 700);
                }}
                className="flex-1 h-11 rounded-full havyn-sent-gradient text-white text-sm font-semibold cursor-pointer"
              >
                Save Key
              </button>
            </div>
          </div>
        </div>
      )}

      {/* OEM Battery Optimization & Autostart Guide Modal */}
      {showBatteryGuide && (
        <div
          onClick={() => setShowBatteryGuide(false)}
          className="fixed inset-0 z-[125] bg-black/60 flex items-end sm:items-center justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-t-3xl sm:rounded-3xl bg-[#FFFFFF] dark:bg-[#121214] border-t-[0.5px] sm:border-[0.5px] border-black/[0.08] dark:border-white/[0.1] p-5 pb-8 space-y-3.5 text-[#0F0F0F] dark:text-[#F5F5F7]"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-full bg-[#0084FF]/12 dark:bg-[#3797F0]/18 text-[#0084FF] dark:text-[#3797F0] flex items-center justify-center shrink-0">
                  <BatteryCharging className="w-[18px] h-[18px]" strokeWidth={1.75} />
                </span>
                <h3 className="font-display text-[17px] font-bold tracking-[-0.015em]">
                  Instant Background Delivery
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowBatteryGuide(false)}
                aria-label="Close"
                className="w-8 h-8 rounded-full bg-[#F5F5F7] dark:bg-[#262626] flex items-center justify-center cursor-pointer active:scale-[0.96]"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="rounded-2xl bg-[#F5F5F7] dark:bg-[#1C1C1E] p-3 text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[#737373] dark:text-[#8E8E93]">Notifications</span>
                <span className={`font-semibold ${bgStatus.permissionGranted ? 'text-[#30D158]' : 'text-amber-500'}`}>
                  {bgStatus.permissionGranted ? 'Allowed' : 'Needs Permission'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#737373] dark:text-[#8E8E93]">Lock Screen Reply & Calls</span>
                <span className="font-semibold text-[#30D158]">Ready</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#737373] dark:text-[#8E8E93]">Battery Optimization</span>
                <span className="font-semibold text-[#0084FF] dark:text-[#3797F0]">
                  {bgStatus.isNativeAndroid ? 'Prompt Requested' : 'Android APK Only'}
                </span>
              </div>
            </div>

            <p className="text-xs text-[#737373] dark:text-[#8E8E93] leading-relaxed">
              To receive messages and incoming calls instantly even when Havyn Chat is swiped away:
            </p>

            <div className="space-y-2 text-xs leading-relaxed">
              <div className="rounded-2xl bg-[#F5F5F7] dark:bg-[#1C1C1E] px-3 py-2.5">
                <p className="font-semibold text-[#0F0F0F] dark:text-[#F5F5F7]">Xiaomi / Redmi / POCO</p>
                <p className="text-[#737373] dark:text-[#8E8E93]">
                  App Info → Battery saver → <span className="font-medium text-[#0F0F0F] dark:text-[#F5F5F7]">No restrictions</span> & turn on <span className="font-medium text-[#0F0F0F] dark:text-[#F5F5F7]">Autostart</span>.
                </p>
              </div>
              <div className="rounded-2xl bg-[#F5F5F7] dark:bg-[#1C1C1E] px-3 py-2.5">
                <p className="font-semibold text-[#0F0F0F] dark:text-[#F5F5F7]">Samsung Galaxy</p>
                <p className="text-[#737373] dark:text-[#8E8E93]">
                  App Info → Battery → <span className="font-medium text-[#0F0F0F] dark:text-[#F5F5F7]">Unrestricted</span>.
                </p>
              </div>
              <div className="rounded-2xl bg-[#F5F5F7] dark:bg-[#1C1C1E] px-3 py-2.5">
                <p className="font-semibold text-[#0F0F0F] dark:text-[#F5F5F7]">Realme / OPPO / OnePlus</p>
                <p className="text-[#737373] dark:text-[#8E8E93]">
                  App Info → Battery usage → Enable <span className="font-medium text-[#0F0F0F] dark:text-[#F5F5F7]">Allow background activity</span> & <span className="font-medium text-[#0F0F0F] dark:text-[#F5F5F7]">Auto-launch</span>.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowBatteryGuide(false)}
              className="w-full h-11 rounded-full bg-gradient-to-r from-[#0095F6] to-[#007AFF] dark:from-[#3797F0] dark:to-[#5B51D8] text-white text-sm font-semibold active:scale-[0.98] transition-transform cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
