export type GameMode = 'oneshot' | 'survival';

export type SwordId = 'pirate' | 'laser' | 'leek' | 'hammer' | 'banana' | 'holy';

export type CharacterPresetId = 'higeoji' | 'shachiku_cat' | 'alien_tako' | 'moai' | 'okome' | 'custom';

export interface SwordSpec {
  id: SwordId;
  name: string;
  tagline: string;
  emoji: string;
  accentColor: string;
  badgeBg: string;
  mass: number;
  restitution: number;
  recoilImpulse: number;
  spinFactor: number;
  particleColors: number[];
  particleShape: 'spark' | 'ring' | 'slice' | 'star' | 'splash' | 'gold';
}

export interface CharacterPreset {
  id: Exclude<CharacterPresetId, 'custom'>;
  name: string;
  tagline: string;
  emoji: string;
  skinColor: string;
  accentColor: string;
  bodyColor: string;
  accessory: 'pirate_hat' | 'cat_ears' | 'antenna' | 'moai_brow' | 'headband';
}

export interface PlayerState {
  id: string;
  name: string;
  color: string;
  alive: boolean;
  isCpu: boolean;
  stabsSurvived: number;
}

export interface HoleState {
  index: number;
  row: number;
  angle: number;
  y: number;
  isBomb: boolean;
  stabbedByPlayerId: string | null;
  stabbedOrder: number | null;
}

export interface GameConfig {
  mode: GameMode;
  holeCount: 12 | 16 | 24;
  bombCount: 1 | 2 | 3;
  swordId: SwordId;
  characterId: CharacterPresetId;
  customPhotoDataUrl: string | null;
  playerNames: string[];
  playerIsCpu: boolean[];
}

export type TurnBannerKind = 'safe' | 'feint' | 'boom' | 'eliminated';

export interface TurnBanner {
  id: number;
  kind: TurnBannerKind;
  title: string;
  accentColor: string;
}

export type GamePhase = 'setup' | 'aiming' | 'resolving' | 'exploded';

export interface GameState {
  config: GameConfig;
  phase: GamePhase;
  round: number;
  players: PlayerState[];
  currentPlayerIndex: number;
  safeCombo: number;
  holes: HoleState[];
  selectedHoleIndex: number | null;
  lastLoserId: string | null;
  winnerId: string | null;
  banner: TurnBanner | null;
  totalStabbedCount: number;
}

export type FaceExpression =
  | 'idle'
  | 'nervous'
  | 'begging'
  | 'relieved'
  | 'smug'
  | 'feint'
  | 'boom';
