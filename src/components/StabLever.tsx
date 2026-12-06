import React, { useEffect, useRef, useState } from 'react';
import { Bot, ChevronRight, Crosshair, Shuffle } from 'lucide-react';
import { SwordId } from '../types/game';
import { SWORD_MAP } from '../data/swords';

interface StabLeverProps {
  enabled: boolean;
  isCpuTurn: boolean;
  cpuProgress: number;
  hasAimedHole: boolean;
  swordId: SwordId;
  onProgressChange: (progress: number) => void;
  onCommitStab: () => void;
  onQuickAimRandom: () => void;
}

/**
 * Dual-mode tactile push-to-stab lever:
 * - Slide right across the track (0 -> 100%) OR
 * - Press & Hold to charge smoothly (0 -> 100%) while the 3D sword pushes in and the barrel trembles!
 */
export const StabLever: React.FC<StabLeverProps> = ({
  enabled,
  isCpuTurn,
  cpuProgress,
  hasAimedHole,
  swordId,
  onProgressChange,
  onCommitStab,
  onQuickAimRandom,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [isHolding, setIsHolding] = useState(false);
  const committedRef = useRef(false);
  const dragStartXRef = useRef<number | null>(null);
  const maxSlideProgressRef = useRef(0);
  const holdRafRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);

  const sword = SWORD_MAP[swordId];

  // Reset lever whenever hole selection changes or disabled
  useEffect(() => {
    if (!enabled || !hasAimedHole) {
      committedRef.current = false;
      setIsHolding(false);
      setProgress(0);
      maxSlideProgressRef.current = 0;
      onProgressChange(0);
    }
  }, [enabled, hasAimedHole, onProgressChange]);

  // Smooth charge animation when holding down on the lever!
  useEffect(() => {
    if (!isHolding || !enabled || !hasAimedHole || committedRef.current) return;
    lastTimeRef.current = performance.now();

    const step = (now: number) => {
      if (committedRef.current) return;
      const dt = Math.min(0.05, (now - lastTimeRef.current) / 1000);
      lastTimeRef.current = now;

      setProgress((prev) => {
        // Charges smoothly in ~0.58s on press-and-hold (or stays ahead if user is actively sliding right!)
        const next = Math.max(maxSlideProgressRef.current, Math.min(1, prev + dt * 1.72));
        onProgressChange(next);
        if (next >= 0.98 && !committedRef.current) {
          committedRef.current = true;
          setIsHolding(false);
          onCommitStab();
        }
        return next;
      });
      holdRafRef.current = requestAnimationFrame(step);
    };

    holdRafRef.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(holdRafRef.current);
  }, [isHolding, enabled, hasAimedHole, onProgressChange, onCommitStab]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!enabled || !hasAimedHole || committedRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartXRef.current = e.clientX;
    maxSlideProgressRef.current = 0.05;
    setProgress(0.05);
    onProgressChange(0.05);
    setIsHolding(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isHolding || !trackRef.current || committedRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const usableWidth = Math.max(80, rect.width - 72);
    const startX = dragStartXRef.current ?? rect.left + 36;
    const dx = Math.max(0, e.clientX - startX);
    const slideRatio = Math.min(1, dx / usableWidth);
    maxSlideProgressRef.current = slideRatio;

    if (slideRatio >= 0.94 && !committedRef.current) {
      committedRef.current = true;
      setIsHolding(false);
      setProgress(1);
      onProgressChange(1);
      onCommitStab();
    } else {
      setProgress((prev) => {
        if (slideRatio > prev) {
          onProgressChange(slideRatio);
          return slideRatio;
        }
        return prev;
      });
    }
  };

  const handlePointerUp = () => {
    if (committedRef.current) return;
    setIsHolding(false);
    dragStartXRef.current = null;
    maxSlideProgressRef.current = 0;
    setProgress(0);
    onProgressChange(0);
  };

  if (isCpuTurn) {
    const p = Math.max(0, Math.min(1, cpuProgress));
    return (
      <div className="relative h-14 rounded-2xl border-2 border-cyan-400/70 bg-black/55 backdrop-blur-md overflow-hidden select-none">
        <div
          className={`absolute inset-y-0 left-0 bg-gradient-to-r ${sword.badgeBg} opacity-75 transition-[width] duration-75`}
          style={{ width: `${Math.round(p * 100)}%` }}
        />
        <div className="relative z-10 h-full flex items-center justify-center gap-2 text-sm font-black tracking-wider text-cyan-100 drop-shadow">
          <Bot className="w-4 h-4 text-cyan-300 animate-pulse" />
          <span>{p > 0.05 ? 'CPU PUSH...' : 'CPU...'}</span>
        </div>
      </div>
    );
  }

  if (!hasAimedHole) {
    return (
      <div className="flex items-center gap-2">
        <div className="flex-1 h-14 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-md flex items-center justify-center gap-2 px-3 text-sm font-black tracking-wide text-white/85">
          <Crosshair className="w-4 h-4 text-cyan-300 animate-pulse shrink-0" />
          <span>穴をタップ</span>
        </div>
        <button
          type="button"
          disabled={!enabled}
          onClick={onQuickAimRandom}
          className="h-14 px-4 rounded-2xl bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 font-black text-xs flex items-center gap-1.5 active:scale-95 disabled:opacity-40 transition shrink-0"
          aria-label="ランダム照準"
        >
          <Shuffle className="w-4 h-4" />
          <span>おまかせ</span>
        </button>
      </div>
    );
  }

  return (
    <div
      ref={trackRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`relative h-16 rounded-2xl border-2 overflow-hidden select-none touch-none transition-shadow ${
        isHolding
          ? 'border-amber-300 shadow-[0_0_26px_rgba(255,190,11,0.65)]'
          : 'border-rose-400/80 shadow-[0_0_18px_rgba(255,59,107,0.4)]'
      } bg-black/55 backdrop-blur-md`}
    >
      {/* Dynamic progress fill */}
      <div
        className={`absolute inset-y-0 left-0 bg-gradient-to-r ${sword.badgeBg} opacity-80 transition-[width] duration-75`}
        style={{ width: `${Math.round(progress * 100)}%` }}
      />

      {/* Label text */}
      <div className="relative z-10 h-full flex items-center justify-center pointer-events-none pl-12 pr-4">
        <span className="text-sm font-black tracking-wider text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
          {isHolding ? (progress > 0.7 ? '🔥 GO!!' : '⚡ PUSH...') : 'スライド / 長押し'}
        </span>
      </div>

      {/* Draggable Knob */}
      <div
        className="absolute top-1.5 bottom-1.5 w-14 rounded-xl bg-white text-slate-900 shadow-lg flex items-center justify-center gap-0.5 pointer-events-none z-20 transition-transform"
        style={{
          left: `calc(${progress * 100}% - ${progress * 64}px + 6px)`,
          transform: isHolding ? 'scale(1.06)' : 'scale(1)',
        }}
      >
        <span className="text-xl leading-none">{sword.emoji}</span>
        <ChevronRight className="w-4 h-4 -ml-1 text-rose-500 animate-pulse" />
      </div>
    </div>
  );
};
