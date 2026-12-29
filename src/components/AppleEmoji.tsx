import { useState, type ReactNode } from 'react';

const APPLE_CDN_BASE = 'https://cdn.jsdelivr.net/npm/emoji-datasource-apple/img/apple/64';

/**
 * Converts a Unicode emoji grapheme to the hex unified filename expected by emoji-datasource-apple.
 */
function emojiToUnified(emoji: string): string {
  const codePoints: string[] = [];
  for (const char of emoji) {
    const cp = char.codePointAt(0);
    if (cp === undefined) continue;
    // Skip variation selector FE0F when building CDN keys only if not required? Wait: keep stripping 0xfe0f cleanly
    if (cp === 0xfe0f) continue;
    codePoints.push(cp.toString(16));
  }
  return codePoints.join('-');
}

// Broad regex matching pictographic emoji sequences including ZWJ, skin tones, and hearts
const EMOJI_REGEX =
  /(\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)*)/gu;

interface AppleEmojiGlyphProps {
  emoji: string;
  size?: number | string;
  className?: string;
}

export function AppleEmojiGlyph({ emoji, size = '1.2em', className = '' }: AppleEmojiGlyphProps) {
  const [failed, setFailed] = useState(false);
  const unified = emojiToUnified(emoji);

  if (failed || !unified) {
    return <span className={`ios-emoji ${className}`}>{emoji}</span>;
  }

  return (
    <img
      src={`${APPLE_CDN_BASE}/${unified}.png`}
      alt={emoji}
      draggable={false}
      loading="lazy"
      onError={() => setFailed(true)}
      style={{
        width: size,
        height: size,
        display: 'inline-block',
        verticalAlign: '-0.18em',
        objectFit: 'contain',
      }}
      className={`select-none pointer-events-none ${className}`}
    />
  );
}

interface AppleEmojiTextProps {
  text: string;
  emojiSize?: number | string;
  className?: string;
}

/**
 * Renders text with every inline emoji replaced by a true Apple iOS emoji sprite.
 */
export function AppleEmojiText({ text, emojiSize = '1.22em', className = '' }: AppleEmojiTextProps) {
  if (!text) return null;
  const parts: ReactNode[] = [];
  let lastIndex = 0;
  EMOJI_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = EMOJI_REGEX.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const glyph = match[0];
    parts.push(<AppleEmojiGlyph key={`${match.index}-${glyph}`} emoji={glyph} size={emojiSize} />);
    lastIndex = match.index + glyph.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return <span className={className}>{parts}</span>;
}

/**
 * Returns the emoji count (1-3) when text contains ONLY 1 to 3 emojis (plus optional whitespace),
 * or 0 otherwise. Used to render standalone Apple emoji messages at 36px without a bubble.
 */
export function countStandaloneEmojis(text: string): number {
  const trimmed = (text || '').trim();
  if (!trimmed) return 0;
  const noSpace = trimmed.replace(/\s+/g, '');
  EMOJI_REGEX.lastIndex = 0;
  const matches = noSpace.match(EMOJI_REGEX);
  if (!matches || matches.length < 1 || matches.length > 3) return 0;
  if (matches.join('') !== noSpace) return 0;
  return matches.length;
}

export function extractStandaloneEmojis(text: string): string[] {
  const trimmed = (text || '').trim();
  if (!trimmed) return [];
  const noSpace = trimmed.replace(/\s+/g, '');
  EMOJI_REGEX.lastIndex = 0;
  const matches = noSpace.match(EMOJI_REGEX);
  if (!matches || matches.length < 1 || matches.length > 3) return [];
  if (matches.join('') !== noSpace) return [];
  return matches;
}

