import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameConfig, GameState } from './types/game';
import {
  computeTension,
  createDefaultConfig,
  createInitialGameState,
  generateHoles,
  resolveStab,
  shouldTriggerFeint,
  startMatch,
  startNextSurvivalRound,
} from './engine/gameLogic';
import { BarrelArena } from './scene/BarrelArena';
import { soundEngine } from './audio/soundEngine';
import { SetupScreen } from './components/SetupScreen';
import { GameHud } from './components/GameHud';

const STORAGE_KEY = 'kurogeki1patsu-config-v1';

function loadSavedConfig(): GameConfig {
  const fallback = createDefaultConfig();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<GameConfig>;
    const playerNames =
      Array.isArray(parsed.playerNames) && parsed.playerNames.length >= 2 && parsed.playerNames.length <= 8
        ? parsed.playerNames.map((n, i) => (typeof n === 'string' ? n : `P${i + 1}`))
        : fallback.playerNames;
    const playerIsCpu = playerNames.map((_, i) =>
      Array.isArray(parsed.playerIsCpu) ? Boolean(parsed.playerIsCpu[i]) : false
    );
    return {
      mode: parsed.mode === 'survival' ? 'survival' : 'oneshot',
      holeCount: parsed.holeCount === 12 || parsed.holeCount === 24 ? parsed.holeCount : 16,
      bombCount: parsed.bombCount === 2 || parsed.bombCount === 3 ? parsed.bombCount : 1,
      swordId: parsed.swordId ?? fallback.swordId,
      characterId: parsed.characterId ?? fallback.characterId,
      customPhotoDataUrl: typeof parsed.customPhotoDataUrl === 'string' ? parsed.customPhotoDataUrl : null,
      playerNames,
      playerIsCpu,
    };
  } catch {
    return fallback;
  }
}

function saveConfig(config: GameConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          ...config,
          characterId: config.characterId === 'custom' ? 'higeoji' : config.characterId,
          customPhotoDataUrl: null,
        })
      );
    } catch {
      // Ignore storage failures
    }
  }
}

export const App: React.FC = () => {
  const [config, setConfig] = useState<GameConfig>(() => loadSavedConfig());
  const [gameState, setGameState] = useState<GameState>(() =>
    createInitialGameState(loadSavedConfig())
  );
  const [muted, setMuted] = useState(false);
  const [cpuProgress, setCpuProgress] = useState(0);
  const [cameraSplatted, setCameraSplatted] = useState(false);
  const [showResultModal, setShowResultModal] = useState(false);

  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const arenaRef = useRef<BarrelArena | null>(null);
  const stateRef = useRef<GameState>(gameState);
  stateRef.current = gameState;

  const resultTimerRef = useRef<number | null>(null);

  const clearPendingTimers = useCallback(() => {
    if (resultTimerRef.current !== null) {
      clearTimeout(resultTimerRef.current);
      resultTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    saveConfig(config);
  }, [config]);

  useEffect(() => {
    const container = canvasContainerRef.current;
    if (!container) return;

    const arena = new BarrelArena(container, {
      onSelectHole: (holeIndex) => {
        setGameState((prev) => {
          const cur = prev.players[prev.currentPlayerIndex];
          if (prev.phase !== 'aiming' || cur?.isCpu) return prev;
          const hole = prev.holes[holeIndex];
          if (!hole || hole.stabbedByPlayerId !== null) return prev;
          return { ...prev, selectedHoleIndex: holeIndex };
        });
      },
      onCameraSplat: () => {
        setCameraSplatted(true);
      },
      onStabAnimComplete: (holeIndex, isBomb, didFeint) => {
        setCpuProgress(0);
        setGameState((prev) => resolveStab(prev, holeIndex, didFeint));
        if (isBomb) {
          soundEngine.stopTensionLoop();
          resultTimerRef.current = window.setTimeout(() => {
            setShowResultModal(true);
          }, 1650);
        }
      },
    });

    arenaRef.current = arena;
    return () => {
      clearPendingTimers();
      soundEngine.stopTensionLoop();
      arena.dispose();
      arenaRef.current = null;
    };
  }, [clearPendingTimers]);

  // Live 3D Setup Preview sync
  useEffect(() => {
    if (gameState.phase !== 'setup') return;
    const arena = arenaRef.current;
    if (!arena) return;
    void arena.showSetupPreview({
      swordId: config.swordId,
      characterId: config.characterId,
      customPhotoDataUrl: config.customPhotoDataUrl,
      holes: generateHoles(config.holeCount, config.bombCount),
    });
  }, [
    gameState.phase,
    config.swordId,
    config.characterId,
    config.customPhotoDataUrl,
    config.holeCount,
    config.bombCount,
  ]);

  useEffect(() => {
    const arena = arenaRef.current;
    if (!arena || gameState.phase === 'setup') return;

    const currentPlayer = gameState.players[gameState.currentPlayerIndex];
    if (currentPlayer) {
      arena.setActivePlayerColor(currentPlayer.color);
    }

    const humanCanAct = gameState.phase === 'aiming' && !currentPlayer?.isCpu;
    arena.setInteractionEnabled(humanCanAct);
    arena.setSelectedHole(gameState.selectedHoleIndex);

    const tension = computeTension(gameState);
    arena.setTension(tension);
    soundEngine.setTension(tension);
  }, [gameState]);

  const commitStabForHole = useCallback((holeIdx: number) => {
    const st = stateRef.current;
    if (st.phase !== 'aiming') return;
    const hole = st.holes[holeIdx];
    if (!hole || hole.stabbedByPlayerId !== null) return;

    const feint = shouldTriggerFeint(st, holeIdx);
    setGameState((prev) => ({ ...prev, phase: 'resolving', selectedHoleIndex: null }));
    arenaRef.current?.commitStab(holeIdx, hole.isBomb, feint, st.safeCombo + 1);
  }, []);

  // Expressive CPU Turn Director: spin barrel -> aim hole -> push lever (with occasional tease!) -> stab!
  const currentPlayer = gameState.players[gameState.currentPlayerIndex];
  const isCpuTurn = gameState.phase === 'aiming' && Boolean(currentPlayer?.isCpu);

  useEffect(() => {
    if (!isCpuTurn) {
      setCpuProgress(0);
      return;
    }

    let cancelled = false;
    const timeouts: number[] = [];
    let rafId = 0;

    const schedule = (fn: () => void, ms: number) => {
      const id = window.setTimeout(() => {
        if (!cancelled) fn();
      }, ms);
      timeouts.push(id);
    };

    const animatePush = (
      from: number,
      to: number,
      durationMs: number,
      onDone: () => void
    ) => {
      const start = performance.now();
      const step = (now: number) => {
        if (cancelled) return;
        const t = Math.min(1, (now - start) / durationMs);
        // Smooth ease-in-out
        const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        const val = from + (to - from) * eased;
        setCpuProgress(val);
        arenaRef.current?.setPushProgress(val);
        if (t < 1) {
          rafId = requestAnimationFrame(step);
        } else {
          onDone();
        }
      };
      rafId = requestAnimationFrame(step);
    };

    // 1. CPU gives the barrel a playful spin while thinking!
    const spinDir = Math.random() > 0.5 ? 1 : -1;
    arenaRef.current?.spinBarrelImpulse(spinDir * (4.5 + Math.random() * 3.0));

    // 2. Pick a random available hole & aim!
    schedule(() => {
      const st = stateRef.current;
      if (st.phase !== 'aiming') return;
      const available = st.holes.filter((h) => h.stabbedByPlayerId === null);
      if (available.length === 0) return;
      const pick = available[Math.floor(Math.random() * available.length)];

      soundEngine.playAimClick();
      soundEngine.playVoiceAim();
      setGameState((prev) => ({ ...prev, selectedHoleIndex: pick.index }));

      // 3. Push the lever smoothly (25% chance of cheeky "寸止め" tease!)
      const tension = computeTension(st);
      const doTease = tension > 0.2 && Math.random() < 0.28;

      schedule(() => {
        if (doTease) {
          // Tease push to 54% -> release -> brief pause -> commit!
          animatePush(0, 0.54, 460, () => {
            setCpuProgress(0);
            arenaRef.current?.setPushProgress(0); // triggers character's relieved "ふぅ〜"!
            schedule(() => {
              animatePush(0, 1, 680, () => {
                commitStabForHole(pick.index);
              });
            }, 460);
          });
        } else {
          animatePush(0, 1, 760, () => {
            commitStabForHole(pick.index);
          });
        }
      }, 520);
    }, 520);

    return () => {
      cancelled = true;
      timeouts.forEach((id) => clearTimeout(id));
      cancelAnimationFrame(rafId);
      setCpuProgress(0);
      arenaRef.current?.setPushProgress(0);
    };
  }, [isCpuTurn, gameState.currentPlayerIndex, gameState.round, gameState.totalStabbedCount, commitStabForHole]);

  const beginRoundOnArena = useCallback(async (nextState: GameState) => {
    setCameraSplatted(false);
    setShowResultModal(false);
    setCpuProgress(0);
    if (arenaRef.current) {
      await arenaRef.current.setupRound({
        holes: nextState.holes,
        swordId: nextState.config.swordId,
        characterId: nextState.config.characterId,
        customPhotoDataUrl: nextState.config.customPhotoDataUrl,
      });
    }
    soundEngine.setTension(0);
    soundEngine.startTensionLoop();
  }, []);

  const handleStartGame = useCallback(() => {
    clearPendingTimers();
    const next = startMatch(config);
    setGameState(next);
    void beginRoundOnArena(next);
  }, [config, beginRoundOnArena, clearPendingTimers]);

  const handleRematch = useCallback(() => {
    clearPendingTimers();
    const next = startMatch(stateRef.current.config);
    setGameState(next);
    void beginRoundOnArena(next);
  }, [beginRoundOnArena, clearPendingTimers]);

  const handleNextSurvivalRound = useCallback(() => {
    clearPendingTimers();
    const next = startNextSurvivalRound(stateRef.current);
    setGameState(next);
    void beginRoundOnArena(next);
  }, [beginRoundOnArena, clearPendingTimers]);

  const handleBackToSetup = useCallback(() => {
    clearPendingTimers();
    soundEngine.stopTensionLoop();
    setCameraSplatted(false);
    setShowResultModal(false);
    setCpuProgress(0);
    setGameState((prev) => ({
      ...prev,
      phase: 'setup',
      selectedHoleIndex: null,
    }));
  }, [clearPendingTimers]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      if (!next && stateRef.current.phase !== 'setup' && stateRef.current.phase !== 'exploded') {
        soundEngine.startTensionLoop();
      }
      return next;
    });
  }, []);

  const handleLeverProgress = useCallback((progress: number) => {
    arenaRef.current?.setPushProgress(progress);
  }, []);

  const handleCommitStab = useCallback(() => {
    const st = stateRef.current;
    if (st.selectedHoleIndex === null) return;
    commitStabForHole(st.selectedHoleIndex);
  }, [commitStabForHole]);

  const handleQuickAimRandom = useCallback(() => {
    const st = stateRef.current;
    const cur = st.players[st.currentPlayerIndex];
    if (st.phase !== 'aiming' || cur?.isCpu) return;
    const available = st.holes.filter((h) => h.stabbedByPlayerId === null);
    if (available.length === 0) return;
    const pick = available[Math.floor(Math.random() * available.length)];
    soundEngine.playAimClick();
    soundEngine.playVoiceAim();
    setGameState((prev) => ({ ...prev, selectedHoleIndex: pick.index }));
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#140b24]">
      <div ref={canvasContainerRef} className="fixed inset-0 z-0" />

      {gameState.phase === 'setup' ? (
        <SetupScreen config={config} onChange={setConfig} onStart={handleStartGame} />
      ) : (
        <GameHud
          state={gameState}
          muted={muted}
          cpuProgress={cpuProgress}
          cameraSplatted={cameraSplatted}
          showResultModal={showResultModal}
          onToggleMute={handleToggleMute}
          onBackToSetup={handleBackToSetup}
          onLeverProgress={handleLeverProgress}
          onCommitStab={handleCommitStab}
          onQuickAimRandom={handleQuickAimRandom}
          onNextSurvivalRound={handleNextSurvivalRound}
          onRematch={handleRematch}
        />
      )}
    </div>
  );
};

export default App;
