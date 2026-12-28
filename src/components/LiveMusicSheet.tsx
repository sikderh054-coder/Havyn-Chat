import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Clock,
  Heart,
  ListPlus,
  Loader2,
  Music2,
  Play,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { NoteMusicTrack } from '../types';
import {
  getFavoriteTracks,
  getRecentTracks,
  isFavoriteTrack,
  recordRecentTrack,
  toggleFavoriteTrack,
} from '../utils/musicPrefs';
import { useBackHandler } from '../utils/backNavigation';
import { searchMusicApkSafe } from '../utils/apkFallbacks';

interface LiveMusicSheetProps {
  queue?: NoteMusicTrack[];
  onSelectTrack: (track: NoteMusicTrack) => void;
  onAddToQueue?: (track: NoteMusicTrack) => void;
  onRemoveFromQueue?: (index: number) => void;
  onClose: () => void;
}

const QUICK_TAGS = ['Bangla romantic', 'Arijit Singh', 'English chill', 'Lofi beats'];

function formatTrackDuration(seconds?: number): string {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return '';
  const total = Math.round(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function LiveMusicSheet({
  queue = [],
  onSelectTrack,
  onAddToQueue,
  onRemoveFromQueue,
  onClose,
}: LiveMusicSheetProps) {
  const [tab, setTab] = useState<'search' | 'favorites' | 'recent' | 'queue'>('search');
  const [query, setQuery] = useState('');
  const [tracks, setTracks] = useState<NoteMusicTrack[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [favorites, setFavorites] = useState<NoteMusicTrack[]>(() => getFavoriteTracks());
  const [recents, setRecents] = useState<NoteMusicTrack[]>(() => getRecentTracks());
  const [queuedNoticeId, setQueuedNoticeId] = useState<string | null>(null);

  useBackHandler(true, onClose);

  const runSearch = async (term: string) => {
    const clean = term.trim();
    if (!clean) {
      setTracks([]);
      setSearched(false);
      return;
    }
    setLoading(true);
    setSearched(true);
    try {
      const list = await searchMusicApkSafe(clean, { mode: 'live' });
      setTracks(list);
    } catch {
      setTracks([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (tab !== 'search') return;
    const timer = window.setTimeout(() => {
      if (query.trim().length >= 2) runSearch(query);
      else if (!query.trim()) {
        setTracks([]);
        setSearched(false);
      }
    }, 340);
    return () => window.clearTimeout(timer);
  }, [query, tab]);

  const handleToggleFavorite = (track: NoteMusicTrack) => {
    const next = toggleFavoriteTrack(track);
    setFavorites(next);
  };

  const handlePlayNow = (track: NoteMusicTrack) => {
    const updated = recordRecentTrack(track);
    setRecents(updated);
    onSelectTrack(track);
  };

  const handleQueueTrack = (track: NoteMusicTrack) => {
    const updated = recordRecentTrack(track);
    setRecents(updated);
    onAddToQueue?.(track);
    setQueuedNoticeId(track.id);
    window.setTimeout(() => {
      setQueuedNoticeId((curr) => (curr === track.id ? null : curr));
    }, 1100);
  };

  const visibleTracks =
    tab === 'favorites' ? favorites : tab === 'recent' ? recents : tracks;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[78] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center"
    >
      <motion.div
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 32, stiffness: 360 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md h-[80vh] rounded-t-3xl sm:rounded-3xl liquid-glass-sheet sm:border sm:border-white/40 dark:sm:border-white/10 flex flex-col overflow-hidden"
      >
        <div className="px-4 pt-3 pb-3 border-b-[0.5px] border-black/[0.06] dark:border-white/10 shrink-0">
          <div className="w-10 h-1 rounded-full bg-neutral-300 dark:bg-white/25 mx-auto mb-3 sm:hidden" />
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#3B82F6] via-[#7C3AED] to-[#EC4899] text-white flex items-center justify-center">
                <Music2 className="w-4 h-4" />
              </span>
              <div>
                <h3 className="font-display text-[16px] font-bold text-neutral-950 dark:text-white leading-tight">
                  Listen Together
                </h3>
                <p className="text-[11px] text-neutral-500 dark:text-[#A1A1AA]">
                  Full tracks synced live with queue support
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close music search"
              className="w-8 h-8 rounded-full bg-[#F1F2F6] dark:bg-white/10 flex items-center justify-center text-neutral-600 dark:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 4-Tab Bar: Search | Favorites | Recent | Queue */}
          <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-[#F1F2F6] dark:bg-black/60 mb-2.5">
            {[
              { id: 'search' as const, label: 'Search' },
              { id: 'favorites' as const, label: `Saved (${favorites.length})` },
              { id: 'recent' as const, label: 'Recent' },
              { id: 'queue' as const, label: `Queue (${queue.length})` },
            ].map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`h-8 rounded-xl text-[11.5px] font-semibold transition-all cursor-pointer truncate px-1 ${
                    active
                      ? 'bg-white dark:bg-[#1E2025] text-neutral-950 dark:text-white shadow-sm'
                      : 'text-neutral-500 dark:text-[#A1A1AA]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {tab === 'search' && (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runSearch(query);
                }}
                className="relative flex items-center"
              >
                <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 pointer-events-none" />
                <input
                  type="text"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search song or artist..."
                  className="w-full h-10 pl-10 pr-9 rounded-full bg-[#F1F2F6] dark:bg-black/60 border border-transparent dark:border-white/10 text-sm text-neutral-950 dark:text-white placeholder:text-neutral-500 dark:placeholder:text-[#A1A1AA] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/45"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="w-5 h-5 rounded-full bg-neutral-300 dark:bg-white/20 text-neutral-700 dark:text-white flex items-center justify-center absolute right-3 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </form>

              <div className="flex gap-1.5 mt-2.5 overflow-x-auto no-scrollbar pb-0.5">
                {QUICK_TAGS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => {
                      setQuery(tag);
                      runSearch(tag);
                    }}
                    className="h-7 px-3 rounded-full bg-[#F1F2F6] dark:bg-white/10 hover:bg-[#3B82F6]/12 hover:text-[#3B82F6] text-[11.5px] font-medium text-neutral-700 dark:text-neutral-200 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-2 no-scrollbar pb-safe">
          {tab === 'queue' ? (
            queue.length === 0 ? (
              <div className="py-16 text-center px-6">
                <ListPlus className="w-8 h-8 text-neutral-300 dark:text-neutral-700 mx-auto mb-2.5" />
                <p className="text-sm font-semibold text-neutral-700 dark:text-neutral-200">
                  Up Next queue is empty
                </p>
                <p className="mt-1 text-xs text-neutral-400">
                  Tap the Queue button beside any song to play it automatically next.
                </p>
              </div>
            ) : (
              <div className="space-y-1.5">
                {queue.map((track, idx) => (
                  <div
                    key={`${track.id}-${idx}`}
                    className="flex items-center gap-3 p-2.5 rounded-2xl bg-[#F1F2F6]/70 dark:bg-white/[0.04]"
                  >
                    <span className="w-5 text-center text-xs font-mono-tabular text-neutral-400">
                      {idx + 1}
                    </span>
                    <div className="w-11 h-11 rounded-xl overflow-hidden bg-neutral-200 dark:bg-black shrink-0">
                      {track.artwork ? (
                        <img
                          src={track.artwork}
                          alt={track.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-neutral-400">
                          <Music2 className="w-4 h-4" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] font-semibold text-neutral-950 dark:text-white truncate">
                        {track.title}
                      </p>
                      <p className="text-xs text-neutral-500 dark:text-[#A1A1AA] truncate">
                        {track.artist}
                      </p>
                    </div>
                    {onRemoveFromQueue && (
                      <button
                        type="button"
                        onClick={() => onRemoveFromQueue(idx)}
                        aria-label="Remove from queue"
                        className="w-8 h-8 rounded-full flex items-center justify-center text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )
          ) : loading && tab === 'search' ? (
            <div className="py-16 flex flex-col items-center justify-center gap-2 text-neutral-400">
              <Loader2 className="w-6 h-6 animate-spin text-[#3B82F6]" />
              <span className="text-xs font-medium">Searching songs...</span>
            </div>
          ) : visibleTracks.length === 0 ? (
            <div className="py-16 text-center px-6">
              {tab === 'favorites' ? (
                <Heart className="w-8 h-8 text-neutral-300 dark:text-neutral-700 mx-auto mb-2.5" />
              ) : tab === 'recent' ? (
                <Clock className="w-8 h-8 text-neutral-300 dark:text-neutral-700 mx-auto mb-2.5" />
              ) : (
                <Music2 className="w-8 h-8 text-neutral-300 dark:text-neutral-700 mx-auto mb-2.5" />
              )}
              <p className="text-sm font-semibold text-neutral-700 dark:text-neutral-200">
                {tab === 'favorites'
                  ? 'No favorite songs yet'
                  : tab === 'recent'
                    ? 'No recent tracks yet'
                    : searched
                      ? 'No playable songs found'
                      : 'Pick a song to play together'}
              </p>
              <p className="mt-1 text-xs text-neutral-400">
                {tab === 'favorites'
                  ? 'Tap the heart on any song to save it here.'
                  : tab === 'recent'
                    ? 'Songs you play appear here for quick replay.'
                    : searched
                      ? 'Try another title or artist name.'
                      : 'Music syncs live in real time for both of you inside this chat.'}
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              {visibleTracks.map((track) => {
                const fav = isFavoriteTrack(track.id);
                const justQueued = queuedNoticeId === track.id;
                return (
                  <div
                    key={track.id}
                    className="w-full flex items-center gap-2.5 p-2 rounded-2xl hover:bg-[#F1F2F6] dark:hover:bg-white/10 transition-all group"
                  >
                    <button
                      type="button"
                      onClick={() => handlePlayNow(track)}
                      className="flex-1 flex items-center gap-3 min-w-0 text-left cursor-pointer"
                    >
                      <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-neutral-200 dark:bg-black shrink-0">
                        {track.artwork ? (
                          <img
                            src={track.artwork}
                            alt={track.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-neutral-400">
                            <Music2 className="w-5 h-5" />
                          </div>
                        )}
                        <div className="absolute inset-0 bg-black/35 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <Play className="w-4 h-4 text-white fill-white" />
                        </div>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[14px] font-semibold text-neutral-950 dark:text-white truncate">
                          {track.title}
                        </p>
                        <p className="text-xs text-neutral-500 dark:text-[#A1A1AA] truncate flex items-center gap-1.5">
                          <span className="truncate">{track.artist}</span>
                          {(track.duration || track.isFullTrack !== undefined) && (
                            <span
                              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0 ${
                                track.isFullTrack
                                  ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                                  : 'bg-neutral-200/80 dark:bg-white/10 text-neutral-500 dark:text-neutral-400'
                              }`}
                            >
                              {track.isFullTrack
                                ? `Full${track.duration ? ` · ${formatTrackDuration(track.duration)}` : ''}`
                                : '30s Preview'}
                            </span>
                          )}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleFavorite(track)}
                      aria-label={fav ? 'Remove favorite' : 'Favorite song'}
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                        fav
                          ? 'text-[#FF3040] bg-pink-500/10'
                          : 'text-neutral-400 hover:text-neutral-700 dark:hover:text-white'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${fav ? 'fill-current' : ''}`} />
                    </button>

                    {onAddToQueue && (
                      <button
                        type="button"
                        onClick={() => handleQueueTrack(track)}
                        aria-label="Add to queue"
                        title="Add to queue"
                        className={`h-7 px-2.5 rounded-full text-[11px] font-semibold flex items-center gap-1 shrink-0 transition-colors cursor-pointer ${
                          justQueued
                            ? 'bg-emerald-500 text-white'
                            : 'bg-[#F1F2F6] dark:bg-white/10 text-neutral-700 dark:text-neutral-200 hover:bg-[#3B82F6]/15 hover:text-[#3B82F6]'
                        }`}
                      >
                        <ListPlus className="w-3.5 h-3.5" />
                        <span>{justQueued ? 'Added' : 'Queue'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handlePlayNow(track)}
                      className="h-7 px-2.5 rounded-full bg-[#3B82F6]/12 text-[#3B82F6] text-[11px] font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>Play</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
