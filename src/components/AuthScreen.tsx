import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, ArrowRight, Camera, Moon, ShieldCheck, Sun } from 'lucide-react';
import type { ChatUser } from '../types';
import { BUILT_IN_CONTACTS } from '../data/builtInContacts';
import { rtdb } from '../services/firebaseRtdb';
import { Avatar } from './Avatar';
import {
  compressImageUnderLimit,
  generateHavynId,
  generateUserId,
  getOrCreateDeviceId,
  hashPin,
} from '../utils/media';

interface AuthScreenProps {
  darkMode: boolean;
  onToggleTheme: () => void;
  onAuthenticated: (user: ChatUser) => void;
}

export function AuthScreen({ darkMode, onToggleTheme, onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<'signup' | 'login'>('signup');
  const [signupStep, setSignupStep] = useState<1 | 2>(1);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const [pendingUser, setPendingUser] = useState<ChatUser | null>(null);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  const normalizedUsername = username
    .trim()
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9_.]/g, '');

  const handleAvatarPick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const { dataUrl } = await compressImageUnderLimit(file, 54 * 1024, 512);
      setAvatarPreview(dataUrl);
    } catch {
      setError('Could not process that photo. You can skip and add one later.');
    }
  };

  const handleFinishStep2 = async (useAvatar: boolean) => {
    if (!pendingUser) return;
    setSubmitting(true);
    setError(null);
    try {
      const latestUsers = await rtdb.getAllUsers();
      const handleLower = pendingUser.username.toLowerCase();
      const takenNow =
        BUILT_IN_CONTACTS.some((b) => b.username.toLowerCase() === handleLower) ||
        latestUsers.some((u) => u.username?.toLowerCase() === handleLower);
      if (takenNow) {
        setError(`@${pendingUser.username} was just taken. Please go back and choose another handle.`);
        setSubmitting(false);
        return;
      }
      const finalUser: ChatUser = {
        ...pendingUser,
        avatar: useAvatar && avatarPreview ? avatarPreview : '',
        isOnline: true,
        lastSeen: Date.now(),
      };
      await Promise.all([
        rtdb.saveUser(finalUser),
        rtdb.saveAdminRegistryUser(finalUser).catch(() => {}),
      ]);
      onAuthenticated(finalUser);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Connection failed.';
      setError(`Could not save your profile. ${msg}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'signup' && fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (normalizedUsername.length < 3) {
      setError('Username must be at least 3 characters.');
      return;
    }
    if (!/^\d{4}$/.test(pin)) {
      setError('Enter a 4-digit numeric PIN.');
      return;
    }

    setSubmitting(true);
    try {
      const existingUsers = await rtdb.getAllUsers();
      const matched = existingUsers.find(
        (u) => u.username?.toLowerCase() === normalizedUsername
      );
      const pinHash = await hashPin(pin);
      const deviceId = getOrCreateDeviceId();

      if (mode === 'login') {
        if (!matched) {
          setError(`No account found for @${normalizedUsername}. Create one instead.`);
          setSubmitting(false);
          return;
        }
        if (matched.pinHash && matched.pinHash !== pinHash) {
          setError('Incorrect 4-digit PIN. Please try again.');
          setSubmitting(false);
          return;
        }
        const updated: ChatUser = {
          ...matched,
          deviceId,
          isOnline: true,
          lastSeen: Date.now(),
        };
        await Promise.all([
          rtdb.patchUser(updated.userId, {
            deviceId,
            isOnline: true,
            lastSeen: updated.lastSeen,
          }),
          rtdb.saveAdminRegistryUser(updated).catch(() => {}),
        ]);
        onAuthenticated(updated);
      } else {
        const reservedBuiltIn = BUILT_IN_CONTACTS.some(
          (b) => b.username.toLowerCase() === normalizedUsername
        );
        if (matched || reservedBuiltIn) {
          setError(`@${normalizedUsername} is already taken. Sign in or pick another handle.`);
          setSubmitting(false);
          return;
        }
        const now = Date.now();
        const draftUser: ChatUser = {
          userId: generateUserId(normalizedUsername),
          havynId: generateHavynId(),
          deviceId,
          fullName: fullName.trim(),
          username: normalizedUsername,
          pinHash,
          bio: '',
          avatar: '',
          quickNote: '',
          quickNoteUpdatedAt: 0,
          showActiveStatus: true,
          isOnline: true,
          lastSeen: now,
          createdAt: now,
          friends: {},
        };
        setPendingUser(draftUser);
        setAvatarPreview('');
        setSignupStep(2);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Connection failed.';
      setError(`Could not connect to Havyn servers. ${msg}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-full w-full flex flex-col justify-between ambient-canvas text-[#0F172A] dark:text-[#F8FAFC] px-6 pt-[max(env(safe-area-inset-top),28px)] pb-[max(env(safe-area-inset-bottom),20px)] overflow-y-auto">
      {/* Top Bar */}
      <div className="w-full max-w-md mx-auto flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-[10px] havyn-sent-gradient flex items-center justify-center shadow-sm">
            <svg
              viewBox="0 0 24 24"
              className="w-4.5 h-4.5 text-white"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
            </svg>
          </div>
          <span className="font-display font-bold text-lg tracking-tight">Havyn Chat</span>
        </div>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Toggle color theme"
          className="w-10 h-10 rounded-full flex items-center justify-center bg-white dark:bg-[#15171C] border border-[#E5E7EB] dark:border-white/10 text-neutral-700 dark:text-neutral-300 shadow-sm cursor-pointer"
        >
          {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>

      <AnimatePresence mode="wait">
        {mode === 'signup' && signupStep === 2 && pendingUser ? (
          /* STEP 2: Optional Profile Picture with prominent Skip / Next */
          <motion.div
            key="signup-step-2"
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-md mx-auto my-auto py-8 text-center"
          >
            <button
              type="button"
              onClick={() => {
                setSignupStep(1);
                setError(null);
              }}
              className="mb-6 inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500 hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to details</span>
            </button>

            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] havyn-accent-text mb-1.5">
              Step 2 of 2 · Optional
            </p>
            <h1 className="font-display text-3xl font-bold tracking-tight">
              Add a profile photo
            </h1>
            <p className="mt-2 text-sm text-neutral-500 dark:text-[#94A3B8] max-w-xs mx-auto">
              Help friends recognize you right away. No API key needed — skip anytime and jump straight into your inbox.
            </p>

            <div className="my-8 flex flex-col items-center">
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                className="relative group cursor-pointer active:scale-95 transition-transform"
              >
                <Avatar
                  src={avatarPreview}
                  name={pendingUser.fullName}
                  seed={pendingUser.userId}
                  className="!w-28 !h-28 !text-3xl shadow-xl ring-4 ring-white dark:ring-[#15171C]"
                />
                <span className="absolute bottom-1 right-1 w-9 h-9 rounded-full havyn-sent-gradient text-white flex items-center justify-center shadow-lg ring-2 ring-[#FBFBFD] dark:ring-[#050507]">
                  <Camera className="w-4 h-4" />
                </span>
              </button>
              <p className="mt-3 text-xs font-mono-tabular text-neutral-500 dark:text-[#94A3B8]">
                {pendingUser.havynId} · @{pendingUser.username}
              </p>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarPick}
                className="hidden"
              />
            </div>

            {error && (
              <div className="mb-4 px-4 py-3 rounded-2xl bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 text-sm">
                {error}
              </div>
            )}

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleFinishStep2(false)}
                className="flex-1 h-12 rounded-2xl bg-white dark:bg-[#15171C] border border-[#E5E7EB] dark:border-white/10 text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] cursor-pointer disabled:opacity-50"
              >
                Skip
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleFinishStep2(Boolean(avatarPreview))}
                className="flex-1 h-12 rounded-2xl havyn-sent-gradient text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-md cursor-pointer disabled:opacity-50"
              >
                <span>{submitting ? 'Entering...' : 'Next'}</span>
                {!submitting && <ArrowRight className="w-4 h-4" />}
              </button>
            </div>
          </motion.div>
        ) : (
          /* STEP 1: Full Name, @username & 4-digit PIN */
          <motion.div
            key="signup-step-1"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-md mx-auto my-auto py-8"
          >
            <div className="mb-7">
              {mode === 'signup' && (
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] havyn-accent-text mb-1.5">
                  Step 1 of 2 · Fast Signup
                </p>
              )}
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
                {mode === 'signup' ? 'Private messaging, distilled.' : 'Welcome back.'}
              </h1>
              <p className="mt-2.5 text-[15px] text-neutral-500 dark:text-[#94A3B8] leading-relaxed">
                {mode === 'signup'
                  ? 'Just your name, @username, and a 4-digit PIN — chat, notes, music, and calls work immediately with no API key.'
                  : 'Sign in with your @username and 4-digit PIN to resume your conversations.'}
              </p>
            </div>

            {/* Segmented Mode Switch */}
            <div className="grid grid-cols-2 p-1 rounded-xl bg-black/[0.045] dark:bg-[#15171C] mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setSignupStep(1);
                  setError(null);
                }}
                className={`py-2.5 text-sm font-semibold rounded-[10px] transition-all cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-white dark:bg-[#23262F] text-[#0F172A] dark:text-white shadow-sm'
                    : 'text-neutral-500 dark:text-[#94A3B8]'
                }`}
              >
                New Account
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setSignupStep(1);
                  setError(null);
                }}
                className={`py-2.5 text-sm font-semibold rounded-[10px] transition-all cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white dark:bg-[#23262F] text-[#0F172A] dark:text-white shadow-sm'
                    : 'text-neutral-500 dark:text-[#94A3B8]'
                }`}
              >
                Sign In
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'signup' && (
                <div>
                  <label className="block text-xs font-medium text-neutral-500 dark:text-[#94A3B8] mb-1.5 ml-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Maya Lin"
                    autoComplete="name"
                    maxLength={40}
                    className="w-full h-12 px-4 rounded-2xl bg-white dark:bg-[#15171C] border border-[#E5E7EB] dark:border-white/10 text-[15px] text-[#0F172A] dark:text-white placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-teal-500/40 transition-all"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-neutral-500 dark:text-[#94A3B8] mb-1.5 ml-1">
                  Username
                </label>
                <div className="relative flex items-center">
                  <span className="absolute left-4 text-[15px] font-medium text-neutral-400 select-none">
                    @
                  </span>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value.replace(/\s/g, ''))}
                    placeholder="mayalin"
                    autoComplete="username"
                    autoCapitalize="none"
                    maxLength={24}
                    className="w-full h-12 pl-9 pr-4 rounded-2xl bg-white dark:bg-[#15171C] border border-[#E5E7EB] dark:border-white/10 text-[15px] text-[#0F172A] dark:text-white placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-teal-500/40 transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-500 dark:text-[#94A3B8] mb-1.5 ml-1">
                  4-Digit PIN
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  pattern="\d{4}"
                  maxLength={4}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="••••"
                  className="w-full h-12 px-4 rounded-2xl bg-white dark:bg-[#15171C] border border-[#E5E7EB] dark:border-white/10 text-[18px] tracking-[0.45em] font-mono-tabular text-[#0F172A] dark:text-white placeholder:tracking-[0.2em] placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-teal-500/40 transition-all"
                />
              </div>

              {error && (
                <div className="px-4 py-3 rounded-2xl bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 text-sm">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-12 mt-2 rounded-2xl havyn-sent-gradient hover:brightness-110 active:scale-[0.985] text-white font-semibold text-[15px] flex items-center justify-center gap-2 transition-all disabled:opacity-60 shadow-md cursor-pointer"
              >
                <span>
                  {submitting
                    ? mode === 'signup'
                      ? 'Checking handle...'
                      : 'Signing in...'
                    : mode === 'signup'
                      ? 'Continue'
                      : 'Sign In'}
                </span>
                {!submitting && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Footer Note */}
      <div className="w-full max-w-md mx-auto flex items-center justify-center gap-2 text-xs text-neutral-400 dark:text-[#64748B]">
        <ShieldCheck className="w-3.5 h-3.5" />
        <span>Synced via Havyn Realtime Cloud · Unique ID assigned per device</span>
      </div>
    </div>
  );
}
