import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Mic, MicOff, Phone, PhoneOff, Volume2, VolumeX } from 'lucide-react';
import type { CallSession, ChatUser } from '../types';
import { rtdb } from '../services/firebaseRtdb';
import { Avatar } from './Avatar';
import { formatDuration, getAvatarGradient } from '../utils/media';
import { startRingtoneLoop, stopRingtone } from '../utils/soundEngine';

const STUN_CONFIG: RTCConfiguration = {
  iceCandidatePoolSize: 10,
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:openrelay.metered.ca:80' },
    {
      urls: 'turn:openrelay.metered.ca:80',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
    {
      urls: 'turn:openrelay.metered.ca:443',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
    {
      urls: 'turn:openrelay.metered.ca:443?transport=tcp',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
    {
      urls: 'turns:openrelay.metered.ca:443?transport=tcp',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
  ],
};

interface AudioCallOverlayProps {
  call: CallSession;
  currentUser: ChatUser;
  role: 'caller' | 'callee';
  onEnd: (meta: { event: 'ended' | 'declined' | 'missed'; duration: number }) => void;
}

export function AudioCallOverlay({ call, currentUser, role, onEnd }: AudioCallOverlayProps) {
  const [status, setStatus] = useState<'ringing' | 'connecting' | 'connected' | 'ended'>('ringing');
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const elapsedRef = useRef(0);
  const statusRef = useRef<'ringing' | 'connecting' | 'connected' | 'ended'>('ringing');
  const endedOnceRef = useRef(false);

  useEffect(() => {
    elapsedRef.current = elapsed;
  }, [elapsed]);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const finishCall = (event: 'ended' | 'declined' | 'missed') => {
    if (endedOnceRef.current) return;
    endedOnceRef.current = true;
    stopRingtone();
    onEnd({ event, duration: elapsedRef.current });
  };

  // Loop selected custom Web Audio ringtone during incoming call
  useEffect(() => {
    if (role === 'callee' && status === 'ringing') {
      startRingtoneLoop();
    } else {
      stopRingtone();
    }
    return () => {
      stopRingtone();
    };
  }, [role, status]);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const addedCandidatesRef = useRef<Set<string>>(new Set());
  const acceptedRef = useRef(false);

  const peerName = role === 'caller' ? call.calleeName : call.callerName;
  const peerAvatar = role === 'caller' ? call.calleeAvatar : call.callerAvatar;
  const peerId = role === 'caller' ? call.calleeId : call.callerId;
  const backdropGradient = getAvatarGradient(peerId);

  const cleanup = () => {
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    pcRef.current?.close();
    pcRef.current = null;
  };

  const getNoiseSuppressedAudio = async (): Promise<MediaStream> => {
    return navigator.mediaDevices.getUserMedia({
      audio: {
        noiseSuppression: true,
        echoCancellation: true,
        autoGainControl: true,
        channelCount: 1,
        sampleRate: 48000,
      },
      video: false,
    });
  };

  const setupPeerConnection = async () => {
    const stream = await getNoiseSuppressedAudio();
    localStreamRef.current = stream;

    const pc = new RTCPeerConnection(STUN_CONFIG);
    pcRef.current = pc;

    stream.getTracks().forEach((track) => pc.addTrack(track, stream));

    pc.ontrack = (event) => {
      const el = remoteAudioRef.current;
      if (el && event.streams[0]) {
        el.srcObject = event.streams[0];
        el.volume = speaker ? 1 : 0.35;
        el.muted = false;
        el.play().catch(() => {
          window.setTimeout(() => el.play().catch(() => {}), 350);
        });
      }
      setStatus('connected');
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        rtdb
          .addCallCandidate(call.roomId, role, {
            candidate: event.candidate.candidate,
            sdpMid: event.candidate.sdpMid,
            sdpMLineIndex: event.candidate.sdpMLineIndex,
            timestamp: Date.now(),
          })
          .catch(() => {});
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') setStatus('connected');
      if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
        setStatus('ended');
      }
    };

    return pc;
  };

  // Start outgoing call immediately if caller
  useEffect(() => {
    if (role !== 'caller') return;
    let cancelled = false;
    const isDemoTarget = call.calleeId === 'havyn_ai_official';

    if (isDemoTarget) {
      const t = window.setTimeout(() => {
        if (!cancelled) setStatus('connected');
      }, 1800);
      return () => {
        cancelled = true;
        window.clearTimeout(t);
      };
    }

    const startCall = async () => {
      try {
        const pc = await setupPeerConnection();
        if (cancelled) {
          cleanup();
          return;
        }
        const offer = await pc.createOffer({ offerToReceiveAudio: true });
        await pc.setLocalDescription(offer);
        await rtdb.saveCall(call.roomId, {
          ...call,
          status: 'ringing',
          offer: { type: offer.type, sdp: offer.sdp || '' },
          startedAt: Date.now(),
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Microphone unavailable.';
        setError(msg);
      }
    };

    startCall();
    return () => {
      cancelled = true;
      cleanup();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [call.roomId, call.calleeId, role]);

  const handleAccept = async () => {
    if (acceptedRef.current) return;
    acceptedRef.current = true;
    stopRingtone();
    setStatus('connecting');
    try {
      const pc = await setupPeerConnection();
      const latest = await rtdb.getCall(call.roomId);
      if (latest?.offer) {
        await pc.setRemoteDescription(new RTCSessionDescription(latest.offer as RTCSessionDescriptionInit));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await rtdb.patchCall(call.roomId, {
          status: 'accepted',
          answeredAt: Date.now(),
          answer: { type: answer.type, sdp: answer.sdp || '' },
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not join call.';
      setError(msg);
    }
  };

  useEffect(() => {
    const isDemoTarget = call.calleeId === 'havyn_ai_official';
    if (isDemoTarget) return;

    const timer = window.setInterval(async () => {
      try {
        const latest = await rtdb.getCall(call.roomId);
        if (!latest || latest.status === 'ended' || latest.status === 'declined') {
          cleanup();
          finishCall(latest?.status === 'declined' ? 'declined' : 'ended');
          return;
        }
        const pc = pcRef.current;
        if (!pc) return;

        if (role === 'caller' && latest.status === 'accepted' && latest.answer) {
          if (!pc.currentRemoteDescription) {
            setStatus('connecting');
            await pc.setRemoteDescription(
              new RTCSessionDescription(latest.answer as RTCSessionDescriptionInit)
            );
          }
        }

        const remoteCandidates =
          role === 'caller' ? latest.calleeCandidates : latest.callerCandidates;
        if (remoteCandidates && pc.remoteDescription) {
          for (const [key, c] of Object.entries(remoteCandidates)) {
            if (!addedCandidatesRef.current.has(key) && c?.candidate) {
              addedCandidatesRef.current.add(key);
              await pc
                .addIceCandidate(
                  new RTCIceCandidate({
                    candidate: c.candidate,
                    sdpMid: c.sdpMid ?? undefined,
                    sdpMLineIndex: c.sdpMLineIndex ?? undefined,
                  })
                )
                .catch(() => {});
            }
          }
        }
      } catch {
        // Ignore transient poll error
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [call.roomId, call.calleeId, role, onEnd]);

  useEffect(() => {
    if (status !== 'connected') return;
    const t = window.setInterval(() => setElapsed((prev) => prev + 1), 1000);
    return () => window.clearInterval(t);
  }, [status]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
  };

  const toggleSpeaker = () => {
    const next = !speaker;
    setSpeaker(next);
    if (remoteAudioRef.current) {
      remoteAudioRef.current.volume = next ? 1 : 0.35;
    }
  };

  const handleHangup = async () => {
    const endEvent: 'ended' | 'declined' | 'missed' =
      role === 'callee' && statusRef.current === 'ringing'
        ? 'declined'
        : role === 'caller' && statusRef.current !== 'connected'
          ? 'missed'
          : 'ended';
    stopRingtone();
    cleanup();
    await rtdb
      .patchCall(call.roomId, {
        status: endEvent === 'declined' ? 'declined' : 'ended',
        endedAt: Date.now(),
      })
      .catch(() => {});
    setTimeout(() => {
      rtdb.deleteCall(call.roomId).catch(() => {});
    }, 1500);
    finishCall(endEvent);
  };

  // INCOMING CALL HEADS-UP TOP BANNER (Sleek floating white/dark card sliding from top)
  if (role === 'callee' && status === 'ringing') {
    return (
      <motion.div
        initial={{ y: -120, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: -120, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
        className="fixed top-4 left-3 right-3 z-[90] flex justify-center pointer-events-none"
      >
        <audio ref={remoteAudioRef} autoPlay playsInline />
        <div className="pointer-events-auto w-full max-w-md rounded-3xl bg-white/95 dark:bg-[#18181B]/95 backdrop-blur-2xl border border-black/[0.08] dark:border-white/10 shadow-[0_16px_50px_rgba(0,0,0,0.28)] px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Avatar src={peerAvatar} name={peerName} seed={peerId} size="md" showRing />
            <div className="min-w-0">
              <p className="font-display text-[15.5px] font-bold text-neutral-950 dark:text-white truncate">
                {peerName}
              </p>
              <p className="text-xs font-medium text-neutral-500 dark:text-[#A1A1AA] truncate">
                Havyn Audio call
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleHangup}
              aria-label="Decline call"
              className="w-11 h-11 rounded-full bg-[#FF3B30] hover:bg-red-600 text-white flex items-center justify-center shadow-md active:scale-90 transition-transform cursor-pointer"
            >
              <PhoneOff className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={handleAccept}
              aria-label="Answer call"
              className="w-11 h-11 rounded-full bg-[#30D158] hover:bg-emerald-500 text-white flex items-center justify-center shadow-md active:scale-90 transition-transform cursor-pointer"
            >
              <Phone className="w-5 h-5" />
            </button>
          </div>
        </div>
      </motion.div>
    );
  }

  // FULL-SCREEN INSTAGRAM / MESSENGER VOICE CALL UI
  return (
    <motion.div
      initial={{ opacity: 0, scale: 1.03 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 1.03 }}
      transition={{ duration: 0.25 }}
      className="fixed inset-0 z-[85] flex flex-col items-center justify-between py-16 px-8 overflow-hidden text-white"
    >
      <audio ref={remoteAudioRef} autoPlay playsInline />

      {/* Full-screen blurred gradient backdrop derived from contact's avatar colors */}
      <div className={`absolute inset-0 bg-gradient-to-br ${backdropGradient} opacity-90 -z-20`} />
      {peerAvatar && (
        <img
          src={peerAvatar}
          alt=""
          className="absolute inset-0 w-full h-full object-cover scale-125 opacity-45 blur-3xl -z-10"
        />
      )}
      <div className="absolute inset-0 bg-black/45 backdrop-blur-3xl -z-10" />

      {/* Top Subtle Label */}
      <div className="text-center">
        <p className="text-xs font-medium tracking-wide text-white/75">Havyn Audio</p>
      </div>

      {/* Centered 112px Avatar + Bold Contact Name + Ringing/Timer */}
      <div className="flex flex-col items-center text-center my-auto pb-16">
        <div className="relative flex items-center justify-center">
          {status !== 'connected' && (
            <>
              <span className="absolute w-[146px] h-[146px] rounded-full border border-white/25 animate-ring-pulse" />
              <span
                className="absolute w-[182px] h-[182px] rounded-full border border-white/15 animate-ring-pulse"
                style={{ animationDelay: '0.65s' }}
              />
            </>
          )}
          <div className="w-[112px] h-[112px] rounded-full overflow-hidden ring-4 ring-white/20 shadow-2xl">
            <Avatar
              src={peerAvatar}
              name={peerName}
              seed={peerId}
              className="!w-[112px] !h-[112px] !text-3xl"
            />
          </div>
        </div>

        <h2 className="mt-6 font-display text-[28px] font-bold tracking-tight text-white">
          {peerName}
        </h2>
        <p className="mt-1.5 text-[15px] font-medium text-white/80 font-mono-tabular">
          {status === 'connected'
            ? formatDuration(elapsed)
            : status === 'connecting'
              ? 'Connecting...'
              : error || 'Ringing...'}
        </p>
        <p className="mt-2 text-[11px] text-white/45 font-mono-tabular">{currentUser.havynId}</p>
      </div>

      {/* Full-Width Bottom Floating Dock */}
      <div className="fixed bottom-6 left-4 right-4 h-16 rounded-full bg-black/50 backdrop-blur-2xl border border-white/15 shadow-2xl flex items-center justify-around px-6 max-w-md mx-auto">
        <button
          type="button"
          onClick={toggleMute}
          aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
          className={`w-12 h-12 rounded-full flex items-center justify-center transition-all cursor-pointer active:scale-90 ${
            muted
              ? 'bg-white text-neutral-950'
              : 'bg-white/15 text-white hover:bg-white/25'
          }`}
        >
          {muted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
        </button>

        <button
          type="button"
          onClick={toggleSpeaker}
          aria-label={speaker ? 'Lower speaker volume' : 'Enable speaker'}
          className={`w-12 h-12 rounded-full flex items-center justify-center transition-all cursor-pointer active:scale-90 ${
            speaker
              ? 'bg-white/15 text-white hover:bg-white/25'
              : 'bg-white text-neutral-950'
          }`}
        >
          {speaker ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
        </button>

        <button
          type="button"
          onClick={handleHangup}
          aria-label="End call"
          className="w-12 h-12 rounded-full bg-[#FF3B30] hover:bg-red-600 text-white flex items-center justify-center shadow-lg shadow-red-500/40 active:scale-90 transition-all cursor-pointer"
        >
          <PhoneOff className="w-5 h-5" />
        </button>
      </div>
    </motion.div>
  );
}
