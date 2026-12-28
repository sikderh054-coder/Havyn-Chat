import React, { useId, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Check,
  Eye,
  ImagePlus,
  RotateCcw,
  Trash2,
  Type,
  Palette,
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

interface ThemeArtworkProps {
  themeId: ChatThemeId;
  compact?: boolean;
  className?: string;
}

/**
 * Layered high-detail SVG illustrations & ambient light flares for all 24
 * Instagram Direct & Messenger theme replicas.
 * Uses React.useId() so multiple preview cards never collide on SVG <defs> IDs.
 */
export const ThemeArtwork = React.memo(function ThemeArtwork({
  themeId,
  compact = false,
  className = '',
}: ThemeArtworkProps) {
  const rawId = useId();
  const uid = rawId.replace(/:/g, '');

  const base = `pointer-events-none absolute inset-0 overflow-hidden ${className}`;

  switch (themeId) {
    case 'pink-love':
      return (
        <div className={base} aria-hidden="true">
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 44%, rgba(255,64,149,0.52) 0%, rgba(194,24,91,0.28) 32%, rgba(89,5,40,0.92) 86%)',
            }}
          />
          <svg
            viewBox="0 0 240 400"
            preserveAspectRatio="xMidYMid slice"
            className={`absolute inset-0 w-full h-full ${compact ? '' : 'opacity-90'}`}
          >
            <defs>
              <radialGradient id={`${uid}-lg`} cx="34%" cy="26%" r="72%">
                <stop offset="0%" stopColor="#FFB8E0" />
                <stop offset="32%" stopColor="#FF2E93" />
                <stop offset="76%" stopColor="#B80D57" />
                <stop offset="100%" stopColor="#590528" />
              </radialGradient>
              <radialGradient id={`${uid}-hl`} cx="30%" cy="22%" r="36%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.72" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </radialGradient>
            </defs>
            {/* Large centered glowing 3D heart */}
            <g transform="translate(120 190)">
              <circle r="76" fill="#FF3B9A" opacity="0.22" />
              <g transform="translate(-58 -52) scale(0.58)">
                <path
                  d="M100 172C100 172 18 122 18 62C18 33 41 12 68 12C84 12 95 21 100 31C105 21 116 12 132 12C159 12 182 33 182 62C182 122 100 172 100 172Z"
                  fill={`url(#${uid}-lg)`}
                />
                <path
                  d="M100 172C100 172 18 122 18 62C18 33 41 12 68 12C84 12 95 21 100 31C105 21 116 12 132 12C159 12 182 33 182 62C182 122 100 172 100 172Z"
                  fill={`url(#${uid}-hl)`}
                />
              </g>
            </g>
            {/* Floating smaller 3D hearts */}
            <g transform="translate(36 86) rotate(-18) scale(0.18)">
              <path
                d="M100 172C100 172 18 122 18 62C18 33 41 12 68 12C84 12 95 21 100 31C105 21 116 12 132 12C159 12 182 33 182 62C182 122 100 172 100 172Z"
                fill={`url(#${uid}-lg)`}
              />
            </g>
            <g transform="translate(178 96) rotate(14) scale(0.14)">
              <path
                d="M100 172C100 172 18 122 18 62C18 33 41 12 68 12C84 12 95 21 100 31C105 21 116 12 132 12C159 12 182 33 182 62C182 122 100 172 100 172Z"
                fill={`url(#${uid}-lg)`}
                opacity="0.85"
              />
            </g>
            <g transform="translate(166 290) rotate(20) scale(0.2)">
              <path
                d="M100 172C100 172 18 122 18 62C18 33 41 12 68 12C84 12 95 21 100 31C105 21 116 12 132 12C159 12 182 33 182 62C182 122 100 172 100 172Z"
                fill={`url(#${uid}-lg)`}
                opacity="0.72"
              />
            </g>
            <g transform="translate(26 306) rotate(-14) scale(0.13)">
              <path
                d="M100 172C100 172 18 122 18 62C18 33 41 12 68 12C84 12 95 21 100 31C105 21 116 12 132 12C159 12 182 33 182 62C182 122 100 172 100 172Z"
                fill={`url(#${uid}-lg)`}
                opacity="0.65"
              />
            </g>
            {/* Sparkle flares */}
            <path d="M180 144 l3 9 9 3 -9 3 -3 9 -3 -9 -9 -3 9 -3z" fill="#FFFFFF" opacity="0.9" />
            <path d="M52 248 l2.5 7.5 7.5 2.5 -7.5 2.5 -2.5 7.5 -2.5 -7.5 -7.5 -2.5 7.5 -2.5z" fill="#FFD1E8" opacity="0.85" />
            <path d="M74 126 l1.8 5.2 5.2 1.8 -5.2 1.8 -1.8 5.2 -1.8 -5.2 -5.2 -1.8 5.2 -1.8z" fill="#FFFFFF" opacity="0.75" />
            <circle cx="196" cy="236" r="2.2" fill="#FFFFFF" opacity="0.8" />
            <circle cx="44" cy="186" r="1.8" fill="#FFB3DA" opacity="0.75" />
          </svg>
        </div>
      );

    case 'sky-garden':
      return (
        <div className={base} aria-hidden="true">
          <svg viewBox="0 0 240 400" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
            <defs>
              <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0B1226" />
                <stop offset="55%" stopColor="#1B2A4A" />
                <stop offset="100%" stopColor="#26334D" />
              </linearGradient>
              <radialGradient id={`${uid}-glow`} cx="50%" cy="62%" r="48%">
                <stop offset="0%" stopColor="#FBBF24" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#FBBF24" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={`${uid}-rock`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#3B4259" />
                <stop offset="100%" stopColor="#191F30" />
              </linearGradient>
            </defs>
            <rect width="240" height="400" fill={`url(#${uid}-sky)`} />
            <rect width="240" height="400" fill={`url(#${uid}-glow)`} />
            {/* Stars */}
            {[
              [28, 38, 1.5], [76, 62, 1.1], [156, 44, 1.6], [202, 74, 1.2],
              [118, 92, 1.0], [42, 128, 1.3], [190, 146, 1.1], [86, 170, 0.9],
              [142, 118, 1.2], [218, 36, 1.0], [18, 86, 1.1],
            ].map(([cx, cy, r], i) => (
              <circle key={i} cx={cx} cy={cy} r={r} fill="#FEF3C7" opacity={0.45 + (i % 4) * 0.14} />
            ))}
            {/* Distant floating island */}
            <g transform="translate(154 118)">
              <polygon points="0,12 46,12 36,36 22,46 8,32" fill={`url(#${uid}-rock)`} opacity="0.82" />
              <ellipse cx="23" cy="12" rx="26" ry="8" fill="#4D7C5F" />
              <circle cx="15" cy="4" r="7" fill="#65A375" />
              <circle cx="24" cy="2" r="9" fill="#4D7C5F" />
              <circle cx="32" cy="5" r="5" fill="#FBBF24" opacity="0.9" />
            </g>
            {/* Main floating grassy island */}
            <g transform="translate(26 244)">
              <polygon points="10,28 168,28 144,86 106,118 68,108 32,76" fill={`url(#${uid}-rock)`} />
              <ellipse cx="89" cy="28" rx="84" ry="18" fill="#3F6D51" />
              <ellipse cx="89" cy="24" rx="76" ry="14" fill="#65A375" />
              {/* Glowing lantern flowers & tree */}
              <rect x="44" y="-22" width="6" height="44" rx="3" fill="#3B2B22" />
              <circle cx="47" cy="-32" r="24" fill="#2E5E44" />
              <circle cx="36" cy="-24" r="14" fill="#4D8C63" />
              <circle cx="58" cy="-26" r="15" fill="#65A375" />
              <circle cx="56" cy="-16" r="3" fill="#FDE68A" />
              <circle cx="34" cy="-34" r="2.5" fill="#FCD34D" />
              <circle cx="122" cy="14" r="5" fill="#FBBF24" opacity="0.95" />
              <circle cx="122" cy="14" r="12" fill="#FBBF24" opacity="0.22" />
              <circle cx="142" cy="20" r="3.5" fill="#FDE68A" opacity="0.9" />
            </g>
            {/* Soft fireflies */}
            <circle cx="96" cy="200" r="2.4" fill="#FDE68A" opacity="0.9" />
            <circle cx="164" cy="218" r="2" fill="#FCD34D" opacity="0.8" />
            <circle cx="58" cy="168" r="1.8" fill="#FEF3C7" opacity="0.7" />
          </svg>
        </div>
      );

    case 'pixel-dreamscape':
      return (
        <div className={base} aria-hidden="true">
          <svg viewBox="0 0 240 400" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
            <defs>
              <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#14092E" />
                <stop offset="50%" stopColor="#26134F" />
                <stop offset="100%" stopColor="#092538" />
              </linearGradient>
              <radialGradient id={`${uid}-portal`} cx="50%" cy="46%" r="36%">
                <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.65" />
                <stop offset="45%" stopColor="#A855F7" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#A855F7" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="240" height="400" fill={`url(#${uid}-bg)`} />
            <rect width="240" height="400" fill={`url(#${uid}-portal)`} />
            {/* Moonlit portal rings */}
            <circle cx="120" cy="186" r="64" fill="none" stroke="#C084FC" strokeWidth="2.5" strokeDasharray="8 6" opacity="0.7" />
            <circle cx="120" cy="186" r="46" fill="none" stroke="#38BDF8" strokeWidth="2" opacity="0.65" />
            <circle cx="120" cy="186" r="30" fill="#1E103A" stroke="#F0ABFC" strokeWidth="2" />
            <circle cx="114" cy="178" r="14" fill="#FDE68A" opacity="0.9" />
            <circle cx="120" cy="174" r="12" fill="#1E103A" />
            {/* Pixel stars / blocks */}
            {[
              [28, 60, 8, '#38BDF8'], [52, 86, 6, '#E879F9'], [184, 72, 8, '#A855F7'],
              [200, 128, 6, '#67E8F9'], [36, 260, 8, '#C084FC'], [190, 272, 8, '#38BDF8'],
              [142, 48, 6, '#FDE68A'], [78, 304, 6, '#67E8F9'],
            ].map(([x, y, s, fill], i) => (
              <rect
                key={i}
                x={Number(x)}
                y={Number(y)}
                width={Number(s)}
                height={Number(s)}
                fill={String(fill)}
                opacity="0.78"
              />
            ))}
            {/* Stepped pixel horizon */}
            <path
              d="M0 330 h30 v-18 h28 v-14 h36 v22 h32 v-12 h38 v20 h36 v-16 h40 v88 h-240z"
              fill="#0B132B"
              opacity="0.92"
            />
            <path d="M0 332 h30 v-18 h28 v-14 h36" fill="none" stroke="#38BDF8" strokeWidth="1.5" opacity="0.6" />
          </svg>
        </div>
      );

    case 'cyber-neon':
      return (
        <div className={base} aria-hidden="true">
          <svg viewBox="0 0 240 400" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
            <defs>
              <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#040712" />
                <stop offset="52%" stopColor="#0B0829" />
                <stop offset="100%" stopColor="#021520" />
              </linearGradient>
              <radialGradient id={`${uid}-sun`} cx="50%" cy="54%" r="36%">
                <stop offset="0%" stopColor="#00E5FF" stopOpacity="0.48" />
                <stop offset="55%" stopColor="#7C4DFF" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#7C4DFF" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="240" height="400" fill={`url(#${uid}-bg)`} />
            <rect width="240" height="400" fill={`url(#${uid}-sun)`} />
            {/* Perspective cyber grid */}
            <g stroke="#00E5FF" strokeWidth="0.9" opacity="0.26">
              {[220, 240, 265, 296, 336, 384].map((y, i) => (
                <line key={i} x1="0" y1={y} x2="240" y2={y} />
              ))}
              {[-120, -40, 40, 120, 200, 280, 360].map((x, i) => (
                <line key={i} x1="120" y1="210" x2={x} y2="400" />
              ))}
            </g>
            {/* Glowing circuit arcs */}
            <circle cx="120" cy="140" r="64" fill="none" stroke="#7C4DFF" strokeWidth="1.5" opacity="0.55" />
            <circle cx="120" cy="140" r="46" fill="none" stroke="#00E5FF" strokeWidth="1.2" strokeDasharray="10 6" opacity="0.7" />
            <path d="M18 82 h44 l18 18 h24" fill="none" stroke="#00E5FF" strokeWidth="1.4" opacity="0.5" />
            <path d="M222 178 h-36 l-16 -16" fill="none" stroke="#A855F7" strokeWidth="1.4" opacity="0.55" />
          </svg>
        </div>
      );

    case 'astrology-zodiac':
      return (
        <div className={base} aria-hidden="true">
          <svg viewBox="0 0 240 400" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
            <defs>
              <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#070A1D" />
                <stop offset="55%" stopColor="#15123A" />
                <stop offset="100%" stopColor="#1E1448" />
              </linearGradient>
              <radialGradient id={`${uid}-aura`} cx="50%" cy="40%" r="45%">
                <stop offset="0%" stopColor="#7C3AED" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#000000" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="240" height="400" fill={`url(#${uid}-bg)`} />
            <rect width="240" height="400" fill={`url(#${uid}-aura)`} />
            {/* Zodiac wheel ring */}
            <circle cx="120" cy="186" r="82" fill="none" stroke="#FCD34D" strokeWidth="0.9" opacity="0.3" />
            <circle cx="120" cy="186" r="68" fill="none" stroke="#FCD34D" strokeWidth="0.7" strokeDasharray="3 5" opacity="0.28" />
            {/* Golden constellation lines */}
            <polyline points="38,88 74,64 112,86 154,54 198,82" fill="none" stroke="#FCD34D" strokeWidth="1" opacity="0.52" />
            <polyline points="42,276 82,250 118,288 168,266 206,304" fill="none" stroke="#FCD34D" strokeWidth="1" opacity="0.48" />
            {[
              [38, 88], [74, 64], [112, 86], [154, 54], [198, 82],
              [42, 276], [82, 250], [118, 288], [168, 266], [206, 304],
            ].map(([cx, cy], i) => (
              <circle key={i} cx={cx} cy={cy} r="2.8" fill="#FEF3C7" opacity="0.92" />
            ))}
            {/* Crescent Moon */}
            <g transform="translate(120 186)">
              <circle r="30" fill="#FCD34D" opacity="0.16" />
              <circle r="22" fill="#FDE68A" />
              <circle cx="9" cy="-5" r="19" fill="#15123A" />
            </g>
            {/* Tiny stars */}
            {[[24, 180], [212, 198], [64, 140], [182, 134], [134, 340], [66, 346]].map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r="1.2" fill="#FFFFFF" opacity="0.65" />
            ))}
          </svg>
        </div>
      );

    case 'lofi-study':
      return (
        <div className={base} aria-hidden="true">
          <svg viewBox="0 0 240 400" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
            <defs>
              <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1B1845" />
                <stop offset="60%" stopColor="#2E2768" />
                <stop offset="100%" stopColor="#1F2442" />
              </linearGradient>
              <linearGradient id={`${uid}-win`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#4F46E5" stopOpacity="0.4" />
                <stop offset="60%" stopColor="#C084FC" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.22" />
              </linearGradient>
            </defs>
            <rect width="240" height="400" fill={`url(#${uid}-bg)`} />
            {/* Cozy arched night window */}
            <rect x="44" y="68" width="152" height="196" rx="18" fill={`url(#${uid}-win)`} stroke="#818CF8" strokeOpacity="0.35" strokeWidth="3" />
            <line x1="120" y1="68" x2="120" y2="264" stroke="#1B1845" strokeWidth="5" />
            <line x1="44" y1="168" x2="196" y2="168" stroke="#1B1845" strokeWidth="5" />
            {/* Soft city bokeh lights */}
            <circle cx="80" cy="222" r="6" fill="#FDE68A" opacity="0.5" />
            <circle cx="152" cy="212" r="8" fill="#F9A8D4" opacity="0.4" />
            <circle cx="168" cy="238" r="5" fill="#7DD3FC" opacity="0.45" />
            {/* Crescent moon inside window */}
            <circle cx="154" cy="112" r="16" fill="#FEF3C7" opacity="0.88" />
            <circle cx="160" cy="107" r="13" fill="#3B3478" />
            {/* Warm desk lamp glow */}
            <circle cx="62" cy="316" r="56" fill="#FBBF24" opacity="0.18" />
            <rect x="0" y="294" width="240" height="106" fill="#171433" opacity="0.72" />
            {/* Musical notes */}
            <text x="172" y="148" fontSize="16" fill="#E0E7FF" opacity="0.45">♪</text>
            <text x="68" y="128" fontSize="12" fill="#C7D2FE" opacity="0.35">♫</text>
          </svg>
        </div>
      );

    case 'cherry-blossom':
      return (
        <div className={base} aria-hidden="true">
          <svg viewBox="0 0 240 400" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
            <defs>
              <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFDDE8" />
                <stop offset="52%" stopColor="#FCE7F3" />
                <stop offset="100%" stopColor="#FFF5F7" />
              </linearGradient>
            </defs>
            <rect width="240" height="400" fill={`url(#${uid}-sky)`} />
            <circle cx="190" cy="84" r="68" fill="#FFFFFF" opacity="0.52" />
            {/* Delicate sakura branch */}
            <path d="M-6 66 Q58 58 128 96 Q160 112 196 108" fill="none" stroke="#8C5863" strokeWidth="4" strokeLinecap="round" opacity="0.55" />
            {/* Blossoms */}
            {[
              [42, 62, 12], [78, 66, 15], [118, 92, 13], [156, 108, 11], [190, 104, 14],
              [60, 186, 8], [182, 232, 9], [96, 286, 7], [38, 318, 8], [154, 336, 7],
            ].map(([cx, cy, r], i) => (
              <g key={i} transform={`translate(${cx} ${cy}) rotate(${i * 34})`} opacity={i < 5 ? 0.92 : 0.62}>
                {[0, 72, 144, 216, 288].map((deg) => (
                  <ellipse
                    key={deg}
                    cx="0"
                    cy={-r * 0.55}
                    rx={r * 0.36}
                    ry={r * 0.55}
                    fill={deg % 144 === 0 ? '#F9A8D4' : '#FBCFE8'}
                    transform={`rotate(${deg})`}
                  />
                ))}
                <circle r={r * 0.22} fill="#F43F5E" opacity="0.7" />
              </g>
            ))}
          </svg>
        </div>
      );

    case 'ocean-underwater':
      return (
        <div className={base} aria-hidden="true">
          <svg viewBox="0 0 240 400" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
            <defs>
              <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0891B2" />
                <stop offset="40%" stopColor="#075985" />
                <stop offset="100%" stopColor="#031B2E" />
              </linearGradient>
              <linearGradient id={`${uid}-ray`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#67E8F9" stopOpacity="0.34" />
                <stop offset="100%" stopColor="#67E8F9" stopOpacity="0" />
              </linearGradient>
            </defs>
            <rect width="240" height="400" fill={`url(#${uid}-bg)`} />
            {/* Underwater sunbeams */}
            <polygon points="36,0 92,0 130,360 56,360" fill={`url(#${uid}-ray)`} />
            <polygon points="122,0 168,0 220,340 160,340" fill={`url(#${uid}-ray)`} opacity="0.7" />
            {/* Rising bubbles */}
            {[
              [48, 286, 6], [58, 240, 4], [182, 260, 7], [170, 210, 4],
              [122, 190, 5], [90, 128, 3.5], [146, 310, 5],
            ].map(([cx, cy, r], i) => (
              <circle
                key={i}
                cx={cx}
                cy={cy}
                r={r}
                fill="#A5F3FC"
                fillOpacity="0.14"
                stroke="#A5F3FC"
                strokeOpacity="0.5"
                strokeWidth="1"
              />
            ))}
            {/* Soft sea wave floor */}
            <path d="M0 340 Q60 318 120 338 T240 330 V400 H0Z" fill="#021526" opacity="0.88" />
          </svg>
        </div>
      );

    case 'sunset-horizon':
      return (
        <div className={base} aria-hidden="true">
          <svg viewBox="0 0 240 400" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
            <defs>
              <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#3B1D5E" />
                <stop offset="38%" stopColor="#9D2E64" />
                <stop offset="72%" stopColor="#EC4899" />
                <stop offset="100%" stopColor="#F97316" />
              </linearGradient>
              <radialGradient id={`${uid}-sun`} cx="50%" cy="68%" r="36%">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="55%" stopColor="#FB923C" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#FB923C" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="240" height="400" fill={`url(#${uid}-sky)`} />
            <circle cx="120" cy="272" r="88" fill={`url(#${uid}-sun)`} />
            <circle cx="120" cy="268" r="40" fill="#FEF08A" opacity="0.9" />
            {/* Horizon silhouette hills & water shimmer */}
            <path d="M0 296 Q54 276 120 292 T240 288 V400 H0Z" fill="#2A0E3D" opacity="0.72" />
            <rect x="86" y="310" width="68" height="3" rx="1.5" fill="#FDE68A" opacity="0.45" />
            <rect x="98" y="320" width="44" height="2.5" rx="1.2" fill="#FDBA74" opacity="0.4" />
            {/* Soft clouds */}
            <ellipse cx="64" cy="128" rx="46" ry="12" fill="#FBCFE8" opacity="0.18" />
            <ellipse cx="182" cy="168" rx="52" ry="13" fill="#FDE68A" opacity="0.16" />
          </svg>
        </div>
      );

    case 'interstellar-galaxy':
      return (
        <div className={base} aria-hidden="true">
          <svg viewBox="0 0 240 400" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
            <rect width="240" height="400" fill="#04050E" />
            <ellipse cx="70" cy="130" rx="120" ry="70" fill="#4F46E5" opacity="0.28" transform="rotate(-24 70 130)" />
            <ellipse cx="180" cy="250" rx="130" ry="80" fill="#A855F7" opacity="0.24" transform="rotate(-18 180 250)" />
            <ellipse cx="120" cy="196" rx="90" ry="44" fill="#38BDF8" opacity="0.16" transform="rotate(28 120 196)" />
            {/* Ringed planet */}
            <g transform="translate(174 114)">
              <circle r="18" fill="#6366F1" opacity="0.82" />
              <ellipse rx="32" ry="7" fill="none" stroke="#E0E7FF" strokeWidth="2" transform="rotate(-20)" opacity="0.65" />
            </g>
            {/* Starfield */}
            {[
              [22, 34, 1.4], [64, 82, 1.0], [116, 46, 1.6], [198, 52, 1.1],
              [34, 168, 1.2], [96, 184, 1.5], [148, 224, 1.1], [210, 188, 1.4],
              [48, 294, 1.6], [108, 326, 1.0], [186, 342, 1.4], [128, 128, 1.2],
            ].map(([cx, cy, r], i) => (
              <circle key={i} cx={cx} cy={cy} r={r} fill="#FFFFFF" opacity={0.5 + (i % 4) * 0.14} />
            ))}
          </svg>
        </div>
      );

    case 'pride-rainbow':
      return (
        <div className={base} aria-hidden="true">
          <div
            className="absolute inset-0 opacity-35 dark:opacity-28"
            style={{
              background:
                'radial-gradient(circle at 14% 20%, #FB7185 0%, transparent 45%), radial-gradient(circle at 86% 24%, #FBBF24 0%, transparent 42%), radial-gradient(circle at 20% 78%, #34D399 0%, transparent 44%), radial-gradient(circle at 84% 82%, #818CF8 0%, transparent 46%)',
            }}
          />
          <svg viewBox="0 0 240 400" preserveAspectRatio="xMidYMid slice" className="w-full h-full opacity-22">
            <defs>
              <linearGradient id={`${uid}-rb`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#F43F5E" />
                <stop offset="25%" stopColor="#F59E0B" />
                <stop offset="50%" stopColor="#10B981" />
                <stop offset="75%" stopColor="#3B82F6" />
                <stop offset="100%" stopColor="#A855F7" />
              </linearGradient>
            </defs>
            <path d="M-20 120 Q120 40 260 120" fill="none" stroke={`url(#${uid}-rb)`} strokeWidth="26" opacity="0.55" />
            <path d="M-20 310 Q120 230 260 310" fill="none" stroke={`url(#${uid}-rb)`} strokeWidth="26" opacity="0.45" />
          </svg>
        </div>
      );

    case 'basketball-court':
      return (
        <div className={base} aria-hidden="true">
          <svg viewBox="0 0 240 400" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
            <rect width="240" height="400" fill="#181513" />
            <circle cx="120" cy="200" r="140" fill="#EA580C" opacity="0.1" />
            {/* Minimalist court lines */}
            <g fill="none" stroke="#F97316" strokeWidth="1.6" opacity="0.34">
              <line x1="0" y1="200" x2="240" y2="200" />
              <circle cx="120" cy="200" r="44" />
              <rect x="64" y="0" width="112" height="72" />
              <path d="M74 72 A46 46 0 0 0 166 72" />
              <rect x="64" y="328" width="112" height="72" />
              <path d="M74 328 A46 46 0 0 1 166 328" />
            </g>
            {/* Subtle basketball seam motif in center */}
            <circle cx="120" cy="200" r="16" fill="#C2410C" opacity="0.22" />
          </svg>
        </div>
      );

    case 'cats-cozy':
      return (
        <div className={base} aria-hidden="true">
          <svg viewBox="0 0 240 400" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
            <rect width="240" height="400" fill="#211713" />
            <circle cx="120" cy="180" r="120" fill="#B87D55" opacity="0.1" />
            {/* Playful minimalist cat silhouettes */}
            {[
              [48, 92, 0.9, -12], [186, 134, 0.8, 10], [64, 294, 0.95, 8], [182, 318, 0.72, -8],
            ].map(([x, y, s, rot], i) => (
              <g key={i} transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`} fill="#E3B590" opacity="0.16">
                <circle cx="0" cy="0" r="18" />
                <polygon points="-16,-8 -14,-28 -2,-15" />
                <polygon points="16,-8 14,-28 2,-15" />
              </g>
            ))}
            {/* Soft paw prints */}
            {[
              [124, 196], [148, 224], [108, 72], [134, 344],
            ].map(([x, y], i) => (
              <g key={i} transform={`translate(${x} ${y})`} fill="#D4A373" opacity="0.18">
                <ellipse cx="0" cy="4" rx="6" ry="5" />
                <circle cx="-6" cy="-4" r="2.2" />
                <circle cx="-2" cy="-7" r="2.2" />
                <circle cx="3" cy="-7" r="2.2" />
                <circle cx="7" cy="-4" r="2.2" />
              </g>
            ))}
          </svg>
        </div>
      );

    case 'dogs-cozy':
      return (
        <div className={base} aria-hidden="true">
          <svg viewBox="0 0 240 400" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
            <rect width="240" height="400" fill="#18202B" />
            <circle cx="120" cy="190" r="126" fill="#60A5FA" opacity="0.09" />
            {/* Paw prints */}
            {[
              [52, 88, -14], [182, 110, 16], [96, 198, -8], [176, 266, 12], [58, 310, -16],
            ].map(([x, y, rot], i) => (
              <g key={i} transform={`translate(${x} ${y}) rotate(${rot}) scale(1.25)`} fill="#93C5FD" opacity="0.17">
                <ellipse cx="0" cy="5" rx="7" ry="5.5" />
                <circle cx="-7" cy="-4" r="2.5" />
                <circle cx="-2.5" cy="-8" r="2.5" />
                <circle cx="2.5" cy="-8" r="2.5" />
                <circle cx="7" cy="-4" r="2.5" />
              </g>
            ))}
            {/* Cute bone motifs */}
            {[
              [142, 64, 18], [46, 212, -24], [148, 342, 12],
            ].map(([x, y, rot], i) => (
              <g key={i} transform={`translate(${x} ${y}) rotate(${rot})`} fill="#BFDBFE" opacity="0.14">
                <rect x="-12" y="-3" width="24" height="6" rx="2" />
                <circle cx="-12" cy="-3" r="4" />
                <circle cx="-12" cy="3" r="4" />
                <circle cx="12" cy="-3" r="4" />
                <circle cx="12" cy="3" r="4" />
              </g>
            ))}
          </svg>
        </div>
      );

    case 'strawberry-matcha':
      return (
        <div className={base} aria-hidden="true">
          <svg viewBox="0 0 240 400" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
            <defs>
              <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#E6F1DD" />
                <stop offset="50%" stopColor="#DCE8D4" />
                <stop offset="100%" stopColor="#F5F8F0" />
              </linearGradient>
            </defs>
            <rect width="240" height="400" fill={`url(#${uid}-bg)`} />
            <circle cx="48" cy="110" r="80" fill="#BBD6B0" opacity="0.35" />
            <circle cx="196" cy="296" r="90" fill="#FBCFE8" opacity="0.32" />
            {/* Minimalist strawberry silhouettes */}
            {[
              [54, 88, -14], [182, 140, 16], [62, 276, 12], [176, 326, -12],
            ].map(([x, y, rot], i) => (
              <g key={i} transform={`translate(${x} ${y}) rotate(${rot})`} opacity="0.45">
                <path d="M0 16 C-12 6 -12 -8 0 -8 C12 -8 12 6 0 16 Z" fill="#F472B6" />
                <path d="M-7 -8 Q0 -14 7 -8 Q0 -5 -7 -8 Z" fill="#4D7C52" />
                <circle cx="-3" cy="1" r="1" fill="#FFF" />
                <circle cx="3" cy="2" r="1" fill="#FFF" />
                <circle cx="0" cy="7" r="1" fill="#FFF" />
              </g>
            ))}
          </svg>
        </div>
      );

    case 'lavender-mist':
      return (
        <div className={base} aria-hidden="true">
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 20% 18%, rgba(167,139,250,0.42) 0%, transparent 50%), radial-gradient(circle at 80% 78%, rgba(196,181,253,0.46) 0%, transparent 52%), linear-gradient(180deg, #EDE9FE 0%, #F5F3FF 100%)',
            }}
          />
          <svg viewBox="0 0 240 400" preserveAspectRatio="xMidYMid slice" className="w-full h-full opacity-40">
            <g transform="translate(184 318) rotate(-14)">
              <line x1="0" y1="60" x2="0" y2="-40" stroke="#7C3AED" strokeWidth="2" />
              {[-36, -24, -12, 0, 12].map((y, i) => (
                <g key={i}>
                  <ellipse cx="-6" cy={y} rx="6" ry="3.5" fill="#A78BFA" transform={`rotate(-30 -6 ${y})`} />
                  <ellipse cx="6" cy={y} rx="6" ry="3.5" fill="#8B5CF6" transform={`rotate(30 6 ${y})`} />
                </g>
              ))}
            </g>
            <g transform="translate(46 92) rotate(18)">
              <line x1="0" y1="48" x2="0" y2="-30" stroke="#7C3AED" strokeWidth="1.8" />
              {[-26, -15, -4, 7].map((y, i) => (
                <g key={i}>
                  <ellipse cx="-5" cy={y} rx="5" ry="3" fill="#C4B5FD" transform={`rotate(-28 -5 ${y})`} />
                  <ellipse cx="5" cy={y} rx="5" ry="3" fill="#A78BFA" transform={`rotate(28 5 ${y})`} />
                </g>
              ))}
            </g>
          </svg>
        </div>
      );

    case 'forest-emerald':
      return (
        <div className={base} aria-hidden="true">
          <svg viewBox="0 0 240 400" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
            <defs>
              <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#052119" />
                <stop offset="56%" stopColor="#0A3A2B" />
                <stop offset="100%" stopColor="#031510" />
              </linearGradient>
            </defs>
            <rect width="240" height="400" fill={`url(#${uid}-bg)`} />
            <circle cx="120" cy="180" r="110" fill="#10B981" opacity="0.16" />
            {/* Layered pine trees */}
            <g fill="#06281E" opacity="0.9">
              <polygon points="36,240 8,360 64,360" />
              <polygon points="94,200 58,360 130,360" />
              <polygon points="154,226 118,360 190,360" />
              <polygon points="208,248 180,360 238,360" />
            </g>
            {/* Glowing emerald fireflies */}
            {[
              [56, 134], [142, 112], [186, 198], [84, 240], [116, 166],
            ].map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r={2.2} fill="#6EE7B7" opacity={0.75} />
            ))}
          </svg>
        </div>
      );

    case 'golden-hour':
      return (
        <div className={base} aria-hidden="true">
          <svg viewBox="0 0 240 400" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
            <defs>
              <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#4A270C" />
                <stop offset="48%" stopColor="#7A4315" />
                <stop offset="100%" stopColor="#241207" />
              </linearGradient>
              <radialGradient id={`${uid}-sun`} cx="74%" cy="28%" r="55%">
                <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.55" />
                <stop offset="42%" stopColor="#F59E0B" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="240" height="400" fill={`url(#${uid}-bg)`} />
            <rect width="240" height="400" fill={`url(#${uid}-sun)`} />
            {/* Warm bokeh circles */}
            <circle cx="176" cy="112" r="24" fill="#FDE68A" opacity="0.22" />
            <circle cx="84" cy="212" r="32" fill="#F59E0B" opacity="0.16" />
            <circle cx="164" cy="288" r="18" fill="#FBBF24" opacity="0.2" />
          </svg>
        </div>
      );

    case 'aurora-borealis':
      return (
        <div className={base} aria-hidden="true">
          <svg viewBox="0 0 240 400" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
            <defs>
              <linearGradient id={`${uid}-r1`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#34D399" stopOpacity="0.62" />
                <stop offset="50%" stopColor="#06B6D4" stopOpacity="0.38" />
                <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0.5" />
              </linearGradient>
            </defs>
            <rect width="240" height="400" fill="#02060D" />
            <path d="M-20 120 Q80 60 150 150 T280 96 L280 210 Q160 250 90 176 T-20 220 Z" fill={`url(#${uid}-r1)`} opacity="0.48" />
            <path d="M-20 210 Q60 160 140 240 T270 190 L270 280 Q150 320 70 260 T-20 295 Z" fill={`url(#${uid}-r1)`} opacity="0.28" />
            {/* Crisp night stars */}
            {[[36, 48], [94, 34], [182, 52], [204, 148], [52, 318], [166, 336]].map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r="1.2" fill="#FFFFFF" opacity="0.72" />
            ))}
          </svg>
        </div>
      );

    case 'heartbreak-midnight':
      return (
        <div className={base} aria-hidden="true">
          <svg viewBox="0 0 240 400" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
            <defs>
              <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#090D16" />
                <stop offset="52%" stopColor="#162035" />
                <stop offset="100%" stopColor="#080B14" />
              </linearGradient>
            </defs>
            <rect width="240" height="400" fill={`url(#${uid}-bg)`} />
            {/* Rain streaks */}
            {[
              [26, 20, 68], [58, 120, 178], [92, 42, 108], [134, 152, 224],
              [168, 60, 126], [204, 180, 260], [44, 248, 326], [116, 286, 356],
              [184, 290, 368],
            ].map(([x, y1, y2], i) => (
              <line key={i} x1={x} y1={y1} x2={x - 10} y2={y2} stroke="#94A3B8" strokeWidth="1.1" strokeLinecap="round" opacity="0.28" />
            ))}
            {/* Subtle glowing street bokeh */}
            <circle cx="80" cy="240" r="40" fill="#64748B" opacity="0.14" />
            <circle cx="176" cy="148" r="32" fill="#475569" opacity="0.16" />
          </svg>
        </div>
      );

    case 'cottagecore':
      return (
        <div className={base} aria-hidden="true">
          <svg viewBox="0 0 240 400" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
            <rect width="240" height="400" fill="#F4EFE4" />
            <circle cx="196" cy="78" r="76" fill="#DCE5D4" opacity="0.58" />
            <circle cx="38" cy="316" r="88" fill="#E6DEC8" opacity="0.58" />
            {/* Botanical sage leaf sprigs */}
            <g transform="translate(26 300) rotate(-20)" fill="#6B8E6E" opacity="0.34">
              <path d="M0 40 Q8 -20 18 -70" fill="none" stroke="#5B7D5E" strokeWidth="2" />
              <ellipse cx="0" cy="-10" rx="14" ry="7" transform="rotate(-32 0 -10)" />
              <ellipse cx="18" cy="-28" rx="14" ry="7" transform="rotate(28 18 -28)" />
              <ellipse cx="8" cy="-52" rx="12" ry="6" transform="rotate(-24 8 -52)" />
            </g>
            <g transform="translate(206 110) rotate(150)" fill="#6B8E6E" opacity="0.3">
              <path d="M0 30 Q6 -18 14 -56" fill="none" stroke="#5B7D5E" strokeWidth="1.8" />
              <ellipse cx="0" cy="-12" rx="12" ry="6" transform="rotate(-30 0 -12)" />
              <ellipse cx="14" cy="-32" rx="12" ry="6" transform="rotate(30 14 -32)" />
            </g>
          </svg>
        </div>
      );

    case 'obsidian-minimal':
      return (
        <div className={base} aria-hidden="true">
          <div className="absolute inset-0 bg-[#000000]" />
          <div
            className="absolute inset-0 opacity-30"
            style={{
              background:
                'radial-gradient(circle at 50% 0%, rgba(255,255,255,0.12) 0%, transparent 45%)',
            }}
          />
        </div>
      );

    case 'cotton-candy':
      return (
        <div className={base} aria-hidden="true">
          <svg viewBox="0 0 240 400" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
            <defs>
              <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#CBE5FF" />
                <stop offset="50%" stopColor="#FBE1F3" />
                <stop offset="100%" stopColor="#E0F2FE" />
              </linearGradient>
            </defs>
            <rect width="240" height="400" fill={`url(#${uid}-bg)`} />
            {/* Fluffy pastel clouds */}
            <g fill="#FFFFFF" opacity="0.62">
              <circle cx="48" cy="112" r="30" />
              <circle cx="80" cy="108" r="24" />
              <circle cx="24" cy="122" r="20" />
            </g>
            <g fill="#FFFFFF" opacity="0.56">
              <circle cx="176" cy="272" r="34" />
              <circle cx="212" cy="280" r="24" />
              <circle cx="144" cy="284" r="22" />
            </g>
            <circle cx="188" cy="84" r="22" fill="#F9A8D4" opacity="0.34" />
          </svg>
        </div>
      );

    case 'apple-classic':
    default:
      return (
        <div className={base} aria-hidden="true">
          <div
            className="absolute inset-0 opacity-60"
            style={{
              background:
                'radial-gradient(circle at 12% 8%, var(--ambient-1) 0%, transparent 48%), radial-gradient(circle at 88% 92%, var(--ambient-2) 0%, transparent 50%)',
            }}
          />
        </div>
      );
  }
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

export function ThemeCustomizeSheet({
  prefs,
  partnerName,
  wallpaperInputRef,
  onUploadWallpaper,
  onApply,
  onReset,
  onClose,
}: ThemeCustomizeSheetProps) {
  const [tab, setTab] = useState<'theme' | 'font'>('theme');
  const [stagedTheme, setStagedTheme] = useState<ChatThemeId>(prefs.theme);
  const [stagedFont, setStagedFont] = useState<ChatFontId>(prefs.font || 'default');
  const [useCustomWallpaper, setUseCustomWallpaper] = useState<boolean>(Boolean(prefs.wallpaperUrl));
  const [stagedBlur, setStagedBlur] = useState<number>(prefs.wallpaperBlur ?? 6);
  const [stagedDim, setStagedDim] = useState<number>(prefs.wallpaperDim ?? 35);
  const [showPreview, setShowPreview] = useState(false);

  const selectedThemeMeta: ThemeMeta =
    CHAT_THEMES.find((t) => t.id === stagedTheme) || CHAT_THEMES[0];
  const selectedFontMeta =
    CHAT_FONTS.find((f) => f.id === stagedFont) || CHAT_FONTS[0];

  const handleApply = () => {
    onApply({
      theme: stagedTheme,
      font: stagedFont,
      vanishMode: false,
      ...(useCustomWallpaper && prefs.wallpaperUrl
        ? {
            wallpaperUrl: prefs.wallpaperUrl,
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
    setStagedTheme('apple-classic');
    setStagedFont('default');
    setUseCustomWallpaper(false);
    setStagedBlur(6);
    setStagedDim(35);
    onReset();
  };

  const isPreviewDark = useCustomWallpaper && Boolean(prefs.wallpaperUrl)
    ? true
    : selectedThemeMeta.isDark;

  return (
    <motion.div
      initial={{ y: '100%' }}
      animate={{ y: 0 }}
      exit={{ y: '100%' }}
      transition={{ type: 'spring', stiffness: 360, damping: 34 }}
      className="fixed inset-0 z-[72] h-[100dvh] w-full flex flex-col bg-[#FBFBFD] dark:bg-[#0B0C0F] text-neutral-950 dark:text-white overflow-hidden"
    >
      {/* Top Bar */}
      <header className="shrink-0 pt-safe px-3 h-14 flex items-center justify-between border-b border-black/[0.06] dark:border-white/[0.08]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close customize"
          className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-black/[0.05] dark:hover:bg-white/10 active:scale-90 transition-all cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <h2 className="font-display text-[17px] font-bold tracking-tight">Customize</h2>

        <button
          type="button"
          onClick={handleReset}
          className="h-9 px-2.5 rounded-full text-xs font-semibold text-neutral-600 dark:text-neutral-300 hover:bg-black/[0.05] dark:hover:bg-white/10 flex items-center gap-1 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset</span>
        </button>
      </header>

      {/* Theme | Font Segmented Tabs */}
      <div className="shrink-0 px-4 py-2.5 border-b border-black/[0.05] dark:border-white/[0.06]">
        <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-black/[0.05] dark:bg-white/[0.08] max-w-sm mx-auto">
          <button
            type="button"
            onClick={() => setTab('theme')}
            className={`h-9 rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              tab === 'theme'
                ? 'bg-white dark:bg-[#23252C] text-neutral-950 dark:text-white shadow-sm'
                : 'text-neutral-500 dark:text-neutral-400'
            }`}
          >
            <Palette className="w-4 h-4" />
            <span>Theme</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('font')}
            className={`h-9 rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              tab === 'font'
                ? 'bg-white dark:bg-[#23252C] text-neutral-950 dark:text-white shadow-sm'
                : 'text-neutral-500 dark:text-neutral-400'
            }`}
          >
            <Type className="w-4 h-4" />
            <span>Font</span>
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto no-scrollbar px-3.5 pt-3.5 pb-28">
        {tab === 'theme' ? (
          <>
            {/* Custom Wallpaper Sliders when active */}
            {useCustomWallpaper && prefs.wallpaperUrl && (
              <div className="mb-4 p-3.5 rounded-2xl bg-white dark:bg-[#16181F] border border-black/[0.06] dark:border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-200">
                    Custom Wallpaper Settings
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => wallpaperInputRef.current?.click()}
                      className="text-xs font-semibold text-[#3B82F6] cursor-pointer"
                    >
                      Change
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setUseCustomWallpaper(false);
                        onApply({ wallpaperUrl: '' });
                      }}
                      aria-label="Remove wallpaper"
                      className="text-xs font-semibold text-red-500 flex items-center gap-0.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-neutral-500">Blur</span>
                      <span className="font-mono-tabular font-semibold">{stagedBlur}px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={20}
                      value={stagedBlur}
                      onChange={(e) => setStagedBlur(Number(e.target.value))}
                      className="w-full accent-[#E11D84] cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-neutral-500">Dim</span>
                      <span className="font-mono-tabular font-semibold">{stagedDim}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={80}
                      value={stagedDim}
                      onChange={(e) => setStagedDim(Number(e.target.value))}
                      className="w-full accent-[#E11D84] cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* 3-Column Visual Preview Grid (Slot 1 = Upload + 24 Theme Replicas) */}
            <div className="grid grid-cols-3 gap-2.5 max-w-2xl mx-auto">
              {/* Slot 1: Custom Photo Upload */}
              <button
                type="button"
                onClick={() => {
                  if (prefs.wallpaperUrl) {
                    setUseCustomWallpaper(true);
                  }
                  wallpaperInputRef.current?.click();
                }}
                className="flex flex-col items-center gap-1.5 text-center group cursor-pointer"
              >
                <div
                  className={`relative w-full aspect-[9/15] rounded-2xl overflow-hidden flex flex-col items-center justify-center border-2 border-dashed transition-transform active:scale-[0.97] ${
                    useCustomWallpaper && prefs.wallpaperUrl
                      ? 'border-[#3B82F6] ring-2 ring-[#3B82F6]/30'
                      : 'border-black/15 dark:border-white/20 bg-black/[0.03] dark:bg-white/[0.05]'
                  }`}
                >
                  {prefs.wallpaperUrl ? (
                    <>
                      <img
                        src={prefs.wallpaperUrl}
                        alt="Custom wallpaper"
                        className="absolute inset-0 w-full h-full object-cover"
                        style={{ filter: `blur(${Math.min(stagedBlur, 6)}px)` }}
                      />
                      <div
                        className="absolute inset-0 bg-black"
                        style={{ opacity: stagedDim / 100 }}
                      />
                      <div className="relative z-10 w-9 h-9 rounded-full bg-black/55 text-white flex items-center justify-center backdrop-blur-sm">
                        <ImagePlus className="w-4.5 h-4.5" />
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-col items-center gap-1.5 px-2">
                      <span className="w-10 h-10 rounded-full bg-black/[0.06] dark:bg-white/10 flex items-center justify-center">
                        <ImagePlus className="w-5 h-5 text-neutral-700 dark:text-white" />
                      </span>
                      <span className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-300 leading-tight">
                        Add photo
                      </span>
                    </div>
                  )}
                  {useCustomWallpaper && prefs.wallpaperUrl && (
                    <span className="absolute top-2 right-2 z-20 w-5 h-5 rounded-full bg-[#3B82F6] text-white flex items-center justify-center shadow">
                      <Check className="w-3 h-3 stroke-[3]" />
                    </span>
                  )}
                </div>
                <span className="text-[11.5px] font-semibold text-neutral-800 dark:text-neutral-100 truncate w-full">
                  Upload
                </span>
              </button>

              {/* 24 Iconic Instagram & Messenger Theme Cards */}
              {CHAT_THEMES.map((theme) => {
                const isSelected = !useCustomWallpaper && stagedTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => {
                      setStagedTheme(theme.id);
                      setUseCustomWallpaper(false);
                    }}
                    className="flex flex-col items-center gap-1.5 text-center group cursor-pointer"
                  >
                    <div
                      className={`relative w-full aspect-[9/15] rounded-2xl overflow-hidden transition-transform active:scale-[0.97] ${
                        theme.canvasClass
                      } ${
                        isSelected
                          ? 'ring-[2.5px] ring-[#0095F6] ring-offset-2 ring-offset-[#FBFBFD] dark:ring-offset-[#0B0C0F] shadow-lg'
                          : 'border border-black/[0.08] dark:border-white/[0.1]'
                      }`}
                    >
                      <ThemeArtwork themeId={theme.id} compact />

                      {/* Miniature Header Hint */}
                      <div className="absolute top-2 inset-x-0 flex justify-center z-10">
                        <span
                          className={`w-5 h-5 rounded-full border ${
                            theme.isDark
                              ? 'bg-white/25 border-white/30'
                              : 'bg-black/15 border-white/60'
                          }`}
                        />
                      </div>

                      {/* Miniature Chat Bubbles */}
                      <div className="relative z-10 h-full flex flex-col justify-end gap-1.5 p-2 pb-3">
                        <div
                          className="self-start h-3.5 w-[56%] rounded-full"
                          style={{ background: theme.previewRecvBg }}
                        />
                        <div
                          className="self-start h-3.5 w-[42%] rounded-full"
                          style={{ background: theme.previewRecvBg }}
                        />
                        <div
                          className="self-end h-4 w-[62%] rounded-full mt-0.5 shadow-sm"
                          style={{ background: theme.previewSentBg }}
                        />
                        <div
                          className="self-end h-3.5 w-[46%] rounded-full shadow-sm"
                          style={{ background: theme.previewSentBg }}
                        />
                      </div>

                      {isSelected && (
                        <span className="absolute top-2 right-2 z-20 w-5 h-5 rounded-full bg-[#0095F6] text-white flex items-center justify-center shadow">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      )}
                    </div>
                    <span
                      className={`text-[11.5px] leading-tight truncate w-full ${
                        isSelected
                          ? 'font-bold text-neutral-950 dark:text-white'
                          : 'font-medium text-neutral-700 dark:text-neutral-300'
                      }`}
                    >
                      {theme.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          /* FONT TAB */
          <div className="max-w-md mx-auto space-y-4">
            {/* Live Font Preview Card */}
            <div
              className={`relative rounded-3xl overflow-hidden p-4 min-h-[168px] flex flex-col justify-end gap-2 border border-black/[0.08] dark:border-white/10 ${selectedThemeMeta.canvasClass}`}
              style={{ fontFamily: selectedFontMeta.cssFamily }}
            >
              {useCustomWallpaper && prefs.wallpaperUrl ? (
                <>
                  <img
                    src={prefs.wallpaperUrl}
                    alt="Font preview wallpaper"
                    className="absolute inset-0 w-full h-full object-cover scale-110"
                    style={{ filter: `blur(${stagedBlur}px)` }}
                  />
                  <div
                    className="absolute inset-0 bg-black"
                    style={{ opacity: stagedDim / 100 }}
                  />
                </>
              ) : (
                <ThemeArtwork themeId={stagedTheme} />
              )}
              <div className={`relative z-10 self-start max-w-[82%] px-3.5 py-2 rounded-[18px] text-[14.5px] ${selectedThemeMeta.theirBubbleClass} ${selectedFontMeta.previewClass}`}>
                Hey! What do you think of this font?
              </div>
              <div className={`relative z-10 self-end max-w-[82%] px-3.5 py-2 rounded-[18px] text-[14.5px] ${selectedThemeMeta.myBubbleClass} ${selectedFontMeta.previewClass}`}>
                Looks super clean & expressive!
              </div>
            </div>

            {/* Font Options */}
            <div className="rounded-3xl bg-white dark:bg-[#16181F] border border-black/[0.06] dark:border-white/10 divide-y divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden">
              {CHAT_FONTS.map((f) => {
                const selected = stagedFont === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setStagedFont(f.id)}
                    className={`w-full px-4 py-3.5 flex items-center justify-between text-left transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#0095F6]/[0.08] dark:bg-[#0095F6]/15'
                        : 'hover:bg-black/[0.025] dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p
                        className="text-[16px] font-semibold text-neutral-950 dark:text-white leading-snug"
                        style={{ fontFamily: f.cssFamily }}
                      >
                        {f.name}
                      </p>
                      <p
                        className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5"
                        style={{ fontFamily: f.cssFamily }}
                      >
                        {f.sample} — "See you tonight!"
                      </p>
                    </div>
                    <span
                      className={`w-5.5 h-5.5 rounded-full flex items-center justify-center border shrink-0 ml-3 ${
                        selected
                          ? 'bg-[#0095F6] border-[#0095F6] text-white'
                          : 'border-neutral-300 dark:border-white/25'
                      }`}
                    >
                      {selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="text-center text-[11.5px] text-neutral-500 dark:text-neutral-400">
              Font syncs live for both you and {partnerName.split(' ')[0]}.
            </p>
          </div>
        )}
      </div>

      {/* Bottom Pinned Preview & Apply Bar */}
      <div className="shrink-0 pb-safe px-4 pt-3 pb-4 border-t border-black/[0.06] dark:border-white/[0.08] bg-[#FBFBFD]/92 dark:bg-[#0B0C0F]/92 backdrop-blur-xl">
        <div className="flex items-center gap-2.5 max-w-md mx-auto">
          <button
            type="button"
            onClick={() => setShowPreview(true)}
            className="flex-1 h-12 rounded-full bg-black/[0.07] dark:bg-white/12 text-neutral-950 dark:text-white text-sm font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform cursor-pointer"
          >
            <Eye className="w-4 h-4" />
            <span>Preview</span>
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="flex-1 h-12 rounded-full bg-[#0095F6] hover:bg-[#0081D6] text-white text-sm font-semibold flex items-center justify-center gap-1.5 shadow-lg shadow-[#0095F6]/25 active:scale-[0.98] transition-all cursor-pointer"
          >
            <Check className="w-4 h-4 stroke-[2.5]" />
            <span>Apply</span>
          </button>
        </div>
      </div>

      {/* Hidden Custom Wallpaper Picker Input */}
      <input
        ref={wallpaperInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => {
          setUseCustomWallpaper(true);
          onUploadWallpaper(e);
        }}
        className="hidden"
      />

      {/* Full-Screen Live Chat Preview Overlay */}
      <AnimatePresence>
        {showPreview && (
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            className={`fixed inset-0 z-[80] flex flex-col overflow-hidden ${selectedThemeMeta.canvasClass}`}
            style={{ fontFamily: selectedFontMeta.cssFamily }}
          >
            {useCustomWallpaper && prefs.wallpaperUrl ? (
              <>
                <img
                  src={prefs.wallpaperUrl}
                  alt="Preview wallpaper"
                  className="absolute inset-0 w-full h-full object-cover scale-110"
                  style={{ filter: `blur(${stagedBlur}px)` }}
                />
                <div
                  className="absolute inset-0 bg-black"
                  style={{ opacity: stagedDim / 100 }}
                />
              </>
            ) : (
              <ThemeArtwork themeId={stagedTheme} />
            )}

            {/* Preview Header */}
            <div className="relative z-10 pt-safe px-4 pt-3 pb-2 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setShowPreview(false)}
                className={`w-10 h-10 rounded-full flex items-center justify-center backdrop-blur-md cursor-pointer ${
                  isPreviewDark
                    ? 'bg-black/30 text-white border border-white/15'
                    : 'bg-white/75 text-neutral-900 border border-black/[0.06]'
                }`}
              >
                <X className="w-5 h-5" />
              </button>
              <div
                className={`px-4 py-1.5 rounded-2xl backdrop-blur-xl text-center border ${
                  isPreviewDark
                    ? 'bg-white/15 border-white/15 text-white'
                    : 'bg-white/80 border-white/70 text-neutral-900'
                }`}
              >
                <p className="text-sm font-bold leading-tight">{selectedThemeMeta.name}</p>
                <p className="text-[10.5px] opacity-80">{selectedFontMeta.name} font</p>
              </div>
              <div className="w-10" />
            </div>

            {/* Sample Conversation */}
            <div className="relative z-10 flex-1 flex flex-col justify-end gap-2 px-4 pb-6 max-w-lg mx-auto w-full">
              <div className={`self-start max-w-[78%] px-4 py-2.5 rounded-[20px] text-[15px] ${selectedThemeMeta.theirBubbleClass}`}>
                Whoa, this theme looks straight out of Instagram!
              </div>
              <div className={`self-end max-w-[78%] px-4 py-2.5 rounded-[20px] text-[15px] ${selectedThemeMeta.myBubbleClass}`}>
                Right? Both the colors and font update live for us.
              </div>
              <div className={`self-start max-w-[72%] px-4 py-2.5 rounded-[20px] text-[15px] ${selectedThemeMeta.theirBubbleClass}`}>
                Let's definitely keep this one.
              </div>
            </div>

            {/* Preview Bottom Apply Controls */}
            <div className="relative z-10 pb-safe px-4 pt-2 pb-5 flex items-center gap-2.5 max-w-md mx-auto w-full">
              <button
                type="button"
                onClick={() => setShowPreview(false)}
                className="flex-1 h-12 rounded-full bg-black/45 backdrop-blur-md text-white border border-white/20 text-sm font-semibold cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                onClick={handleApply}
                className="flex-1 h-12 rounded-full bg-[#0095F6] text-white text-sm font-semibold shadow-xl cursor-pointer"
              >
                Apply Theme
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
