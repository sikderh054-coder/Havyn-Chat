import { useState } from 'react';
import { getAvatarGradient, getInitials, sanitizeMediaUrl } from '../utils/media';
import { HAVYN_AI_AVATAR_URL, HAVYN_AI_ID } from '../data/builtInContacts';

interface AvatarProps {
  src?: string;
  name: string;
  seed?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  active?: boolean;
  showRing?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: 'w-7 h-7 text-[10px]',
  sm: 'w-9 h-9 text-xs',
  md: 'w-12 h-12 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-20 h-20 text-xl',
  '2xl': 'w-24 h-24 text-2xl',
};

const DOT_MAP = {
  xs: 'w-2 h-2 border',
  sm: 'w-2.5 h-2.5 border-2',
  md: 'w-3 h-3 border-2',
  lg: 'w-3.5 h-3.5 border-2',
  xl: 'w-4 h-4 border-[3px]',
  '2xl': 'w-5 h-5 border-[3px]',
};

const AI_BADGE_MAP = {
  xs: 'hidden',
  sm: 'px-1 py-[1px] text-[7px] border',
  md: 'px-1.5 py-[1px] text-[8px] border-[1.5px]',
  lg: 'px-1.5 py-[1.5px] text-[8.5px] border-2',
  xl: 'px-2 py-[2px] text-[10px] border-2',
  '2xl': 'px-2.5 py-0.5 text-[11px] border-2',
};

export function Avatar({
  src,
  name,
  seed,
  size = 'md',
  active = false,
  showRing = false,
  className = '',
}: AvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const isHavynAi = seed === HAVYN_AI_ID;
  const resolvedSrc = isHavynAi ? HAVYN_AI_AVATAR_URL : sanitizeMediaUrl(src);
  const showImage = Boolean(resolvedSrc) && !imgFailed;
  const gradient = getAvatarGradient(seed || name);

  const inner = showImage ? (
    <img
      src={resolvedSrc}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className="w-full h-full rounded-full object-cover bg-[#0F172A]"
    />
  ) : (
    <div
      className={`w-full h-full rounded-full bg-gradient-to-br ${gradient} flex items-center justify-center font-display font-semibold text-white tracking-tight select-none`}
      aria-label={name}
    >
      {getInitials(name)}
    </div>
  );

  return (
    <div className={`relative inline-flex shrink-0 rounded-full ${SIZE_MAP[size]} ${className}`}>
      {showRing && !isHavynAi ? (
        <div className="w-full h-full rounded-full p-[2.2px] bg-gradient-to-tr from-[#FF5E9C] via-[#A855F7] to-[#38BDF8]">
          <div className="w-full h-full rounded-full p-[2px] bg-white dark:bg-black">
            {inner}
          </div>
        </div>
      ) : (
        inner
      )}
      {isHavynAi ? (
        <span
          className={`absolute -bottom-0.5 -right-0.5 rounded-full bg-gradient-to-r from-[#0EA5E9] via-[#6366F1] to-[#10B981] text-white font-display font-extrabold leading-none tracking-[0.04em] border-white dark:border-[#050507] shadow-[0_2px_8px_rgba(56,189,248,0.45)] ${AI_BADGE_MAP[size]}`}
          title="Verified Havyn AI"
        >
          AI
        </span>
      ) : (
        active && (
          <span
            className={`absolute bottom-0 right-0 rounded-full bg-[#30D158] border-white dark:border-black ${DOT_MAP[size]}`}
            title="Active now"
          />
        )
      )}
    </div>
  );
}
