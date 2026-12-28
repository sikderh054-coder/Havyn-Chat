import React, { useEffect, useMemo } from 'react';
import type { SendEffectType } from '../types';

interface SendEffectsOverlayProps {
  effect: SendEffectType | null;
  onDone: () => void;
}

interface Particle {
  id: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  size: number;
  delay: number;
  duration: number;
  rotation: number;
  color: string;
  emoji?: string;
}

const CONFETTI_COLORS = [
  '#FF3040',
  '#FF9500',
  '#FFCC00',
  '#34C759',
  '#0095F6',
  '#AF52DE',
  '#FF2D55',
];

export const SendEffectsOverlay: React.FC<SendEffectsOverlayProps> = ({ effect, onDone }) => {
  useEffect(() => {
    if (!effect) return;
    const timer = window.setTimeout(() => {
      onDone();
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [effect, onDone]);

  const particles = useMemo<Particle[]>(() => {
    if (!effect) return [];
    const count = effect === 'celebration' || effect === 'gift' ? 42 : 28;
    const list: Particle[] = [];
    for (let i = 0; i < count; i++) {
      const seed = (i * 9301 + 49297) % 233280;
      const r1 = seed / 233280;
      const r2 = ((seed * 7 + 13) % 233280) / 233280;
      const r3 = ((seed * 13 + 37) % 233280) / 233280;

      if (effect === 'love') {
        list.push({
          id: i,
          x: 6 + r1 * 88,
          y: 78 + r2 * 26,
          dx: (r3 - 0.5) * 90,
          dy: -(360 + r2 * 380),
          size: 20 + Math.floor(r1 * 24),
          delay: r3 * 0.55,
          duration: 1.4 + r2 * 0.85,
          rotation: (r1 - 0.5) * 50,
          color: i % 3 === 0 ? '#FF2D55' : i % 3 === 1 ? '#FF6B9E' : '#FF3040',
          emoji: i % 5 === 0 ? '💖' : i % 5 === 1 ? '💕' : '❤️',
        });
      } else if (effect === 'fire') {
        list.push({
          id: i,
          x: 8 + r1 * 84,
          y: 86 + r2 * 18,
          dx: (r3 - 0.5) * 80,
          dy: -(340 + r2 * 400),
          size: 18 + Math.floor(r1 * 22),
          delay: r3 * 0.45,
          duration: 1.2 + r2 * 0.85,
          rotation: (r1 - 0.5) * 40,
          color: i % 2 === 0 ? '#FF6B00' : '#FFB800',
          emoji: i % 3 === 0 ? '✨' : '🔥',
        });
      } else {
        // celebration or gift confetti shower
        list.push({
          id: i,
          x: effect === 'gift' ? 28 + r1 * 44 : 4 + r1 * 92,
          y: effect === 'gift' ? 42 + r2 * 16 : -6 - r2 * 14,
          dx: (r3 - 0.5) * (effect === 'gift' ? 260 : 140),
          dy: effect === 'gift' ? (r2 - 0.65) * 320 + 200 : 480 + r2 * 320,
          size: 7 + Math.floor(r1 * 8),
          delay: r3 * (effect === 'gift' ? 0.18 : 0.45),
          duration: 1.35 + r2 * 0.9,
          rotation: (r1 > 0.5 ? 1 : -1) * (360 + Math.floor(r3 * 540)),
          color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
          emoji:
            effect === 'celebration' && i % 9 === 0
              ? '🎉'
              : effect === 'gift' && i % 10 === 0
              ? '✨'
              : undefined,
        });
      }
    }
    return list;
  }, [effect]);

  if (!effect) return null;

  return (
    <div
      className="fixed inset-0 z-[140] pointer-events-none overflow-hidden"
      aria-hidden="true"
    >
      <style>{`
        @keyframes havynEffectFloat {
          0% {
            opacity: 0;
            transform: translate3d(0, 0, 0) scale(0.55) rotate(0deg);
          }
          14% {
            opacity: 1;
            transform: translate3d(calc(var(--hx) * 0.15), calc(var(--hy) * 0.12), 0) scale(1.1) rotate(calc(var(--hrot) * 0.2));
          }
          82% {
            opacity: 1;
          }
          100% {
            opacity: 0;
            transform: translate3d(var(--hx), var(--hy), 0) scale(0.88) rotate(var(--hrot));
          }
        }
        @keyframes havynEffectFlash {
          0% { opacity: 0; }
          18% { opacity: 1; }
          100% { opacity: 0; }
        }
      `}</style>
      <div
        className="absolute inset-0"
        style={{
          background:
            effect === 'love'
              ? 'radial-gradient(circle at 50% 70%, rgba(255,45,85,0.20), transparent 65%)'
              : effect === 'fire'
              ? 'radial-gradient(circle at 50% 75%, rgba(255,107,0,0.22), transparent 65%)'
              : 'radial-gradient(circle at 50% 50%, rgba(0,149,246,0.12), transparent 68%)',
          animation: 'havynEffectFlash 1.2s ease-out forwards',
        }}
      />
      {particles.map((p) => {
        const styleVars = {
          left: `${p.x}%`,
          top: `${p.y}%`,
          fontSize: p.emoji ? `${p.size}px` : undefined,
          width: p.emoji ? undefined : `${p.size}px`,
          height: p.emoji ? undefined : `${Math.max(5, Math.round(p.size * 0.58))}px`,
          borderRadius: p.emoji ? undefined : '2px',
          backgroundColor: p.emoji ? undefined : p.color,
          willChange: 'transform, opacity',
          animation: `havynEffectFloat ${p.duration}s cubic-bezier(0.22, 1, 0.36, 1) ${p.delay}s forwards`,
          opacity: 0,
          ['--hx' as string]: `${p.dx}px`,
          ['--hy' as string]: `${p.dy}px`,
          ['--hrot' as string]: `${p.rotation}deg`,
        } as React.CSSProperties;

        return (
          <span
            key={p.id}
            className="absolute select-none leading-none"
            style={styleVars}
          >
            {p.emoji ?? null}
          </span>
        );
      })}
    </div>
  );
};
