import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ShieldAlert, Wrench, Download, X, Ban, Megaphone, Clock } from 'lucide-react';
import {
  APP_VERSION,
  type ChatUser,
  type ControlPopup,
  type HavynControls,
  type NoticeBannerPayload,
} from '../types';

interface ControlOverlaysProps {
  controls: HavynControls | null;
  currentUser?: ChatUser | null;
  userId?: string;
  deviceId?: string;
  dismissedPopupIds: string[];
  onDismissPopup: (id: string) => void;
  dismissedUpdateVersion: string | null;
  onDismissUpdate: (version: string) => void;
}

interface ActiveBanInfo {
  banned: boolean;
  reason?: string;
  permanent?: boolean;
  expiresAtMs?: number;
}

function parseExpiresAtMs(raw: unknown): number | undefined {
  if (raw === null || raw === undefined || raw === '' || raw === false) return undefined;
  let num = typeof raw === 'number' ? raw : Number(raw);
  if ((!Number.isFinite(num) || num <= 0) && typeof raw === 'string') {
    const parsedDate = Date.parse(raw);
    if (Number.isFinite(parsedDate) && parsedDate > 0) {
      num = parsedDate;
    }
  }
  if (!Number.isFinite(num) || num <= 0) return undefined;
  return num < 1e12 ? num * 1000 : num;
}

function formatCountdownMMSS(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getBanInfo(
  controls: HavynControls | null,
  currentUser: ChatUser | null | undefined,
  userId: string | undefined,
  deviceId: string | undefined,
  nowMs: number
): ActiveBanInfo {
  if (!controls || typeof controls !== 'object') return { banned: false };

  const myIds = [
    currentUser?.id,
    currentUser?.userId,
    currentUser?.havynId,
    currentUser?.username,
    currentUser?.name,
    currentUser?.fullName,
    currentUser?.username ? `u_${currentUser.username}` : '',
    userId,
    deviceId,
  ]
    .filter(Boolean)
    .map((v) => String(v).trim().toLowerCase());

  if (myIds.length === 0) return { banned: false };
  const myIdSet = new Set(myIds);
  const matchesTarget = (candidate: unknown): boolean => {
    if (candidate === null || candidate === undefined) return false;
    const norm = String(candidate).trim().toLowerCase();
    if (!norm) return false;
    return norm === 'all' || myIdSet.has(norm);
  };

  const defaultReason =
    typeof controls.banReason === 'string' && controls.banReason.trim()
      ? controls.banReason.trim()
      : undefined;

  const extractReason = (entry: unknown): string | undefined => {
    if (typeof entry === 'string' && entry.trim() && entry.trim().toLowerCase() !== 'true') {
      return entry.trim();
    }
    if (entry && typeof entry === 'object') {
      const obj = entry as Record<string, unknown>;
      const candidate = obj.reason || obj.banReason || obj.message || obj.note;
      if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
    }
    return defaultReason;
  };

  // Legacy bannedUsers / bannedDevices arrays (case-insensitive)
  const legacyLists = [
    ...(Array.isArray(controls.bannedUsers) ? controls.bannedUsers : []),
    ...(Array.isArray(controls.bannedDevices) ? controls.bannedDevices : []),
  ];
  for (const val of legacyLists) {
    if (matchesTarget(val)) {
      return { banned: true, reason: defaultReason, permanent: true };
    }
  }

  // Normalize Firebase controls.bans whether Array or Object map
  const banEntries: Array<{ key?: string; value: unknown }> = Array.isArray(controls.bans)
    ? controls.bans.map((value) => ({ value }))
    : controls.bans && typeof controls.bans === 'object'
      ? Object.entries(controls.bans).map(([key, value]) => ({ key, value }))
      : [];

  // Also ensure Object.values path works seamlessly when entries are structured objects
  if (banEntries.length === 0 && controls.bans && typeof controls.bans === 'object') {
    for (const value of Object.values(controls.bans)) {
      banEntries.push({ value });
    }
  }

  for (const { key, value } of banEntries) {
    if (!value) continue;

    if (typeof value === 'string' || typeof value === 'boolean') {
      if (matchesTarget(typeof value === 'string' ? value : key) || (value === true && matchesTarget(key))) {
        return { banned: true, reason: extractReason(value), permanent: true };
      }
      continue;
    }

    if (typeof value === 'object') {
      const ban = value as Record<string, unknown>;
      if (ban.active === false) continue;

      const hit =
        matchesTarget(ban.userId) ||
        matchesTarget(ban.id) ||
        matchesTarget(ban.targetId) ||
        matchesTarget(ban.username) ||
        matchesTarget(ban.deviceId) ||
        matchesTarget(key);

      if (!hit) continue;

      const isPermanent = ban.permanent === true;
      const expiresAtMs = isPermanent ? undefined : parseExpiresAtMs(ban.expiresAt);

      if (isPermanent || !expiresAtMs || expiresAtMs > nowMs) {
        return {
          banned: true,
          reason: extractReason(ban),
          permanent: isPermanent || !expiresAtMs,
          expiresAtMs: isPermanent ? undefined : expiresAtMs,
        };
      }
    }
  }

  return { banned: false };
}

function findTargetedPopup(
  controls: HavynControls | null,
  currentUser: ChatUser | null | undefined,
  userId?: string,
  deviceId?: string,
  dismissedIds: string[] = []
): ControlPopup | null {
  if (!controls || typeof controls !== 'object') return null;
  const candidates: ControlPopup[] = [];
  if (controls.popup && typeof controls.popup === 'object') candidates.push(controls.popup);
  if (Array.isArray(controls.popups)) {
    for (const item of controls.popups) {
      if (item && typeof item === 'object') candidates.push(item);
    }
  } else if (controls.popups && typeof controls.popups === 'object') {
    for (const [id, p] of Object.entries(controls.popups)) {
      if (p && typeof p === 'object') candidates.push({ id, ...p });
    }
  }
  const myIds = new Set(
    [
      currentUser?.id,
      currentUser?.userId,
      currentUser?.havynId,
      currentUser?.username,
      userId,
      deviceId,
    ]
      .filter(Boolean)
      .map((v) => String(v).trim().toLowerCase())
  );

  for (const p of candidates) {
    if (!p || p.enabled === false) continue;
    const title = typeof p.title === 'string' ? p.title : '';
    const message = typeof p.message === 'string' ? p.message : '';
    const pid = (typeof p.id === 'string' && p.id) || `${title}-${message}`;
    if (dismissedIds.includes(pid)) continue;
    const targetUserNorm = p.targetUserId ? String(p.targetUserId).trim().toLowerCase() : '';
    const targetDeviceNorm = p.targetDeviceId ? String(p.targetDeviceId).trim().toLowerCase() : '';
    const matchesTarget =
      (!targetUserNorm && !targetDeviceNorm) ||
      (targetUserNorm && (targetUserNorm === 'all' || myIds.has(targetUserNorm))) ||
      (targetDeviceNorm && myIds.has(targetDeviceNorm));
    if (matchesTarget && (title || message)) {
      return { ...p, id: pid, title, message };
    }
  }
  return null;
}

function extractNoticeFromPayload(payload?: NoticeBannerPayload | null): string {
  if (!payload) return '';
  if (typeof payload === 'string') return payload.trim();
  if (typeof payload === 'object') {
    if (payload.enabled !== true) return '';
    const candidate =
      typeof payload.text === 'string'
        ? payload.text
        : typeof payload.message === 'string'
          ? payload.message
          : '';
    return candidate.trim();
  }
  return '';
}

export function resolveNoticeBannerText(
  input?: HavynControls | NoticeBannerPayload | null
): string {
  if (!input) return '';
  if (typeof input === 'string') return input.trim();
  if (typeof input === 'object') {
    if ('noticeBanner' in input || 'notice' in input) {
      const ctrl = input as HavynControls;
      return (
        extractNoticeFromPayload(ctrl.noticeBanner) ||
        extractNoticeFromPayload(ctrl.notice)
      );
    }
    return extractNoticeFromPayload(input as NoticeBannerPayload);
  }
  return '';
}

export function NoticeBanner({
  controls,
  message,
}: {
  controls?: HavynControls | null;
  message?: NoticeBannerPayload | null;
}) {
  const text = resolveNoticeBannerText(controls ?? message);
  if (!text) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="notice-banner-fixed bg-[#007AFF] text-white shadow-md"
    >
      <div className="h-[44px] px-4 flex items-center justify-center gap-2 text-xs font-semibold">
        <Megaphone className="w-3.5 h-3.5 shrink-0" />
        <span className="truncate">{text}</span>
      </div>
    </div>
  );
}

export function ControlOverlays({
  controls,
  currentUser,
  userId,
  deviceId,
  dismissedPopupIds,
  onDismissPopup,
  dismissedUpdateVersion,
  onDismissUpdate,
}: ControlOverlaysProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  const banInfo = getBanInfo(controls, currentUser, userId, deviceId, nowMs);
  const hasActiveTimedBan = Boolean(
    banInfo.banned && !banInfo.permanent && banInfo.expiresAtMs
  );

  useEffect(() => {
    if (!hasActiveTimedBan) return;
    setNowMs(Date.now());
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => {
      window.clearInterval(timer);
    };
  }, [hasActiveTimedBan]);

  if (!controls) return null;

  // 1. Kill Switch
  if (controls.appEnabled === false) {
    return (
      <div className="fixed inset-0 ban-overlay-z bg-white dark:bg-[#0B0C0E] flex flex-col items-center justify-center px-8 text-center">
        <div className="w-16 h-16 rounded-3xl bg-red-50 dark:bg-red-950/50 text-red-500 flex items-center justify-center mb-5">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="font-display text-2xl font-bold text-neutral-950 dark:text-white">
          Havyn Chat Unavailable
        </h2>
        <p className="mt-2.5 text-sm text-neutral-500 dark:text-neutral-400 max-w-xs leading-relaxed">
          {controls.maintenanceMessage || 'This service has been temporarily disabled by the administrator.'}
        </p>
      </div>
    );
  }

  // 2. Ban enforcement (Permanent or Timed with live MM:SS countdown)
  if (banInfo.banned) {
    const remainingMs =
      !banInfo.permanent && banInfo.expiresAtMs
        ? Math.max(0, banInfo.expiresAtMs - nowMs)
        : null;

    return (
      <div className="fixed inset-0 ban-overlay-z bg-white dark:bg-[#0B0C0E] flex flex-col items-center justify-center px-8 text-center">
        <div className="w-16 h-16 rounded-3xl bg-red-50 dark:bg-red-950/40 text-red-500 flex items-center justify-center mb-5">
          <Ban className="w-8 h-8" />
        </div>
        <h2 className="font-display text-2xl font-bold text-neutral-950 dark:text-white">
          {remainingMs !== null ? 'Temporarily Suspended' : 'Account Suspended'}
        </h2>
        <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-300 max-w-xs leading-relaxed">
          Your account or device has been restricted from accessing Havyn Chat.
        </p>

        {remainingMs !== null && (
          <div className="mt-4 w-full max-w-xs rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-500/25 px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300">
              <Clock className="w-4 h-4 shrink-0" />
              <span className="text-xs font-bold uppercase tracking-wider">Time Remaining</span>
            </div>
            <span className="font-mono-tabular text-lg font-extrabold text-amber-700 dark:text-amber-300">
              {formatCountdownMMSS(remainingMs)}
            </span>
          </div>
        )}

        {banInfo.reason && (
          <div className="mt-3.5 w-full max-w-xs rounded-2xl bg-red-50/90 dark:bg-red-950/35 border border-red-500/20 px-4 py-3 text-left">
            <p className="text-[11px] font-bold uppercase tracking-wider text-red-600 dark:text-red-400">
              Reason
            </p>
            <p className="mt-1 text-[13.5px] font-medium text-neutral-900 dark:text-white leading-snug">
              {banInfo.reason}
            </p>
          </div>
        )}

        {deviceId && (
          <p className="mt-4 font-mono-tabular text-xs text-neutral-400">
            Device ID: {deviceId}
          </p>
        )}
      </div>
    );
  }

  // 3. Maintenance mode
  if (controls.maintenanceMode === true) {
    return (
      <div className="fixed inset-0 z-[95] bg-white dark:bg-black flex flex-col items-center justify-center px-8 text-center">
        <div className="w-16 h-16 rounded-3xl bg-amber-50 dark:bg-amber-950/40 text-amber-500 flex items-center justify-center mb-5">
          <Wrench className="w-8 h-8" />
        </div>
        <h2 className="font-display text-2xl font-bold text-neutral-950 dark:text-white">
          Scheduled Maintenance
        </h2>
        <p className="mt-2.5 text-sm text-neutral-500 dark:text-neutral-400 max-w-xs leading-relaxed">
          {controls.maintenanceMessage || 'We are polishing things up. Please check back shortly.'}
        </p>
      </div>
    );
  }

  const update = controls.appUpdate;
  const needsUpdate =
    Boolean(update?.latestVersion) &&
    update?.latestVersion !== APP_VERSION &&
    (update?.forceUpdate || update?.latestVersion !== dismissedUpdateVersion);

  const popup = findTargetedPopup(controls, currentUser, userId, deviceId, dismissedPopupIds);

  return (
    <AnimatePresence>
      {/* Native-style OTA Update Modal */}
      {needsUpdate && update && (
        <motion.div
          key="ota-update"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[90] bg-black/60 flex items-center justify-center p-6"
        >
          <motion.div
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.94, opacity: 0 }}
            className="w-full max-w-sm rounded-[28px] bg-white dark:bg-[#1C1C1E] p-6 shadow-2xl border border-black/[0.06] dark:border-white/[0.1]"
          >
            <div className="w-12 h-12 rounded-2xl bg-[#007AFF]/12 text-[#007AFF] flex items-center justify-center mb-4">
              <Download className="w-6 h-6" />
            </div>
            <h3 className="font-display text-xl font-bold text-neutral-950 dark:text-white">
              Update Available · v{update.latestVersion}
            </h3>
            <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed whitespace-pre-line">
              {update.releaseNotes || 'A newer version of Havyn Chat is ready with performance improvements.'}
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              {update.downloadUrl ? (
                <a
                  href={update.downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full h-11 rounded-2xl bg-[#007AFF] text-white font-semibold text-sm flex items-center justify-center hover:bg-[#0066D6] transition-colors"
                >
                  Download Update
                </a>
              ) : null}
              {!update.forceUpdate && update.latestVersion && (
                <button
                  type="button"
                  onClick={() => onDismissUpdate(update.latestVersion!)}
                  className="w-full h-11 rounded-2xl bg-neutral-100 dark:bg-white/10 text-neutral-800 dark:text-neutral-200 font-semibold text-sm cursor-pointer"
                >
                  Later
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}

      {/* Targeted Popup */}
      {!needsUpdate && popup && (
        <motion.div
          key="targeted-popup"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[85] bg-black/55 flex items-center justify-center p-6"
        >
          <motion.div
            initial={{ scale: 0.94, opacity: 0, y: 12 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.94, opacity: 0, y: 12 }}
            className="w-full max-w-sm rounded-[28px] bg-white dark:bg-[#1C1C1E] p-6 shadow-2xl border border-black/[0.06] dark:border-white/[0.1] relative"
          >
            <button
              type="button"
              onClick={() => onDismissPopup(popup.id || '')}
              className="absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center text-neutral-400 hover:bg-neutral-100 dark:hover:bg-white/10 cursor-pointer"
              aria-label="Close message"
            >
              <X className="w-4 h-4" />
            </button>
            <h3 className="font-display text-lg font-bold text-neutral-950 dark:text-white pr-8">
              {popup.title || 'Notice'}
            </h3>
            <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
              {popup.message}
            </p>
            <div className="mt-5 flex gap-2.5">
              {popup.ctaUrl && popup.ctaText ? (
                <a
                  href={popup.ctaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 h-11 rounded-2xl bg-[#007AFF] text-white font-semibold text-sm flex items-center justify-center"
                >
                  {popup.ctaText}
                </a>
              ) : null}
              <button
                type="button"
                onClick={() => onDismissPopup(popup.id || '')}
                className="flex-1 h-11 rounded-2xl bg-neutral-100 dark:bg-white/10 text-neutral-900 dark:text-white font-semibold text-sm cursor-pointer"
              >
                Got it
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
