import {
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type MutableRefObject,
} from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Camera,
  Heart,
  Mic,
  Plus,
  Send,
  Sparkles,
} from 'lucide-react';
import { AppleEmojiGlyph } from './AppleEmoji';
import { triggerLightHaptic } from '../utils/haptics';
import type { SendEffectType } from '../types';

export interface ChatInputBarHandle {
  setText: (value: string) => void;
  appendText: (chunk: string) => void;
  getText: () => string;
  focus: () => void;
  clear: () => void;
}

interface ChatInputBarProps {
  initialText: string;
  placeholder: string;
  fontFamily: string;
  isImmersiveDark: boolean;
  isDarkLoveTheme: boolean;
  showEffectsBar: boolean;
  onToggleEffectsBar: () => void;
  onSendText: (text: string) => void;
  onSendWithEffect: (effect: SendEffectType, text: string) => void;
  onSendQuickReaction?: () => void;
  quickReactionEmoji?: string;
  onDraftChange: (text: string) => void;
  onTypingChange: (isTyping: boolean) => void;
  onHasTextChange?: (hasText: boolean) => void;
  onOpenCamera: () => void;
  onOpenGallery: () => void;
  onStartVoice: () => void;
  showEmojiPicker: boolean;
  onToggleEmojiPicker: () => void;
  showPlusMenu: boolean;
  onTogglePlusMenu: () => void;
  plusBtnRef: MutableRefObject<HTMLButtonElement | null>;
}

const MAX_TEXTAREA_HEIGHT = 110;

export const ChatInputBar = memo(
  forwardRef<ChatInputBarHandle, ChatInputBarProps>(function ChatInputBar(
    {
      initialText,
      placeholder,
      fontFamily,
      isImmersiveDark,
      isDarkLoveTheme,
      showEffectsBar,
      onToggleEffectsBar,
      onSendText,
      onSendWithEffect,
      onSendQuickReaction,
      quickReactionEmoji = '❤️',
      onDraftChange,
      onTypingChange,
      onHasTextChange,
      onOpenCamera,
      onStartVoice,
      showPlusMenu,
      onTogglePlusMenu,
      plusBtnRef,
    },
    ref
  ) {
    const [text, setTextState] = useState(initialText);
    const textRef = useRef(initialText);
    const textareaRef = useRef<HTMLTextAreaElement | null>(null);
    const resizeRafRef = useRef<number | null>(null);
    const draftTimerRef = useRef<number | null>(null);
    const typingActiveRef = useRef(false);
    const typingStopTimerRef = useRef<number | null>(null);
    const lastHasTextRef = useRef(Boolean(initialText.trim()));

    const scheduleResize = useCallback(() => {
      if (resizeRafRef.current !== null) {
        window.cancelAnimationFrame(resizeRafRef.current);
      }
      resizeRafRef.current = window.requestAnimationFrame(() => {
        resizeRafRef.current = null;
        const el = textareaRef.current;
        if (!el) return;
        if (!textRef.current) {
          el.style.height = '24px';
          el.style.overflowY = 'hidden';
          return;
        }
        el.style.height = '24px';
        const nextHeight = Math.min(Math.max(el.scrollHeight, 24), MAX_TEXTAREA_HEIGHT);
        el.style.height = `${nextHeight}px`;
        el.style.overflowY = el.scrollHeight > MAX_TEXTAREA_HEIGHT ? 'auto' : 'hidden';
      });
    }, []);

    const notifyHasText = useCallback(
      (value: string) => {
        const has = Boolean(value.trim());
        if (has !== lastHasTextRef.current) {
          lastHasTextRef.current = has;
          onHasTextChange?.(has);
        }
      },
      [onHasTextChange]
    );

    const scheduleDraftSave = useCallback(
      (value: string) => {
        if (draftTimerRef.current !== null) {
          window.clearTimeout(draftTimerRef.current);
        }
        draftTimerRef.current = window.setTimeout(() => {
          draftTimerRef.current = null;
          onDraftChange(value);
        }, 250);
      },
      [onDraftChange]
    );

    const updateTyping = useCallback(
      (value: string) => {
        const hasContent = Boolean(value.trim());
        if (!hasContent) {
          if (typingStopTimerRef.current !== null) {
            window.clearTimeout(typingStopTimerRef.current);
            typingStopTimerRef.current = null;
          }
          if (typingActiveRef.current) {
            typingActiveRef.current = false;
            onTypingChange(false);
          }
          return;
        }
        if (!typingActiveRef.current) {
          typingActiveRef.current = true;
          onTypingChange(true);
        }
        if (typingStopTimerRef.current !== null) {
          window.clearTimeout(typingStopTimerRef.current);
        }
        typingStopTimerRef.current = window.setTimeout(() => {
          typingStopTimerRef.current = null;
          typingActiveRef.current = false;
          onTypingChange(false);
        }, 2400);
      },
      [onTypingChange]
    );

    const applyValue = useCallback(
      (next: string, options?: { syncDraft?: boolean; syncTyping?: boolean }) => {
        textRef.current = next;
        setTextState(next);
        notifyHasText(next);
        scheduleResize();
        if (options?.syncDraft !== false) scheduleDraftSave(next);
        if (options?.syncTyping) updateTyping(next);
      },
      [notifyHasText, scheduleResize, scheduleDraftSave, updateTyping]
    );

    useImperativeHandle(
      ref,
      () => ({
        setText: (value: string) => {
          applyValue(value, { syncDraft: true, syncTyping: false });
        },
        appendText: (chunk: string) => {
          applyValue(textRef.current + chunk, { syncDraft: true, syncTyping: true });
        },
        getText: () => textRef.current,
        focus: () => {
          textareaRef.current?.focus();
        },
        clear: () => {
          if (draftTimerRef.current !== null) {
            window.clearTimeout(draftTimerRef.current);
            draftTimerRef.current = null;
          }
          if (typingStopTimerRef.current !== null) {
            window.clearTimeout(typingStopTimerRef.current);
            typingStopTimerRef.current = null;
          }
          typingActiveRef.current = false;
          textRef.current = '';
          setTextState('');
          notifyHasText('');
          onDraftChange('');
          onTypingChange(false);
          scheduleResize();
        },
      }),
      [applyValue, notifyHasText, onDraftChange, onTypingChange, scheduleResize]
    );

    useEffect(() => {
      scheduleResize();
      return () => {
        if (resizeRafRef.current !== null) window.cancelAnimationFrame(resizeRafRef.current);
        if (draftTimerRef.current !== null) window.clearTimeout(draftTimerRef.current);
        if (typingStopTimerRef.current !== null) window.clearTimeout(typingStopTimerRef.current);
      };
    }, [scheduleResize]);

    const handleSend = useCallback(() => {
      const current = textRef.current;
      if (!current.trim()) return;
      triggerLightHaptic();
      onSendText(current);
    }, [onSendText]);

    const hasText = Boolean(text.trim());

    return (
      <div className="flex flex-col">
        {/* Compact Liquid Glass Send Effects Bar */}
        <AnimatePresence>
          {showEffectsBar && hasText && (
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.14 }}
              className="mb-1.5 flex items-center gap-1.5 px-2.5 py-2 rounded-2xl liquid-glass-scroll overflow-x-auto no-scrollbar"
            >
              {(
                [
                  { id: 'love', label: 'Love', emoji: '❤️', grad: 'from-[#FF2D55] to-[#FF6B9E]' },
                  { id: 'gift', label: 'Gift Box', emoji: '🎁', grad: 'from-[#AF52DE] to-[#FF3D8E]' },
                  { id: 'fire', label: 'Fire', emoji: '🔥', grad: 'from-[#FF6B00] to-[#FFB800]' },
                  { id: 'celebration', label: 'Party', emoji: '🎉', grad: 'from-[#2563EB] to-[#34C759]' },
                ] as const
              ).map((fx) => (
                <button
                  key={fx.id}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    triggerLightHaptic();
                    onSendWithEffect(fx.id, textRef.current);
                  }}
                  className={`flex-1 min-w-[74px] h-9 px-2 rounded-full bg-gradient-to-r ${fx.grad} text-white text-[11.5px] font-semibold flex items-center justify-center gap-1 shadow-sm active:scale-95 transition-transform duration-100 ease-out cursor-pointer shrink-0`}
                >
                  <AppleEmojiGlyph emoji={fx.emoji} size={14} />
                  <span>{fx.label}</span>
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Full-Width Floating Apple Liquid Glass Input Pill (Zero-Blur 120fps WebView) */}
        <div
          style={{ transform: 'translateZ(0)', willChange: 'transform' }}
          className={`flex items-end gap-1.5 min-h-[50px] py-1.5 pl-1.5 pr-2 rounded-full transition-colors duration-150 ${
            isImmersiveDark
              ? 'bg-[#171923]/90 border border-white/20 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_10px_28px_rgba(0,0,0,0.45)]'
              : 'liquid-glass-scroll text-[#0D1017] dark:text-[#F5F7FF]'
          }`}
        >
          {/* Left Circular Frosted Glass "+" Button */}
          <button
            ref={plusBtnRef}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              triggerLightHaptic();
              onTogglePlusMenu();
            }}
            aria-label="More actions"
            className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 active:scale-95 transition-transform duration-100 ease-out cursor-pointer ${
              showPlusMenu
                ? 'rotate-45 glass-bubble-sent text-white'
                : isImmersiveDark
                  ? 'bg-white/[0.14] border border-white/20 text-white hover:bg-white/[0.22]'
                  : 'bg-black/[0.05] dark:bg-white/[0.1] border border-black/[0.06] dark:border-white/[0.14] text-[#0D1017] dark:text-[#F5F7FF]'
            }`}
          >
            <Plus className="w-[19px] h-[19px]" strokeWidth={2} />
          </button>

          {/* Center Zero-Lag Textarea */}
          <textarea
            ref={textareaRef}
            rows={1}
            value={text}
            onChange={(e) => applyValue(e.target.value, { syncDraft: true, syncTyping: true })}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder={placeholder}
            style={{
              fontFamily,
              height: '24px',
              maxHeight: `${MAX_TEXTAREA_HEIGHT}px`,
              transform: 'translateZ(0)',
            }}
            className={`flex-1 min-w-0 resize-none bg-transparent px-1.5 py-1.5 text-[15.5px] leading-[22px] tracking-[-0.005em] focus:outline-none ${
              isImmersiveDark
                ? 'text-white placeholder:text-white/65'
                : 'text-[#0D1017] dark:text-[#F5F7FF] placeholder:text-[#5E6675] dark:placeholder:text-[#9AA3B8]'
            }`}
          />

          {/* Right Controls: Camera, Mic, Quick Heart when empty <-> glowing Send when typing */}
          <AnimatePresence mode="wait" initial={false}>
            {hasText ? (
              <motion.div
                key="ig-send-group"
                initial={{ opacity: 0, scale: 0.88 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.88 }}
                transition={{ duration: 0.13 }}
                className="flex items-center gap-1 shrink-0 pb-0.5"
              >
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    triggerLightHaptic();
                    onToggleEffectsBar();
                  }}
                  aria-label="Send with effect"
                  className={`w-8 h-8 rounded-full flex items-center justify-center active:scale-95 transition-transform duration-100 ease-out cursor-pointer ${
                    showEffectsBar
                      ? 'glass-bubble-sent text-white'
                      : isImmersiveDark
                        ? 'text-white/85 hover:bg-white/15'
                        : 'text-[#5E6675] dark:text-[#9AA3B8] hover:bg-black/5 dark:hover:bg-white/10'
                  }`}
                >
                  <Sparkles className="w-[17px] h-[17px]" strokeWidth={1.85} />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={handleSend}
                  aria-label="Send message"
                  className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 active:scale-95 transition-transform duration-100 ease-out cursor-pointer ${
                    isDarkLoveTheme
                      ? 'bg-gradient-to-br from-[#F43F5E] to-[#EC4899] text-white shadow-[0_4px_16px_rgba(244,63,94,0.4)]'
                      : 'glass-bubble-sent text-white'
                  }`}
                >
                  <Send className="w-[16px] h-[16px] -ml-0.5" strokeWidth={2} />
                </button>
              </motion.div>
            ) : (
              <motion.div
                key="ig-empty-actions"
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.92 }}
                transition={{ duration: 0.11, ease: 'easeOut' }}
                className="flex items-center gap-0.5 shrink-0 pb-0.5"
              >
                <button
                  type="button"
                  onClick={() => {
                    triggerLightHaptic();
                    onOpenCamera();
                  }}
                  aria-label="Camera"
                  className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer active:scale-95 transition-transform duration-100 ease-out ${
                    isImmersiveDark
                      ? 'text-white/90 hover:bg-white/15'
                      : 'text-[#0D1017] dark:text-[#F5F7FF] hover:bg-black/[0.05] dark:hover:bg-white/10'
                  }`}
                >
                  <Camera className="w-[19px] h-[19px]" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerLightHaptic();
                    onStartVoice();
                  }}
                  aria-label="Record voice note"
                  className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer active:scale-95 transition-transform duration-100 ease-out ${
                    isImmersiveDark
                      ? 'text-white/90 hover:bg-white/15'
                      : 'text-[#0D1017] dark:text-[#F5F7FF] hover:bg-black/[0.05] dark:hover:bg-white/10'
                  }`}
                >
                  <Mic className="w-[19px] h-[19px]" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    triggerLightHaptic();
                    if (onSendQuickReaction) onSendQuickReaction();
                    else onSendText(quickReactionEmoji);
                  }}
                  aria-label="Send quick reaction"
                  className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer active:scale-95 transition-transform duration-100 ease-out ${
                    isImmersiveDark
                      ? 'text-white hover:bg-white/15'
                      : 'text-[#0D1017] dark:text-[#F5F7FF] hover:bg-black/[0.05] dark:hover:bg-white/10'
                  }`}
                >
                  {quickReactionEmoji === '❤️' ? (
                    <Heart className="w-[19px] h-[19px]" strokeWidth={1.75} />
                  ) : (
                    <AppleEmojiGlyph emoji={quickReactionEmoji} size={19} />
                  )}
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    );
  })
);
