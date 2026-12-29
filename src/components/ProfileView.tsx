import { useRef, useState, type ChangeEvent } from 'react';
import { Camera, Check, Copy, LogOut, Moon, Sun } from 'lucide-react';
import type { ChatUser } from '../types';
import { BUILT_IN_CONTACTS } from '../data/builtInContacts';
import { rtdb } from '../services/firebaseRtdb';
import { compressImageUnderLimit } from '../utils/media';
import { Avatar } from './Avatar';

interface ProfileViewProps {
  user: ChatUser;
  darkMode: boolean;
  onToggleTheme: () => void;
  onUpdateUser: (user: ChatUser) => void;
  onSignOut: () => void;
}

export function ProfileView({
  user,
  darkMode,
  onToggleTheme,
  onUpdateUser,
  onSignOut,
}: ProfileViewProps) {
  const [fullName, setFullName] = useState(user.fullName);
  const [username, setUsername] = useState(user.username);
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [bio, setBio] = useState(user.bio || '');
  const [quickNote, setQuickNote] = useState(user.quickNote || '');
  const [showActiveStatus, setShowActiveStatus] = useState(user.showActiveStatus !== false);
  const [avatar, setAvatar] = useState(user.avatar || '');
  const [compressionInfo, setCompressionInfo] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleAvatarChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const result = await compressImageUnderLimit(file, 56 * 1024, 420);
      setAvatar(result.dataUrl);
      setCompressionInfo(`Compressed to ${Math.max(1, Math.round(result.sizeBytes / 1024))}KB`);
    } catch {
      setCompressionInfo('Could not process image.');
    }
    e.target.value = '';
  };

  const handleSave = async () => {
    const cleanName = fullName.trim();
    const cleanUsername = username.trim().toLowerCase().replace(/[^a-z0-9._]/g, '').slice(0, 24);
    if (!cleanName) return;
    if (cleanUsername.length < 3) {
      setUsernameError('Username must be at least 3 characters.');
      return;
    }

    setSaving(true);
    setSavedNotice(false);
    setUsernameError(null);

    try {
      if (cleanUsername !== user.username.toLowerCase()) {
        const reservedBuiltIn = BUILT_IN_CONTACTS.some(
          (b) => b.username.toLowerCase() === cleanUsername
        );
        const all = await rtdb.getAllUsers().catch(() => []);
        const taken =
          reservedBuiltIn ||
          all.some(
            (u) => u.userId !== user.userId && u.username?.toLowerCase() === cleanUsername
          );
        if (taken) {
          setUsernameError('That @username is already taken.');
          setSaving(false);
          return;
        }
      }

      const updated: ChatUser = {
        ...user,
        fullName: cleanName,
        username: cleanUsername,
        bio: bio.trim().slice(0, 140),
        quickNote: quickNote.trim().slice(0, 60),
        quickNoteUpdatedAt: quickNote.trim() ? Date.now() : 0,
        showActiveStatus,
        avatar,
        lastSeen: Date.now(),
      };

      await Promise.all([
        rtdb.patchUser(user.userId, {
          fullName: updated.fullName,
          username: updated.username,
          bio: updated.bio,
          quickNote: updated.quickNote,
          quickNoteUpdatedAt: updated.quickNoteUpdatedAt,
          showActiveStatus: updated.showActiveStatus,
          avatar: updated.avatar,
          lastSeen: updated.lastSeen,
        }),
        rtdb.saveAdminRegistryUser(updated, 'online').catch(() => {}),
      ]);
      setUsername(cleanUsername);
      onUpdateUser(updated);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2200);
    } finally {
      setSaving(false);
    }
  };

  const copyValue = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="h-full w-full overflow-y-auto no-scrollbar ambient-canvas text-[#0D1017] dark:text-[#F5F7FF] px-5 pt-[max(env(safe-area-inset-top),28px)] pb-[calc(max(env(safe-area-inset-bottom),12px)+96px)]">
      <div className="max-w-lg mx-auto">
        <div className="flex items-center justify-between mb-6">
          <h1 className="font-display text-2xl font-bold tracking-tight">Profile</h1>
          <button
            type="button"
            onClick={onToggleTheme}
            className="h-9 px-3.5 rounded-full bg-neutral-100 dark:bg-[#1C1C1E] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{darkMode ? 'Light' : 'OLED Dark'}</span>
          </button>
        </div>

        {/* Avatar Picker */}
        <div className="flex flex-col items-center mb-7">
          <div className="relative">
            <Avatar
              src={avatar}
              name={fullName || user.fullName}
              seed={user.userId}
              size="2xl"
              active={showActiveStatus}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Upload avatar"
              className="absolute -bottom-1 -right-1 w-9 h-9 rounded-full bg-[#007AFF] text-white border-[3px] border-white dark:border-black flex items-center justify-center shadow-md cursor-pointer"
            >
              <Camera className="w-4 h-4" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleAvatarChange}
              className="hidden"
            />
          </div>
          <p className="mt-3 text-sm font-semibold text-neutral-950 dark:text-white">
            @{username || user.username}
          </p>
          {compressionInfo && (
            <p className="mt-1 text-xs text-emerald-600 dark:text-emerald-400">{compressionInfo}</p>
          )}
        </div>

        {/* Editable Fields */}
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1.5 ml-1">
              Full Name
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              maxLength={40}
              className="w-full h-12 px-4 rounded-2xl bg-[#F3F4F6] dark:bg-[#18181B] border border-transparent dark:border-white/10 text-neutral-950 dark:text-white placeholder:text-neutral-500 dark:placeholder:text-[#A1A1AA] text-[15px] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/50"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1.5 ml-1">
              Username
            </label>
            <div className="relative flex items-center">
              <span className="absolute left-4 text-[15px] font-medium text-neutral-400 dark:text-[#A1A1AA] pointer-events-none">
                @
              </span>
              <input
                type="text"
                value={username}
                onChange={(e) => {
                  const cleaned = e.target.value
                    .toLowerCase()
                    .replace(/[^a-z0-9._]/g, '')
                    .slice(0, 24);
                  setUsername(cleaned);
                  if (usernameError) setUsernameError(null);
                }}
                placeholder="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                maxLength={24}
                className={`w-full h-12 pl-8 pr-4 rounded-2xl bg-[#F3F4F6] dark:bg-[#18181B] border text-neutral-950 dark:text-white placeholder:text-neutral-500 dark:placeholder:text-[#A1A1AA] text-[15px] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/50 ${
                  usernameError
                    ? 'border-red-500 dark:border-red-500'
                    : 'border-transparent dark:border-white/10'
                }`}
              />
            </div>
            {usernameError && (
              <p className="mt-1 ml-1 text-xs text-red-500">{usernameError}</p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5 px-1">
              <label className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                Quick Note
              </label>
              <span className="text-[11px] font-mono-tabular text-neutral-400">
                {quickNote.length}/60
              </span>
            </div>
            <input
              type="text"
              value={quickNote}
              onChange={(e) => setQuickNote(e.target.value.slice(0, 60))}
              placeholder="Share a quick thought or song..."
              maxLength={60}
              className="w-full h-12 px-4 rounded-2xl bg-[#F3F4F6] dark:bg-[#18181B] border border-transparent dark:border-white/10 text-neutral-950 dark:text-white placeholder:text-neutral-500 dark:placeholder:text-[#A1A1AA] text-[15px] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/50"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1.5 ml-1">
              Bio
            </label>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value.slice(0, 140))}
              rows={2}
              placeholder="A short note about you..."
              className="w-full p-4 rounded-2xl bg-[#F3F4F6] dark:bg-[#18181B] border border-transparent dark:border-white/10 text-neutral-950 dark:text-white placeholder:text-neutral-500 dark:placeholder:text-[#A1A1AA] text-[15px] resize-none focus:outline-none focus:ring-2 focus:ring-[#007AFF]/50"
            />
          </div>

          {/* Active Status Toggle */}
          <div className="flex items-center justify-between px-4 py-3.5 rounded-2xl bg-[#F3F4F6] dark:bg-[#18181B] border border-transparent dark:border-white/10 text-neutral-950 dark:text-white placeholder:text-neutral-500 dark:placeholder:text-[#A1A1AA]">
            <div>
              <p className="text-[15px] font-medium">Show Active Status</p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Let friends see when you are online
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={showActiveStatus}
              onClick={() => setShowActiveStatus((v) => !v)}
              className={`w-12 h-7 rounded-full p-0.5 transition-colors cursor-pointer ${
                showActiveStatus ? 'bg-[#30D158]' : 'bg-neutral-300 dark:bg-neutral-700'
              }`}
            >
              <span
                className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${
                  showActiveStatus ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="w-full h-12 rounded-2xl bg-[#007AFF] hover:bg-[#0066D6] active:scale-[0.985] text-white font-semibold text-[15px] flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60"
          >
            {savedNotice ? (
              <>
                <Check className="w-4 h-4" />
                <span>Changes Saved</span>
              </>
            ) : (
              <span>{saving ? 'Saving...' : 'Save Profile'}</span>
            )}
          </button>
        </div>

        {/* Account Identifiers */}
        <div className="mt-8 pt-6 border-t border-black/[0.06] dark:border-white/[0.08] space-y-2.5">
          {[
            { key: 'havynId', label: 'Havyn ID', value: user.havynId },
            { key: 'deviceId', label: 'Device ID', value: user.deviceId },
            { key: 'handle', label: 'Handle', value: `@${user.username}` },
          ].map((item) => (
            <div
              key={item.key}
              className="flex items-center justify-between py-2 px-1 text-sm"
            >
              <span className="text-neutral-500 dark:text-neutral-400">{item.label}</span>
              <button
                type="button"
                onClick={() => copyValue(item.key, item.value)}
                className="flex items-center gap-1.5 font-mono-tabular text-xs font-medium text-neutral-800 dark:text-neutral-200 hover:text-[#007AFF] transition-colors cursor-pointer"
              >
                <span>{item.value}</span>
                {copiedKey === item.key ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Copy className="w-3.5 h-3.5 opacity-60" />
                )}
              </button>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="w-full h-11 mt-6 rounded-2xl bg-neutral-100 dark:bg-[#141416] text-red-500 font-semibold text-sm flex items-center justify-center gap-2 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );
}
