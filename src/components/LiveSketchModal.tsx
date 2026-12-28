import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { motion } from 'framer-motion';
import { Eraser, PenTool, Send, Sparkles, Trash2, Undo2, Users, X } from 'lucide-react';
import type {
  DoodleLayerPayload,
  DoodlePoint,
  DoodleStroke,
  DoodleTool,
  LiveCanvasState,
} from '../types';
import { rtdb } from '../services/firebaseRtdb';
import { useBackHandler } from '../utils/backNavigation';

const PALETTE = ['#111827', '#3B82F6', '#10B981', '#F59E0B', '#EC4899', '#EF4444'];
const CANVAS_W = 360;
const CANVAS_H = 440;

function drawSketchStroke(
  ctx: CanvasRenderingContext2D,
  stroke: DoodleStroke,
  scaleX: number,
  scaleY: number
) {
  const pts = stroke.points;
  if (!pts || pts.length === 0) return;

  const isNeon = Boolean(stroke.glow || stroke.tool === 'neon');
  const lineWidth = stroke.width * ((scaleX + scaleY) / 2);

  const trace = () => {
    ctx.beginPath();
    if (pts.length === 1) {
      ctx.moveTo(pts[0].x * scaleX, pts[0].y * scaleY);
      ctx.lineTo(pts[0].x * scaleX + 0.1, pts[0].y * scaleY + 0.1);
    } else {
      ctx.moveTo(pts[0].x * scaleX, pts[0].y * scaleY);
      for (let i = 1; i < pts.length; i++) {
        const prev = pts[i - 1];
        const curr = pts[i];
        const mx = ((prev.x + curr.x) / 2) * scaleX;
        const my = ((prev.y + curr.y) / 2) * scaleY;
        ctx.quadraticCurveTo(prev.x * scaleX, prev.y * scaleY, mx, my);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(last.x * scaleX, last.y * scaleY);
    }
    ctx.stroke();
  };

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (isNeon) {
    ctx.shadowColor = stroke.color;
    ctx.shadowBlur = Math.max(9, lineWidth * 1.8);
  }
  ctx.strokeStyle = stroke.color;
  ctx.lineWidth = lineWidth;
  trace();

  if (isNeon) {
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = Math.max(1.3, lineWidth * 0.34);
    trace();
  }
  ctx.restore();
}

interface LiveSketchModalProps {
  roomId: string;
  currentUserId: string;
  currentUserName: string;
  partnerName: string;
  isDemoRoom?: boolean;
  initialCanvas?: LiveCanvasState | null;
  onSendSnapshot: (doodle: DoodleLayerPayload) => void;
  onClose: () => void;
}

export function LiveSketchModal({
  roomId,
  currentUserId,
  currentUserName,
  partnerName,
  isDemoRoom = false,
  initialCanvas,
  onSendSnapshot,
  onClose,
}: LiveSketchModalProps) {
  const [strokeCount, setStrokeCount] = useState<number>(initialCanvas?.strokes?.length || 0);
  const [tool, setTool] = useState<DoodleTool>('pen');
  const [color, setColor] = useState('#3B82F6');
  const [brushSize, setBrushSize] = useState(5);
  const [partnerDrawingName, setPartnerDrawingName] = useState<string | null>(null);

  const boardRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const sizeRef = useRef<{ width: number; height: number; dpr: number }>({
    width: CANVAS_W,
    height: CANVAS_H,
    dpr: 1,
  });

  const strokesRef = useRef<DoodleStroke[]>(initialCanvas?.strokes || []);
  const activeStrokeRef = useRef<DoodleStroke | null>(null);
  const drawingRef = useRef(false);
  const lastLocalEditRef = useRef<number>(0);
  const erasedDuringGestureRef = useRef(false);
  const dirtyRef = useRef(false);
  const rafIdRef = useRef<number | null>(null);

  useBackHandler(true, onClose);

  const drawFrame = useCallback(() => {
    rafIdRef.current = null;
    if (!dirtyRef.current) return;
    dirtyRef.current = false;

    const ctx = ctxRef.current;
    if (!ctx) return;

    const { width, height, dpr } = sizeRef.current;
    const scaleX = width / CANVAS_W;
    const scaleY = height / CANVAS_H;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const committed = strokesRef.current;
    for (let i = 0; i < committed.length; i++) {
      drawSketchStroke(ctx, committed[i], scaleX, scaleY);
    }
    if (activeStrokeRef.current) {
      drawSketchStroke(ctx, activeStrokeRef.current, scaleX, scaleY);
    }
  }, []);

  const scheduleDraw = useCallback(() => {
    dirtyRef.current = true;
    if (rafIdRef.current === null) {
      rafIdRef.current = window.requestAnimationFrame(drawFrame);
    }
  }, [drawFrame]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const board = boardRef.current;
    if (!canvas || !board) return;

    const ctx =
      (canvas.getContext('2d', { desynchronized: true }) as CanvasRenderingContext2D | null) ||
      canvas.getContext('2d');
    if (!ctx) return;
    ctxRef.current = ctx;

    const updateSize = () => {
      const rect = board.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = Math.max(1, rect.width);
      const cssH = Math.max(1, rect.height);
      sizeRef.current = { width: cssW, height: cssH, dpr };
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      scheduleDraw();
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(board);

    return () => {
      ro.disconnect();
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [scheduleDraw]);

  // Sync incoming strokes from partner in real time
  useEffect(() => {
    if (isDemoRoom) return;
    let active = true;
    const poll = async () => {
      try {
        const remote = await rtdb.getLiveCanvas(roomId);
        if (!active || !remote) return;
        // Skip overwriting while user is actively drawing or right after local stroke
        if (drawingRef.current || Date.now() - lastLocalEditRef.current < 1200) return;
        const incoming = Array.isArray(remote.strokes) ? remote.strokes : [];
        strokesRef.current = incoming;
        setStrokeCount(incoming.length);
        scheduleDraw();
        if (
          remote.updatedBy &&
          remote.updatedBy !== currentUserId &&
          Date.now() - (remote.updatedAt || 0) < 8000
        ) {
          setPartnerDrawingName(remote.updatedByName || partnerName);
        } else {
          setPartnerDrawingName(null);
        }
      } catch {
        // ignore transient errors
      }
    };
    poll();
    const timer = window.setInterval(poll, 850);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [roomId, currentUserId, partnerName, isDemoRoom, scheduleDraw]);

  const pushCanvas = async (nextStrokes: DoodleStroke[]) => {
    lastLocalEditRef.current = Date.now();
    if (isDemoRoom) return;
    try {
      await rtdb.setLiveCanvas(roomId, {
        strokes: nextStrokes.slice(-120),
        updatedAt: Date.now(),
        updatedBy: currentUserId,
        updatedByName: currentUserName,
      });
    } catch {
      // ignore network drop
    }
  };

  const toCanvasPoint = (e: ReactPointerEvent<HTMLCanvasElement>): DoodlePoint => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * CANVAS_W;
    const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * CANVAS_H;
    return {
      x: Math.max(0, Math.min(CANVAS_W, nx)),
      y: Math.max(0, Math.min(CANVAS_H, ny)),
    };
  };

  const eraseNear = (pt: DoodlePoint) => {
    const radius = Math.max(16, brushSize * 2.5);
    const before = strokesRef.current.length;
    const next = strokesRef.current.filter(
      (s) => !s.points.some((p) => Math.hypot(p.x - pt.x, p.y - pt.y) < radius)
    );
    if (next.length !== before) {
      strokesRef.current = next;
      erasedDuringGestureRef.current = true;
      scheduleDraw();
    }
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    erasedDuringGestureRef.current = false;
    const pt = toCanvasPoint(e);
    if (tool === 'eraser') {
      eraseNear(pt);
      return;
    }
    activeStrokeRef.current = {
      points: [pt],
      color,
      width: brushSize,
      glow: tool === 'neon',
      tool,
    };
    scheduleDraw();
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const pt = toCanvasPoint(e);
    if (tool === 'eraser') {
      eraseNear(pt);
      return;
    }
    const active = activeStrokeRef.current;
    if (!active) return;
    const pts = active.points;
    const last = pts[pts.length - 1];
    if (last && Math.hypot(pt.x - last.x, pt.y - last.y) < 1.3) return;
    pts.push(pt);
    scheduleDraw();
  };

  const handlePointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;

    const active = activeStrokeRef.current;
    activeStrokeRef.current = null;
    if (active && active.points.length > 0) {
      strokesRef.current = [...strokesRef.current, active];
      setStrokeCount(strokesRef.current.length);
      scheduleDraw();
      void pushCanvas(strokesRef.current);
    } else if (erasedDuringGestureRef.current) {
      erasedDuringGestureRef.current = false;
      setStrokeCount(strokesRef.current.length);
      void pushCanvas(strokesRef.current);
    }
  };

  const handleUndo = () => {
    if (strokesRef.current.length === 0) return;
    const next = strokesRef.current.slice(0, -1);
    strokesRef.current = next;
    setStrokeCount(next.length);
    scheduleDraw();
    void pushCanvas(next);
  };

  const handleClear = () => {
    strokesRef.current = [];
    activeStrokeRef.current = null;
    setStrokeCount(0);
    scheduleDraw();
    void pushCanvas([]);
  };

  const handleSendToChat = () => {
    if (strokesRef.current.length === 0) return;
    onSendSnapshot({
      strokes: strokesRef.current.map((s) => ({ ...s, points: [...s.points] })),
      scrollY: 0,
      width: CANVAS_W,
      height: CANVAS_H,
    });
    onClose();
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <motion.div
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 32, stiffness: 360 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-3xl sm:rounded-3xl liquid-glass-sheet sm:border sm:border-white/40 dark:sm:border-white/10 p-4 pb-safe flex flex-col gap-3"
      >
        <div className="w-10 h-1 rounded-full bg-neutral-300 dark:bg-white/25 mx-auto sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#3B82F6] to-[#7C3AED] text-white flex items-center justify-center shrink-0">
              <Users className="w-4.5 h-4.5" />
            </span>
            <div className="min-w-0">
              <h3 className="font-display text-[16px] font-bold text-neutral-950 dark:text-white leading-tight">
                Live Sketch
              </h3>
              <p className="text-[11.5px] text-neutral-500 dark:text-[#A1A1AA] truncate">
                {partnerDrawingName
                  ? `${partnerDrawingName} is drawing live...`
                  : `Shared canvas with ${partnerName}`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close live sketch"
            className="w-8 h-8 rounded-full bg-[#F1F2F6] dark:bg-white/10 text-neutral-700 dark:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Shared Hardware-Accelerated 120fps Canvas */}
        <div
          ref={boardRef}
          className="relative w-full aspect-[360/400] rounded-2xl bg-white dark:bg-[#141519] border border-black/[0.08] dark:border-white/12 overflow-hidden touch-none cursor-crosshair shadow-inner"
        >
          {/* Subtle dot grid */}
          <div
            className="absolute inset-0 pointer-events-none opacity-25 dark:opacity-15"
            style={{
              backgroundImage: 'radial-gradient(circle, currentColor 1px, transparent 1px)',
              backgroundSize: '18px 18px',
            }}
          />

          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{ touchAction: 'none' }}
            className="absolute inset-0 w-full h-full touch-none block cursor-crosshair"
          />

          {strokeCount === 0 && (
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-6">
              <p className="text-sm font-medium text-neutral-400 dark:text-neutral-500">
                Draw here together in real time
              </p>
              <p className="mt-0.5 text-[11px] text-neutral-400/80 dark:text-neutral-600">
                Strokes appear live on {partnerName}’s screen
              </p>
            </div>
          )}
        </div>

        {/* Color + Tool Strip */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {[
              { id: 'pen' as DoodleTool, icon: PenTool, label: 'Pen' },
              { id: 'neon' as DoodleTool, icon: Sparkles, label: 'Glow' },
              { id: 'eraser' as DoodleTool, icon: Eraser, label: 'Eraser' },
            ].map((item) => {
              const Icon = item.icon;
              const active = tool === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTool(item.id)}
                  aria-label={item.label}
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#3B82F6] text-white'
                      : 'bg-[#F1F2F6] dark:bg-white/10 text-neutral-700 dark:text-neutral-200'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            {PALETTE.map((swatch) => {
              const active = swatch === color && tool !== 'eraser';
              return (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => {
                    setColor(swatch);
                    if (tool === 'eraser') setTool('pen');
                  }}
                  aria-label={`Color ${swatch}`}
                  className={`w-5.5 h-5.5 rounded-full border-2 transition-transform cursor-pointer ${
                    active
                      ? 'scale-115 border-white ring-2 ring-[#3B82F6]'
                      : 'border-white/80 dark:border-white/25'
                  }`}
                  style={{ backgroundColor: swatch }}
                />
              );
            })}
          </div>

          <input
            type="range"
            min={2}
            max={16}
            value={brushSize}
            onChange={(e) => setBrushSize(Number(e.target.value))}
            aria-label="Brush size"
            className="w-16 accent-[#3B82F6] cursor-pointer"
          />
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleUndo}
              disabled={strokeCount === 0}
              className="h-9 px-3 rounded-full bg-[#F1F2F6] dark:bg-white/10 text-neutral-800 dark:text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Undo</span>
            </button>
            <button
              type="button"
              onClick={handleClear}
              disabled={strokeCount === 0}
              className="h-9 px-3 rounded-full bg-[#F1F2F6] dark:bg-white/10 text-red-500 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleSendToChat}
            disabled={strokeCount === 0}
            className="h-9 px-4 rounded-full bg-gradient-to-r from-[#3B82F6] to-[#7C3AED] text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm disabled:opacity-40 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Send to Chat</span>
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
