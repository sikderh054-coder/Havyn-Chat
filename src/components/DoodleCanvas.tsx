import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  Eraser,
  Highlighter,
  PenTool,
  Pipette,
  Send,
  Sparkles,
  Undo2,
  X,
} from 'lucide-react';
import type { DoodleLayerPayload, DoodlePoint, DoodleStroke, DoodleTool } from '../types';

// Exact compact solid Instagram color dots: Black, Blue, Green, Yellow, Orange, Red
const PALETTE = ['#000000', '#007AFF', '#30D158', '#FFD60A', '#FF9F0A', '#FF3B30'];

function buildSmoothSvgPath(points: DoodlePoint[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    const p = points[0];
    return `M ${p.x.toFixed(1)} ${p.y.toFixed(1)} L ${(p.x + 0.1).toFixed(1)} ${(p.y + 0.1).toFixed(1)}`;
  }
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const mx = (prev.x + curr.x) / 2;
    const my = (prev.y + curr.y) / 2;
    d += ` Q ${prev.x.toFixed(1)} ${prev.y.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  const last = points[points.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

function getArrowHeadPath(points: DoodlePoint[], width: number): string {
  if (points.length < 2) return '';
  const end = points[points.length - 1];
  const start = points[Math.max(0, points.length - 5)];
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const len = Math.hypot(dx, dy);
  if (len < 2) return '';
  const angle = Math.atan2(dy, dx);
  const headLen = Math.max(12, width * 2.6);
  const spread = Math.PI / 6;
  const x1 = end.x - headLen * Math.cos(angle - spread);
  const y1 = end.y - headLen * Math.sin(angle - spread);
  const x2 = end.x - headLen * Math.cos(angle + spread);
  const y2 = end.y - headLen * Math.sin(angle + spread);
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${end.x.toFixed(1)} ${end.y.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

export function DoodleVectorLayer({
  doodle,
  idPrefix,
  className = '',
}: {
  doodle: DoodleLayerPayload;
  idPrefix: string;
  className?: string;
}) {
  return (
    <svg
      viewBox={`0 0 ${Math.max(1, doodle.width)} ${Math.max(1, doodle.height)}`}
      preserveAspectRatio="xMidYMin slice"
      className={`pointer-events-none select-none overflow-visible ${className}`}
      style={{
        width: '100%',
        height: doodle.height,
      }}
    >
      <defs>
        <filter id={`neon-glow-${idPrefix}`} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="5" result="blur1" />
          <feGaussianBlur stdDeviation="11" result="blur2" />
          <feMerge>
            <feMergeNode in="blur2" />
            <feMergeNode in="blur1" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {doodle.strokes.map((stroke, idx) => {
        const d = buildSmoothSvgPath(stroke.points);
        if (!d) return null;
        const isMarker = stroke.tool === 'marker';
        const isNeon = Boolean(stroke.glow || stroke.tool === 'neon');
        const isArrow = Boolean(stroke.isArrow || stroke.tool === 'arrow');
        const arrowD = isArrow ? getArrowHeadPath(stroke.points, stroke.width) : '';

        return (
          <g
            key={idx}
            filter={isNeon ? `url(#neon-glow-${idPrefix})` : undefined}
            opacity={isMarker ? 0.5 : 1}
          >
            <path
              d={d}
              fill="none"
              stroke={stroke.color}
              strokeWidth={isMarker ? stroke.width * 1.9 : stroke.width}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {isNeon && (
              <path
                d={d}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth={Math.max(1.4, stroke.width * 0.34)}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={0.85}
              />
            )}
            {arrowD && (
              <path
                d={arrowD}
                fill="none"
                stroke={stroke.color}
                strokeWidth={stroke.width}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}

function renderStrokeToContext(
  ctx: CanvasRenderingContext2D,
  stroke: DoodleStroke,
  scaleX = 1,
  scaleY = 1
) {
  const pts = stroke.points;
  if (!pts || pts.length === 0) return;

  const isMarker = stroke.tool === 'marker';
  const isNeon = Boolean(stroke.glow || stroke.tool === 'neon');
  const isArrow = Boolean(stroke.isArrow || stroke.tool === 'arrow');
  const strokeScale = (scaleX + scaleY) / 2;
  const lineWidth = (isMarker ? stroke.width * 1.9 : stroke.width) * strokeScale;

  const drawCurve = () => {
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
  ctx.globalAlpha = isMarker ? 0.5 : 1;

  if (isNeon) {
    ctx.shadowColor = stroke.color;
    ctx.shadowBlur = Math.max(10, lineWidth * 1.9);
  }
  ctx.strokeStyle = stroke.color;
  ctx.lineWidth = lineWidth;
  drawCurve();

  if (isNeon) {
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = Math.max(1.4, lineWidth * 0.34);
    drawCurve();
  }

  if (isArrow && pts.length >= 2) {
    const end = pts[pts.length - 1];
    const start = pts[Math.max(0, pts.length - 5)];
    const ex = end.x * scaleX;
    const ey = end.y * scaleY;
    const sx = start.x * scaleX;
    const sy = start.y * scaleY;
    const dx = ex - sx;
    const dy = ey - sy;
    if (Math.hypot(dx, dy) >= 2) {
      const angle = Math.atan2(dy, dx);
      const headLen = Math.max(12, lineWidth * 2.6);
      const spread = Math.PI / 6;
      ctx.shadowBlur = isNeon ? Math.max(8, lineWidth * 1.5) : 0;
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = lineWidth;
      ctx.beginPath();
      ctx.moveTo(ex - headLen * Math.cos(angle - spread), ey - headLen * Math.sin(angle - spread));
      ctx.lineTo(ex, ey);
      ctx.lineTo(ex - headLen * Math.cos(angle + spread), ey - headLen * Math.sin(angle + spread));
      ctx.stroke();
    }
  }

  ctx.restore();
}

interface DoodleCanvasProps {
  scrollY: number;
  onSend: (payload: DoodleLayerPayload) => void;
  onClose: () => void;
}

export function DoodleCanvas({ scrollY, onSend, onClose }: DoodleCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const sizeRef = useRef<{ width: number; height: number; dpr: number }>({
    width: 400,
    height: 700,
    dpr: 1,
  });

  // Zero-lag ref-based stroke storage (never triggers React re-renders per pointer move)
  const strokesRef = useRef<DoodleStroke[]>([]);
  const activeStrokeRef = useRef<DoodleStroke | null>(null);
  const drawingRef = useRef(false);
  const rafIdRef = useRef<number | null>(null);
  const dirtyRef = useRef(false);
  const erasedDuringGestureRef = useRef(false);

  const [strokeCount, setStrokeCount] = useState(0);
  const [tool, setTool] = useState<DoodleTool>('neon');
  const [color, setColor] = useState('#FF3B30');
  const [brushSize, setBrushSize] = useState(6);

  const drawFrame = useCallback(() => {
    rafIdRef.current = null;
    if (!dirtyRef.current) return;
    dirtyRef.current = false;

    const canvas = canvasRef.current;
    const ctx = ctxRef.current;
    if (!canvas || !ctx) return;

    const { width, height, dpr } = sizeRef.current;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const committed = strokesRef.current;
    for (let i = 0; i < committed.length; i++) {
      renderStrokeToContext(ctx, committed[i]);
    }
    if (activeStrokeRef.current) {
      renderStrokeToContext(ctx, activeStrokeRef.current);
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
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx =
      (canvas.getContext('2d', { desynchronized: true }) as CanvasRenderingContext2D | null) ||
      canvas.getContext('2d');
    if (!ctx) return;
    ctxRef.current = ctx;

    const updateCanvasSize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = Math.max(1, rect.width);
      const cssH = Math.max(1, rect.height);
      sizeRef.current = { width: cssW, height: cssH, dpr };
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      scheduleDraw();
    };

    updateCanvasSize();
    const ro = new ResizeObserver(updateCanvasSize);
    ro.observe(container);

    return () => {
      ro.disconnect();
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [scheduleDraw]);

  const getPoint = (e: ReactPointerEvent<HTMLCanvasElement>): DoodlePoint => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const eraseAtPoint = (pt: DoodlePoint): boolean => {
    const radius = Math.max(18, brushSize * 2.4);
    const before = strokesRef.current.length;
    const filtered = strokesRef.current.filter(
      (s) => !s.points.some((p) => Math.hypot(p.x - pt.x, p.y - pt.y) < radius)
    );
    if (filtered.length !== before) {
      strokesRef.current = filtered;
      erasedDuringGestureRef.current = true;
      scheduleDraw();
      return true;
    }
    return false;
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    erasedDuringGestureRef.current = false;
    const pt = getPoint(e);
    if (tool === 'eraser') {
      eraseAtPoint(pt);
      return;
    }
    activeStrokeRef.current = {
      points: [pt],
      color,
      width: brushSize,
      glow: tool === 'neon',
      isArrow: tool === 'arrow',
      tool,
    };
    scheduleDraw();
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const pt = getPoint(e);
    if (tool === 'eraser') {
      eraseAtPoint(pt);
      return;
    }
    const active = activeStrokeRef.current;
    if (!active) return;
    const pts = active.points;
    const last = pts[pts.length - 1];
    if (last && Math.hypot(pt.x - last.x, pt.y - last.y) < 1.2) return;
    pts.push(pt);
    scheduleDraw();
  };

  const handlePointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;

    const active = activeStrokeRef.current;
    activeStrokeRef.current = null;
    if (active && active.points.length > 0) {
      strokesRef.current.push(active);
      setStrokeCount(strokesRef.current.length);
      scheduleDraw();
    } else if (erasedDuringGestureRef.current) {
      erasedDuringGestureRef.current = false;
      setStrokeCount(strokesRef.current.length);
    }
  };

  const handleUndo = () => {
    if (strokesRef.current.length === 0) return;
    strokesRef.current = strokesRef.current.slice(0, -1);
    setStrokeCount(strokesRef.current.length);
    scheduleDraw();
  };

  const handleEyedropper = async () => {
    const win = window as unknown as {
      EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> };
    };
    if (win.EyeDropper) {
      try {
        const result = await new win.EyeDropper().open();
        if (result?.sRGBHex) setColor(result.sRGBHex);
        return;
      } catch {
        // canceled
      }
    }
    const idx = PALETTE.indexOf(color);
    setColor(PALETTE[(idx + 1) % PALETTE.length]);
  };

  const handleSend = () => {
    if (strokesRef.current.length === 0) return;
    const rect = containerRef.current?.getBoundingClientRect();
    onSend({
      strokes: strokesRef.current.map((s) => ({ ...s, points: [...s.points] })),
      scrollY,
      width: Math.round(rect?.width || window.innerWidth),
      height: Math.round(rect?.height || window.innerHeight),
    });
  };

  return (
    <motion.div
      ref={containerRef}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      // Starts below the 64px chat header so header stays visible; 100% transparent & unblurred
      className="fixed md:absolute top-[64px] left-0 right-0 bottom-0 z-50 bg-transparent touch-none select-none overflow-hidden cursor-crosshair"
    >
      {/* Hardware-Accelerated Desynchronized 120fps HTML5 Canvas */}
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{ touchAction: 'none' }}
        className="absolute inset-0 w-full h-full touch-none block cursor-crosshair"
      />

      {/* Sleek Translucent Frosted Pill Bar directly underneath the chat header (5 Pen Styles) */}
      <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 px-2 py-1 rounded-full bg-white/75 dark:bg-zinc-900/75 backdrop-blur-md border border-black/[0.08] dark:border-white/15 shadow-sm">
        {[
          { id: 'pen' as DoodleTool, label: 'Fine Pen', icon: PenTool },
          { id: 'arrow' as DoodleTool, label: 'Arrow Pen', icon: ArrowUpRight },
          { id: 'marker' as DoodleTool, label: 'Marker', icon: Highlighter },
          { id: 'neon' as DoodleTool, label: 'Neon Glow', icon: Sparkles },
          { id: 'eraser' as DoodleTool, label: 'Eraser', icon: Eraser },
        ].map((item) => {
          const Icon = item.icon;
          const active = tool === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTool(item.id)}
              title={item.label}
              aria-label={item.label}
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                active
                  ? 'bg-neutral-950 text-white dark:bg-white dark:text-black scale-105'
                  : 'text-neutral-700 dark:text-white/80 hover:bg-black/5 dark:hover:bg-white/10'
              }`}
            >
              <Icon className="w-4 h-4" />
            </button>
          );
        })}
      </div>

      {/* Ultra-Thin Vertical White Brush Slider on Far-Left Edge (NO wide dark box) */}
      <div className="absolute left-1.5 top-1/2 -translate-y-1/2 z-20 h-44 w-6 flex items-center justify-center pointer-events-auto">
        <div className="relative h-full w-full flex items-center justify-center">
          <div className="w-[2px] h-36 rounded-full bg-white/80 shadow-[0_0_4px_rgba(0,0,0,0.45)] pointer-events-none" />
          <input
            type="range"
            min={2}
            max={22}
            value={brushSize}
            onChange={(e) => setBrushSize(Number(e.target.value))}
            aria-label="Brush thickness"
            className="brush-slider absolute w-36 h-6 -rotate-90 origin-center opacity-100"
            style={{ background: 'transparent' }}
          />
        </div>
      </div>

      {/* Clean Single-Row Bottom Toolbar (pb-4): Close, Undo, Eyedropper, 6 Solid Dots, Pink/Magenta Send */}
      <div className="absolute bottom-0 left-0 right-0 z-20 px-3 pb-4 pt-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close draw"
            className="w-9 h-9 rounded-full bg-black/45 backdrop-blur-md text-white flex items-center justify-center cursor-pointer active:scale-90 transition-transform"
          >
            <X className="w-4.5 h-4.5" />
          </button>
          <button
            type="button"
            onClick={handleUndo}
            disabled={strokeCount === 0}
            aria-label="Undo"
            className="w-9 h-9 rounded-full bg-black/45 backdrop-blur-md text-white flex items-center justify-center disabled:opacity-40 cursor-pointer active:scale-90 transition-transform"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleEyedropper}
            aria-label="Eyedropper"
            className="w-9 h-9 rounded-full bg-black/45 backdrop-blur-md text-white flex items-center justify-center cursor-pointer active:scale-90 transition-transform"
          >
            <Pipette className="w-4 h-4" />
          </button>
        </div>

        {/* Compact Solid Color Dots: Black, Blue, Green, Yellow, Orange, Red */}
        <div className="flex items-center gap-2 px-1">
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
                className={`w-6 h-6 rounded-full shrink-0 border-2 shadow-sm transition-transform cursor-pointer ${
                  active ? 'scale-115 border-white ring-2 ring-black/25' : 'border-white/75'
                }`}
                style={{ backgroundColor: swatch }}
              />
            );
          })}
        </div>

        {/* Circular Pink/Magenta Send Button on Far Right */}
        <button
          type="button"
          onClick={handleSend}
          disabled={strokeCount === 0}
          aria-label="Send doodle"
          className="w-10 h-10 rounded-full bg-gradient-to-br from-[#FF3D8E] to-[#E11D48] text-white flex items-center justify-center shadow-lg shadow-pink-500/35 disabled:opacity-40 active:scale-90 transition-all shrink-0 cursor-pointer"
        >
          <Send className="w-4 h-4" />
        </button>
      </div>
    </motion.div>
  );
}
