import { GameConfig, GameState, HoleState, PlayerState } from '../types/game';

export const PLAYER_COLORS = [
  '#ff477e',
  '#00e5ff',
  '#ffbe0b',
  '#70e000',
  '#b5179e',
  '#fb8500',
  '#4cc9f0',
  '#ff6b6b',
];

let bannerCounter = 1;

export function createDefaultConfig(): GameConfig {
  return {
    mode: 'oneshot',
    holeCount: 16,
    bombCount: 1,
    swordId: 'pirate',
    characterId: 'higeoji',
    customPhotoDataUrl: null,
    playerNames: ['プレイヤー1', 'プレイヤー2', 'プレイヤー3'],
    playerIsCpu: [false, false, false],
  };
}

export function generateHoles(holeCount: 12 | 16 | 24, bombCount: 1 | 2 | 3): HoleState[] {
  const rowConfigs: Record<12 | 16 | 24, { count: number; y: number }[]> = {
    12: [
      { count: 6, y: 0.42 },
      { count: 6, y: -0.42 },
    ],
    16: [
      { count: 8, y: 0.44 },
      { count: 8, y: -0.44 },
    ],
    24: [
      { count: 8, y: 0.62 },
      { count: 8, y: 0.0 },
      { count: 8, y: -0.62 },
    ],
  };

  const rows = rowConfigs[holeCount];
  const holes: HoleState[] = [];
  let idx = 0;

  rows.forEach((rowDef, rowIndex) => {
    const offset = rowIndex % 2 === 1 ? Math.PI / rowDef.count : 0;
    for (let i = 0; i < rowDef.count; i++) {
      holes.push({
        index: idx++,
        row: rowIndex,
        angle: (i / rowDef.count) * Math.PI * 2 + offset,
        y: rowDef.y,
        isBomb: false,
        stabbedByPlayerId: null,
        stabbedOrder: null,
      });
    }
  });

  const actualBombs = Math.min(bombCount, Math.max(1, holeCount - 2));
  const indices = holes.map((h) => h.index);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  for (let b = 0; b < actualBombs; b++) {
    holes[indices[b]].isBomb = true;
  }

  return holes;
}

export function createInitialGameState(config: GameConfig): GameState {
  const players: PlayerState[] = config.playerNames.map((rawName, i) => {
    const isCpu = Boolean(config.playerIsCpu[i]);
    return {
      id: `p-${i + 1}`,
      name: rawName.trim() || (isCpu ? `CPU${i}` : `P${i + 1}`),
      color: PLAYER_COLORS[i % PLAYER_COLORS.length],
      alive: true,
      isCpu,
      stabsSurvived: 0,
    };
  });

  return {
    config,
    phase: 'setup',
    round: 1,
    players,
    currentPlayerIndex: 0,
    safeCombo: 0,
    holes: generateHoles(config.holeCount, config.bombCount),
    selectedHoleIndex: null,
    lastLoserId: null,
    winnerId: null,
    banner: null,
    totalStabbedCount: 0,
  };
}

export function startMatch(config: GameConfig): GameState {
  return {
    ...createInitialGameState(config),
    phase: 'aiming',
  };
}

export function getNextAlivePlayerIndex(players: PlayerState[], fromIndex: number): number {
  const n = players.length;
  for (let step = 1; step <= n; step++) {
    const candidate = (fromIndex + step) % n;
    if (players[candidate].alive) {
      return candidate;
    }
  }
  return fromIndex;
}

export function getAlivePlayers(players: PlayerState[]): PlayerState[] {
  return players.filter((p) => p.alive);
}

/**
 * Computes current tension in [0, 1] for dynamic lighting, flames, speedlines, heartbeat BPM, and feint odds.
 */
export function computeTension(state: GameState): number {
  const remainingHoles = state.holes.filter((h) => h.stabbedByPlayerId === null).length;
  const remainingBombs = state.holes.filter((h) => h.stabbedByPlayerId === null && h.isBomb).length;
  if (remainingHoles <= 0) return 1;

  const progressRatio = state.totalStabbedCount / Math.max(1, state.holes.length - remainingBombs);
  const dangerRatio = remainingBombs / remainingHoles;
  const raw = progressRatio * 0.58 + dangerRatio * 0.62;
  return Math.max(0, Math.min(1, raw));
}

export function shouldTriggerFeint(state: GameState, holeIndex: number): boolean {
  const hole = state.holes[holeIndex];
  if (!hole || hole.isBomb) return false;
  const tension = computeTension(state);
  if (tension < 0.32) return false;
  const chance = 0.14 + tension * 0.38;
  return Math.random() < chance;
}

export function resolveStab(state: GameState, holeIndex: number, didFeint: boolean): GameState {
  const hole = state.holes[holeIndex];
  if (!hole || hole.stabbedByPlayerId !== null) return state;

  const current = state.players[state.currentPlayerIndex];
  const nextOrder = state.totalStabbedCount + 1;
  const updatedHoles = state.holes.map((h) =>
    h.index === holeIndex
      ? { ...h, stabbedByPlayerId: current.id, stabbedOrder: nextOrder }
      : h
  );

  if (hole.isBomb) {
    const updatedPlayers = state.players.map((p, idx) =>
      idx === state.currentPlayerIndex ? { ...p, alive: false } : p
    );
    const survivors = getAlivePlayers(updatedPlayers);

    if (state.config.mode === 'oneshot' || survivors.length <= 1) {
      return {
        ...state,
        phase: 'exploded',
        players: updatedPlayers,
        holes: updatedHoles,
        selectedHoleIndex: null,
        lastLoserId: current.id,
        winnerId: state.config.mode === 'survival' && survivors.length === 1 ? survivors[0].id : null,
        totalStabbedCount: nextOrder,
        banner: {
          id: bannerCounter++,
          kind: 'boom',
          title: `💥 ${current.name} OUT!!`,
          accentColor: '#ff3b6b',
        },
      };
    }

    return {
      ...state,
      phase: 'exploded',
      players: updatedPlayers,
      holes: updatedHoles,
      selectedHoleIndex: null,
      lastLoserId: current.id,
      winnerId: null,
      totalStabbedCount: nextOrder,
      banner: {
        id: bannerCounter++,
        kind: 'eliminated',
        title: `💥 ${current.name} 脱落`,
        accentColor: '#ff3b6b',
      },
    };
  }

  // SAFE -> advance directly to next alive player!
  const newCombo = state.safeCombo + 1;
  const updatedPlayers = state.players.map((p, idx) =>
    idx === state.currentPlayerIndex ? { ...p, stabsSurvived: p.stabsSurvived + 1 } : p
  );
  const nextIdx = getNextAlivePlayerIndex(updatedPlayers, state.currentPlayerIndex);

  return {
    ...state,
    phase: 'aiming',
    players: updatedPlayers,
    holes: updatedHoles,
    currentPlayerIndex: nextIdx,
    safeCombo: newCombo,
    selectedHoleIndex: null,
    totalStabbedCount: nextOrder,
    banner: {
      id: bannerCounter++,
      kind: didFeint ? 'feint' : 'safe',
      title: newCombo >= 2 ? `SAFE ×${newCombo}` : 'SAFE',
      accentColor: '#00f5d4',
    },
  };
}

export function startNextSurvivalRound(state: GameState): GameState {
  const nextIdx = getNextAlivePlayerIndex(state.players, state.currentPlayerIndex);
  return {
    ...state,
    phase: 'aiming',
    round: state.round + 1,
    currentPlayerIndex: nextIdx,
    safeCombo: 0,
    holes: generateHoles(state.config.holeCount, state.config.bombCount),
    selectedHoleIndex: null,
    lastLoserId: null,
    banner: null,
    totalStabbedCount: 0,
  };
}
