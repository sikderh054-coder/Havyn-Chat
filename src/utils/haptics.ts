import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

function canUseHaptics(): boolean {
  try {
    return (
      typeof Capacitor !== 'undefined' &&
      typeof Capacitor.isNativePlatform === 'function' &&
      Capacitor.isNativePlatform() &&
      typeof Capacitor.isPluginAvailable === 'function' &&
      Capacitor.isPluginAvailable('Haptics')
    );
  } catch {
    return false;
  }
}

/** Subtle native tactile tick for taps, sending messages, and reactions */
export function triggerLightHaptic(): void {
  if (canUseHaptics()) {
    Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
    return;
  }
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(10);
    }
  } catch {
    // ignore unsupported vibration API
  }
}

/** Medium native impact tick for long-press menus and call controls */
export function triggerMediumHaptic(): void {
  if (canUseHaptics()) {
    Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
    return;
  }
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(18);
    }
  } catch {
    // ignore unsupported vibration API
  }
}
