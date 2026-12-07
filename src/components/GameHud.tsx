import React, { useEffect, useState } from 'react';
import { ArrowLeft, Bot, Settings, Skull, Volume2, VolumeX } from 'lucide-react';
import { GameState } from '../types/game';
import { computeTension } from '../engine/gameLogic';
import { StabLever } from './StabLever';
import {
  BombIcon,
  BoomStarIcon,
  CrownBadgeIcon,
  FlameBadgeIcon,
  HoleRingIcon,
} from './GameIcons';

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
                  fill={tension > 0.72 ? '#ff3355' : '#ffd233'}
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
                'radial-gradient(circle at center, transparent 42%, rgba(255, 51, 85, 0.36) 100%)',
            }}
          />
        </div>
      )}

      {/* 2. Camera Glass Crack */}
      {cameraSplatted && (
        <div className="pointer-events-none fixed inset-0 z-20 animate-glass-crack">
          <svg viewBox="0 0 400 800" preserveAspectRatio="none" className="w-full h-full">
            <g stroke="rgba(255,255,255,0.84)" strokeLinecap="round" fill="none">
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

      {/* 2.5. SAFE Dopamine Edge-Glow */}
      {state.banner && (state.banner.kind === 'safe' || state.banner.kind === 'feint') && (
        <div
          key={`flash-${state.banner.id}`}
          className="pointer-events-none fixed inset-0 z-10 animate-safe-flash"
          style={{
            boxShadow:
              state.safeCombo >= 4
                ? 'inset 0 0 90px 26px rgba(255, 210, 51, 0.88), inset 0 0 36px 8px rgba(0, 200, 180, 0.9)'
                : 'inset 0 0 75px 20px rgba(0, 200, 180, 0.8), inset 0 0 28px 6px rgba(255, 255, 255, 0.72)',
          }}
        />
      )}

      {/* 3. Toy-Pop High-Contrast Game HUD (Safe-Area Inset per game-ui-ux) */}
      <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between hud-safe-inset text-[#18121E]">
        {/* TOP HUD */}
        <div className="space-y-1.5 max-w-lg w-full mx-auto">
          {/* Row 1: Tactile Buttons + Solid Comic Counters */}
          <div className="pointer-events-auto flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onBackToSetup}
                className="toy-btn w-9 h-9 rounded-xl bg-[#FFF8E7] flex items-center justify-center"
                aria-label="設定に戻る"
              >
                <ArrowLeft className="w-4 h-4 stroke-[3]" />
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                className={`toy-btn w-9 h-9 rounded-xl flex items-center justify-center ${
                  muted ? 'bg-[#FF3355] text-white' : 'bg-[#FFF8E7] text-[#18121E]'
                }`}
                aria-label="音量切替"
              >
                {muted ? <VolumeX className="w-4 h-4 stroke-[2.8]" /> : <Volume2 className="w-4 h-4 stroke-[2.8]" />}
              </button>

              {/* Solid Printed Counter Plaque */}
              <div className="toy-pill h-9 px-2.5 rounded-xl flex items-center gap-2 text-xs font-black">
                <span className="flex items-center gap-1">
                  <HoleRingIcon className="w-4 h-4" />
                  <span className="text-sm font-display">{remainingHoles}</span>
                  <span className="text-[#18121E]/45">/{state.holes.length}</span>
                </span>
                <span className="w-0.5 h-4 bg-[#18121E]/20" />
                <span className="flex items-center gap-0.5 text-[#FF3355]">
                  <BombIcon className="w-4 h-4" />
                  <span className="text-sm font-display">{state.config.bombCount}</span>
                </span>
              </div>
            </div>

            {state.safeCombo >= 2 && (
              <div className="toy-pill h-9 px-2.5 -rotate-2 rounded-xl bg-[#FFD233] flex items-center gap-1 font-display text-sm">
                <FlameBadgeIcon className="w-4 h-4" />
                <span>×{state.safeCombo}</span>
              </div>
            )}
          </div>

          {/* Row 2: BIG High-Contrast Active Player Nameplate */}
          {state.phase !== 'exploded' && (
            <div
              key={`turn-${currentPlayer.id}-${state.totalStabbedCount}`}
              className="toy-card rounded-2xl overflow-hidden flex items-stretch animate-slam-in"
            >
              {/* Player Color Ribbon Block */}
              <div
                className="w-4 shrink-0 border-r-[3px] border-[#18121E]"
                style={{ backgroundColor: currentPlayer.color }}
              />
              <div className="flex-1 flex items-center justify-center gap-2 px-3 py-1.5 bg-[#FFF8E7] min-w-0">
                {currentPlayer.isCpu && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#00C8B4] border-2 border-[#18121E] text-[11px] font-black shrink-0">
                    <Bot className="w-3.5 h-3.5 stroke-[2.8]" />
                    CPU
                  </span>
                )}
                <span className="font-display text-2xl sm:text-3xl tracking-tight text-[#18121E] truncate">
                  {currentPlayer.name}
                </span>
              </div>
            </div>
          )}

          {/* Row 3: Compact Toy Sticker Player Order Strip */}
          <div className="pointer-events-auto flex items-center justify-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {state.players.map((p, idx) => {
              const isCurrent = idx === state.currentPlayerIndex && state.phase !== 'exploded';
              return (
                <div
                  key={p.id}
                  className={`shrink-0 flex items-center gap-1.5 rounded-full px-2.5 py-0.5 border-2 border-[#18121E] text-[11px] font-black transition-transform ${
                    !p.alive
                      ? 'bg-[#D6CFC0] text-[#18121E]/45 line-through'
                      : isCurrent
                        ? 'bg-[#FFD233] text-[#18121E] shadow-[0_2px_0_#18121E] scale-105'
                        : 'bg-[#FFF8E7] text-[#18121E]'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border-[1.5px] border-[#18121E] shrink-0"
                    style={{ backgroundColor: p.color }}
                  />
                  {p.isCpu && <Bot className="w-3 h-3 stroke-[2.8] shrink-0" />}
                  <span className="max-w-[74px] truncate">{p.name}</span>
                  {!p.alive && <Skull className="w-3 h-3 text-[#FF3355] stroke-[2.8]" />}
                </div>
              );
            })}
          </div>
        </div>

        {/* BOTTOM DOCK: Punchy SAFE Comic Callout + Toy Plunger Lever */}
        {state.phase !== 'exploded' && (
          <div className="pointer-events-auto space-y-2 max-w-lg w-full mx-auto">
            {state.banner && bannerVisible && !showResultModal && (
              <div key={state.banner.id} className="pointer-events-none flex justify-center animate-slam-in">
                <div className="-rotate-2 px-6 py-1 rounded-2xl bg-[#FFD233] border-[3.5px] border-[#18121E] shadow-[0_5px_0_#18121E]">
                  <span className="font-display text-2xl tracking-wider text-[#18121E]">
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

      {/* 4. Non-Blocking Toy-Pop Bottom Result Card (Upper 75% stays open to tap & fling ragdoll!) */}
      {showResultModal && state.phase === 'exploded' && (
        <div
          className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3"
          style={{ paddingBottom: 'max(0.85rem, env(safe-area-inset-bottom))' }}
        >
          <div className="pointer-events-auto w-full max-w-md mx-auto rounded-3xl toy-card bg-[#FFF8E7] px-4 py-3.5 animate-slam-in space-y-3 text-[#18121E]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <BoomStarIcon className="w-8 h-8 shrink-0" />
                <div className="min-w-0">
                  <h2 className="font-display text-2xl text-[#FF3355] truncate leading-tight">
                    {loser?.name ?? 'PLAYER'} OUT!
                  </h2>
                  {winner && (
                    <div className="inline-flex items-center gap-1 mt-0.5 px-2 py-0.5 rounded-lg bg-[#FFD233] border-2 border-[#18121E] text-xs font-black">
                      <CrownBadgeIcon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{winner.name} WIN!</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span className="toy-pill px-2.5 py-1 rounded-xl bg-[#FFD233] flex items-center gap-1 font-display text-xs">
                  <FlameBadgeIcon className="w-4 h-4" />
                  <span>{state.safeCombo}</span>
                </span>
                {isSurvivalContinuing && (
                  <span className="toy-pill px-2.5 py-1 rounded-xl bg-[#00C8B4] font-display text-xs">
                    残{aliveCount}
                  </span>
                )}
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onBackToSetup}
                className="toy-btn px-4 py-3 rounded-2xl bg-white font-black text-sm flex items-center justify-center gap-1.5 shrink-0"
              >
                <Settings className="w-4 h-4 stroke-[2.8]" />
                <span>設定</span>
              </button>

              {isSurvivalContinuing ? (
                <button
                  type="button"
                  onClick={onNextSurvivalRound}
                  className="toy-btn-lg flex-1 py-3 rounded-2xl bg-[#00C8B4] text-[#18121E] font-display text-lg tracking-wide"
                >
                  次の樽へ!
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onRematch}
                  className="toy-btn-lg flex-1 py-3 rounded-2xl bg-[#FF3355] text-white font-display text-lg tracking-wide"
                >
                  もう一回!
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
