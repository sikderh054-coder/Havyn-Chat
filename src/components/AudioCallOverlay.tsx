import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Mic, MicOff, Phone, PhoneOff, Volume2, VolumeX } from 'lucide-react';
import type { CallSession, ChatUser } from '../types';
import { rtdb } from '../services/firebaseRtdb';
import {
  addCallCandidateRealtime,
  deleteCallRealtime,
  patchCallRealtime,
  saveCallRealtime,
  subscribeRoomCall,
} from '../services/firebaseRealtime';
import { Avatar } from './Avatar';
import { formatDuration } from '../utils/media';
import { triggerLightHaptic } from '../utils/haptics';
import {
  startRingbackTone,
  startRingtoneLoop,
  stopRingbackTone,
  stopRingtone,
} from '../utils/soundEngine';

const STUN_CONFIG: RTCConfiguration = {
  iceCandidatePoolSize: 10,
  iceServers: [
    { urls: "stun:stun.relay.metered.ca:80" },
    { urls: "stun:stun.l.google.com:19302" },
    {
      urls: "turn:global.relay.metered.ca:80",
      username: "299b1f5c5feddf8a7113225e",
      credential: "O4K9yaIGhdwhEDIs",
    },
    {
      urls: "turn:global.relay.metered.ca:80?transport=tcp",
      username: "299b1f5c5feddf8a7113225e",
      credential: "O4K9yaIGhdwhEDIs",
    },
    {
      urls: "turn:global.relay.metered.ca:443",
      username: "299b1f5c5feddf8a7113225e",
      credential: "O4K9yaIGhdwhEDIs",
    },
    {
      urls: "turns:global.relay.metered.ca:443?transport=tcp",
      username: "299b1f5c5feddf8a7113225e",
      credential: "O4K9yaIGhdwhEDIs",
    },
  ],
};

interface AudioCallOverlayProps {
  call: CallSession;
  currentUser: ChatUser;
  role: 'caller' | 'callee';
  onEnd: (meta: { event: 'ended' | 'declined' | 'missed'; duration: number }) => void;
}

type CallUiState = 'calling' | 'ringing' | 'connecting' | 'connected' | 'ended';

const UNANSWERED_TIMEOUT_MS = 35_000;

/**
 * Optimizes WebRTC SDP for Messenger / WhatsApp-grade natural voice:
 * 32kbps Opus mono with in-band FEC and DTX for crystal-clear speech without jitter or lag.
 */
function tuneOpusSpeechSdp(sdp: string): string {
  if (!sdp) return sdp;
  const lineEnding = sdp.includes('\r\n') ? '\r\n' : '\n';
  const lines = sdp.split(/\r?\n/);

  const opusPts: string[] = [];
  for (const line of lines) {
    const match = /^a=rtpmap:(\d+)\s+opus\/48000\/2/i.exec(line.trim());
    if (match?.[1]) opusPts.push(match[1]);
  }
  if (opusPts.length === 0) return sdp;

  const handledFmtp = new Set<string>();
  const nextLines: string[] = [];

  for (const line of lines) {
    const fmtpMatch = /^a=fmtp:(\d+)\s*(.*)$/i.exec(line.trim());
    if (fmtpMatch && opusPts.includes(fmtpMatch[1])) {
      const pt = fmtpMatch[1];
      handledFmtp.add(pt);
      const existingPairs = fmtpMatch[2]
        .split(';')
        .map((p) => p.trim())
        .filter(Boolean);
      const paramMap = new Map<string, string>();
      for (const pair of existingPairs) {
        const eqIdx = pair.indexOf('=');
        if (eqIdx > 0) {
          const k = pair.slice(0, eqIdx).trim().toLowerCase();
          const v = pair.slice(eqIdx + 1).trim();
          paramMap.set(k, v);
        }
      }
      if (!paramMap.has('minptime')) paramMap.set('minptime', '10');
      paramMap.set('maxaveragebitrate', '32000');
      paramMap.set('useinbandfec', '1');
      paramMap.set('usedtx', '1');
      paramMap.set('stereo', '0');

      const serialized = Array.from(paramMap.entries())
        .map(([k, v]) => `${k}=${v}`)
        .join(';');
      nextLines.push(`a=fmtp:${pt} ${serialized}`);
      continue;
    }

    nextLines.push(line);
  }

  const missingPts = opusPts.filter((pt) => !handledFmtp.has(pt));
  if (missingPts.length > 0) {
    const finalLines: string[] = [];
    for (const line of nextLines) {
      finalLines.push(line);
      const rtpmapMatch = /^a=rtpmap:(\d+)\s+opus\/48000\/2/i.exec(line.trim());
      if (rtpmapMatch && missingPts.includes(rtpmapMatch[1])) {
        finalLines.push(
          `a=fmtp:${rtpmapMatch[1]} minptime=10;maxaveragebitrate=32000;useinbandfec=1;usedtx=1;stereo=0`
        );
      }
    }
    return finalLines.join(lineEnding);
  }

  return nextLines.join(lineEnding);
}

export function AudioCallOverlay({ call, currentUser, role, onEnd }: AudioCallOverlayProps) {
  const [status, setStatus] = useState<CallUiState>(role === 'caller' ? 'calling' : 'ringing');
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const elapsedRef = useRef(0);
  const statusRef = useRef<CallUiState>(role === 'caller' ? 'calling' : 'ringing');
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
    stopRingbackTone();
    onEnd({ event, duration: elapsedRef.current });
  };

  // Loop incoming ringtone for callee, outgoing Web Audio ringback tone for caller
  useEffect(() => {
    if (role === 'callee' && status === 'ringing') {
      stopRingbackTone();
      startRingtoneLoop();
    } else if (
      role === 'caller' &&
      (status === 'calling' || status === 'ringing' || status === 'connecting')
    ) {
      stopRingtone();
      startRingbackTone();
    } else {
      stopRingtone();
      stopRingbackTone();
    }
    return () => {
      stopRingtone();
      stopRingbackTone();
    };
  }, [role, status]);

  // Automatically end unanswered calls cleanly after 35 seconds
  useEffect(() => {
    if (status === 'connected' || status === 'ended') return;
    const timeoutId = window.setTimeout(() => {
      if (statusRef.current === 'connected' || statusRef.current === 'ended') return;
      stopRingtone();
      stopRingbackTone();
      cleanup();
      void patchCallRealtime(
        call.roomId,
        { status: 'ended', endedAt: Date.now() },
        call.calleeId
      ).then((ok) => {
        if (!ok) {
          rtdb.patchCall(call.roomId, { status: 'ended', endedAt: Date.now() }).catch(() => {});
        }
      });
      window.setTimeout(() => {
        void deleteCallRealtime(call.roomId, call.calleeId);
        rtdb.deleteCall(call.roomId).catch(() => {});
      }, 1500);
      finishCall('missed');
    }, UNANSWERED_TIMEOUT_MS);

    return () => window.clearTimeout(timeoutId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [call.roomId, status === 'connected' || status === 'ended']);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const addedCandidatesRef = useRef<Set<string>>(new Set());
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const iceRestartedRef = useRef(false);
  const acceptedRef = useRef(false);

  const peerName = role === 'caller' ? call.calleeName : call.callerName;
  const peerAvatar = role === 'caller' ? call.calleeAvatar : call.callerAvatar;
  const peerId = role === 'caller' ? call.calleeId : call.callerId;

  const cleanup = () => {
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    pcRef.current?.close();
    pcRef.current = null;
  };

  const getNoiseSuppressedAudio = async (): Promise<MediaStream> => {
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      throw new Error('Microphone API unavailable on this device.');
    }
    try {
      return await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
          sampleRate: 48000,
        },
        video: false,
      });
    } catch (err) {
      const errName = err instanceof Error ? err.name : '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        throw new Error('Microphone permission denied. Allow mic access in Android Settings and tap Retry.');
      }
      // Fallback for WebViews that reject strict sampleRate/channelCount constraints
      try {
        return await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      } catch (fallbackErr) {
        const fName = fallbackErr instanceof Error ? fallbackErr.name : '';
        if (fName === 'NotAllowedError' || fName === 'PermissionDeniedError') {
          throw new Error('Microphone permission denied. Allow mic access in Android Settings and tap Retry.');
        }
        throw new Error(
          fallbackErr instanceof Error ? fallbackErr.message : 'Unable to access microphone.'
        );
      }
    }
  };

  const applyAudioRouting = async (useSpeaker: boolean) => {
    const el = remoteAudioRef.current as (HTMLAudioElement & {
      setSinkId?: (sinkId: string) => Promise<void>;
    }) | null;
    if (!el) return;
    el.volume = useSpeaker ? 1.0 : 0.4;
    if (typeof el.setSinkId === 'function' && navigator.mediaDevices?.enumerateDevices) {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const outputs = devices.filter((d) => d.kind === 'audiooutput');
        if (outputs.length > 1) {
          const preferred = outputs.find((d) =>
            useSpeaker
              ? /speaker|default/i.test(d.label)
              : /earpiece|receiver|handset|phone/i.test(d.label)
          );
          if (preferred?.deviceId) {
            await el.setSinkId(preferred.deviceId);
          }
        }
      } catch {
        // Fallback to volume scaling when browser/WebView disallows setSinkId
      }
    }
  };

  const flushPendingCandidates = async (pc: RTCPeerConnection) => {
    if (!pc.remoteDescription || pendingCandidatesRef.current.length === 0) return;
    const queued = pendingCandidatesRef.current.splice(0, pendingCandidatesRef.current.length);
    for (const candidateInit of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidateInit));
      } catch {
        // Ignore stale or duplicate candidate
      }
    }
  };

  const setupPeerConnection = async () => {
    setError(null);
    pendingCandidatesRef.current = [];
    addedCandidatesRef.current.clear();
    iceRestartedRef.current = false;

    const stream = await getNoiseSuppressedAudio();
    localStreamRef.current = stream;

    const pc = new RTCPeerConnection(STUN_CONFIG);
    pcRef.current = pc;

    stream.getTracks().forEach((track) => pc.addTrack(track, stream));

    pc.ontrack = (event) => {
      const el = remoteAudioRef.current;
      if (el && event.streams[0]) {
        el.srcObject = event.streams[0];
        el.muted = false;
        void applyAudioRouting(speaker);
        el.play().catch(() => {
          window.setTimeout(() => el.play().catch(() => {}), 350);
        });
      }
      setStatus('connected');
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        const cand = {
          candidate: event.candidate.candidate,
          sdpMid: event.candidate.sdpMid,
          sdpMLineIndex: event.candidate.sdpMLineIndex,
          timestamp: Date.now(),
        };
        void addCallCandidateRealtime(call.roomId, role, cand).then((ok) => {
          if (!ok) rtdb.addCallCandidate(call.roomId, role, cand).catch(() => {});
        });
      }
    };

    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
        setStatus('connected');
      } else if (pc.iceConnectionState === 'failed' && !iceRestartedRef.current) {
        iceRestartedRef.current = true;
        try {
          pc.restartIce();
        } catch {
          setStatus('ended');
        }
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') setStatus('connected');
      if (pc.connectionState === 'failed') {
        if (!iceRestartedRef.current) {
          iceRestartedRef.current = true;
          try {
            pc.restartIce();
            return;
          } catch {
            // fall through to ended
          }
        }
        setStatus('ended');
      }
      if (pc.connectionState === 'closed') {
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
      const t1 = window.setTimeout(() => {
        if (!cancelled) setStatus('ringing');
      }, 650);
      const t2 = window.setTimeout(() => {
        if (!cancelled) setStatus('connected');
      }, 2200);
      return () => {
        cancelled = true;
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }

    const startCall = async () => {
      try {
        const pc = await setupPeerConnection();
        if (cancelled) {
          cleanup();
          return;
        }
        const rawOffer = await pc.createOffer({ offerToReceiveAudio: true });
        const tunedOffer: RTCSessionDescriptionInit = {
          type: rawOffer.type,
          sdp: tuneOpusSpeechSdp(rawOffer.sdp || ''),
        };
        try {
          await pc.setLocalDescription(tunedOffer);
        } catch {
          await pc.setLocalDescription(rawOffer);
        }
        const finalOfferSdp = pc.localDescription?.sdp || tunedOffer.sdp || rawOffer.sdp || '';
        const payload: CallSession = {
          ...call,
          status: 'ringing',
          offer: { type: rawOffer.type, sdp: finalOfferSdp },
          startedAt: Date.now(),
        };
        const sentRealtime = await saveCallRealtime(call.roomId, payload);
        if (!sentRealtime) {
          await rtdb.saveCall(call.roomId, payload);
        }
        if (!cancelled) {
          setStatus((prev) => (prev === 'calling' ? 'ringing' : prev));
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Microphone unavailable.';
        setError(msg);
      }
    };

    startCall();
    return () => {
      cancelled = true;
      stopRingbackTone();
      cleanup();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [call.roomId, call.calleeId, role]);

  const handleAccept = async () => {
    if (acceptedRef.current) return;
    triggerLightHaptic();
    acceptedRef.current = true;
    stopRingtone();
    setStatus('connecting');
    try {
      const pc = await setupPeerConnection();
      const latest = await rtdb.getCall(call.roomId);
      if (latest?.offer) {
        const remoteOffer: RTCSessionDescriptionInit = {
          type: latest.offer.type as RTCSdpType,
          sdp: tuneOpusSpeechSdp(latest.offer.sdp || ''),
        };
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(remoteOffer));
        } catch {
          await pc.setRemoteDescription(
            new RTCSessionDescription(latest.offer as RTCSessionDescriptionInit)
          );
        }
        await flushPendingCandidates(pc);
        const rawAnswer = await pc.createAnswer();
        const tunedAnswer: RTCSessionDescriptionInit = {
          type: rawAnswer.type,
          sdp: tuneOpusSpeechSdp(rawAnswer.sdp || ''),
        };
        try {
          await pc.setLocalDescription(tunedAnswer);
        } catch {
          await pc.setLocalDescription(rawAnswer);
        }
        const finalAnswerSdp = pc.localDescription?.sdp || tunedAnswer.sdp || rawAnswer.sdp || '';
        const patch = {
          status: 'accepted' as const,
          answeredAt: Date.now(),
          answer: { type: rawAnswer.type, sdp: finalAnswerSdp },
        };
        const ok = await patchCallRealtime(call.roomId, patch, call.calleeId);
        if (!ok) {
          await rtdb.patchCall(call.roomId, patch);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not join call.';
      setError(msg);
    }
  };

  // Direct zero-latency Firebase WebSocket onValue listener for call state & ICE candidates
  useEffect(() => {
    const isDemoTarget = call.calleeId === 'havyn_ai_official';
    if (isDemoTarget) return;

    let sawActiveCall = role === 'callee';
    const unsub = subscribeRoomCall(call.roomId, (latest) => {
      if (latest) sawActiveCall = true;
      if (!latest && sawActiveCall) {
        cleanup();
        finishCall('ended');
        return;
      }
      if (!latest) return;
      if (latest.status === 'ended' || latest.status === 'declined') {
        cleanup();
        finishCall(latest.status === 'declined' ? 'declined' : 'ended');
        return;
      }
      const pc = pcRef.current;
      if (!pc) return;

      if (role === 'caller' && latest.status === 'accepted' && latest.answer) {
        if (!pc.currentRemoteDescription) {
          setStatus('connecting');
          const tunedRemoteAnswer: RTCSessionDescriptionInit = {
            type: latest.answer.type as RTCSdpType,
            sdp: tuneOpusSpeechSdp(latest.answer.sdp || ''),
          };
          pc.setRemoteDescription(new RTCSessionDescription(tunedRemoteAnswer))
            .catch(() =>
              pc.setRemoteDescription(
                new RTCSessionDescription(latest.answer as RTCSessionDescriptionInit)
              )
            )
            .then(() => flushPendingCandidates(pc))
            .catch(() => {});
        }
      }

      const remoteCandidates =
        role === 'caller' ? latest.calleeCandidates : latest.callerCandidates;
      if (remoteCandidates) {
        for (const [key, c] of Object.entries(remoteCandidates)) {
          if (!addedCandidatesRef.current.has(key) && c?.candidate) {
            addedCandidatesRef.current.add(key);
            const candidateInit: RTCIceCandidateInit = {
              candidate: c.candidate,
              sdpMid: c.sdpMid ?? undefined,
              sdpMLineIndex: c.sdpMLineIndex ?? undefined,
            };
            if (pc.remoteDescription) {
              pc.addIceCandidate(new RTCIceCandidate(candidateInit)).catch(() => {});
            } else {
              pendingCandidatesRef.current.push(candidateInit);
            }
          }
        }
      }
    });

    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [call.roomId, call.calleeId, role]);

  useEffect(() => {
    if (status !== 'connected') return;
    const t = window.setInterval(() => setElapsed((prev) => prev + 1), 1000);
    return () => window.clearInterval(t);
  }, [status]);

  const toggleMute = () => {
    triggerLightHaptic();
    const next = !muted;
    setMuted(next);
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
  };

  const toggleSpeaker = () => {
    triggerLightHaptic();
    const next = !speaker;
    setSpeaker(next);
    void applyAudioRouting(next);
  };

  const retryAudioSetup = async () => {
    triggerLightHaptic();
    acceptedRef.current = false;
    setError(null);
    cleanup();
    if (role === 'callee') {
      await handleAccept();
      return;
    }
    try {
      setStatus('calling');
      const pc = await setupPeerConnection();
      const rawOffer = await pc.createOffer({ offerToReceiveAudio: true });
      const tunedOffer: RTCSessionDescriptionInit = {
        type: rawOffer.type,
        sdp: tuneOpusSpeechSdp(rawOffer.sdp || ''),
      };
      try {
        await pc.setLocalDescription(tunedOffer);
      } catch {
        await pc.setLocalDescription(rawOffer);
      }
      const finalOfferSdp = pc.localDescription?.sdp || tunedOffer.sdp || rawOffer.sdp || '';
      const payload: CallSession = {
        ...call,
        status: 'ringing',
        offer: { type: rawOffer.type, sdp: finalOfferSdp },
        startedAt: Date.now(),
      };
      const ok = await saveCallRealtime(call.roomId, payload);
      if (!ok) await rtdb.saveCall(call.roomId, payload);
      setStatus((prev) => (prev === 'calling' ? 'ringing' : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Microphone unavailable.');
    }
  };

  const handleHangup = async () => {
    triggerLightHaptic();
    const endEvent: 'ended' | 'declined' | 'missed' =
      role === 'callee' && statusRef.current === 'ringing'
        ? 'declined'
        : role === 'caller' && statusRef.current !== 'connected'
          ? 'missed'
          : 'ended';
    stopRingtone();
    cleanup();
    const patch = {
      status: endEvent === 'declined' ? ('declined' as const) : ('ended' as const),
      endedAt: Date.now(),
    };
    const ok = await patchCallRealtime(call.roomId, patch, call.calleeId);
    if (!ok) {
      await rtdb.patchCall(call.roomId, patch).catch(() => {});
    }
    setTimeout(() => {
      void deleteCallRealtime(call.roomId, call.calleeId);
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
        className="fixed top-[max(env(safe-area-inset-top),28px)] left-3 right-3 z-[90] flex justify-center pointer-events-none"
      >
        <audio ref={remoteAudioRef} autoPlay playsInline preload="none" />
        <div className="pointer-events-auto w-full max-w-md rounded-3xl backdrop-blur-2xl bg-white/85 dark:bg-[#141620]/85 border border-white/80 dark:border-white/15 shadow-[0_16px_42px_rgba(0,0,0,0.28)] px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Avatar src={peerAvatar} name={peerName} seed={peerId} size="md" showRing />
            <div className="min-w-0">
              <p className="font-display text-[15.5px] font-bold text-[#0D1017] dark:text-white truncate">
                {peerName}
              </p>
              <p className="text-xs font-medium text-[#5E6675] dark:text-[#9AA3B8] truncate">
                Havyn Audio call
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleHangup}
              aria-label="Decline call"
              className="w-11 h-11 rounded-full bg-[#FF3B30] hover:bg-[#ff4d42] text-white flex items-center justify-center shadow-md active:scale-95 transition-transform duration-100 ease-out cursor-pointer"
            >
              <PhoneOff className="w-5 h-5" strokeWidth={1.8} />
            </button>
            <button
              type="button"
              onClick={handleAccept}
              aria-label="Answer call"
              className="w-11 h-11 rounded-full bg-[#30D158] hover:bg-[#38db61] text-white flex items-center justify-center shadow-md active:scale-95 transition-transform duration-100 ease-out cursor-pointer"
            >
              <Phone className="w-5 h-5" strokeWidth={1.8} />
            </button>
          </div>
        </div>
      </motion.div>
    );
  }

  // FULL-SCREEN APPLE FACETIME / CALLKIT LIQUID GLASS AUDIO CALL UI
  return (
    <motion.div
      initial={{ opacity: 0, scale: 1.02 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 1.02 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className="fixed inset-0 z-[85] h-[100dvh] flex flex-col items-center justify-between pt-[calc(max(env(safe-area-inset-top),28px)+20px)] pb-[calc(max(env(safe-area-inset-bottom),12px)+108px)] px-8 overflow-hidden text-white bg-[#090B12]"
    >
      <audio ref={remoteAudioRef} autoPlay playsInline preload="none" />

      {/* Serene Midnight-Indigo & Slate Ambient Mesh Blur */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 80% 52% at 50% 24%, rgba(79, 70, 229, 0.28) 0%, transparent 62%), radial-gradient(ellipse 70% 48% at 20% 78%, rgba(37, 99, 235, 0.2) 0%, transparent 58%), radial-gradient(ellipse 65% 42% at 86% 72%, rgba(99, 102, 241, 0.16) 0%, transparent 56%)',
        }}
      />

      {/* Top Subtle CallKit Pill Label */}
      <div className="text-center">
        <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/[0.08] border border-white/[0.14] backdrop-blur-xl text-[11.5px] font-medium tracking-wide text-white/85">
          <span className="w-1.5 h-1.5 rounded-full bg-[#30D158]" />
          Havyn Audio
        </span>
      </div>

      {/* Centered Avatar with Soft Breathing Translucent Glass Halo + Crisp Name & Status */}
      <div className="flex flex-col items-center text-center my-auto pb-8">
        <div className="relative flex items-center justify-center">
          {/* Outer Glass Halo Rings */}
          <span className="absolute w-[144px] h-[144px] rounded-full bg-white/[0.04] border border-white/[0.14] pointer-events-none" />
          {status !== 'connected' && !error && (
            <>
              <span className="absolute w-[156px] h-[156px] rounded-full border border-indigo-300/30 bg-indigo-400/[0.05] animate-ring-pulse pointer-events-none" />
              <span
                className="absolute w-[196px] h-[196px] rounded-full border border-sky-300/18 bg-sky-400/[0.03] animate-ring-pulse pointer-events-none"
                style={{ animationDelay: '0.7s' }}
              />
            </>
          )}
          <div className="relative w-[116px] h-[116px] rounded-full overflow-hidden ring-2 ring-white/30 shadow-[0_14px_40px_rgba(0,0,0,0.6)]">
            <Avatar
              src={peerAvatar}
              name={peerName}
              seed={peerId}
              className="!w-[116px] !h-[116px] !text-3xl"
            />
          </div>
        </div>

        <h2 className="mt-7 font-display text-[29px] font-bold tracking-tight text-white">
          {peerName}
        </h2>
        <p className="mt-1.5 text-[15px] font-medium text-white/80 font-mono-tabular max-w-xs">
          {error
            ? error
            : status === 'connected'
              ? formatDuration(elapsed)
              : status === 'connecting'
                ? 'Connecting...'
                : status === 'ringing'
                  ? 'Ringing...'
                  : 'Calling...'}
        </p>
        {error && (
          <button
            type="button"
            onClick={retryAudioSetup}
            className="mt-3.5 px-4 py-1.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-semibold active:scale-95 transition-transform duration-100 ease-out cursor-pointer"
          >
            Retry Mic
          </button>
        )}
        <p className="mt-2.5 text-[11px] text-white/40 font-mono-tabular">{currentUser.havynId}</p>
      </div>

      {/* Floating Smoked-Crystal Liquid Glass Bottom Control Dock */}
      <div className="fixed bottom-[calc(max(env(safe-area-inset-bottom),12px)+14px)] left-4 right-4 max-w-[340px] mx-auto px-6 py-3 rounded-[32px] backdrop-blur-2xl bg-white/[0.08] border border-white/[0.16] shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_16px_44px_rgba(0,0,0,0.65)] flex items-center justify-between">
        <button
          type="button"
          onClick={toggleMute}
          aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
          className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform duration-100 ease-out"
        >
          <span
            className={`w-14 h-14 rounded-full flex items-center justify-center border transition-colors duration-100 ${
              muted
                ? 'bg-white text-[#090B12] border-white shadow-[0_4px_16px_rgba(255,255,255,0.25)]'
                : 'bg-white/[0.12] text-white border-white/20 hover:bg-white/[0.2]'
            }`}
          >
            {muted ? <MicOff className="w-[22px] h-[22px]" strokeWidth={1.75} /> : <Mic className="w-[22px] h-[22px]" strokeWidth={1.75} />}
          </span>
          <span className="text-[11px] font-medium text-white/80">
            {muted ? 'Unmute' : 'Mute'}
          </span>
        </button>

        <button
          type="button"
          onClick={toggleSpeaker}
          aria-label={speaker ? 'Switch to earpiece' : 'Switch to speakerphone'}
          className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform duration-100 ease-out"
        >
          <span
            className={`w-14 h-14 rounded-full flex items-center justify-center border transition-colors duration-100 ${
              speaker
                ? 'bg-white text-[#090B12] border-white shadow-[0_4px_16px_rgba(255,255,255,0.25)]'
                : 'bg-white/[0.12] text-white border-white/20 hover:bg-white/[0.2]'
            }`}
          >
            {speaker ? <Volume2 className="w-[22px] h-[22px]" strokeWidth={1.75} /> : <VolumeX className="w-[22px] h-[22px]" strokeWidth={1.75} />}
          </span>
          <span className="text-[11px] font-medium text-white/80">
            {speaker ? 'Speaker' : 'Earpiece'}
          </span>
        </button>

        <button
          type="button"
          onClick={handleHangup}
          aria-label="End call"
          className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform duration-100 ease-out"
        >
          <span className="w-14 h-14 rounded-full bg-[#FF3B30] hover:bg-[#ff4b41] text-white flex items-center justify-center shadow-[0_8px_24px_rgba(255,59,48,0.48)] border border-white/20">
            <PhoneOff className="w-[22px] h-[22px]" strokeWidth={1.85} />
          </span>
          <span className="text-[11px] font-medium text-white/80">End</span>
        </button>
      </div>
    </motion.div>
  );
}
