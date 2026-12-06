import { CharacterPreset, CharacterPresetId, FaceExpression } from '../types/game';

export const CHARACTER_PRESETS: CharacterPreset[] = [
  {
    id: 'higeoji',
    name: '伝説のヒゲおじ',
    tagline: '妙に顔が濃い元祖っぽいオジサン',
    emoji: '🧔',
    skinColor: '#ffcf9e',
    accentColor: '#ff3b6b',
    bodyColor: '#2b2d42',
    accessory: 'pirate_hat',
  },
  {
    id: 'shachiku_cat',
    name: '真顔の社畜ネコ',
    tagline: '月曜の朝みたいな虚無顔キャット',
    emoji: '🐱',
    skinColor: '#f3f1eb',
    accentColor: '#ff9f1c',
    bodyColor: '#3a506b',
    accessory: 'cat_ears',
  },
  {
    id: 'alien_tako',
    name: '宇宙人タコ',
    tagline: 'テンション高めの地球侵略見習い',
    emoji: '👽',
    skinColor: '#72efdd',
    accentColor: '#ff007f',
    bodyColor: '#560bad',
    accessory: 'antenna',
  },
  {
    id: 'moai',
    name: 'モアイ先輩',
    tagline: '無言の圧力がすごい石像パイセン',
    emoji: '🗿',
    skinColor: '#a8b2bd',
    accentColor: '#f72585',
    bodyColor: '#495057',
    accessory: 'moai_brow',
  },
  {
    id: 'okome',
    name: 'おこめマン',
    tagline: '炊き立てホカホカの謎の白米ヒーロー',
    emoji: '🍙',
    skinColor: '#ffffff',
    accentColor: '#ef233c',
    bodyColor: '#1b1b1e',
    accessory: 'headband',
  },
];

export function getCharacterPreset(id: CharacterPresetId): CharacterPreset {
  return CHARACTER_PRESETS.find((p) => p.id === id) ?? CHARACTER_PRESETS[0];
}

/**
 * Draws a crisp 512x512 procedural surreal face canvas supporting 7 expressive states:
 * idle, nervous, begging, relieved (tease release!), smug (SAFE taunt!), feint, and boom!
 */
export function drawCharacterFaceCanvas(
  canvas: HTMLCanvasElement,
  presetId: CharacterPresetId,
  expression: FaceExpression,
  customImage: HTMLImageElement | null
): void {
  const size = 512;
  if (canvas.width !== size) canvas.width = size;
  if (canvas.height !== size) canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, size, size);

  if (presetId === 'custom' && customImage) {
    const iw = customImage.naturalWidth || customImage.width;
    const ih = customImage.naturalHeight || customImage.height;
    const side = Math.min(iw, ih);
    const sx = (iw - side) / 2;
    const sy = (ih - side) / 2;
    ctx.fillStyle = '#ffe5b4';
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    if (expression === 'boom') {
      ctx.translate(size / 2, size / 2);
      ctx.scale(1.14, 1.14);
      ctx.translate(-size / 2, -size / 2);
    } else if (expression === 'begging') {
      ctx.translate(size / 2, size / 2);
      ctx.scale(0.95, 1.04);
      ctx.translate(-size / 2, -size / 2);
    }
    ctx.drawImage(customImage, sx, sy, side, side, 0, 0, size, size);
    ctx.restore();

    drawExpressionOverlays(ctx, size, expression, true);
    return;
  }

  const preset = getCharacterPreset(presetId);

  // Base skin fill (flushes slightly pale-blue during begging/feint!)
  ctx.fillStyle = preset.skinColor;
  ctx.fillRect(0, 0, size, size);

  if (expression === 'begging' || expression === 'feint') {
    const dreadGrad = ctx.createLinearGradient(0, 0, 0, size * 0.55);
    dreadGrad.addColorStop(0, 'rgba(60, 120, 210, 0.36)');
    dreadGrad.addColorStop(1, 'rgba(60, 120, 210, 0)');
    ctx.fillStyle = dreadGrad;
    ctx.fillRect(0, 0, size, size);
  }

  // Subtle shading gradient
  const grad = ctx.createRadialGradient(size * 0.5, size * 0.42, 40, size * 0.5, size * 0.5, size * 0.55);
  grad.addColorStop(0, 'rgba(255,255,255,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0.16)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Cheek blush
  ctx.fillStyle =
    expression === 'smug' || expression === 'relieved'
      ? 'rgba(255, 85, 125, 0.42)'
      : preset.id === 'alien_tako'
        ? 'rgba(255, 0, 127, 0.25)'
        : 'rgba(255, 92, 122, 0.28)';
  ctx.beginPath();
  ctx.ellipse(size * 0.25, size * 0.57, 38, 23, 0, 0, Math.PI * 2);
  ctx.ellipse(size * 0.75, size * 0.57, 38, 23, 0, 0, Math.PI * 2);
  ctx.fill();

  // Character-specific details
  if (preset.id === 'shachiku_cat') {
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    for (const dir of [-1, 1]) {
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(size * 0.5 + dir * 95, size * 0.56 + i * 22);
        ctx.lineTo(size * 0.5 + dir * 185, size * 0.54 + i * 32);
        ctx.stroke();
      }
    }
  } else if (preset.id === 'moai') {
    ctx.fillStyle = 'rgba(40, 48, 56, 0.35)';
    ctx.fillRect(size * 0.16, size * 0.27, size * 0.68, 34);
    ctx.fillStyle = '#8b95a1';
    ctx.strokeStyle = '#495057';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(size * 0.45, size * 0.34);
    ctx.lineTo(size * 0.55, size * 0.34);
    ctx.lineTo(size * 0.59, size * 0.61);
    ctx.lineTo(size * 0.41, size * 0.61);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (preset.id === 'okome') {
    ctx.fillStyle = '#18221d';
    ctx.fillRect(0, size * 0.78, size, size * 0.22);
  }

  const leftEyeX = size * 0.35;
  const rightEyeX = size * 0.65;
  const eyeY = size * 0.43;

  // EYES
  if (expression === 'boom') {
    for (const ex of [leftEyeX, rightEyeX]) {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#140b24';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(ex, eyeY, 46, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#140b24';
      ctx.beginPath();
      ctx.arc(ex + (ex < size / 2 ? 7 : -7), eyeY, 11, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 15, eyeY - 15, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (expression === 'feint') {
    ctx.strokeStyle = '#140b24';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(leftEyeX - 30, eyeY - 22);
    ctx.lineTo(leftEyeX + 20, eyeY);
    ctx.lineTo(leftEyeX - 30, eyeY + 22);
    ctx.moveTo(rightEyeX + 30, eyeY - 22);
    ctx.lineTo(rightEyeX - 20, eyeY);
    ctx.lineTo(rightEyeX + 30, eyeY + 22);
    ctx.stroke();
  } else if (expression === 'begging') {
    // Huge watery pleading anime eyes looking down at the sword!
    for (const ex of [leftEyeX, rightEyeX]) {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#140b24';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, 34, 40, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Trembling tiny pupil looking down
      ctx.fillStyle = '#140b24';
      ctx.beginPath();
      ctx.arc(ex, eyeY + 12, 13, 0, Math.PI * 2);
      ctx.fill();

      // Shiny tears brimming!
      ctx.fillStyle = '#90e0ef';
      ctx.beginPath();
      ctx.ellipse(ex, eyeY + 30, 22, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 10, eyeY - 10, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    // Sad upturned pleading eyebrows
    ctx.strokeStyle = '#1f1629';
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(leftEyeX - 32, eyeY - 38);
    ctx.lineTo(leftEyeX + 26, eyeY - 58);
    ctx.moveTo(rightEyeX - 26, eyeY - 58);
    ctx.lineTo(rightEyeX + 32, eyeY - 38);
    ctx.stroke();
  } else if (expression === 'relieved') {
    // Closed relaxed U-U exhaling eyes!
    ctx.strokeStyle = '#140b24';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    for (const ex of [leftEyeX, rightEyeX]) {
      ctx.beginPath();
      ctx.arc(ex, eyeY - 4, 26, 0.12 * Math.PI, 0.88 * Math.PI);
      ctx.stroke();
    }
  } else if (expression === 'smug') {
    // Cheeky half-lidded smirk + wink!
    // Left eye: half-lidded smug stare
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#140b24';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.ellipse(leftEyeX, eyeY + 4, 28, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#140b24';
    ctx.beginPath();
    ctx.arc(leftEyeX + 6, eyeY + 6, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = preset.skinColor;
    ctx.fillRect(leftEyeX - 34, eyeY - 26, 68, 24);
    ctx.beginPath();
    ctx.moveTo(leftEyeX - 32, eyeY - 2);
    ctx.lineTo(leftEyeX + 32, eyeY - 2);
    ctx.stroke();

    // Right eye: cheeky wink!
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(rightEyeX, eyeY + 8, 26, 1.12 * Math.PI, 1.88 * Math.PI);
    ctx.stroke();

    // Cocky raised eyebrows
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(leftEyeX - 30, eyeY - 32);
    ctx.lineTo(leftEyeX + 28, eyeY - 44);
    ctx.moveTo(rightEyeX - 28, eyeY - 52);
    ctx.lineTo(rightEyeX + 32, eyeY - 36);
    ctx.stroke();
  } else {
    // idle or nervous
    for (const ex of [leftEyeX, rightEyeX]) {
      if (preset.id === 'alien_tako') {
        ctx.fillStyle = '#140b24';
        ctx.beginPath();
        ctx.ellipse(ex, eyeY, 34, 46, ex < size / 2 ? -0.2 : 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex - 10, eyeY - 14, 12, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#140b24';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.ellipse(ex, eyeY, 28, expression === 'nervous' ? 34 : 26, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        const shiftX = expression === 'nervous' ? 9 : 0;
        const shiftY = expression === 'nervous' ? 6 : 0;
        ctx.fillStyle = '#140b24';
        ctx.beginPath();
        ctx.arc(ex + shiftX, eyeY + shiftY, expression === 'nervous' ? 11 : 15, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex + shiftX - 5, eyeY + shiftY - 6, 5, 0, Math.PI * 2);
        ctx.fill();

        if (preset.id === 'shachiku_cat' && expression === 'idle') {
          ctx.fillStyle = preset.skinColor;
          ctx.fillRect(ex - 32, eyeY - 36, 64, 24);
          ctx.strokeStyle = '#140b24';
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.moveTo(ex - 30, eyeY - 12);
          ctx.lineTo(ex + 30, eyeY - 12);
          ctx.stroke();
        }
      }
    }

    ctx.strokeStyle = preset.id === 'moai' ? '#343a40' : '#1f1629';
    ctx.lineWidth = preset.id === 'higeoji' ? 18 : 11;
    ctx.lineCap = 'round';
    const browTilt = expression === 'nervous' ? -16 : preset.id === 'higeoji' ? 12 : 4;
    ctx.beginPath();
    ctx.moveTo(leftEyeX - 34, eyeY - 46 - browTilt * 0.5);
    ctx.lineTo(leftEyeX + 30, eyeY - 46 + browTilt * 0.5);
    ctx.moveTo(rightEyeX - 30, eyeY - 46 + browTilt * 0.5);
    ctx.lineTo(rightEyeX + 34, eyeY - 46 - browTilt * 0.5);
    ctx.stroke();
  }

  // Mustache for higeoji
  if (preset.id === 'higeoji') {
    ctx.fillStyle = '#1b1420';
    ctx.beginPath();
    ctx.moveTo(size * 0.5, size * 0.57);
    ctx.bezierCurveTo(size * 0.42, size * 0.51, size * 0.24, size * 0.56, size * 0.22, size * 0.67);
    ctx.bezierCurveTo(size * 0.31, size * 0.69, size * 0.44, size * 0.65, size * 0.5, size * 0.62);
    ctx.bezierCurveTo(size * 0.56, size * 0.65, size * 0.69, size * 0.69, size * 0.78, size * 0.67);
    ctx.bezierCurveTo(size * 0.76, size * 0.56, size * 0.58, size * 0.51, size * 0.5, size * 0.57);
    ctx.fill();
  }

  // MOUTH
  const mouthY = preset.id === 'higeoji' ? size * 0.73 : size * 0.69;
  ctx.strokeStyle = '#140b24';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';

  if (expression === 'boom') {
    ctx.fillStyle = '#b5173c';
    ctx.beginPath();
    ctx.ellipse(size * 0.5, mouthY, 56, 48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ff758f';
    ctx.beginPath();
    ctx.ellipse(size * 0.5, mouthY + 25, 32, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (expression === 'begging') {
    // Open trembling "NOOOO!" oval mouth
    ctx.fillStyle = '#c9184a';
    ctx.beginPath();
    ctx.ellipse(size * 0.5, mouthY + 4, 34, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (expression === 'relieved') {
    // Small exhaling "hooo..." O-mouth!
    ctx.fillStyle = '#ff758f';
    ctx.beginPath();
    ctx.ellipse(size * 0.5, mouthY + 4, 18, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (expression === 'smug') {
    // Cocky lopsided grin with gleaming white teeth!
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(size * 0.34, mouthY - 2);
    ctx.quadraticCurveTo(size * 0.54, mouthY + 34, size * 0.7, mouthY - 12);
    ctx.quadraticCurveTo(size * 0.52, mouthY + 4, size * 0.34, mouthY - 2);
    ctx.fill();
    ctx.stroke();
  } else if (expression === 'feint' || expression === 'nervous') {
    ctx.beginPath();
    ctx.moveTo(size * 0.37, mouthY);
    ctx.quadraticCurveTo(size * 0.43, mouthY - 14, size * 0.5, mouthY);
    ctx.quadraticCurveTo(size * 0.57, mouthY + 14, size * 0.63, mouthY);
    ctx.stroke();
  } else {
    if (preset.id === 'shachiku_cat') {
      ctx.beginPath();
      ctx.moveTo(size * 0.41, mouthY);
      ctx.quadraticCurveTo(size * 0.46, mouthY + 14, size * 0.5, mouthY);
      ctx.quadraticCurveTo(size * 0.54, mouthY + 14, size * 0.59, mouthY);
      ctx.stroke();
    } else if (preset.id === 'moai') {
      ctx.beginPath();
      ctx.moveTo(size * 0.38, mouthY);
      ctx.lineTo(size * 0.62, mouthY);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#e63946';
      ctx.beginPath();
      ctx.arc(size * 0.5, mouthY - 8, 30, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  drawExpressionOverlays(ctx, size, expression, false);
}

function drawExpressionOverlays(
  ctx: CanvasRenderingContext2D,
  size: number,
  expression: FaceExpression,
  isPhoto: boolean
): void {
  if (expression === 'nervous' || expression === 'feint' || expression === 'begging') {
    // Anime sweat drop!
    const sx = size * 0.8;
    const sy = size * 0.24;
    ctx.fillStyle = '#48cae4';
    ctx.strokeStyle = '#023e8a';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 34);
    ctx.quadraticCurveTo(sx + 28, sy + 8, sx, sy + 30);
    ctx.quadraticCurveTo(sx - 28, sy + 8, sx, sy - 34);
    ctx.fill();
    ctx.stroke();

    if (expression === 'begging' || expression === 'feint') {
      // Second panic sweat drop on left!
      const lx = size * 0.19;
      const ly = size * 0.3;
      ctx.beginPath();
      ctx.moveTo(lx, ly - 24);
      ctx.quadraticCurveTo(lx + 18, ly + 6, lx, ly + 22);
      ctx.quadraticCurveTo(lx - 18, ly + 6, lx, ly - 24);
      ctx.fill();
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(0, 119, 182, 0.45)';
    ctx.lineWidth = 6;
    for (let i = 0; i < 5; i++) {
      const lx = size * 0.25 + i * 24;
      ctx.beginPath();
      ctx.moveTo(lx, size * 0.08);
      ctx.lineTo(lx, size * 0.2);
      ctx.stroke();
    }
  }

  if (expression === 'smug') {
    // Gleaming golden sparkles around smug face (awesome on custom photos too!)
    const drawStar = (cx: number, cy: number, r: number) => {
      ctx.fillStyle = '#ffd166';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const rad = i % 2 === 0 ? r : r * 0.32;
        const px = cx + Math.cos(a) * rad;
        const py = cy + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };
    drawStar(size * 0.82, size * 0.22, 34);
    drawStar(size * 0.18, size * 0.72, 24);

    if (isPhoto) {
      // Cool comic pixel-deal-with-it shades bar across custom photo on SAFE smug!!
      ctx.fillStyle = '#111118';
      ctx.fillRect(size * 0.18, size * 0.35, size * 0.64, 52);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(size * 0.24, size * 0.37, 26, 14);
      ctx.fillRect(size * 0.56, size * 0.37, 26, 14);
    }
  }

  if (expression === 'relieved' && isPhoto) {
    // Little white puff cloud near mouth for exhale!
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.beginPath();
    ctx.arc(size * 0.76, size * 0.7, 24, 0, Math.PI * 2);
    ctx.arc(size * 0.83, size * 0.66, 18, 0, Math.PI * 2);
    ctx.fill();
  }

  if (expression === 'boom' && isPhoto) {
    ctx.strokeStyle = '#ffbe0b';
    ctx.lineWidth = 14;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(size / 2 + Math.cos(a) * 195, size / 2 + Math.sin(a) * 195);
      ctx.lineTo(size / 2 + Math.cos(a) * 255, size / 2 + Math.sin(a) * 255);
      ctx.stroke();
    }
  }
}
