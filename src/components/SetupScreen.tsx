import React, { useRef } from 'react';
import { Bot, Camera, Flame, Minus, Plus, Skull, Swords, User, Users } from 'lucide-react';
import { CharacterPresetId, GameConfig, GameMode, SwordId } from '../types/game';
import { SWORDS } from '../data/swords';
import { CHARACTER_PRESETS } from '../data/characters';
import { PLAYER_COLORS } from '../engine/gameLogic';
import { soundEngine } from '../audio/soundEngine';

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
    // If currently in solo vs CPU mode (P1 human, everyone else CPU), new slots default to CPU!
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
      // Switch back to all human!
      const names = config.playerNames.map((_, i) => `プレイヤー${i + 1}`);
      const cpus = config.playerNames.map(() => false);
      onChange({ ...config, playerNames: names, playerIsCpu: cpus });
    } else {
      // Instant 1P vs CPU setup!
      const count = config.playerNames.length;
      const names = config.playerNames.map((_, i) => (i === 0 ? 'あなた' : count === 2 ? 'CPU' : `CPU${i}`));
      const cpus = config.playerNames.map((_, i) => i !== 0);
      onChange({ ...config, playerNames: names, playerIsCpu: cpus });
    }
  };

  const togglePlayerCpu = (idx: number) => {
    soundEngine.playAimClick();
    const cpus = config.playerIsCpu.map((v, i) => (i === idx ? !v : v));
    // Ensure at least 1 human or allow toggle smoothly; auto-rename default placeholder names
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
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between text-white">
      {/* Top Floating Title over Transparent Live 3D Preview Window (~35% height!) */}
      <div className="px-4 pt-3 text-center shrink-0">
        <h1 className="text-2xl sm:text-4xl font-black tracking-tight bg-gradient-to-r from-amber-300 via-rose-400 to-cyan-300 bg-clip-text text-transparent drop-shadow-[0_4px_16px_rgba(0,0,0,0.8)] whitespace-nowrap">
          ドパガキキイッパツ
        </h1>
      </div>

      {/* Bottom Frosted Glass Sheet (leaves top ~36% open & interactive for the live 3D barrel/char/sword!) */}
      <div className="pointer-events-auto relative flex flex-col max-h-[64vh] w-full max-w-lg mx-auto rounded-t-3xl bg-[#150a2a]/82 border-t border-x border-white/15 backdrop-blur-xl shadow-[0_-12px_40px_rgba(0,0,0,0.55)] overflow-hidden">
        {/* Scrollable Compact Controls */}
        <div className="flex-1 overflow-y-auto touch-pan-y px-4 pt-4 pb-24 space-y-3">
          {/* 1. Players (Supports Solo vs CPU & Mixed Human/CPU!) */}
          <section className="rounded-2xl bg-white/[0.06] border border-white/10 p-3">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-1.5 font-black text-xs tracking-wider text-white/80">
                <Users className="w-4 h-4 text-cyan-400" />
                <span>プレイヤー ({config.playerNames.length})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleSoloCpuPreset}
                  className={`h-7 px-2.5 rounded-lg text-[11px] font-black border flex items-center gap-1 active:scale-95 transition ${
                    isSoloCpuActive
                      ? 'bg-cyan-500/30 border-cyan-400 text-cyan-200 shadow-[0_0_12px_rgba(0,245,212,0.35)]'
                      : 'bg-white/10 border-white/15 text-white/75'
                  }`}
                >
                  <Bot className="w-3.5 h-3.5" />
                  <span>1人vsCPU</span>
                </button>
                <button
                  type="button"
                  onClick={() => updatePlayerCount(-1)}
                  disabled={config.playerNames.length <= 2}
                  className="w-7 h-7 rounded-lg bg-white/10 active:scale-90 disabled:opacity-30 flex items-center justify-center transition"
                  aria-label="減らす"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => updatePlayerCount(1)}
                  disabled={config.playerNames.length >= 8}
                  className="w-7 h-7 rounded-lg bg-cyan-500/30 border border-cyan-400/40 active:scale-90 disabled:opacity-30 flex items-center justify-center transition"
                  aria-label="増やす"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {config.playerNames.map((name, idx) => {
                const isCpu = Boolean(config.playerIsCpu[idx]);
                return (
                  <div
                    key={idx}
                    className={`flex items-center gap-1.5 rounded-xl bg-black/35 border px-2 py-1.5 focus-within:border-cyan-400/70 ${
                      isCpu ? 'border-cyan-500/40' : 'border-white/10'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => togglePlayerCpu(idx)}
                      className={`w-6 h-6 rounded-lg shrink-0 flex items-center justify-center transition active:scale-90 ${
                        isCpu
                          ? 'bg-cyan-500/30 text-cyan-300 border border-cyan-400/50'
                          : 'bg-white/10 text-white/80'
                      }`}
                      title={isCpu ? 'CPU' : '人間'}
                      aria-label={isCpu ? 'CPU切替' : '人間切替'}
                    >
                      {isCpu ? <Bot className="w-3.5 h-3.5" /> : <User className="w-3.5 h-3.5" />}
                    </button>
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: PLAYER_COLORS[idx % PLAYER_COLORS.length] }}
                    />
                    <input
                      type="text"
                      value={name}
                      maxLength={10}
                      onChange={(e) => updatePlayerName(idx, e.target.value)}
                      placeholder={isCpu ? `CPU${idx}` : `P${idx + 1}`}
                      className="w-full min-w-0 bg-transparent text-xs font-bold text-white outline-none placeholder:text-white/30 select-text"
                    />
                  </div>
                );
              })}
            </div>
          </section>

          {/* 2. Sword Selector */}
          <section className="rounded-2xl bg-white/[0.06] border border-white/10 p-3">
            <div className="flex items-center gap-1.5 font-black text-xs tracking-wider text-white/80 mb-2">
              <Swords className="w-4 h-4 text-amber-400" />
              <span>剣</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {SWORDS.map((sword) => {
                const selected = config.swordId === sword.id;
                return (
                  <button
                    key={sword.id}
                    type="button"
                    onClick={() => setSword(sword.id)}
                    className={`flex flex-col items-center justify-center rounded-xl py-2 px-1.5 border transition active:scale-95 ${
                      selected
                        ? 'bg-amber-500/25 border-amber-400 shadow-[0_0_14px_rgba(255,190,11,0.35)]'
                        : 'bg-black/30 border-white/10'
                    }`}
                  >
                    <span className="text-xl leading-none mb-1">{sword.emoji}</span>
                    <span className="text-[11px] font-black text-center leading-tight truncate w-full">
                      {sword.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Character + Photo */}
          <section className="rounded-2xl bg-white/[0.06] border border-white/10 p-3">
            <div className="flex items-center gap-1.5 font-black text-xs tracking-wider text-white/80 mb-2">
              <Flame className="w-4 h-4 text-rose-400" />
              <span>キャラ</span>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {CHARACTER_PRESETS.map((char) => {
                const selected = config.characterId === char.id;
                return (
                  <button
                    key={char.id}
                    type="button"
                    onClick={() => setCharacter(char.id)}
                    className={`flex flex-col items-center justify-center rounded-xl py-2 px-1.5 border transition active:scale-95 ${
                      selected
                        ? 'bg-rose-500/25 border-rose-400 shadow-[0_0_14px_rgba(255,59,107,0.35)]'
                        : 'bg-black/30 border-white/10'
                    }`}
                  >
                    <span className="text-xl leading-none mb-1">{char.emoji}</span>
                    <span className="text-[11px] font-black text-center leading-tight truncate w-full">
                      {char.name}
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={`flex flex-col items-center justify-center rounded-xl py-1.5 px-1.5 border border-dashed transition active:scale-95 ${
                  config.characterId === 'custom' && config.customPhotoDataUrl
                    ? 'bg-amber-500/25 border-amber-400 shadow-[0_0_14px_rgba(255,190,11,0.35)]'
                    : 'bg-black/30 border-cyan-400/50'
                }`}
              >
                {config.customPhotoDataUrl ? (
                  <img
                    src={config.customPhotoDataUrl}
                    alt="写真"
                    className="w-6 h-6 rounded-full object-cover border-2 border-amber-300 mb-1"
                  />
                ) : (
                  <Camera className="w-5 h-5 text-cyan-300 mb-1" />
                )}
                <span className="text-[11px] font-black text-cyan-200 leading-tight">写真</span>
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
          <section className="rounded-2xl bg-white/[0.06] border border-white/10 p-3 space-y-2">
            <div className="flex items-center gap-1.5 font-black text-xs tracking-wider text-white/80">
              <Skull className="w-4 h-4 text-fuchsia-400" />
              <span>ルール</span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setMode('oneshot')}
                className={`rounded-xl py-2 px-2 text-xs font-black border transition ${
                  config.mode === 'oneshot'
                    ? 'bg-rose-500/25 border-rose-400 text-white'
                    : 'bg-black/30 border-white/10 text-white/55'
                }`}
              >
                💥 1発アウト
              </button>
              <button
                type="button"
                onClick={() => setMode('survival')}
                className={`rounded-xl py-2 px-2 text-xs font-black border transition ${
                  config.mode === 'survival'
                    ? 'bg-fuchsia-500/25 border-fuchsia-400 text-white'
                    : 'bg-black/30 border-white/10 text-white/55'
                }`}
              >
                👑 サバイバル
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <div className="text-[10px] font-bold text-white/50">穴</div>
                <div className="grid grid-cols-3 gap-1">
                  {([12, 16, 24] as const).map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setHoleCount(cnt)}
                      className={`rounded-lg py-1.5 text-xs font-black border transition ${
                        config.holeCount === cnt
                          ? 'bg-cyan-500/25 border-cyan-400 text-white'
                          : 'bg-black/30 border-white/10 text-white/55'
                      }`}
                    >
                      {cnt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-[10px] font-bold text-white/50">💣 爆弾</div>
                <div className="grid grid-cols-3 gap-1">
                  {([1, 2, 3] as const).map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setBombCount(b)}
                      className={`rounded-lg py-1.5 text-xs font-black border transition ${
                        config.bombCount === b
                          ? 'bg-amber-500/25 border-amber-400 text-white'
                          : 'bg-black/30 border-white/10 text-white/55'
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

        {/* Sticky Bottom Start CTA inside Sheet */}
        <div className="absolute bottom-0 inset-x-0 p-3.5 bg-gradient-to-t from-[#120824] via-[#120824]/95 to-transparent">
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playStartConfirm();
              onStart();
            }}
            className="w-full py-3.5 rounded-2xl font-black text-lg tracking-widest bg-gradient-to-r from-rose-500 via-amber-500 to-fuchsia-500 text-white shadow-[0_0_26px_rgba(255,59,107,0.55)] active:scale-[0.97] transition"
          >
            🔥 START
          </button>
        </div>
      </div>
    </div>
  );
};
