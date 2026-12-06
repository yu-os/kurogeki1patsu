import React, { useEffect, useState } from 'react';
import { ArrowLeft, Bot, Settings, Skull, Trophy, Volume2, VolumeX } from 'lucide-react';
import { GameState } from '../types/game';
import { computeTension } from '../engine/gameLogic';
import { StabLever } from './StabLever';

interface GameHudProps {
  state: GameState;
  muted: boolean;
  cpuProgress: number;
  cameraSplatted: boolean;
  showResultModal: boolean;
  onToggleMute: () => void;
  onBackToSetup: () => void;
  onLeverProgress: (progress: number) => void;
  onCommitStab: () => void;
  onQuickAimRandom: () => void;
  onNextSurvivalRound: () => void;
  onRematch: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  state,
  muted,
  cpuProgress,
  cameraSplatted,
  showResultModal,
  onToggleMute,
  onBackToSetup,
  onLeverProgress,
  onCommitStab,
  onQuickAimRandom,
  onNextSurvivalRound,
  onRematch,
}) => {
  const [bannerVisible, setBannerVisible] = useState(false);

  useEffect(() => {
    if (!state.banner) {
      setBannerVisible(false);
      return;
    }
    setBannerVisible(true);
    const timer = window.setTimeout(() => {
      setBannerVisible(false);
    }, 1250);
    return () => clearTimeout(timer);
  }, [state.banner]);

  const currentPlayer = state.players[state.currentPlayerIndex];
  const remainingHoles = state.holes.filter((h) => h.stabbedByPlayerId === null).length;
  const tension = computeTension(state);
  const canAct = state.phase === 'aiming' && !currentPlayer.isCpu;
  const loser = state.players.find((p) => p.id === state.lastLoserId);
  const winner = state.players.find((p) => p.id === state.winnerId);
  const aliveCount = state.players.filter((p) => p.alive).length;
  const isSurvivalContinuing =
    state.config.mode === 'survival' && aliveCount > 1 && state.phase === 'exploded';

  return (
    <>
      {/* 1. Dynamic Tension Speedlines */}
      {tension > 0.34 && state.phase !== 'exploded' && (
        <div
          className="pointer-events-none fixed inset-0 z-10 overflow-hidden transition-opacity duration-500"
          style={{ opacity: Math.min(0.68, (tension - 0.3) * 0.95) }}
        >
          <svg
            viewBox="0 0 600 600"
            className="absolute top-1/2 left-1/2 w-[150vmax] h-[150vmax] animate-speedlines"
            style={{
              animationDuration: `${Math.max(4, 15 - tension * 10)}s`,
            }}
          >
            {Array.from({ length: 36 }).map((_, i) => {
              const angle = (i / 36) * 360;
              return (
                <polygon
                  key={i}
                  points="300,300 293,0 307,0"
                  fill={tension > 0.72 ? '#ff2a5f' : '#ffbe0b'}
                  opacity={i % 2 === 0 ? 0.32 : 0.16}
                  transform={`rotate(${angle} 300 300)`}
                />
              );
            })}
          </svg>
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at center, transparent 42%, rgba(255, 20, 75, 0.38) 100%)',
            }}
          />
        </div>
      )}

      {/* 2. Subtle Camera Glass Crack */}
      {cameraSplatted && (
        <div className="pointer-events-none fixed inset-0 z-20 animate-glass-crack">
          <svg viewBox="0 0 400 800" preserveAspectRatio="none" className="w-full h-full">
            <g stroke="rgba(255,255,255,0.82)" strokeLinecap="round" fill="none">
              <circle cx="200" cy="360" r="24" strokeWidth="3.5" opacity="0.65" />
              <path d="M200 360 L120 180 L70 90" strokeWidth="3" />
              <path d="M200 360 L290 150 L360 60" strokeWidth="3.2" />
              <path d="M200 360 L375 310 L400 290" strokeWidth="2.8" />
              <path d="M200 360 L330 560 L385 710" strokeWidth="3" />
              <path d="M200 360 L140 590 L85 760" strokeWidth="2.6" />
              <path d="M200 360 L25 410 L0 440" strokeWidth="3.2" />
              <path d="M200 360 L45 250 L0 210" strokeWidth="2.2" />
              <path d="M165 280 L235 265 L295 335 L255 445 L175 455 L125 385 Z" strokeWidth="2" opacity="0.58" />
              <path d="M120 180 L220 190 L290 150" strokeWidth="1.5" opacity="0.45" />
              <path d="M330 560 L220 530 L140 590" strokeWidth="1.5" opacity="0.45" />
            </g>
          </svg>
        </div>
      )}

      {/* 2.5. Dopamine Edge-Glow Burst on SAFE! */}
      {state.banner && (state.banner.kind === 'safe' || state.banner.kind === 'feint') && (
        <div
          key={`flash-${state.banner.id}`}
          className="pointer-events-none fixed inset-0 z-10 animate-safe-flash"
          style={{
            boxShadow:
              state.safeCombo >= 4
                ? 'inset 0 0 90px 26px rgba(255, 209, 102, 0.85), inset 0 0 36px 8px rgba(0, 245, 212, 0.9)'
                : 'inset 0 0 75px 20px rgba(0, 245, 212, 0.8), inset 0 0 28px 6px rgba(255, 255, 255, 0.7)',
          }}
        />
      )}

      {/* 3. Ultra-Clean Arcade HUD */}
      <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-3 safe-area-inset">
        {/* TOP HUD */}
        <div className="space-y-1.5 max-w-lg w-full mx-auto">
          {/* Row 1: Minimal Utility & Counters */}
          <div className="pointer-events-auto flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onBackToSetup}
                className="w-8 h-8 rounded-xl bg-black/50 border border-white/15 backdrop-blur-md flex items-center justify-center active:scale-90 transition"
                aria-label="戻る"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                className="w-8 h-8 rounded-xl bg-black/50 border border-white/15 backdrop-blur-md flex items-center justify-center active:scale-90 transition"
                aria-label="音量"
              >
                {muted ? (
                  <VolumeX className="w-4 h-4 text-rose-400" />
                ) : (
                  <Volume2 className="w-4 h-4 text-cyan-300" />
                )}
              </button>
              <div className="px-2.5 py-1 rounded-xl bg-black/50 border border-white/15 backdrop-blur-md text-xs font-black flex items-center gap-1.5">
                <span className="text-amber-300">{remainingHoles}</span>
                <span className="text-white/40">/ {state.holes.length}</span>
                <span className="text-rose-400">💣{state.config.bombCount}</span>
              </div>
            </div>

            {state.safeCombo >= 2 && (
              <div className="px-2.5 py-1 rounded-xl bg-gradient-to-r from-amber-500/90 to-rose-500/90 border border-amber-200/60 text-xs font-black shadow-md">
                🔥{state.safeCombo}
              </div>
            )}
          </div>

          {/* Row 2: BIG Clear Active Player Name */}
          {state.phase !== 'exploded' && (
            <div
              key={`turn-${currentPlayer.id}-${state.totalStabbedCount}`}
              className="flex items-center justify-center gap-2.5 rounded-2xl px-4 py-2 bg-black/60 backdrop-blur-md border-2 shadow-xl animate-slam-in"
              style={{
                borderColor: currentPlayer.color,
                boxShadow: `0 0 22px ${currentPlayer.color}55`,
              }}
            >
              <span
                className="w-3.5 h-3.5 rounded-full shrink-0 ring-4 ring-white/30 animate-pulse"
                style={{ backgroundColor: currentPlayer.color }}
              />
              {currentPlayer.isCpu && <Bot className="w-6 h-6 text-cyan-300 shrink-0" />}
              <span className="text-2xl sm:text-3xl font-black tracking-tight text-white truncate drop-shadow-[0_2px_8px_rgba(0,0,0,0.75)]">
                {currentPlayer.name}
              </span>
            </div>
          )}

          {/* Row 3: Compact Player Order Strip */}
          <div className="pointer-events-auto flex items-center justify-center gap-1.5 overflow-x-auto no-scrollbar">
            {state.players.map((p, idx) => {
              const isCurrent = idx === state.currentPlayerIndex && state.phase !== 'exploded';
              return (
                <div
                  key={p.id}
                  className={`shrink-0 flex items-center gap-1.5 rounded-full px-2.5 py-1 border text-[11px] transition-all ${
                    !p.alive
                      ? 'bg-black/30 border-white/5 opacity-40 line-through'
                      : isCurrent
                        ? 'bg-white/20 border-amber-300 font-black'
                        : 'bg-black/45 border-white/10 font-bold text-white/80'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: p.color }}
                  />
                  {p.isCpu && <Bot className="w-3 h-3 text-cyan-300 shrink-0" />}
                  <span className="max-w-[74px] truncate">{p.name}</span>
                  {!p.alive && <Skull className="w-3 h-3 text-rose-400" />}
                </div>
              );
            })}
          </div>
        </div>

        {/* BOTTOM DOCK: Auto-fading SAFE callout + Push Lever */}
        {state.phase !== 'exploded' && (
          <div className="pointer-events-auto space-y-2 max-w-lg w-full mx-auto pb-0.5">
            {state.banner && bannerVisible && !showResultModal && (
              <div key={state.banner.id} className="pointer-events-none flex justify-center animate-slam-in">
                <div
                  className="px-6 py-1.5 rounded-full bg-gradient-to-r from-cyan-400 via-emerald-400 to-amber-300 border-2 border-white shadow-[0_0_30px_rgba(0,245,212,0.85)]"
                >
                  <span className="text-lg font-black tracking-wider text-slate-950 drop-shadow-[0_1px_0_rgba(255,255,255,0.6)]">
                    {state.banner.title}
                  </span>
                </div>
              </div>
            )}

            <StabLever
              enabled={canAct}
              isCpuTurn={currentPlayer.isCpu}
              cpuProgress={cpuProgress}
              hasAimedHole={state.selectedHoleIndex !== null}
              swordId={state.config.swordId}
              onProgressChange={onLeverProgress}
              onCommitStab={onCommitStab}
              onQuickAimRandom={onQuickAimRandom}
            />
          </div>
        )}
      </div>

      {/* 4. Non-Blocking Bottom Floating Result Card (upper 75% stays open to tap & fling the ragdoll!) */}
      {showResultModal && state.phase === 'exploded' && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 p-3 pb-4">
          <div className="pointer-events-auto w-full max-w-md mx-auto rounded-3xl bg-[#180d2d]/88 border-2 border-rose-400/80 px-4 py-3.5 backdrop-blur-xl shadow-[0_0_36px_rgba(255,59,107,0.55)] animate-slam-in space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-2xl font-black text-white truncate">
                  💥 {loser?.name ?? 'PLAYER'} OUT!
                </h2>
                {winner && (
                  <div className="inline-flex items-center gap-1 text-sm font-black text-amber-300 mt-0.5">
                    <Trophy className="w-4 h-4 shrink-0" />
                    <span className="truncate">{winner.name} WIN!</span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0 text-xs font-black">
                <span className="px-2.5 py-1 rounded-full bg-white/10 text-white/85">
                  🔥 {state.safeCombo}
                </span>
                {isSurvivalContinuing && (
                  <span className="px-2.5 py-1 rounded-full bg-cyan-500/20 text-cyan-200">
                    残{aliveCount}
                  </span>
                )}
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onBackToSetup}
                className="px-4 py-3 rounded-2xl font-black text-sm bg-white/10 border border-white/15 text-white/85 flex items-center justify-center gap-1.5 active:scale-95 transition shrink-0"
              >
                <Settings className="w-4 h-4" />
                <span>設定</span>
              </button>

              {isSurvivalContinuing ? (
                <button
                  type="button"
                  onClick={onNextSurvivalRound}
                  className="flex-1 py-3 rounded-2xl font-black text-base bg-gradient-to-r from-cyan-400 via-fuchsia-500 to-rose-500 text-white shadow-lg active:scale-[0.97] transition"
                >
                  次の樽へ →
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onRematch}
                  className="flex-1 py-3 rounded-2xl font-black text-base bg-gradient-to-r from-rose-500 via-amber-500 to-fuchsia-500 text-white shadow-lg active:scale-[0.97] transition"
                >
                  🔥 もう一回
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
