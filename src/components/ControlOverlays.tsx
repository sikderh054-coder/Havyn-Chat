import { motion, AnimatePresence } from 'framer-motion';
import { ShieldAlert, Wrench, Download, X, Ban, Megaphone } from 'lucide-react';
import {
  APP_VERSION,
  type ControlPopup,
  type HavynControls,
  type NoticeBannerPayload,
} from '../types';

interface ControlOverlaysProps {
  controls: HavynControls | null;
  userId?: string;
  deviceId?: string;
  dismissedPopupIds: string[];
  onDismissPopup: (id: string) => void;
  dismissedUpdateVersion: string | null;
  onDismissUpdate: (version: string) => void;
}

function getBanInfo(
  controls: HavynControls | null,
  userId?: string,
  deviceId?: string
): { banned: boolean; reason?: string } {
  if (!controls || typeof controls !== 'object') return { banned: false };
  const extractReason = (entry: unknown): string | undefined => {
    if (typeof entry === 'string' && entry.trim() && entry !== 'true') {
      return entry.trim();
    }
    if (entry && typeof entry === 'object') {
      const obj = entry as Record<string, unknown>;
      const candidate = obj.reason || obj.banReason || obj.message || obj.note;
      if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
    }
    return undefined;
  };

  const defaultReason = typeof controls.banReason === 'string' ? controls.banReason : undefined;

  const check = (val: string): { banned: boolean; reason?: string } => {
    if (!val) return { banned: false };
    if (
      (Array.isArray(controls.bannedUsers) && controls.bannedUsers.includes(val)) ||
      (Array.isArray(controls.bannedDevices) && controls.bannedDevices.includes(val))
    ) {
      return { banned: true, reason: defaultReason };
    }
    if (Array.isArray(controls.bans) && controls.bans.includes(val)) {
      return { banned: true, reason: defaultReason };
    }
    if (controls.bans && typeof controls.bans === 'object' && !Array.isArray(controls.bans)) {
      const entry = (controls.bans as Record<string, unknown>)[val];
      if (entry) {
        return {
          banned: true,
          reason: extractReason(entry) || defaultReason,
        };
      }
    }
    return { banned: false };
  };

  const userHit = userId ? check(userId) : { banned: false };
  if (userHit.banned) return userHit;
  const deviceHit = deviceId ? check(deviceId) : { banned: false };
  if (deviceHit.banned) return deviceHit;
  return { banned: false };
}

function findTargetedPopup(
  controls: HavynControls | null,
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
  for (const p of candidates) {
    if (!p || p.enabled === false) continue;
    const title = typeof p.title === 'string' ? p.title : '';
    const message = typeof p.message === 'string' ? p.message : '';
    const pid = (typeof p.id === 'string' && p.id) || `${title}-${message}`;
    if (dismissedIds.includes(pid)) continue;
    const matchesTarget =
      (!p.targetUserId && !p.targetDeviceId) ||
      (userId && p.targetUserId === userId) ||
      (deviceId && p.targetDeviceId === deviceId);
    if (matchesTarget && (title || message)) {
      return { ...p, id: pid, title, message };
    }
  }
  return null;
}

export function resolveNoticeBannerText(message?: NoticeBannerPayload | null): string {
  if (!message) return '';
  if (typeof message === 'string') return message.trim();
  if (typeof message === 'object') {
    if (message.enabled === false) return '';
    const candidate =
      typeof message.text === 'string'
        ? message.text
        : typeof message.message === 'string'
          ? message.message
          : '';
    return candidate.trim();
  }
  return '';
}

export function NoticeBanner({ message }: { message?: NoticeBannerPayload | null }) {
  const text = resolveNoticeBannerText(message);
  if (!text) return null;
  return (
    <div className="w-full px-4 py-2 bg-[#007AFF] text-white text-xs font-medium flex items-center justify-center gap-2 shrink-0">
      <Megaphone className="w-3.5 h-3.5 shrink-0" />
      <span className="truncate">{text}</span>
    </div>
  );
}

export function ControlOverlays({
  controls,
  userId,
  deviceId,
  dismissedPopupIds,
  onDismissPopup,
  dismissedUpdateVersion,
  onDismissUpdate,
}: ControlOverlaysProps) {
  if (!controls) return null;

  // 1. Kill Switch
  if (controls.appEnabled === false) {
    return (
      <div className="fixed inset-0 z-[100] bg-white dark:bg-[#0B0C0E] flex flex-col items-center justify-center px-8 text-center">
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

  // 2. Ban enforcement
  const banInfo = getBanInfo(controls, userId, deviceId);
  if (banInfo.banned) {
    return (
      <div className="fixed inset-0 z-[100] bg-white dark:bg-[#0B0C0E] flex flex-col items-center justify-center px-8 text-center">
        <div className="w-16 h-16 rounded-3xl bg-red-50 dark:bg-red-950/40 text-red-500 flex items-center justify-center mb-5">
          <Ban className="w-8 h-8" />
        </div>
        <h2 className="font-display text-2xl font-bold text-neutral-950 dark:text-white">
          Account Suspended
        </h2>
        <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-300 max-w-xs leading-relaxed">
          Your account or device has been restricted from accessing Havyn Chat.
        </p>
        {banInfo.reason && (
          <div className="mt-4 w-full max-w-xs rounded-2xl bg-red-50/90 dark:bg-red-950/35 border border-red-500/20 px-4 py-3 text-left">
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

  const popup = findTargetedPopup(controls, userId, deviceId, dismissedPopupIds);

  return (
    <AnimatePresence>
      {/* Native-style OTA Update Modal */}
      {needsUpdate && update && (
        <motion.div
          key="ota-update"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[90] bg-black/55 backdrop-blur-sm flex items-center justify-center p-6"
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
          className="fixed inset-0 z-[85] bg-black/50 backdrop-blur-sm flex items-center justify-center p-6"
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
