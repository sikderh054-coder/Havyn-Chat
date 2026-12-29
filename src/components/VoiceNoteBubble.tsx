import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { formatDuration } from '../utils/media';

interface VoiceNoteBubbleProps {
  src: string;
  duration?: number;
  isMe: boolean;
}

const SPEEDS = [1, 1.5, 2] as const;
const WAVE_BARS = [9, 15, 11, 20, 14, 22, 12, 18, 10, 16, 21, 13, 17, 10, 14, 8];

export function VoiceNoteBubble({ src, duration = 0, isMe }: VoiceNoteBubbleProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalTime, setTotalTime] = useState(duration);
  const [speedIdx, setSpeedIdx] = useState(0);

  const speed = SPEEDS[speedIdx];

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = speed;
  }, [speed]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onTime = () => {
      const d = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : totalTime;
      setCurrentTime(audio.currentTime);
      if (d > 0) {
        setTotalTime(d);
        setProgress(Math.min(1, audio.currentTime / d));
      }
    };
    const onLoaded = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setTotalTime(audio.duration);
      }
    };
    const onEnded = () => {
      setPlaying(false);
      setProgress(0);
      setCurrentTime(0);
    };
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onLoaded);
    audio.addEventListener('ended', onEnded);
    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('loadedmetadata', onLoaded);
      audio.removeEventListener('ended', onEnded);
    };
  }, [totalTime]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      audio.playbackRate = speed;
      audio
        .play()
        .then(() => setPlaying(true))
        .catch(() => setPlaying(false));
    }
  };

  const cycleSpeed = () => {
    setSpeedIdx((i) => (i + 1) % SPEEDS.length);
  };

  return (
    <div
      className="flex items-center gap-2.5 min-w-[220px] max-w-[260px]"
      onClick={(e) => e.stopPropagation()}
    >
      <audio ref={audioRef} src={src} preload="none" className="hidden" />

      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? 'Pause voice note' : 'Play voice note'}
        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 active:scale-[0.96] transition-transform cursor-pointer ${
          isMe
            ? 'bg-white/22 text-white hover:bg-white/30'
            : 'bg-[#0084FF] dark:bg-[#3797F0] text-white hover:brightness-95'
        }`}
      >
        {playing ? (
          <Pause className="w-3.5 h-3.5 fill-current" strokeWidth={1.75} />
        ) : (
          <Play className="w-3.5 h-3.5 fill-current ml-0.5" strokeWidth={1.75} />
        )}
      </button>

      <div className="flex-1 min-w-0 flex flex-col gap-1">
        <div className="flex items-center gap-[2.5px] h-6">
          {WAVE_BARS.map((h, i) => {
            const barPos = i / WAVE_BARS.length;
            const active = barPos <= progress;
            return (
              <span
                key={i}
                className={`flex-1 rounded-full transition-colors ${
                  active
                    ? isMe
                      ? 'bg-white'
                      : 'bg-[#0084FF] dark:bg-[#3797F0]'
                    : isMe
                      ? 'bg-white/38'
                      : 'bg-black/15 dark:bg-white/22'
                }`}
                style={{ height: `${h}px` }}
              />
            );
          })}
        </div>
        <div className={`flex items-center justify-between text-[11px] font-mono-tabular leading-none ${isMe ? 'text-white/80' : 'text-[#737373] dark:text-[#8E8E93]'}`}>
          <span>{formatDuration(playing || currentTime > 0 ? currentTime : totalTime || duration)}</span>
        </div>
      </div>

      <button
        type="button"
        onClick={cycleSpeed}
        aria-label="Toggle playback speed"
        className={`h-6 min-w-[34px] px-1.5 rounded-full text-[10.5px] font-semibold font-mono-tabular shrink-0 active:scale-[0.96] transition-all cursor-pointer ${
          isMe
            ? 'bg-white/20 text-white hover:bg-white/28'
            : 'bg-black/[0.06] dark:bg-white/12 text-[#0F0F0F] dark:text-[#F5F5F7]'
        }`}
      >
        {speed}x
      </button>
    </div>
  );
}
