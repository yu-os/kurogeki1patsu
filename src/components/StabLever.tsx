import React, { useEffect, useRef, useState } from 'react';
import { Bot, ChevronRight, Crosshair, Shuffle } from 'lucide-react';
import { SwordId } from '../types/game';
import { SwordIcon } from './GameIcons';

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
 * Tactile plastic arcade push-to-stab plunger lever:
 * - Slide right OR press-and-hold to push the 3D sword into the barrel!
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

  useEffect(() => {
    if (!enabled || !hasAimedHole) {
      committedRef.current = false;
      setIsHolding(false);
      setProgress(0);
      maxSlideProgressRef.current = 0;
      onProgressChange(0);
    }
  }, [enabled, hasAimedHole, onProgressChange]);

  useEffect(() => {
    if (!isHolding || !enabled || !hasAimedHole || committedRef.current) return;
    lastTimeRef.current = performance.now();

    const step = (now: number) => {
      if (committedRef.current) return;
      const dt = Math.min(0.05, (now - lastTimeRef.current) / 1000);
      lastTimeRef.current = now;

      setProgress((prev) => {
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
    const usableWidth = Math.max(80, rect.width - 74);
    const startX = dragStartXRef.current ?? rect.left + 37;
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
      <div className="relative h-14 rounded-2xl toy-card bg-[#D8FAF5] overflow-hidden select-none">
        <div
          className="absolute inset-y-0 left-0 toy-hazard-bg border-r-[3px] border-[#18121E] transition-[width] duration-75"
          style={{ width: `${Math.round(p * 100)}%` }}
        />
        <div className="relative z-10 h-full flex items-center justify-center gap-2 font-display text-sm tracking-wider text-[#18121E]">
          <Bot className="w-5 h-5 stroke-[2.6]" />
          <span>{p > 0.05 ? 'CPU 押し込み中!' : 'CPU 考え中...'}</span>
        </div>
      </div>
    );
  }

  if (!hasAimedHole) {
    return (
      <div className="flex items-center gap-2">
        <div className="flex-1 h-14 rounded-2xl toy-card bg-[#FFF8E7] flex items-center justify-center gap-2 px-3 font-display text-sm tracking-wide text-[#18121E]">
          <Crosshair className="w-5 h-5 text-[#FF3355] stroke-[2.8] shrink-0" />
          <span>穴をタップしてねらえ!</span>
        </div>
        <button
          type="button"
          disabled={!enabled}
          onClick={onQuickAimRandom}
          className="toy-btn h-14 px-4 rounded-2xl bg-[#FFD233] text-[#18121E] font-black text-xs flex items-center gap-1.5 disabled:opacity-40 shrink-0"
          aria-label="おまかせ照準"
        >
          <Shuffle className="w-4 h-4 stroke-[2.8]" />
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
      className="relative h-16 rounded-2xl border-[3.5px] border-[#18121E] shadow-[0_6px_0_#18121E] toy-hazard-bg overflow-hidden select-none touch-none"
    >
      {/* Red danger charge fill as you push! */}
      <div
        className="absolute inset-y-0 left-0 toy-hazard-danger border-r-[3px] border-[#18121E] transition-[width] duration-75"
        style={{ width: `${Math.round(progress * 100)}%` }}
      />

      {/* Crisp centered arcade prompt */}
      <div className="relative z-10 h-full flex items-center justify-center pointer-events-none pl-16 pr-3">
        <span
          className={`font-display text-base tracking-wide ${
            progress > 0.45 ? 'text-white toy-callout-text' : 'text-[#18121E]'
          }`}
        >
          {isHolding ? (progress > 0.7 ? 'いっけぇぇ!!' : '押し込み中...') : 'スライド / 長押し!'}
        </span>
      </div>

      {/* Chunky tactile plastic sword slider knob */}
      <div
        className="absolute top-1.5 bottom-1.5 w-16 rounded-xl bg-white border-[3px] border-[#18121E] shadow-[0_3px_0_#18121E] flex items-center justify-center pointer-events-none z-20"
        style={{
          left: `calc(${progress * 100}% - ${progress * 74}px + 5px)`,
          transform: isHolding ? 'scale(1.06)' : 'scale(1)',
        }}
      >
        <SwordIcon id={swordId} className="w-8 h-8" />
        <ChevronRight className="w-4 h-4 -ml-1 text-[#FF3355] stroke-[3.5]" />
      </div>
    </div>
  );
};
