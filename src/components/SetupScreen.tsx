import React, { useRef } from 'react';
import { Bot, Camera, Minus, Plus, User } from 'lucide-react';
import { CharacterPresetId, GameConfig, GameMode, SwordId } from '../types/game';
import { SWORDS } from '../data/swords';
import { CHARACTER_PRESETS } from '../data/characters';
import { PLAYER_COLORS } from '../engine/gameLogic';
import { soundEngine } from '../audio/soundEngine';
import {
  BombIcon,
  BoomStarIcon,
  CharacterIcon,
  CrownBadgeIcon,
  HoleRingIcon,
  SwordIcon,
} from './GameIcons';

interface SetupScreenProps {
  config: GameConfig;
  onChange: (next: GameConfig) => void;
  onStart: () => void;
}

function resizePhotoToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image'));
      img.onload = () => {
        const size = 512;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export const SetupScreen: React.FC<SetupScreenProps> = ({ config, onChange, onStart }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const updatePlayerCount = (delta: number) => {
    const nextCount = Math.max(2, Math.min(8, config.playerNames.length + delta));
    if (nextCount === config.playerNames.length) return;
    soundEngine.playAimClick();
    const names = [...config.playerNames];
    const cpus = [...config.playerIsCpu];
    const isSoloVsCpu = !cpus[0] && cpus.slice(1).every(Boolean);
    while (names.length < nextCount) {
      const idx = names.length;
      names.push(isSoloVsCpu ? `CPU${idx}` : `P${idx + 1}`);
      cpus.push(isSoloVsCpu);
    }
    while (names.length > nextCount) {
      names.pop();
      cpus.pop();
    }
    onChange({ ...config, playerNames: names, playerIsCpu: cpus });
  };

  const toggleSoloCpuPreset = () => {
    soundEngine.playAimClick();
    const isAlreadySolo = !config.playerIsCpu[0] && config.playerIsCpu.slice(1).every(Boolean);
    if (isAlreadySolo) {
      const names = config.playerNames.map((_, i) => `プレイヤー${i + 1}`);
      const cpus = config.playerNames.map(() => false);
      onChange({ ...config, playerNames: names, playerIsCpu: cpus });
    } else {
      const count = config.playerNames.length;
      const names = config.playerNames.map((_, i) => (i === 0 ? 'あなた' : count === 2 ? 'CPU' : `CPU${i}`));
      const cpus = config.playerNames.map((_, i) => i !== 0);
      onChange({ ...config, playerNames: names, playerIsCpu: cpus });
    }
  };

  const togglePlayerCpu = (idx: number) => {
    soundEngine.playAimClick();
    const cpus = config.playerIsCpu.map((v, i) => (i === idx ? !v : v));
    const names = config.playerNames.map((n, i) => {
      if (i !== idx) return n;
      const becomingCpu = cpus[i];
      if (becomingCpu && (/^(プレイヤー|P)\d+$/.test(n) || n === 'あなた')) {
        return `CPU${i === 0 ? 1 : i}`;
      }
      if (!becomingCpu && /^CPU\d*$/.test(n)) {
        return i === 0 ? 'あなた' : `P${i + 1}`;
      }
      return n;
    });
    onChange({ ...config, playerNames: names, playerIsCpu: cpus });
  };

  const updatePlayerName = (idx: number, val: string) => {
    const names = config.playerNames.map((n, i) => (i === idx ? val : n));
    onChange({ ...config, playerNames: names });
  };

  const isSoloCpuActive = !config.playerIsCpu[0] && config.playerIsCpu.slice(1).every(Boolean);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizePhotoToDataUrl(file);
      soundEngine.playStartConfirm();
      onChange({
        ...config,
        characterId: 'custom',
        customPhotoDataUrl: dataUrl,
      });
    } catch {
      // Ignore invalid file
    }
    e.target.value = '';
  };

  const setMode = (mode: GameMode) => {
    soundEngine.playAimClick();
    onChange({ ...config, mode });
  };

  const setHoleCount = (holeCount: 12 | 16 | 24) => {
    soundEngine.playAimClick();
    onChange({ ...config, holeCount });
  };

  const setBombCount = (bombCount: 1 | 2 | 3) => {
    soundEngine.playAimClick();
    onChange({ ...config, bombCount });
  };

  const setSword = (swordId: SwordId) => {
    soundEngine.playAimClick();
    onChange({ ...config, swordId });
  };

  const setCharacter = (characterId: CharacterPresetId) => {
    soundEngine.playAimClick();
    onChange({ ...config, characterId });
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between text-[#18121E]">
      {/* Comic Tilted Logo over Live 3D Barrel Stage */}
      <div
        className="px-3 text-center shrink-0"
        style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
      >
        <h1 className="inline-block -rotate-2 toy-logo-text text-[26px] sm:text-4xl tracking-tight whitespace-nowrap leading-none">
          ドパガキキイッパツ
        </h1>
      </div>

      {/* Unified Opaque Toy-Pop Board Drawer (Zero AI Glassmorphism!) */}
      <div className="pointer-events-auto relative flex flex-col max-h-[63vh] w-full max-w-lg mx-auto rounded-t-[28px] toy-sheet border-b-0 overflow-hidden">
        {/* Scrollable Toy Controls */}
        <div className="flex-1 overflow-y-auto touch-pan-y px-4 pt-4 pb-24 space-y-5">
          {/* 1. Players */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 -rotate-1 rounded-lg bg-[#18121E] text-[#FFD233] font-display text-xs tracking-wide">
                <span>プレイヤー</span>
                <span className="text-white">{config.playerNames.length}人</span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleSoloCpuPreset}
                  className={`toy-btn h-8 px-2.5 rounded-xl text-xs font-black flex items-center gap-1 ${
                    isSoloCpuActive
                      ? 'bg-[#00C8B4] text-[#18121E]'
                      : 'bg-white text-[#18121E]'
                  }`}
                >
                  <Bot className="w-3.5 h-3.5 stroke-[2.6]" />
                  <span>1人vsCPU</span>
                </button>
                <button
                  type="button"
                  onClick={() => updatePlayerCount(-1)}
                  disabled={config.playerNames.length <= 2}
                  className="toy-btn w-8 h-8 rounded-xl bg-white disabled:opacity-40 flex items-center justify-center"
                  aria-label="減らす"
                >
                  <Minus className="w-4 h-4 stroke-[3]" />
                </button>
                <button
                  type="button"
                  onClick={() => updatePlayerCount(1)}
                  disabled={config.playerNames.length >= 8}
                  className="toy-btn w-8 h-8 rounded-xl bg-[#FFD233] disabled:opacity-40 flex items-center justify-center"
                  aria-label="増やす"
                >
                  <Plus className="w-4 h-4 stroke-[3]" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {config.playerNames.map((name, idx) => {
                const isCpu = Boolean(config.playerIsCpu[idx]);
                return (
                  <div
                    key={idx}
                    className={`flex items-center gap-1.5 rounded-xl px-2 py-1.5 border-[2.5px] border-[#18121E] shadow-[0_3px_0_#18121E] ${
                      isCpu ? 'bg-[#D8FAF5]' : 'bg-white'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => togglePlayerCpu(idx)}
                      className={`w-6 h-6 rounded-lg border-2 border-[#18121E] shrink-0 flex items-center justify-center active:translate-y-0.5 transition ${
                        isCpu ? 'bg-[#00C8B4] text-[#18121E]' : 'bg-[#FFD233] text-[#18121E]'
                      }`}
                      title={isCpu ? 'CPU' : '人間'}
                      aria-label={isCpu ? 'CPU切替' : '人間切替'}
                    >
                      {isCpu ? <Bot className="w-3.5 h-3.5 stroke-[2.5]" /> : <User className="w-3.5 h-3.5 stroke-[2.5]" />}
                    </button>
                    <span
                      className="w-2.5 h-2.5 rounded-full border-[1.5px] border-[#18121E] shrink-0"
                      style={{ backgroundColor: PLAYER_COLORS[idx % PLAYER_COLORS.length] }}
                    />
                    <input
                      type="text"
                      value={name}
                      maxLength={10}
                      onChange={(e) => updatePlayerName(idx, e.target.value)}
                      placeholder={isCpu ? `CPU${idx}` : `P${idx + 1}`}
                      className="w-full min-w-0 bg-transparent text-xs font-black text-[#18121E] outline-none placeholder:text-[#18121E]/35 select-text"
                    />
                  </div>
                );
              })}
            </div>
          </section>

          {/* 2. Sword Selector (Custom Comic SVG Icons!) */}
          <section className="space-y-2.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 -rotate-1 rounded-lg bg-[#FF3355] text-white border-2 border-[#18121E] font-display text-xs tracking-wide">
              <span>剣をえらぶ</span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {SWORDS.map((sword) => {
                const selected = config.swordId === sword.id;
                return (
                  <button
                    key={sword.id}
                    type="button"
                    onClick={() => setSword(sword.id)}
                    className={`toy-btn flex flex-col items-center justify-center rounded-2xl py-2 px-1 ${
                      selected
                        ? 'bg-[#FFD233] -translate-y-0.5'
                        : 'bg-white'
                    }`}
                  >
                    <SwordIcon id={sword.id} className="w-9 h-9 mb-0.5" />
                    <span className="text-[11px] font-black text-[#18121E] text-center leading-tight truncate w-full px-1">
                      {sword.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Character Selector + Photo */}
          <section className="space-y-2.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rotate-1 rounded-lg bg-[#2D8CFF] text-white border-2 border-[#18121E] font-display text-xs tracking-wide">
              <span>中身のキャラ</span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {CHARACTER_PRESETS.map((char) => {
                const selected = config.characterId === char.id;
                return (
                  <button
                    key={char.id}
                    type="button"
                    onClick={() => setCharacter(char.id)}
                    className={`toy-btn flex flex-col items-center justify-center rounded-2xl py-2 px-1 ${
                      selected ? 'bg-[#FFD233]' : 'bg-white'
                    }`}
                  >
                    <CharacterIcon id={char.id} className="w-9 h-9 mb-0.5" />
                    <span className="text-[11px] font-black text-[#18121E] text-center leading-tight truncate w-full px-1">
                      {char.name}
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={`toy-btn flex flex-col items-center justify-center rounded-2xl py-2 px-1 ${
                  config.characterId === 'custom' && config.customPhotoDataUrl
                    ? 'bg-[#FFD233]'
                    : 'bg-[#D8FAF5]'
                }`}
              >
                {config.customPhotoDataUrl ? (
                  <img
                    src={config.customPhotoDataUrl}
                    alt="写真"
                    className="w-8 h-8 rounded-full object-cover border-[2.5px] border-[#18121E] mb-1"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-[#00C8B4] border-[2.5px] border-[#18121E] flex items-center justify-center mb-1">
                    <Camera className="w-4 h-4 text-[#18121E] stroke-[2.6]" />
                  </div>
                )}
                <span className="text-[11px] font-black text-[#18121E] leading-tight">写真</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="hidden"
              />
            </div>
          </section>

          {/* 4. Rules */}
          <section className="space-y-2.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 -rotate-1 rounded-lg bg-[#18121E] text-white font-display text-xs tracking-wide">
              <span>ルール</span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMode('oneshot')}
                className={`toy-btn rounded-xl py-2 px-2 text-xs font-black flex items-center justify-center gap-1.5 ${
                  config.mode === 'oneshot' ? 'bg-[#FF3355] text-white' : 'bg-white text-[#18121E]'
                }`}
              >
                <BoomStarIcon className="w-5 h-5 shrink-0" />
                <span>1発アウト</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('survival')}
                className={`toy-btn rounded-xl py-2 px-2 text-xs font-black flex items-center justify-center gap-1.5 ${
                  config.mode === 'survival' ? 'bg-[#FFD233] text-[#18121E]' : 'bg-white text-[#18121E]'
                }`}
              >
                <CrownBadgeIcon className="w-5 h-5 shrink-0" />
                <span>サバイバル</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <div className="flex items-center gap-1 text-[11px] font-black text-[#18121E]/75">
                  <HoleRingIcon className="w-4 h-4" />
                  <span>穴の数</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {([12, 16, 24] as const).map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setHoleCount(cnt)}
                      className={`toy-btn rounded-xl py-1.5 text-xs font-black ${
                        config.holeCount === cnt ? 'bg-[#00C8B4] text-[#18121E]' : 'bg-white text-[#18121E]'
                      }`}
                    >
                      {cnt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-1 text-[11px] font-black text-[#18121E]/75">
                  <BombIcon className="w-4 h-4" />
                  <span>爆弾</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {([1, 2, 3] as const).map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setBombCount(b)}
                      className={`toy-btn rounded-xl py-1.5 text-xs font-black ${
                        config.bombCount === b ? 'bg-[#FF3355] text-white' : 'bg-white text-[#18121E]'
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Physical Arcade Red START Button */}
        <div
          className="absolute bottom-0 inset-x-0 px-4 pt-3 bg-gradient-to-t from-[#FFF8E7] via-[#FFF8E7] to-[#FFF8E7]/0"
          style={{ paddingBottom: 'max(0.85rem, env(safe-area-inset-bottom))' }}
        >
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playStartConfirm();
              onStart();
            }}
            className="toy-btn-lg w-full py-3.5 rounded-2xl bg-[#FF3355] text-white font-display text-xl tracking-wider flex items-center justify-center gap-2"
          >
            <BoomStarIcon className="w-6 h-6" />
            <span>ゲームスタート</span>
          </button>
        </div>
      </div>
    </div>
  );
};
