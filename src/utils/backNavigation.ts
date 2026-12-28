import { useEffect, useRef } from 'react';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

interface BackEntry {
  id: number;
  close: () => void;
  poppedByHistory: boolean;
}

const stack: BackEntry[] = [];
let nextId = 1;
let initialized = false;
let suppressPopCount = 0;

function popTopFromStack(fromPopState: boolean): boolean {
  const entry = stack.pop();
  if (!entry) return false;

  if (fromPopState) {
    entry.poppedByHistory = true;
  } else if (!entry.poppedByHistory) {
    entry.poppedByHistory = true;
    const state = window.history.state as { havynBackId?: number } | null;
    if (state && state.havynBackId === entry.id) {
      suppressPopCount += 1;
      try {
        window.history.back();
      } catch {
        suppressPopCount = Math.max(0, suppressPopCount - 1);
      }
    }
  }

  try {
    entry.close();
  } catch {
    // Keep stack healthy even if a view callback throws
  }
  return true;
}

export function initBackNavigation(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  // Browser / Android WebView gesture & hardware Back via popstate
  window.addEventListener('popstate', () => {
    if (suppressPopCount > 0) {
      suppressPopCount -= 1;
      return;
    }
    if (stack.length > 0) {
      popTopFromStack(true);
    }
  });

  // Native Capacitor Android hardware Back button listener
  try {
    if (
      typeof Capacitor !== 'undefined' &&
      typeof Capacitor.isNativePlatform === 'function' &&
      Capacitor.isNativePlatform() &&
      typeof Capacitor.isPluginAvailable === 'function' &&
      Capacitor.isPluginAvailable('App')
    ) {
      void App.addListener('backButton', () => {
        const handled = popTopFromStack(false);
        if (!handled) {
          // Already on main Inbox/Home screen: minimize smoothly (fallback to exit)
          try {
            void App.minimizeApp().catch(() => {
              try {
                void App.exitApp();
              } catch {
                // ignore
              }
            });
          } catch {
            try {
              void App.exitApp();
            } catch {
              // ignore
            }
          }
        }
      });
    }
  } catch {
    // Running inside a standard browser without Capacitor native bridge
  }
}

/**
 * Registers an open modal, sheet, overlay, or screen onto the unified
 * popstate + @capacitor/app back navigation stack.
 */
export function useBackHandler(isOpen: boolean, onClose: () => void): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;

    const entry: BackEntry = {
      id: nextId++,
      close: () => onCloseRef.current(),
      poppedByHistory: false,
    };

    stack.push(entry);
    try {
      window.history.pushState({ havynBackId: entry.id }, '');
    } catch {
      // ignore history errors in restricted sandboxes
    }

    return () => {
      const idx = stack.findIndex((e) => e.id === entry.id);
      if (idx !== -1) {
        stack.splice(idx, 1);
      }
      // If closed programmatically while its history entry is still active at the top, unwind cleanly
      if (!entry.poppedByHistory) {
        entry.poppedByHistory = true;
        const state = window.history.state as { havynBackId?: number } | null;
        if (state && state.havynBackId === entry.id) {
          suppressPopCount += 1;
          try {
            window.history.back();
          } catch {
            suppressPopCount = Math.max(0, suppressPopCount - 1);
          }
        }
      }
    };
  }, [isOpen]);
}
