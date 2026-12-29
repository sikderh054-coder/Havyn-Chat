import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Check,
  ImagePlus,
  Phone,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  CHAT_FONTS,
  CHAT_THEMES,
  type ChatFontId,
  type ChatMetaPreferences,
  type ChatThemeId,
  type ThemeMeta,
} from '../types';
import { compressImageUnderLimit } from '../utils/media';
import { triggerLightHaptic } from '../utils/haptics';
import { AppleEmojiText } from './AppleEmoji';

interface ThemeArtworkProps {
  themeId: ChatThemeId;
  compact?: boolean;
  className?: string;
}

const QUICK_REACTION_EMOJIS = [
  '❤️', '👍', '😂', '😮', '😢', '🙏',
  '🔥', '🎉', '💯', '😍', '🥰', '✨',
  '👏', '🤝', '🫶', '😎', '🤯', '💀',
  '🌹', '💫', '⚡️', '🎶', '🦋', '🌟',
];

/**
 * Rich, layered 3D-style illustrated Messenger theme backgrounds.
 * Uses multi-stop radial/linear gradients, specular glass highlights,
 * atmospheric depth, and lightweight vector geometry (zero heavy CSS filters).
 */
export const ThemeArtwork = React.memo(function ThemeArtwork({
  themeId,
  compact = false,
  className = '',
}: ThemeArtworkProps) {
  const base = `pointer-events-none absolute inset-0 z-0 isolate overflow-hidden ${className}`;

  if (themeId === 'sky-garden') {
    return (
      <div className={base} aria-hidden="true">
        <svg
          viewBox="0 0 360 640"
          preserveAspectRatio="xMidYMid slice"
          className="w-full h-full"
        >
          <defs>
            <linearGradient id="sg-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0EA5E9" />
              <stop offset="48%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#BAE6FD" />
            </linearGradient>
            <radialGradient id="sg-sun" cx="78%" cy="14%" r="34%">
              <stop offset="0%" stopColor="#FEF9C3" stopOpacity="0.95" />
              <stop offset="35%" stopColor="#FDE047" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="sg-grass" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#86EFAC" />
              <stop offset="65%" stopColor="#22C55E" />
              <stop offset="100%" stopColor="#15803D" />
            </linearGradient>
            <linearGradient id="sg-earth" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#D97706" />
              <stop offset="55%" stopColor="#92400E" />
              <stop offset="100%" stopColor="#451A03" />
            </linearGradient>
            <linearGradient id="sg-cloud" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
              <stop offset="100%" stopColor="#DBEAFE" stopOpacity="0.88" />
            </linearGradient>
          </defs>
          <rect width="360" height="640" fill="url(#sg-sky)" />
          <rect width="360" height="640" fill="url(#sg-sun)" />

          {/* Soft atmospheric clouds */}
          <g fill="url(#sg-cloud)">
            <ellipse cx="78" cy="112" rx="52" ry="18" />
            <circle cx="56" cy="100" r="22" />
            <circle cx="88" cy="94" r="26" />
            <circle cx="114" cy="106" r="16" />

            <ellipse cx="292" cy="195" rx="60" ry="20" />
            <circle cx="264" cy="182" r="24" />
            <circle cx="298" cy="175" r="28" />
            <circle cx="326" cy="188" r="18" />

            <ellipse cx="90" cy="410" rx="56" ry="18" opacity="0.72" />
            <circle cx="72" cy="398" r="22" opacity="0.72" />
            <circle cx="105" cy="396" r="20" opacity="0.72" />
          </g>

          {/* Far small floating 3D isometric island */}
          <g transform="translate(222, 265) scale(0.72)">
            <path d="M10 38 Q56 82 108 38 L58 68 Z" fill="url(#sg-earth)" />
            <polygon points="58,8 112,34 58,60 4,34" fill="url(#sg-grass)" />
            <ellipse cx="58" cy="30" rx="34" ry="13" fill="#BBF7D0" opacity="0.38" />
            <rect x="44" y="-8" width="9" height="28" rx="4" fill="#78350F" />
            <circle cx="48" cy="-16" r="20" fill="#22C55E" />
            <circle cx="36" cy="-10" r="13" fill="#4ADE80" />
            <circle cx="62" cy="-8" r="14" fill="#16A34A" />
          </g>

          {/* Hero foreground floating 3D isometric island */}
          <g transform="translate(46, 440)">
            <path d="M10 46 Q92 142 184 46 L96 86 Z" fill="url(#sg-earth)" />
            <path d="M10 46 L96 86 L96 128 Q48 106 10 46 Z" fill="#78350F" opacity="0.55" />
            {/* Waterfall ribbon */}
            <path
              d="M112 72 Q122 135 110 210 L96 210 Q106 135 98 76 Z"
              fill="#7DD3FC"
              opacity="0.72"
            />
            <polygon points="96,12 188,46 96,80 4,46" fill="url(#sg-grass)" />
            <ellipse cx="96" cy="40" rx="54" ry="16" fill="#BBF7D0" opacity="0.4" />
            {/* 3D Stylized trees */}
            <g transform="translate(46, -12)">
              <rect x="6" y="24" width="8" height="26" rx="4" fill="#78350F" />
              <circle cx="10" cy="14" r="22" fill="#16A34A" />
              <circle cx="2" cy="8" r="14" fill="#4ADE80" />
              <circle cx="19" cy="18" r="13" fill="#15803D" />
            </g>
            <g transform="translate(128, -2) scale(0.8)">
              <rect x="6" y="24" width="8" height="26" rx="4" fill="#78350F" />
              <circle cx="10" cy="14" r="20" fill="#22C55E" />
              <circle cx="2" cy="8" r="12" fill="#86EFAC" />
            </g>
            {/* Floating grass pebble */}
            <g transform="translate(216, 18)">
              <path d="M0 10 Q18 28 36 10 Z" fill="#92400E" />
              <ellipse cx="18" cy="10" rx="18" ry="7" fill="#4ADE80" />
            </g>
          </g>

          {/* Subtle drifting foreground sparkles */}
          <circle cx="164" cy="150" r="4" fill="#FFFFFF" opacity="0.65" />
          <circle cx="250" cy="390" r="3" fill="#FFFFFF" opacity="0.55" />
          <circle cx="48" cy="270" r="5" fill="#FFFFFF" opacity="0.45" />
        </svg>
      </div>
    );
  }

  if (themeId === 'pink-love') {
    return (
      <div className={base} aria-hidden="true">
        <svg viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
          <defs>
            <linearGradient id="lh-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFF1F5" />
              <stop offset="48%" stopColor="#FFD6E7" />
              <stop offset="100%" stopColor="#FBCFE8" />
            </linearGradient>
            <radialGradient id="lh-heart-1" cx="32%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#FFE4EC" />
              <stop offset="32%" stopColor="#FB7185" />
              <stop offset="78%" stopColor="#E11D48" />
              <stop offset="100%" stopColor="#9F1239" />
            </radialGradient>
            <radialGradient id="lh-heart-2" cx="30%" cy="26%" r="74%">
              <stop offset="0%" stopColor="#FFF1F2" />
              <stop offset="38%" stopColor="#F9A8D4" />
              <stop offset="85%" stopColor="#EC4899" />
              <stop offset="100%" stopColor="#BE185D" />
            </radialGradient>
            <radialGradient id="lh-glow" cx="50%" cy="46%" r="45%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#FBCFE8" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="360" height="640" fill="url(#lh-bg)" />
          <rect width="360" height="640" fill="url(#lh-glow)" />

          {/* Floating glossy 3D hearts */}
          <g transform="translate(185, 76) rotate(14) scale(1.25)">
            <path d="M50 88 C20 66, 2 44, 2 24 C2 10, 14 2, 26 2 C37 2, 46 9, 50 18 C54 9, 63 2, 74 2 C86 2, 98 10, 98 24 C98 44, 80 66, 50 88 Z" fill="url(#lh-heart-1)" />
            <ellipse cx="29" cy="21" rx="12" ry="6" transform="rotate(-24 29 21)" fill="#FFFFFF" opacity="0.65" />
            <circle cx="19" cy="31" r="3.5" fill="#FFFFFF" opacity="0.55" />
          </g>

          <g transform="translate(24, 190) rotate(-18) scale(0.95)">
            <path d="M50 88 C20 66, 2 44, 2 24 C2 10, 14 2, 26 2 C37 2, 46 9, 50 18 C54 9, 63 2, 74 2 C86 2, 98 10, 98 24 C98 44, 80 66, 50 88 Z" fill="url(#lh-heart-2)" />
            <ellipse cx="28" cy="21" rx="11" ry="5.5" transform="rotate(-24 28 21)" fill="#FFFFFF" opacity="0.72" />
          </g>

          <g transform="translate(245, 340) rotate(-10) scale(0.75)" opacity="0.92">
            <path d="M50 88 C20 66, 2 44, 2 24 C2 10, 14 2, 26 2 C37 2, 46 9, 50 18 C54 9, 63 2, 74 2 C86 2, 98 10, 98 24 C98 44, 80 66, 50 88 Z" fill="url(#lh-heart-2)" />
            <ellipse cx="29" cy="20" rx="11" ry="5" transform="rotate(-24 29 20)" fill="#FFFFFF" opacity="0.65" />
          </g>

          <g transform="translate(68, 452) rotate(12) scale(1.42)" opacity="0.9">
            <path d="M50 88 C20 66, 2 44, 2 24 C2 10, 14 2, 26 2 C37 2, 46 9, 50 18 C54 9, 63 2, 74 2 C86 2, 98 10, 98 24 C98 44, 80 66, 50 88 Z" fill="url(#lh-heart-1)" />
            <ellipse cx="30" cy="20" rx="13" ry="6" transform="rotate(-24 30 20)" fill="#FFFFFF" opacity="0.62" />
            <circle cx="19" cy="31" r="3" fill="#FFFFFF" opacity="0.5" />
          </g>

          <g transform="translate(256, 520) rotate(22) scale(0.55)" opacity="0.78">
            <path d="M50 88 C20 66, 2 44, 2 24 C2 10, 14 2, 26 2 C37 2, 46 9, 50 18 C54 9, 63 2, 74 2 C86 2, 98 10, 98 24 C98 44, 80 66, 50 88 Z" fill="url(#lh-heart-1)" />
          </g>

          {/* Soft translucent glass orbs */}
          <circle cx="148" cy="316" r="18" fill="#FFFFFF" opacity="0.34" />
          <circle cx="310" cy="116" r="11" fill="#FFFFFF" opacity="0.4" />
          <circle cx="48" cy="96" r="9" fill="#FB7185" opacity="0.22" />
        </svg>
      </div>
    );
  }

  if (themeId === 'pixel-dreamscape') {
    return (
      <div className={base} aria-hidden="true">
        <svg viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
          <defs>
            <linearGradient id="pd-bg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#CFFAFE" />
              <stop offset="45%" stopColor="#E0E7FF" />
              <stop offset="100%" stopColor="#F3E8FF" />
            </linearGradient>
            <linearGradient id="pd-arch" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="50%" stopColor="#C7D2FE" />
              <stop offset="100%" stopColor="#818CF8" />
            </linearGradient>
            <radialGradient id="pd-portal" cx="50%" cy="56%" r="54%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="35%" stopColor="#67E8F9" stopOpacity="0.95" />
              <stop offset="70%" stopColor="#A78BFA" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#4F46E5" stopOpacity="0.92" />
            </radialGradient>
            <linearGradient id="pd-floor" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#A5F3FC" stopOpacity="0.7" />
              <stop offset="100%" stopColor="#DDD6FE" stopOpacity="0.95" />
            </linearGradient>
          </defs>
          <rect width="360" height="640" fill="url(#pd-bg)" />

          {/* Perspective grid floor */}
          <polygon points="0,470 360,470 360,640 0,640" fill="url(#pd-floor)" />
          <g stroke="#6366F1" strokeOpacity="0.16" strokeWidth="1.2">
            <line x1="180" y1="470" x2="-80" y2="640" />
            <line x1="180" y1="470" x2="40" y2="640" />
            <line x1="180" y1="470" x2="180" y2="640" />
            <line x1="180" y1="470" x2="320" y2="640" />
            <line x1="180" y1="470" x2="440" y2="640" />
            <line x1="0" y1="498" x2="360" y2="498" />
            <line x1="0" y1="538" x2="360" y2="538" />
            <line x1="0" y1="590" x2="360" y2="590" />
          </g>

          {/* 3D Archway Portal */}
          <path d="M56 480 L56 260 A124 124 0 0 1 304 260 L304 480 Z" fill="url(#pd-arch)" />
          <path d="M78 480 L78 266 A102 102 0 0 1 282 266 L282 480 Z" fill="url(#pd-portal)" />
          {/* Inner glowing concentric portal ring */}
          <path d="M108 480 L108 272 A72 72 0 0 1 252 272 L252 480 Z" fill="none" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="3" />
          <ellipse cx="180" cy="480" rx="88" ry="12" fill="#FFFFFF" opacity="0.68" />

          {/* Floating 3D pastel spheres */}
          <circle cx="72" cy="140" r="22" fill="url(#pd-portal)" opacity="0.9" />
          <circle cx="65" cy="132" r="6" fill="#FFFFFF" opacity="0.7" />
          <circle cx="298" cy="176" r="14" fill="#67E8F9" opacity="0.8" />
          <circle cx="294" cy="172" r="4" fill="#FFFFFF" opacity="0.8" />
          <rect x="40" y="340" width="24" height="24" rx="5" transform="rotate(24 52 352)" fill="#A5B4FC" opacity="0.72" />
          <rect x="296" y="370" width="20" height="20" rx="4" transform="rotate(-18 306 380)" fill="#67E8F9" opacity="0.72" />
        </svg>
      </div>
    );
  }

  if (themeId === 'the-odyssey') {
    return (
      <div className={base} aria-hidden="true">
        <svg viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
          <defs>
            <linearGradient id="od-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0B1120" />
              <stop offset="45%" stopColor="#1E293B" />
              <stop offset="78%" stopColor="#334155" />
              <stop offset="100%" stopColor="#475569" />
            </linearGradient>
            <radialGradient id="od-moon" cx="68%" cy="22%" r="28%">
              <stop offset="0%" stopColor="#E2E8F0" stopOpacity="0.9" />
              <stop offset="28%" stopColor="#94A3B8" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#1E293B" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="od-m1" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#475569" />
              <stop offset="100%" stopColor="#1E293B" />
            </linearGradient>
            <linearGradient id="od-m2" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
            <linearGradient id="od-mist" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#94A3B8" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
            </linearGradient>
          </defs>
          <rect width="360" height="640" fill="url(#od-sky)" />
          <rect width="360" height="640" fill="url(#od-moon)" />
          <circle cx="244" cy="140" r="24" fill="#F1F5F9" opacity="0.88" />

          {/* Faint stars */}
          <g fill="#E2E8F0" opacity="0.55">
            <circle cx="48" cy="80" r="1.4" />
            <circle cx="110" cy="54" r="1" />
            <circle cx="164" cy="96" r="1.6" />
            <circle cx="88" cy="146" r="1.1" />
            <circle cx="298" cy="72" r="1.3" />
            <circle cx="322" cy="126" r="1" />
          </g>

          {/* Layered misty slate peaks */}
          <polygon points="0,380 86,250 176,365 268,236 360,350 360,640 0,640" fill="url(#od-m1)" />
          <rect x="0" y="340" width="360" height="120" fill="url(#od-mist)" />
          <polygon points="0,445 64,340 162,430 248,318 360,425 360,640 0,640" fill="url(#od-m2)" />
          <rect x="0" y="420" width="360" height="90" fill="url(#od-mist)" />
          <polygon points="0,515 110,425 220,505 322,428 360,475 360,640 0,640" fill="#0B1120" />
        </svg>
      </div>
    );
  }

  if (themeId === 'aurora-borealis') {
    return (
      <div className={base} aria-hidden="true">
        <svg viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
          <defs>
            <linearGradient id="ca-bg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#090418" />
              <stop offset="55%" stopColor="#140B2E" />
              <stop offset="100%" stopColor="#041F29" />
            </linearGradient>
            <linearGradient id="ca-wave1" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#10B981" stopOpacity="0" />
              <stop offset="35%" stopColor="#34D399" stopOpacity="0.62" />
              <stop offset="68%" stopColor="#8B5CF6" stopOpacity="0.62" />
              <stop offset="100%" stopColor="#EC4899" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="ca-wave2" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#6366F1" stopOpacity="0" />
              <stop offset="45%" stopColor="#22D3EE" stopOpacity="0.48" />
              <stop offset="75%" stopColor="#A855F7" stopOpacity="0.52" />
              <stop offset="100%" stopColor="#6366F1" stopOpacity="0" />
            </linearGradient>
          </defs>
          <rect width="360" height="640" fill="url(#ca-bg)" />

          {/* Northern lights 3D ribbons */}
          <path d="M-20 260 Q90 80 190 240 T390 150 L390 360 Q280 280 180 410 T-20 350 Z" fill="url(#ca-wave1)" />
          <path d="M-20 350 Q110 210 210 340 T390 260 L390 480 Q270 390 170 490 T-20 450 Z" fill="url(#ca-wave2)" />
          <g fill="#FFFFFF" opacity="0.68">
            <circle cx="54" cy="72" r="1.5" />
            <circle cx="132" cy="112" r="1.1" />
            <circle cx="242" cy="64" r="1.8" />
            <circle cx="308" cy="96" r="1.2" />
            <circle cx="88" cy="198" r="1" />
            <circle cx="284" cy="212" r="1.4" />
            <circle cx="192" cy="48" r="1.1" />
          </g>
          {/* Dark horizon ridge */}
          <path d="M0 560 Q110 518 220 558 T360 532 L360 640 L0 640 Z" fill="#05030D" />
        </svg>
      </div>
    );
  }

  if (themeId === 'basketball-court') {
    return (
      <div className={base} aria-hidden="true">
        <svg viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
          <defs>
            <linearGradient id="sc-bg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FED7AA" />
              <stop offset="48%" stopColor="#FB923C" />
              <stop offset="100%" stopColor="#C2410C" />
            </linearGradient>
            <radialGradient id="sc-sun" cx="50%" cy="22%" r="48%">
              <stop offset="0%" stopColor="#FFF7ED" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#FB923C" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="sc-ball" cx="35%" cy="30%" r="65%">
              <stop offset="0%" stopColor="#FDBA74" />
              <stop offset="48%" stopColor="#EA580C" />
              <stop offset="100%" stopColor="#7C2D12" />
            </radialGradient>
          </defs>
          <rect width="360" height="640" fill="url(#sc-bg)" />
          <rect width="360" height="640" fill="url(#sc-sun)" />

          {/* Minimalist 3D perspective court lines */}
          <g fill="none" stroke="#FFF7ED" strokeOpacity="0.48" strokeWidth="2.5">
            <line x1="0" y1="320" x2="360" y2="320" />
            <ellipse cx="180" cy="320" rx="88" ry="30" />
            <ellipse cx="180" cy="590" rx="190" ry="110" />
            <path d="M98 640 L122 456 L238 456 L262 640" />
            <ellipse cx="180" cy="456" rx="58" ry="20" />
          </g>

          {/* Stylized 3D basketball */}
          <g transform="translate(232, 112)">
            <circle cx="44" cy="44" r="42" fill="url(#sc-ball)" />
            <path d="M8 44 Q44 38 80 44" fill="none" stroke="#431407" strokeWidth="2.2" opacity="0.55" />
            <path d="M44 2 Q48 44 44 86" fill="none" stroke="#431407" strokeWidth="2.2" opacity="0.55" />
            <path d="M16 14 Q40 44 16 74" fill="none" stroke="#431407" strokeWidth="2.2" opacity="0.45" />
            <circle cx="30" cy="26" r="9" fill="#FFFFFF" opacity="0.22" />
          </g>
        </svg>
      </div>
    );
  }

  if (themeId === 'cyber-neon') {
    return (
      <div className={base} aria-hidden="true">
        <svg viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
          <defs>
            <linearGradient id="cn-bg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#05030C" />
              <stop offset="56%" stopColor="#120926" />
              <stop offset="100%" stopColor="#050D1A" />
            </linearGradient>
            <radialGradient id="cn-glow-m" cx="30%" cy="32%" r="42%">
              <stop offset="0%" stopColor="#E879F9" stopOpacity="0.42" />
              <stop offset="100%" stopColor="#05030C" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="cn-glow-c" cx="72%" cy="42%" r="40%">
              <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.38" />
              <stop offset="100%" stopColor="#05030C" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="cn-ring" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F0ABFC" />
              <stop offset="50%" stopColor="#D946EF" />
              <stop offset="100%" stopColor="#22D3EE" />
            </linearGradient>
          </defs>
          <rect width="360" height="640" fill="url(#cn-bg)" />
          <rect width="360" height="640" fill="url(#cn-glow-m)" />
          <rect width="360" height="640" fill="url(#cn-glow-c)" />

          {/* Glowing 3D neon rings */}
          <ellipse cx="180" cy="245" rx="112" ry="112" fill="none" stroke="url(#cn-ring)" strokeWidth="6" opacity="0.88" />
          <ellipse cx="180" cy="245" rx="132" ry="42" transform="rotate(-22 180 245)" fill="none" stroke="#22D3EE" strokeWidth="3.5" opacity="0.8" />
          <ellipse cx="180" cy="245" rx="84" ry="26" transform="rotate(28 180 245)" fill="none" stroke="#E879F9" strokeWidth="2.5" opacity="0.72" />

          {/* Perspective synth grid */}
          <g stroke="#22D3EE" strokeOpacity="0.28" strokeWidth="1.2">
            <line x1="0" y1="450" x2="360" y2="450" />
            <line x1="0" y1="478" x2="360" y2="478" />
            <line x1="0" y1="516" x2="360" y2="516" />
            <line x1="0" y1="566" x2="360" y2="566" />
            <line x1="0" y1="620" x2="360" y2="620" />
            <line x1="180" y1="450" x2="-90" y2="640" />
            <line x1="180" y1="450" x2="30" y2="640" />
            <line x1="180" y1="450" x2="180" y2="640" />
            <line x1="180" y1="450" x2="330" y2="640" />
            <line x1="180" y1="450" x2="450" y2="640" />
          </g>
        </svg>
      </div>
    );
  }

  if (themeId === 'cherry-blossom') {
    return (
      <div className={base} aria-hidden="true">
        <svg viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
          <defs>
            <linearGradient id="sb-bg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFF7F2" />
              <stop offset="48%" stopColor="#FFE4EC" />
              <stop offset="100%" stopColor="#FBCFE8" />
            </linearGradient>
            <radialGradient id="sb-petal" cx="30%" cy="30%" r="75%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="45%" stopColor="#FDA4AF" />
              <stop offset="100%" stopColor="#F43F5E" />
            </radialGradient>
            <radialGradient id="sb-glow" cx="76%" cy="20%" r="45%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.82" />
              <stop offset="100%" stopColor="#FFE4EC" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="360" height="640" fill="url(#sb-bg)" />
          <rect width="360" height="640" fill="url(#sb-glow)" />

          {/* Branch silhouette */}
          <path d="M-10 120 Q85 100 175 148 Q232 178 286 164" fill="none" stroke="#9F1239" strokeWidth="5" strokeOpacity="0.22" strokeLinecap="round" />

          {/* Floating 3D sakura petals */}
          {[
            { x: 64, y: 112, r: -28, s: 1.15 },
            { x: 186, y: 138, r: 22, s: 0.9 },
            { x: 280, y: 92, r: 44, s: 1.05 },
            { x: 46, y: 274, r: 18, s: 0.78 },
            { x: 256, y: 296, r: -42, s: 1.3 },
            { x: 120, y: 392, r: 35, s: 0.85 },
            { x: 300, y: 458, r: -18, s: 1.0 },
            { x: 76, y: 520, r: -52, s: 1.22 },
            { x: 204, y: 560, r: 24, s: 0.72 },
          ].map((p, idx) => (
            <g
              key={idx}
              transform={`translate(${p.x}, ${p.y}) rotate(${p.r}) scale(${p.s})`}
              opacity={0.92}
            >
              <path
                d="M0 -18 C14 -14, 18 4, 0 20 C-18 4, -14 -14, 0 -18 Z"
                fill="url(#sb-petal)"
              />
              <ellipse cx="-4" cy="-6" rx="4" ry="8" fill="#FFFFFF" opacity="0.45" />
            </g>
          ))}
        </svg>
      </div>
    );
  }

  if (themeId === 'ocean-underwater') {
    return (
      <div className={base} aria-hidden="true">
        <svg viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
          <defs>
            <linearGradient id="oa-bg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0891B2" />
              <stop offset="32%" stopColor="#0E4A60" />
              <stop offset="72%" stopColor="#062B3A" />
              <stop offset="100%" stopColor="#02141E" />
            </linearGradient>
            <linearGradient id="oa-ray" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#A5F3FC" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#06B6D4" stopOpacity="0" />
            </linearGradient>
            <radialGradient id="oa-bub" cx="32%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.82" />
              <stop offset="40%" stopColor="#67E8F9" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#06B6D4" stopOpacity="0.06" />
            </radialGradient>
          </defs>
          <rect width="360" height="640" fill="url(#oa-bg)" />

          {/* God rays from surface */}
          <polygon points="40,0 130,0 240,560 110,560" fill="url(#oa-ray)" />
          <polygon points="175,0 255,0 345,520 235,520" fill="url(#oa-ray)" opacity="0.72" />
          <polygon points="-20,0 32,0 105,460 10,460" fill="url(#oa-ray)" opacity="0.55" />

          {/* Bioluminescent glass bubbles */}
          <circle cx="88" cy="186" r="18" fill="url(#oa-bub)" stroke="#A5F3FC" strokeOpacity="0.35" strokeWidth="1" />
          <circle cx="268" cy="248" r="24" fill="url(#oa-bub)" stroke="#A5F3FC" strokeOpacity="0.32" strokeWidth="1" />
          <circle cx="152" cy="364" r="14" fill="url(#oa-bub)" stroke="#A5F3FC" strokeOpacity="0.35" strokeWidth="1" />
          <circle cx="288" cy="456" r="16" fill="url(#oa-bub)" stroke="#A5F3FC" strokeOpacity="0.3" strokeWidth="1" />
          <circle cx="66" cy="492" r="26" fill="url(#oa-bub)" stroke="#A5F3FC" strokeOpacity="0.26" strokeWidth="1" />
          <circle cx="210" cy="112" r="9" fill="url(#oa-bub)" />
          <circle cx="118" cy="288" r="6" fill="#67E8F9" opacity="0.65" />
          <circle cx="222" cy="422" r="5" fill="#2DD4BF" opacity="0.72" />
        </svg>
      </div>
    );
  }

  if (themeId === 'golden-hour') {
    return (
      <div className={base} aria-hidden="true">
        <svg viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
          <defs>
            <linearGradient id="gh-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FEF3C7" />
              <stop offset="38%" stopColor="#FCD34D" />
              <stop offset="72%" stopColor="#FB923C" />
              <stop offset="100%" stopColor="#EA580C" />
            </linearGradient>
            <radialGradient id="gh-sun" cx="50%" cy="32%" r="36%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
              <stop offset="38%" stopColor="#FEF08A" stopOpacity="0.7" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="gh-d1" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FBBF24" />
              <stop offset="100%" stopColor="#D97706" />
            </linearGradient>
            <linearGradient id="gh-d2" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
            <linearGradient id="gh-d3" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#EA580C" />
              <stop offset="100%" stopColor="#7C2D12" />
            </linearGradient>
          </defs>
          <rect width="360" height="640" fill="url(#gh-sky)" />
          <rect width="360" height="640" fill="url(#gh-sun)" />
          <circle cx="180" cy="204" r="46" fill="#FFFBEB" opacity="0.88" />
          {/* Soft silky 3D sand dunes */}
          <path d="M0 375 Q110 315 220 370 T360 350 L360 640 L0 640 Z" fill="url(#gh-d1)" />
          <path d="M0 448 Q95 390 215 445 T360 415 L360 640 L0 640 Z" fill="url(#gh-d2)" />
          <path d="M0 520 Q145 462 285 538 T360 510 L360 640 L0 640 Z" fill="url(#gh-d3)" />
        </svg>
      </div>
    );
  }

  if (themeId === 'aurora-silk') {
    return (
      <div className={`${base} bg-[#060913]`} aria-hidden="true">
        <div
          className={`${compact ? '' : 'anim-aurora-a '}absolute -inset-12 pointer-events-none`}
          style={{
            background:
              'radial-gradient(ellipse 75% 42% at 24% 26%, rgba(16, 185, 129, 0.44) 0%, transparent 65%), radial-gradient(ellipse 70% 38% at 78% 42%, rgba(109, 40, 217, 0.42) 0%, transparent 64%)',
          }}
        />
        <div
          className={`${compact ? '' : 'anim-aurora-b '}absolute -inset-12 pointer-events-none`}
          style={{
            background:
              'radial-gradient(ellipse 80% 36% at 62% 22%, rgba(45, 212, 191, 0.34) 0%, transparent 62%), radial-gradient(ellipse 68% 44% at 32% 68%, rgba(139, 92, 246, 0.28) 0%, transparent 65%)',
          }}
        />
        <svg viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice" className="relative w-full h-full opacity-65">
          <defs>
            <linearGradient id="as-rib1" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#10B981" stopOpacity="0" />
              <stop offset="45%" stopColor="#34D399" stopOpacity="0.45" />
              <stop offset="80%" stopColor="#8B5CF6" stopOpacity="0.42" />
              <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M-30 220 Q95 100 200 230 T390 140 L390 320 Q270 250 175 360 T-30 300 Z" fill="url(#as-rib1)" />
          <path d="M0 570 Q120 532 230 568 T360 544 L360 640 L0 640 Z" fill="#04060E" />
        </svg>
      </div>
    );
  }

  if (themeId === 'liquid-mesh') {
    return (
      <div className={`${base} bg-[#EEF2FF]`} aria-hidden="true">
        <div
          className={`${compact ? '' : 'anim-mesh-a '}absolute -top-12 -left-12 w-[78%] h-[52%] rounded-full pointer-events-none`}
          style={{
            background:
              'radial-gradient(circle at 45% 45%, rgba(96, 165, 250, 0.62) 0%, rgba(196, 181, 253, 0.36) 52%, transparent 76%)',
          }}
        />
        <div
          className={`${compact ? '' : 'anim-mesh-b '}absolute top-[26%] -right-14 w-[82%] h-[56%] rounded-full pointer-events-none`}
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(253, 186, 116, 0.56) 0%, rgba(244, 114, 182, 0.28) 48%, transparent 76%)',
          }}
        />
        <div
          className={`${compact ? '' : 'anim-mesh-a '}absolute -bottom-16 left-[12%] w-[78%] h-[48%] rounded-full pointer-events-none`}
          style={{
            ...(compact ? {} : { animationDelay: '-5s' }),
            background:
              'radial-gradient(circle at 50% 50%, rgba(167, 139, 250, 0.52) 0%, rgba(125, 211, 252, 0.32) 52%, transparent 76%)',
          }}
        />
      </div>
    );
  }

  if (themeId === 'moonlit-rain') {
    const streaks = [
      { left: '14%', delay: '0s', dur: '10.5s', h: 54, top: '26%' },
      { left: '29%', delay: '-3.2s', dur: '11.8s', h: 68, top: '48%' },
      { left: '47%', delay: '-6.5s', dur: '10.2s', h: 48, top: '18%' },
      { left: '64%', delay: '-1.8s', dur: '12.4s', h: 62, top: '60%' },
      { left: '81%', delay: '-4.9s', dur: '11.0s', h: 52, top: '34%' },
      { left: '92%', delay: '-8.1s', dur: '13.2s', h: 44, top: '70%' },
    ];
    return (
      <div
        className={base}
        style={{
          background: 'linear-gradient(180deg, #070D19 0%, #0D192E 58%, #091324 100%)',
        }}
        aria-hidden="true"
      >
        {/* Soft Moonlight Halo */}
        <div
          className={`${compact ? '' : 'anim-mesh-b '}absolute -top-8 right-[-10%] w-[260px] h-[260px] rounded-full pointer-events-none`}
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(224, 242, 254, 0.32) 0%, rgba(56, 189, 248, 0.14) 45%, transparent 72%)',
          }}
        />
        <div
          className="absolute top-[52px] right-[44px] w-12 h-12 rounded-full pointer-events-none"
          style={{
            background: 'radial-gradient(circle at 38% 38%, #F0F9FF 0%, #BAE6FD 65%, rgba(186,230,253,0.15) 100%)',
            opacity: 0.78,
          }}
        />
        {/* Delicate Slow-Falling Rain Streaks */}
        {streaks.map((s, i) => (
          <span
            key={i}
            className={`${compact ? '' : 'anim-rain-streak '}absolute w-[1.5px] rounded-full pointer-events-none`}
            style={{
              left: s.left,
              top: compact ? s.top : 0,
              height: `${compact ? Math.round(s.h * 0.45) : s.h}px`,
              opacity: compact ? 0.55 : undefined,
              ...(compact ? {} : { animationDelay: s.delay, animationDuration: s.dur }),
              background: 'linear-gradient(180deg, rgba(186,230,253,0) 0%, rgba(186,230,253,0.52) 55%, rgba(224,242,254,0.8) 100%)',
            }}
          />
        ))}
      </div>
    );
  }

  if (themeId === 'sakura-drift') {
    const petals = [
      { left: '12%', top: '16%', size: 22, rot: -22, cls: 'anim-sakura-a', delay: '0s' },
      { left: '72%', top: '14%', size: 20, rot: 28, cls: 'anim-sakura-b', delay: '-3s' },
      { left: '26%', top: '44%', size: 18, rot: 16, cls: 'anim-sakura-b', delay: '-6s' },
      { left: '76%', top: '56%', size: 24, rot: -34, cls: 'anim-sakura-a', delay: '-4s' },
      { left: '42%', top: '76%', size: 19, rot: 24, cls: 'anim-sakura-a', delay: '-8s' },
    ];
    return (
      <div
        className={base}
        style={{
          background: 'linear-gradient(180deg, #FFF7F5 0%, #FFE8EE 52%, #FDD8E6 100%)',
        }}
        aria-hidden="true"
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: 'radial-gradient(circle at 78% 18%, rgba(255,255,255,0.85) 0%, transparent 48%)',
          }}
        />
        {petals.map((p, idx) => (
          <div
            key={idx}
            className={`${compact ? '' : `${p.cls} `}absolute pointer-events-none`}
            style={{
              left: p.left,
              top: p.top,
              ...(compact ? {} : { animationDelay: p.delay }),
            }}
          >
            <svg
              width={compact ? Math.round(p.size * 0.65) : p.size}
              height={compact ? Math.round(p.size * 0.78) : p.size * 1.2}
              viewBox="-20 -22 40 46"
              style={{ transform: `rotate(${p.rot}deg)` }}
            >
              <defs>
                <radialGradient id={`skd-${compact ? 'c-' : ''}${idx}`} cx="32%" cy="28%" r="72%">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="48%" stopColor="#FDA4AF" />
                  <stop offset="100%" stopColor="#F43F5E" />
                </radialGradient>
              </defs>
              <path
                d="M0 -18 C14 -14, 18 4, 0 20 C-18 4, -14 -14, 0 -18 Z"
                fill={`url(#skd-${compact ? 'c-' : ''}${idx})`}
              />
              <ellipse cx="-4" cy="-6" rx="4" ry="8" fill="#FFFFFF" opacity="0.52" />
            </svg>
          </div>
        ))}
      </div>
    );
  }

  if (themeId === 'starlight-nebula') {
    const stars = [
      { left: '16%', top: '14%', size: 2.5, delay: '0s' },
      { left: '38%', top: '9%', size: 2, delay: '-2.5s' },
      { left: '66%', top: '18%', size: 3, delay: '-5s' },
      { left: '84%', top: '12%', size: 2, delay: '-1.5s' },
      { left: '22%', top: '38%', size: 2, delay: '-7s' },
      { left: '54%', top: '32%', size: 2.5, delay: '-4s' },
      { left: '78%', top: '46%', size: 2.5, delay: '-8.5s' },
      { left: '14%', top: '68%', size: 2, delay: '-3.2s' },
      { left: '44%', top: '74%', size: 3, delay: '-6.1s' },
      { left: '82%', top: '80%', size: 2, delay: '-1.2s' },
    ];
    return (
      <div className={`${base} bg-[#05060C]`} aria-hidden="true">
        <div
          className={`${compact ? '' : 'anim-aurora-a '}absolute -inset-10 pointer-events-none`}
          style={{
            background:
              'radial-gradient(ellipse 68% 46% at 64% 34%, rgba(139, 92, 246, 0.34) 0%, rgba(79, 70, 229, 0.14) 46%, transparent 74%), radial-gradient(ellipse 56% 40% at 24% 74%, rgba(168, 85, 247, 0.22) 0%, transparent 70%)',
          }}
        />
        {stars.map((s, idx) => (
          <span
            key={idx}
            className={`${compact ? '' : 'anim-star-twinkle '}absolute rounded-full bg-white pointer-events-none`}
            style={{
              left: s.left,
              top: s.top,
              width: `${s.size}px`,
              height: `${s.size}px`,
              opacity: compact ? 0.78 : undefined,
              ...(compact
                ? {}
                : {
                    animationDelay: s.delay,
                    boxShadow: '0 0 6px rgba(224, 231, 255, 0.8)',
                  }),
            }}
          />
        ))}
      </div>
    );
  }

  if (themeId === 'golden-dust') {
    const motes = [
      { left: '18%', top: '24%', size: 4, delay: '0s' },
      { left: '42%', top: '16%', size: 3, delay: '-3.5s' },
      { left: '72%', top: '28%', size: 5, delay: '-6.2s' },
      { left: '28%', top: '52%', size: 3.5, delay: '-2.1s' },
      { left: '62%', top: '48%', size: 4, delay: '-8.4s' },
      { left: '84%', top: '66%', size: 3, delay: '-4.8s' },
      { left: '22%', top: '78%', size: 4.5, delay: '-1.6s' },
      { left: '54%', top: '82%', size: 3, delay: '-9.1s' },
    ];
    return (
      <div
        className={base}
        style={{
          background: 'linear-gradient(170deg, #1E0E07 0%, #3A190C 52%, #1C0D06 100%)',
        }}
        aria-hidden="true"
      >
        <div
          className={`${compact ? '' : 'anim-mesh-a '}absolute -inset-10 pointer-events-none`}
          style={{
            background:
              'radial-gradient(ellipse 72% 46% at 65% 24%, rgba(245, 158, 11, 0.34) 0%, rgba(217, 91, 38, 0.16) 48%, transparent 74%), radial-gradient(ellipse 65% 42% at 24% 78%, rgba(234, 88, 12, 0.24) 0%, transparent 72%)',
          }}
        />
        {motes.map((m, idx) => (
          <span
            key={idx}
            className={`${compact ? '' : 'anim-dust-float '}absolute rounded-full pointer-events-none`}
            style={{
              left: m.left,
              top: m.top,
              width: `${m.size}px`,
              height: `${m.size}px`,
              opacity: compact ? 0.72 : undefined,
              ...(compact
                ? { background: '#FBBF24' }
                : {
                    animationDelay: m.delay,
                    background: 'radial-gradient(circle, #FEF08A 0%, #F59E0B 65%, transparent 100%)',
                    boxShadow: '0 0 8px rgba(251, 191, 36, 0.65)',
                  }),
            }}
          />
        ))}
      </div>
    );
  }

  // Classic Dark / Classic Light: subtle minimal surface sheen
  if (themeId === 'obsidian-minimal') {
    return (
      <div className={base} aria-hidden="true">
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 80% 12%, rgba(91, 81, 216, 0.14) 0%, transparent 55%), radial-gradient(circle at 18% 88%, rgba(55, 151, 240, 0.1) 0%, transparent 52%)',
          }}
        />
      </div>
    );
  }

  // Apple Liquid Glass default theme uses CSS ambient-canvas refraction waves
  return (
    <div className={base} aria-hidden="true">
      <div className="absolute inset-0 ambient-canvas" />
    </div>
  );
});

interface ThemeCustomizeSheetProps {
  prefs: ChatMetaPreferences;
  partnerName: string;
  wallpaperInputRef: React.RefObject<HTMLInputElement | null>;
  onUploadWallpaper: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onApply: (patch: Partial<ChatMetaPreferences>) => void;
  onReset: () => void;
  onClose: () => void;
}

type CustomizeTab = 'themes' | 'reaction' | 'typography';

export function ThemeCustomizeSheet({
  prefs,
  partnerName,
  wallpaperInputRef,
  onUploadWallpaper: _onUploadWallpaper,
  onApply,
  onReset,
  onClose,
}: ThemeCustomizeSheetProps) {
  const [tab, setTab] = useState<CustomizeTab>('themes');
  const [stagedTheme, setStagedTheme] = useState<ChatThemeId>(() =>
    CHAT_THEMES.some((t) => t.id === prefs.theme) ? prefs.theme : 'apple-classic'
  );
  const [stagedFont, setStagedFont] = useState<ChatFontId>(prefs.font || 'default');
  const [stagedReaction, setStagedReaction] = useState<string>(prefs.doubleTapEmoji || '❤️');
  const [stagedWallpaperUrl, setStagedWallpaperUrl] = useState<string>(prefs.wallpaperUrl || '');
  const [useCustomWallpaper, setUseCustomWallpaper] = useState<boolean>(Boolean(prefs.wallpaperUrl));
  const [stagedBlur, setStagedBlur] = useState<number>(prefs.wallpaperBlur ?? 4);
  const [stagedDim, setStagedDim] = useState<number>(prefs.wallpaperDim ?? 28);
  const [showPreview, setShowPreview] = useState(false);
  const [uploading, setUploading] = useState(false);

  const selectedThemeMeta: ThemeMeta =
    CHAT_THEMES.find((t) => t.id === stagedTheme) || CHAT_THEMES[0];
  const selectedFontMeta =
    CHAT_FONTS.find((f) => f.id === stagedFont) || CHAT_FONTS[0];

  const isPreviewDark =
    useCustomWallpaper && Boolean(stagedWallpaperUrl) ? true : selectedThemeMeta.isDark;

  const handlePickGalleryFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { dataUrl } = await compressImageUnderLimit(file, 110 * 1024, 1080);
      setStagedWallpaperUrl(dataUrl);
      setUseCustomWallpaper(true);
      setShowPreview(true);
      triggerLightHaptic();
    } catch {
      // Fallback safely if image compression fails
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleApply = () => {
    triggerLightHaptic();
    onApply({
      theme: stagedTheme,
      font: stagedFont,
      doubleTapEmoji: stagedReaction,
      vanishMode: false,
      ...(useCustomWallpaper && stagedWallpaperUrl
        ? {
            wallpaperUrl: stagedWallpaperUrl,
            wallpaperBlur: stagedBlur,
            wallpaperDim: stagedDim,
          }
        : {
            wallpaperUrl: '',
          }),
    });
    setShowPreview(false);
    onClose();
  };

  const handleReset = () => {
    triggerLightHaptic();
    setStagedTheme('apple-classic');
    setStagedFont('default');
    setStagedReaction('❤️');
    setStagedWallpaperUrl('');
    setUseCustomWallpaper(false);
    setStagedBlur(4);
    setStagedDim(28);
    onReset();
  };

  return (
    <motion.div
      initial={{ y: '100%' }}
      animate={{ y: 0 }}
      exit={{ y: '100%' }}
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-[72] h-[100dvh] w-full flex flex-col ambient-canvas text-[#0D1017] dark:text-[#F5F7FF] overflow-hidden"
    >
      {/* Messenger "Customize" Header (Zero-Blur 120fps Liquid Glass) */}
      <header className="shrink-0 pt-[max(env(safe-area-inset-top),28px)] px-3 min-h-[76px] pb-2 flex items-center justify-between bg-transparent">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Back"
            className="w-10 h-10 rounded-full liquid-glass-scroll flex items-center justify-center active:scale-[0.94] transition-transform cursor-pointer"
          >
            <ArrowLeft className="w-[20px] h-[20px]" strokeWidth={1.85} />
          </button>
          <h2 className="font-display text-[20px] font-bold tracking-[-0.02em] truncate">
            Customize
          </h2>
        </div>

        <button
          type="button"
          onClick={handleReset}
          aria-label="Reset theme"
          className="h-9 px-3.5 rounded-full liquid-glass-scroll text-[13px] font-semibold text-[#5E6675] dark:text-[#C7D2FE] flex items-center gap-1.5 cursor-pointer active:scale-[0.95]"
        >
          <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.85} />
          <span>Reset</span>
        </button>
      </header>

      {/* Top Horizontal Pill Tabs: Themes | Quick reaction | Typography */}
      <div className="shrink-0 px-4 pt-1 pb-3 flex items-center gap-2 overflow-x-auto no-scrollbar">
        {[
          { id: 'themes' as const, label: 'Themes' },
          { id: 'reaction' as const, label: 'Quick reaction' },
          { id: 'typography' as const, label: 'Typography' },
        ].map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                triggerLightHaptic();
                setTab(item.id);
              }}
              className={`h-9 px-4 rounded-full text-[13.5px] font-semibold whitespace-nowrap shrink-0 transition-transform cursor-pointer active:scale-[0.96] ${
                active
                  ? 'glass-bubble-sent text-white'
                  : 'liquid-glass-scroll text-[#0D1017] dark:text-[#F5F7FF]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto no-scrollbar px-3.5 pt-4 pb-24">
        {tab === 'themes' && (
          <div className="max-w-lg mx-auto">
            <div className="grid grid-cols-3 gap-2.5">
              {/* Card 1 — Upload an image */}
              <button
                type="button"
                onClick={() => {
                  triggerLightHaptic();
                  if (stagedWallpaperUrl) {
                    setUseCustomWallpaper(true);
                    setShowPreview(true);
                  } else {
                    wallpaperInputRef.current?.click();
                  }
                }}
                className="flex flex-col items-center gap-1.5 group cursor-pointer active:scale-[0.96] transition-transform"
              >
                <div
                  className={`relative w-full aspect-[9/16] rounded-2xl overflow-hidden flex flex-col items-center justify-center bg-[#F5F5F7] dark:bg-[#1C1C1E] transition-all ${
                    useCustomWallpaper && stagedWallpaperUrl
                      ? 'ring-2 ring-[#0095F6] ring-offset-2 ring-offset-[#FFFFFF] dark:ring-offset-[#000000]'
                      : 'border border-dashed border-black/[0.16] dark:border-white/[0.18]'
                  }`}
                >
                  {stagedWallpaperUrl ? (
                    <>
                      <img
                        src={stagedWallpaperUrl}
                        alt="Custom wallpaper"
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-black/28 flex items-center justify-center">
                        <span className="w-10 h-10 rounded-full bg-black/55 text-white flex items-center justify-center">
                          <ImagePlus className="w-5 h-5" strokeWidth={1.75} />
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-col items-center gap-2 px-2 text-center">
                      <span className="w-11 h-11 rounded-full bg-white dark:bg-[#2C2C2E] flex items-center justify-center text-[#0F0F0F] dark:text-[#F5F5F7] shadow-sm">
                        <ImagePlus className="w-5 h-5" strokeWidth={1.75} />
                      </span>
                      {uploading && (
                        <span className="text-[10.5px] font-medium text-[#737373]">Loading...</span>
                      )}
                    </div>
                  )}

                  {useCustomWallpaper && stagedWallpaperUrl && (
                    <span className="absolute top-2 right-2 z-20 w-5 h-5 rounded-full bg-[#0095F6] text-white flex items-center justify-center shadow">
                      <Check className="w-3 h-3" strokeWidth={2.5} />
                    </span>
                  )}
                </div>
                <span className="text-[12px] font-medium text-center leading-tight text-[#0F0F0F] dark:text-[#F5F5F7] px-0.5 line-clamp-2">
                  Upload an image
                </span>
              </button>

              {/* Curated 3D / Illustrated & GPU-Animated Theme Cards */}
              {CHAT_THEMES.map((theme) => {
                const isSelected = !useCustomWallpaper && stagedTheme === theme.id;
                const isCurrentApplied = !prefs.wallpaperUrl && prefs.theme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => {
                      triggerLightHaptic();
                      setStagedTheme(theme.id);
                      setUseCustomWallpaper(false);
                      setShowPreview(true);
                    }}
                    className="flex flex-col items-center gap-1.5 group cursor-pointer active:scale-[0.96] transition-transform"
                  >
                    <div
                      className={`relative w-full aspect-[9/16] rounded-2xl overflow-hidden transition-all ${
                        theme.canvasClass
                      } ${
                        isSelected
                          ? 'ring-2 ring-[#0095F6] ring-offset-2 ring-offset-[#FFFFFF] dark:ring-offset-[#000000]'
                          : 'border border-black/[0.08] dark:border-white/[0.1]'
                      }`}
                    >
                      <ThemeArtwork themeId={theme.id} compact />

                      {/* Subtle miniature chat bubbles at bottom of card */}
                      <div className="relative z-10 h-full flex flex-col justify-end gap-1.5 p-2.5">
                        <div
                          className="self-start h-3 w-[64%] rounded-full"
                          style={{ background: theme.previewRecvBg }}
                        />
                        <div
                          className="self-end h-3 w-[70%] rounded-full"
                          style={{ background: theme.previewSentBg }}
                        />
                      </div>

                      {(isSelected || isCurrentApplied) && (
                        <span className="absolute top-2 right-2 z-20 w-5 h-5 rounded-full bg-[#0095F6] text-white flex items-center justify-center shadow">
                          <Check className="w-3 h-3" strokeWidth={2.5} />
                        </span>
                      )}
                    </div>
                    <span
                      className={`text-[12px] text-center leading-tight px-0.5 line-clamp-2 ${
                        isSelected
                          ? 'font-semibold text-[#0F0F0F] dark:text-[#F5F5F7]'
                          : 'font-medium text-[#737373] dark:text-[#8E8E93]'
                      }`}
                    >
                      {theme.name}
                    </span>
                  </button>
                );
              })}
            </div>

            {stagedWallpaperUrl && (
              <div className="mt-4 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => wallpaperInputRef.current?.click()}
                  className="h-9 px-4 rounded-full bg-[#F5F5F7] dark:bg-[#1C1C1E] text-[12.5px] font-semibold flex items-center gap-1.5 cursor-pointer active:scale-[0.96]"
                >
                  <ImagePlus className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Choose different photo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerLightHaptic();
                    setStagedWallpaperUrl('');
                    setUseCustomWallpaper(false);
                    onApply({ wallpaperUrl: '' });
                  }}
                  className="h-9 px-4 rounded-full bg-red-500/12 text-[#FF3B30] text-[12.5px] font-semibold flex items-center gap-1.5 cursor-pointer active:scale-[0.96]"
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Remove</span>
                </button>
              </div>
            )}
          </div>
        )}

        {tab === 'reaction' && (
          <div className="max-w-md mx-auto space-y-5 pt-2">
            {/* Live reaction preview */}
            <div className="flex flex-col items-center justify-center py-6 rounded-3xl bg-[#F5F5F7] dark:bg-[#121214]">
              <span className="text-[64px] leading-none select-none">
                <AppleEmojiText text={stagedReaction} emojiSize="64px" />
              </span>
              <p className="mt-3 text-[13px] font-medium text-[#737373] dark:text-[#8E8E93]">
                Default double-tap &amp; quick reaction
              </p>
            </div>

            <div className="grid grid-cols-6 gap-2">
              {QUICK_REACTION_EMOJIS.map((em) => {
                const selected = stagedReaction === em;
                return (
                  <button
                    key={em}
                    type="button"
                    onClick={() => {
                      triggerLightHaptic();
                      setStagedReaction(em);
                    }}
                    className={`aspect-square rounded-2xl flex items-center justify-center text-[28px] transition-all cursor-pointer active:scale-[0.92] ${
                      selected
                        ? 'bg-[#0095F6]/16 ring-2 ring-[#0095F6]'
                        : 'bg-[#F5F5F7] dark:bg-[#1C1C1E] hover:brightness-96 dark:hover:brightness-110'
                    }`}
                  >
                    <AppleEmojiText text={em} emojiSize="28px" />
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleApply}
              className="w-full h-12 rounded-full bg-gradient-to-r from-[#0095F6] to-[#007AFF] text-white text-[14.5px] font-semibold active:scale-[0.97] transition-transform cursor-pointer"
            >
              Save Quick Reaction
            </button>
          </div>
        )}

        {tab === 'typography' && (
          <div className="max-w-md mx-auto space-y-4">
            <div
              className={`relative rounded-2xl overflow-hidden p-4 min-h-[164px] flex flex-col justify-end gap-2 border border-black/[0.06] dark:border-white/[0.08] ${selectedThemeMeta.canvasClass}`}
              style={{ fontFamily: selectedFontMeta.cssFamily }}
            >
              <ThemeArtwork themeId={stagedTheme} compact />
              <div
                className={`relative z-10 self-start max-w-[82%] px-3.5 py-2.5 rounded-[18px] msg-prose ${selectedThemeMeta.theirBubbleClass} ${selectedFontMeta.previewClass}`}
              >
                How does this typeface look?
              </div>
              <div
                className={`relative z-10 self-end max-w-[82%] px-3.5 py-2.5 rounded-[18px] msg-prose ${selectedThemeMeta.myBubbleClass} ${selectedFontMeta.previewClass}`}
              >
                Crisp, calm, and effortless to read.
              </div>
            </div>

            <div className="rounded-2xl bg-[#F5F5F7] dark:bg-[#121214] divide-y divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden">
              {CHAT_FONTS.map((f) => {
                const selected = stagedFont === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      triggerLightHaptic();
                      setStagedFont(f.id);
                    }}
                    className={`w-full px-4 py-3.5 flex items-center justify-between text-left transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#0095F6]/[0.08] dark:bg-[#3797F0]/[0.14]'
                        : 'hover:bg-black/[0.025] dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p
                        className="text-[15.5px] font-semibold leading-snug"
                        style={{ fontFamily: f.cssFamily }}
                      >
                        {f.name}
                      </p>
                      <p
                        className="text-[12.5px] text-[#737373] dark:text-[#8E8E93] mt-0.5"
                        style={{ fontFamily: f.cssFamily }}
                      >
                        {f.sample}
                      </p>
                    </div>
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center border shrink-0 ml-3 ${
                        selected
                          ? 'bg-[#0095F6] border-[#0095F6] text-white'
                          : 'border-black/20 dark:border-white/25'
                      }`}
                    >
                      {selected && <Check className="w-3 h-3" strokeWidth={2.5} />}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleApply}
              className="w-full h-12 rounded-full bg-gradient-to-r from-[#0095F6] to-[#007AFF] text-white text-[14.5px] font-semibold active:scale-[0.97] transition-transform cursor-pointer"
            >
              Apply Typography
            </button>
          </div>
        )}
      </div>

      {/* Hidden Gallery Input */}
      <input
        ref={wallpaperInputRef}
        type="file"
        accept="image/*"
        onChange={handlePickGalleryFile}
        className="hidden"
      />

      {/* Realistic Full-Screen Interactive Chat Preview (tapping any theme card or uploaded photo) */}
      <AnimatePresence>
        {showPreview && (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className={`fixed inset-0 z-[80] flex flex-col overflow-hidden ${selectedThemeMeta.canvasClass}`}
            style={{ fontFamily: selectedFontMeta.cssFamily }}
          >
            {useCustomWallpaper && stagedWallpaperUrl ? (
              <>
                <img
                  src={stagedWallpaperUrl}
                  alt="Preview wallpaper"
                  className="absolute inset-0 w-full h-full object-cover scale-105"
                  style={{ filter: stagedBlur > 0 ? `blur(${stagedBlur}px)` : undefined }}
                />
                <div
                  className="absolute inset-0 bg-black"
                  style={{ opacity: stagedDim / 100 }}
                />
              </>
            ) : (
              <ThemeArtwork themeId={stagedTheme} />
            )}

            {/* Preview Chat Header */}
            <div className="relative z-10 pt-[max(env(safe-area-inset-top),28px)] px-4 pb-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setShowPreview(false)}
                  aria-label="Close preview"
                  className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer active:scale-[0.96] ${
                    isPreviewDark
                      ? 'bg-black/45 text-white border border-white/15'
                      : 'bg-white/80 text-[#0F0F0F] border border-black/[0.06]'
                  }`}
                >
                  <X className="w-5 h-5" strokeWidth={1.75} />
                </button>
                <div className="min-w-0">
                  <p
                    className={`font-display text-[15.5px] font-semibold leading-tight truncate ${
                      isPreviewDark ? 'text-white' : 'text-[#0F0F0F]'
                    }`}
                  >
                    {partnerName}
                  </p>
                  <p
                    className={`text-[11.5px] truncate ${
                      isPreviewDark ? 'text-white/75' : 'text-[#0F0F0F]/65'
                    }`}
                  >
                    {useCustomWallpaper && stagedWallpaperUrl
                      ? 'Custom photo'
                      : selectedThemeMeta.name}
                  </p>
                </div>
              </div>
              <span
                className={`w-9 h-9 rounded-full flex items-center justify-center ${
                  isPreviewDark
                    ? 'bg-black/35 text-white/90'
                    : 'bg-white/75 text-[#0F0F0F]/85'
                }`}
              >
                <Phone className="w-4 h-4" strokeWidth={1.75} />
              </span>
            </div>

            {/* Preview Message Stack */}
            <div className="relative z-10 flex-1 flex flex-col justify-end gap-2 px-4 pb-5 max-w-lg mx-auto w-full">
              <div
                className={`self-start max-w-[78%] px-3.5 py-2.5 rounded-[20px] rounded-bl-[6px] msg-prose shadow-sm ${selectedThemeMeta.theirBubbleClass}`}
              >
                Whoa, look how gorgeous this theme feels!
              </div>
              <div
                className={`self-end max-w-[78%] px-3.5 py-2.5 rounded-[20px] rounded-br-[6px] msg-prose shadow-sm ${selectedThemeMeta.myBubbleClass}`}
              >
                Right? Both of us will see it live the second I hit Apply.
              </div>
              <div className="self-end relative">
                <div
                  className={`px-3.5 py-2.5 rounded-[20px] rounded-br-[6px] msg-prose shadow-sm ${selectedThemeMeta.myBubbleClass}`}
                >
                  Tap to react anytime
                </div>
                <span className="absolute -bottom-2.5 left-2 px-1.5 py-0.5 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] shadow-sm text-[12px] leading-none">
                  <AppleEmojiText text={stagedReaction} emojiSize="13px" />
                </span>
              </div>
              <div
                className={`mt-2 self-start max-w-[72%] px-3.5 py-2.5 rounded-[20px] rounded-bl-[6px] msg-prose shadow-sm ${selectedThemeMeta.theirBubbleClass}`}
              >
                Instant Messenger vibes.
              </div>
            </div>

            {/* Custom Photo Controls (Bubble accent match + Blur/Dim) */}
            {useCustomWallpaper && stagedWallpaperUrl && (
              <div className="relative z-10 mx-4 mb-3 p-3.5 rounded-2xl bg-black/58 border border-white/15 text-white max-w-md sm:mx-auto space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11.5px] font-medium text-white/80">Bubble Accent</span>
                  <div className="flex items-center gap-1.5">
                    {CHAT_THEMES.slice(0, 6).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          triggerLightHaptic();
                          setStagedTheme(t.id);
                        }}
                        aria-label={t.name}
                        className={`w-6 h-6 rounded-full cursor-pointer transition-transform active:scale-90 ${
                          stagedTheme === t.id ? 'ring-2 ring-white ring-offset-1 ring-offset-black/60' : ''
                        }`}
                        style={{ background: t.swatch }}
                      />
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="flex justify-between text-[11px] mb-1 text-white/80">
                      <span>Blur</span>
                      <span className="font-mono-tabular">{stagedBlur}px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={18}
                      value={stagedBlur}
                      onChange={(e) => setStagedBlur(Number(e.target.value))}
                      className="w-full accent-[#0095F6] cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] mb-1 text-white/80">
                      <span>Dim</span>
                      <span className="font-mono-tabular">{stagedDim}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={75}
                      value={stagedDim}
                      onChange={(e) => setStagedDim(Number(e.target.value))}
                      className="w-full accent-[#0095F6] cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Pinned Cancel & Apply Pill Buttons */}
            <div className="relative z-10 px-4 pt-2 pb-[max(env(safe-area-inset-bottom),16px)] flex items-center gap-2.5 max-w-md mx-auto w-full">
              <button
                type="button"
                onClick={() => {
                  triggerLightHaptic();
                  setShowPreview(false);
                }}
                className="flex-1 h-12 rounded-full bg-black/58 border border-white/15 text-white text-[15px] font-semibold cursor-pointer active:scale-[0.96] transition-transform"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApply}
                className="flex-1 h-12 rounded-full bg-gradient-to-r from-[#0095F6] to-[#007AFF] text-white text-[15px] font-semibold cursor-pointer active:scale-[0.96] transition-transform"
              >
                Apply
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
