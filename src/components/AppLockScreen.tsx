import React, { useState } from 'react';
import { Delete, Lock } from 'lucide-react';
import { hashPin } from '../utils/media';

interface AppLockScreenProps {
  pinHash: string;
  userName?: string;
  userAvatar?: string;
  onUnlock: () => void;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];

export const AppLockScreen: React.FC<AppLockScreenProps> = ({
  pinHash,
  userName,
  userAvatar,
  onUnlock,
}) => {
  const [digits, setDigits] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  const verifyPin = async (next: string) => {
    setChecking(true);
    try {
      const hashed = await hashPin(next);
      if (hashed === pinHash) {
        setError('');
        onUnlock();
      } else {
        setError('Incorrect PIN. Try again.');
        window.setTimeout(() => {
          setDigits('');
        }, 280);
      }
    } finally {
      setChecking(false);
    }
  };

  const handlePress = (key: string) => {
    if (checking || !key) return;
    if (key === 'del') {
      setError('');
      setDigits((prev) => prev.slice(0, -1));
      return;
    }
    if (digits.length >= 4) return;
    setError('');
    const next = digits + key;
    setDigits(next);
    if (next.length === 4) {
      void verifyPin(next);
    }
  };

  return (
    <div className="fixed inset-0 z-[200] bg-white dark:bg-black text-neutral-900 dark:text-white flex flex-col items-center justify-between px-6 pt-[max(env(safe-area-inset-top),32px)] pb-[max(env(safe-area-inset-bottom),24px)] select-none">
      <div className="flex flex-col items-center mt-6">
        {userAvatar ? (
          <img
            src={userAvatar}
            alt={userName || 'Havyn Chat'}
            className="w-16 h-16 rounded-full object-cover ring-2 ring-black/5 dark:ring-white/10 mb-4"
          />
        ) : (
          <div className="w-14 h-14 rounded-2xl bg-neutral-100 dark:bg-neutral-900 flex items-center justify-center mb-4">
            <Lock className="w-6 h-6 text-neutral-900 dark:text-white" strokeWidth={1.8} />
          </div>
        )}
        <h1 className="text-xl font-bold tracking-tight">Havyn Chat Locked</h1>
        <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
          Enter your 4-digit passcode
        </p>

        <div className={`flex items-center gap-4 mt-7 ${error ? 'animate-pulse' : ''}`}>
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < digits.length;
            return (
              <span
                key={idx}
                className={`w-3.5 h-3.5 rounded-full border transition-all duration-150 ${
                  filled
                    ? error
                      ? 'bg-[#FF3040] border-[#FF3040] scale-110'
                      : 'bg-neutral-900 dark:bg-white border-neutral-900 dark:border-white scale-110'
                    : 'bg-transparent border-neutral-400 dark:border-neutral-600'
                }`}
              />
            );
          })}
        </div>

        <p className="h-5 mt-3 text-xs font-medium text-[#FF3040]">{error}</p>
      </div>

      <div className="w-full max-w-[280px] grid grid-cols-3 gap-x-6 gap-y-4 mb-4">
        {KEYS.map((key, idx) => {
          if (!key) return <div key={`empty-${idx}`} />;
          if (key === 'del') {
            return (
              <button
                key={key}
                type="button"
                onClick={() => handlePress('del')}
                className="h-16 rounded-full flex items-center justify-center text-neutral-700 dark:text-neutral-300 active:scale-95 transition"
                aria-label="Delete"
              >
                <Delete className="w-6 h-6" strokeWidth={1.8} />
              </button>
            );
          }
          return (
            <button
              key={key}
              type="button"
              onClick={() => handlePress(key)}
              className="h-16 rounded-full bg-neutral-100 dark:bg-neutral-900 text-2xl font-medium active:bg-neutral-200 dark:active:bg-neutral-800 active:scale-95 transition flex items-center justify-center"
            >
              {key}
            </button>
          );
        })}
      </div>
    </div>
  );
};
