/* Procedural High-Craft Organic Textures & Tools for Rug Wash v2
   Automatically uses RugWashAssets images when present in the project resources, with rich procedural fallbacks. */
import Assets from './assets';
import { HOME_SWEEP } from './viewport';

export default (function () {

  const RUG_PALETTES = {
    persian: {
      base: '#c94c36',       // rich vibrant coral terracotta (pops against deep swamp mud!)
      baseDark: '#a03524',
      borderBg: '#f4ead6',
      borderDark: '#3f627e',
      sage: '#638869',
      gold: '#dfa94b',
      ivory: '#faf2e2',
      fringe: '#f1e6d2',
      mudTint: 'rgba(102, 87, 78, 0.78)'
    },
    moss: {
      base: '#4b7396',       // bright Williamsburg French blue (pops against forest green moss!)
      baseDark: '#365875',
      borderBg: '#f6efe0',
      borderDark: '#4f6d50',
      sage: '#72946f',
      gold: '#d9a64c',
      ivory: '#fbf5e8',
      fringe: '#f2e9d8',
      mudTint: 'rgba(77, 93, 44, 0.78)'
    },
    wine: {
      base: '#ebe0cb',       // luminous ivory cream manor rug (pops against charcoal soot & red wine!)
      baseDark: '#d8c8ad',
      borderBg: '#faf4e8',
      borderDark: '#8c4852',
      sage: '#6c876f',
      gold: '#cfa047',
      ivory: '#fffdf7',
      fringe: '#f4ecdc',
      mudTint: 'rgba(120, 48, 86, 0.78)'
    }
  };

  function getAsset(key) {
    return Assets.get(key);
  }

  function makeRng(seed) {
    let s = (seed >>> 0) || 4099;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hash2(x, y, seed) {
    let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
    n = (n ^ (n >>> 13)) >>> 0;
    n = Math.imul(n, 1274126177) >>> 0;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  function valueNoise(x, y, seed) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const a = hash2(xi, yi, seed);
    const b = hash2(xi + 1, yi, seed);
    const c = hash2(xi, yi + 1, seed);
    const d = hash2(xi + 1, yi + 1, seed);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }

  function fbm(x, y, seed, octaves) {
    let total = 0;
    let amp = 0.5;
    let freq = 1;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      total += valueNoise(x * freq, y * freq, seed + i * 71) * amp;
      norm += amp;
      amp *= 0.5;
      freq *= 2.02;
    }
    return total / norm;
  }

  function createCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function roundRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function drawOrganicBlob(ctx, cx, cy, radius, points, seed) {
    const rng = makeRng(seed);
    const pts = [];
    for (let i = 0; i < points; i++) {
      const a = (Math.PI * 2 * i) / points;
      const r = radius * (0.76 + rng() * 0.38);
      pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
    }
    ctx.beginPath();
    const last = pts[pts.length - 1];
    const first = pts[0];
    ctx.moveTo((last.x + first.x) * 0.5, (last.y + first.y) * 0.5);
    for (let i = 0; i < pts.length; i++) {
      const curr = pts[i];
      const next = pts[(i + 1) % pts.length];
      ctx.quadraticCurveTo(curr.x, curr.y, (curr.x + next.x) * 0.5, (curr.y + next.y) * 0.5);
    }
    ctx.closePath();
  }

  function drawBlossom(ctx, x, y, r, petalColor, centerColor, petals) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = petalColor;
    for (let i = 0; i < petals; i++) {
      ctx.save();
      ctx.rotate((Math.PI * 2 * i) / petals);
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.58, r * 0.28, r * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
    ctx.fillStyle = centerColor;
    ctx.fill();
    ctx.restore();
  }

  function drawLeafPair(ctx, x, y, angle, size, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    for (let side = -1; side <= 1; side += 2) {
      ctx.save();
      ctx.scale(1, side);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(size * 0.55, size * 0.48, size, 0);
      ctx.quadraticCurveTo(size * 0.45, -size * 0.35, 0, 0);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // Front Clean Rug (uses external .webp asset if dropped into ./assets/, else seamless procedural heirloom rug)
  function createRugCanvas(presetId, size, level, restored = false) {
    const S = size || 1024;
    const canvas = createCanvas(S, S);
    const ctx = canvas.getContext('2d');

    const sheet = getAsset('oddRugs');
    if (sheet && level >= 1) {
      const w = (sheet.naturalWidth || sheet.width) / 4, h = (sheet.naturalHeight || sheet.height) / 3;
      const n = (level - 1) % 12;
      const cycle = Math.floor((level - 1) / 12);
      if (restored || cycle) ctx.filter = 'hue-rotate(' + (cycle * 83) + 'deg) saturate(' +
        ((cycle ? 115 : 100) + (restored ? 16 : 0)) + '%) brightness(' + (restored ? 106 : 100) + '%)';
      ctx.drawImage(sheet, (n%4)*w+5, Math.floor(n/4)*h+5, w-10,h-10,0,0,S,S);
      if (restored) {
        ctx.filter = 'none';
        // Short curved highlights follow the nap of freshly lifted wool.
        const rng = makeRng(601 + level);
        ctx.lineCap = 'round';
        ctx.lineWidth = S / 650;
        ctx.strokeStyle = '#fff7e739';
        for (let band=0;band<48;band++) {
          ctx.beginPath();
          for (let i=0;i<160;i++) {
            const x = rng()*S, y = (band+rng())*S/48;
            const lean = Math.sin(x*.017 + y*.008) * S/260;
            ctx.moveTo(x,y);
            ctx.quadraticCurveTo(x+lean,y-S/270,x+lean+S/500,y-S/210);
          }
          ctx.stroke();
        }
      }
      return canvas;
    }
    const imgAsset = getAsset('rug_' + presetId + '_front_clean');
    if (imgAsset) {
      ctx.save();
      ctx.filter = 'saturate(125%) brightness(109%)';
      ctx.drawImage(imgAsset, 0, 0, S, S);
      ctx.restore();
      return canvas;
    }

    const pal = RUG_PALETTES[presetId] || RUG_PALETTES.persian;
    const rng = makeRng(presetId === 'persian' ? 8811 : presetId === 'moss' ? 3347 : 5519);

    const grad = ctx.createRadialGradient(S * 0.5, S * 0.48, S * 0.05, S * 0.5, S * 0.5, S * 0.72);
    grad.addColorStop(0, pal.base);
    grad.addColorStop(1, pal.baseDark);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, S, S);

    const outerPad = S * 0.032;
    const band1 = S * 0.088;
    const innerField = outerPad + band1;

    ctx.strokeStyle = pal.borderDark;
    ctx.lineWidth = S * 0.022;
    ctx.strokeRect(outerPad * 0.65, outerPad * 0.65, S - outerPad * 1.3, S - outerPad * 1.3);

    ctx.fillStyle = pal.borderBg;
    ctx.fillRect(outerPad, outerPad, S - outerPad * 2, band1);
    ctx.fillRect(outerPad, S - outerPad - band1, S - outerPad * 2, band1);
    ctx.fillRect(outerPad, outerPad, band1, S - outerPad * 2);
    ctx.fillRect(S - outerPad - band1, outerPad, band1, S - outerPad * 2);

    ctx.strokeStyle = pal.borderDark;
    ctx.lineWidth = S * 0.008;
    ctx.strokeRect(outerPad, outerPad, S - outerPad * 2, S - outerPad * 2);
    ctx.strokeRect(innerField, innerField, S - innerField * 2, S - innerField * 2);

    ctx.strokeStyle = pal.gold;
    ctx.lineWidth = S * 0.004;
    ctx.strokeRect(innerField + S * 0.012, innerField + S * 0.012, S - (innerField + S * 0.012) * 2, S - (innerField + S * 0.012) * 2);

    const bMid = outerPad + band1 * 0.5;
    const span = S - bMid * 2;
    ctx.strokeStyle = pal.sage;
    ctx.lineWidth = S * 0.005;

    for (let side = 0; side < 4; side++) {
      ctx.save();
      ctx.translate(S / 2, S / 2);
      ctx.rotate((Math.PI / 2) * side);
      ctx.translate(-S / 2, -S / 2);

      ctx.beginPath();
      for (let i = 0; i <= 48; i++) {
        const t = i / 48;
        const x = bMid + t * span;
        const y = bMid + Math.sin(t * Math.PI * 6) * (band1 * 0.17);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        const x = bMid + t * span;
        const y = bMid + Math.sin(t * Math.PI * 6) * (band1 * 0.17);
        if (i % 2 === 0) {
          drawBlossom(ctx, x, y, band1 * 0.28, i % 4 === 0 ? pal.baseDark : pal.borderDark, pal.gold, 6);
        } else {
          drawLeafPair(ctx, x, y, 0.3, band1 * 0.28, pal.sage);
        }
      }
      ctx.restore();
    }

    const fieldStart = innerField + S * 0.016;
    const fieldSize = S - fieldStart * 2;
    const cornerR = fieldSize * 0.22;

    for (let cx = 0; cx < 2; cx++) {
      for (let cy = 0; cy < 2; cy++) {
        const x = cx === 0 ? fieldStart : S - fieldStart;
        const y = cy === 0 ? fieldStart : S - fieldStart;
        ctx.save();
        ctx.beginPath();
        ctx.rect(fieldStart, fieldStart, fieldSize, fieldSize);
        ctx.clip();
        ctx.beginPath();
        ctx.arc(x, y, cornerR, 0, Math.PI * 2);
        ctx.fillStyle = pal.borderDark;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x, y, cornerR * 0.78, 0, Math.PI * 2);
        ctx.fillStyle = pal.ivory;
        ctx.globalAlpha = 0.24;
        ctx.fill();
        ctx.globalAlpha = 1;
        const bx = cx === 0 ? fieldStart + cornerR * 0.42 : S - fieldStart - cornerR * 0.42;
        const by = cy === 0 ? fieldStart + cornerR * 0.42 : S - fieldStart - cornerR * 0.42;
        drawBlossom(ctx, bx, by, cornerR * 0.26, pal.gold, pal.ivory, 8);
        ctx.restore();
      }
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(fieldStart, fieldStart, fieldSize, fieldSize);
    ctx.clip();

    [0.33, 0.42].forEach(function (ring, ri) {
      const rad = fieldSize * ring;
      const count = ri === 0 ? 12 : 16;
      for (let k = 0; k < count; k++) {
        const ang = (Math.PI * 2 * k) / count + ri * 0.2;
        const fx = S * 0.5 + Math.cos(ang) * rad;
        const fy = S * 0.5 + Math.sin(ang) * rad;
        drawLeafPair(ctx, fx, fy, ang + Math.PI * 0.5, S * 0.032, pal.sage);
        drawBlossom(ctx, fx, fy, S * 0.022, k % 2 === 0 ? pal.ivory : pal.gold, pal.borderDark, 6);
      }
    });

    ctx.save();
    ctx.translate(S * 0.5, S * 0.5);
    const medR = fieldSize * 0.26;
    ctx.beginPath();
    for (let i = 0; i <= 128; i++) {
      const a = (Math.PI * 2 * i) / 128;
      const r = medR * (0.92 + 0.08 * Math.cos(a * 16));
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = pal.borderDark;
    ctx.fill();
    ctx.lineWidth = S * 0.007;
    ctx.strokeStyle = pal.gold;
    ctx.stroke();

    ctx.beginPath();
    for (let i = 0; i <= 128; i++) {
      const a = (Math.PI * 2 * i) / 128;
      const r = medR * 0.68 * (0.9 + 0.1 * Math.cos(a * 8));
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = pal.ivory;
    ctx.fill();

    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * 2 * i) / 8;
      drawLeafPair(ctx, Math.cos(a) * medR * 0.44, Math.sin(a) * medR * 0.44, a, medR * 0.2, pal.sage);
      drawBlossom(ctx, Math.cos(a + 0.39) * medR * 0.46, Math.sin(a + 0.39) * medR * 0.46, medR * 0.11, pal.baseDark, pal.gold, 5);
    }
    drawBlossom(ctx, 0, 0, medR * 0.28, pal.baseDark, pal.gold, 8);
    drawBlossom(ctx, 0, 0, medR * 0.12, pal.borderDark, pal.ivory, 6);
    ctx.restore();
    ctx.restore();

    // Woven wool warp/weft grain
    const grain = createCanvas(S, S);
    const gctx = grain.getContext('2d');
    const img = gctx.createImageData(S, S);
    const data = img.data;
    for (let y = 0; y < S; y++) {
      const weft = Math.sin(y * 1.45) * 9;
      for (let x = 0; x < S; x++) {
        const warp = Math.sin(x * 1.65) * 7;
        const abrash = (rng() - 0.5) * 14;
        const v = Math.max(0, Math.min(255, Math.round(128 + weft + warp + abrash)));
        const idx = (y * S + x) * 4;
        data[idx] = v;
        data[idx + 1] = v - 2;
        data[idx + 2] = v - 4;
        data[idx + 3] = 34;
      }
    }
    gctx.putImageData(img, 0, 0);
    ctx.drawImage(grain, 0, 0);

    ctx.strokeStyle = 'rgba(42, 26, 18, 0.28)';
    ctx.lineWidth = S * 0.01;
    ctx.strokeRect(S * 0.005, S * 0.005, S - S * 0.01, S - S * 0.01);

    return canvas;
  }

  // Back Clean Rug: Authentic woven tan jute/burlap carpet backing with stitched cotton binding
  function createRugBackCanvas(presetId, size) {
    const S = size || 1024;
    const canvas = createCanvas(S, S);
    const ctx = canvas.getContext('2d');

    const imgAsset = getAsset('rug_back_clean');
    if (imgAsset) {
      ctx.drawImage(imgAsset, 0, 0, S, S);
      return canvas;
    }

    const rng = makeRng(4409);
    const grad = ctx.createRadialGradient(S * 0.5, S * 0.5, S * 0.05, S * 0.5, S * 0.5, S * 0.75);
    grad.addColorStop(0, '#dfd0b4');
    grad.addColorStop(1, '#c8b695');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, S, S);

    // Coarse burlap cross-hatch weave
    const step = 12;
    ctx.lineWidth = 2;
    for (let y = 0; y < S; y += step) {
      ctx.strokeStyle = y % 24 === 0 ? 'rgba(130, 108, 78, 0.24)' : 'rgba(255, 248, 234, 0.22)';
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(S, y);
      ctx.stroke();
    }
    for (let x = 0; x < S; x += step) {
      ctx.strokeStyle = x % 24 === 0 ? 'rgba(122, 100, 72, 0.26)' : 'rgba(255, 248, 234, 0.18)';
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, S);
      ctx.stroke();
    }

    // Subtle vintage woven cotton tape binding around all 4 edges + maker's label patch
    const tape = S * 0.045;
    ctx.strokeStyle = '#efe5d1';
    ctx.lineWidth = tape;
    ctx.strokeRect(tape * 0.5, tape * 0.5, S - tape, S - tape);
    ctx.strokeStyle = 'rgba(128, 104, 76, 0.45)';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 8]);
    ctx.strokeRect(tape * 0.85, tape * 0.85, S - tape * 1.7, S - tape * 1.7);
    ctx.setLineDash([]);

    // Small woven corner care-label badge
    ctx.save();
    ctx.fillStyle = '#f8f2e4';
    roundRect(ctx, S * 0.09, S * 0.09, S * 0.2, S * 0.085, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(138, 114, 86, 0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#8b7256';
    ctx.font = '700 22px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('100% WOOL', S * 0.19, S * 0.142);
    ctx.restore();

    // Subtle organic fiber noise
    for (let i = 0; i < 650; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(110, 88, 62, 0.18)' : 'rgba(255, 250, 240, 0.2)';
      ctx.fillRect(rng() * S, rng() * S, 3 + rng() * 6, 2);
    }

    return canvas;
  }

  function drawRugFringe(ctx, rx, ry, rw, rh, presetId, dirtGrid, theme) {
    const pal = RUG_PALETTES[presetId] || RUG_PALETTES.persian;
    const rng = makeRng(presetId === 'persian' ? 501 : presetId === 'moss' ? 709 : 911);
    const count = 46;
    const step = rw / count;
    const baseLen = Math.max(10, rh * 0.036);
    const tKey = theme || 'swamp';
    const grimeA = tKey === 'moss' ? '#4d5836' : tKey === 'wine' ? '#582b38' : tKey === 'back' ? '#735d46' : '#634c36';
    const grimeB = tKey === 'moss' ? '#3d4729' : tKey === 'wine' ? '#3f1c26' : tKey === 'back' ? '#5e4935' : '#4f3a27';

    ctx.save();
    for (let side = 0; side < 2; side++) {
      const isTop = side === 0;
      const baseY = isTop ? ry : ry + rh;
      const dir = isTop ? -1 : 1;

      // Per-column hem binding (dirty when edge cell is dirty, crisp ivory when washed!)
      const colW = rw / 8;
      for (let c = 0; c < 8; c++) {
        const dirtyEdge = dirtGrid ? (isTop ? dirtGrid[0][c] : dirtGrid[7][c]) > 0 : false;
        ctx.fillStyle = dirtyEdge ? grimeB : pal.ivory;
        ctx.fillRect(rx + c * colW + (c === 0 ? 2 : 0), isTop ? baseY - 3 : baseY - 1, colW - (c === 0 || c === 7 ? 2 : 0), 4);
      }

      for (let i = 0; i < count; i++) {
        const colIdx = Math.min(7, Math.floor((i / count) * 8));
        const dirtyEdge = dirtGrid ? (isTop ? dirtGrid[0][colIdx] : dirtGrid[7][colIdx]) > 0 : false;
        const x = rx + step * (i + 0.5) + (rng() - 0.5) * 1.5;
        const len = baseLen * (dirtyEdge ? (0.70 + rng() * 0.34) : (0.78 + rng() * 0.42));
        const sway = (rng() - 0.5) * (dirtyEdge ? 5.2 : 2.8);

        ctx.strokeStyle = dirtyEdge ? 'rgba(32, 22, 14, 0.34)' : 'rgba(65, 48, 34, 0.22)';
        ctx.lineWidth = Math.max(1.8, step * 0.36);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x + 1, baseY);
        ctx.quadraticCurveTo(x + sway * 0.5 + 1, baseY + dir * len * 0.55, x + sway + 1, baseY + dir * len);
        ctx.stroke();

        ctx.strokeStyle = dirtyEdge
          ? (i % 3 === 0 ? grimeA : grimeB)
          : (i % 3 === 0 ? '#fdfaf4' : pal.fringe);
        ctx.lineWidth = Math.max(1.5, step * (dirtyEdge ? 0.34 : 0.30));
        ctx.beginPath();
        ctx.moveTo(x, baseY);
        ctx.quadraticCurveTo(x + sway * 0.5, baseY + dir * len * 0.55, x + sway, baseY + dir * len);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawWashBayDrain(ctx, rx, ry, rw, rh, cleanRatio, theme, runoffActive) {
    const clarity = Math.max(0, Math.min(1, (cleanRatio - 0.45) / 0.48));
    const waterColor = clarity > 0.65
      ? 'rgba(138, 198, 208, 0.42)'
      : (theme === 'moss' ? 'rgba(54, 72, 36, 0.58)' : theme === 'wine' ? 'rgba(72, 24, 38, 0.60)' : 'rgba(64, 46, 28, 0.58)');

    ctx.save();
    // 1. Right-side brushed stainless-steel linear floor drain grate
    const rX = rx + rw + 6;
    const rW = 10;
    ctx.fillStyle = '#2a2724';
    roundRect(ctx, rX, ry + 4, rW, rh - 8, 3);
    ctx.fill();
    if (runoffActive || cleanRatio > 0.05) {
      ctx.fillStyle = waterColor;
      roundRect(ctx, rX + 1, ry + 5, rW - 2, rh - 10, 2);
      ctx.fill();
    }
    const rMetal = ctx.createLinearGradient(rX, 0, rX + rW, 0);
    rMetal.addColorStop(0, '#8a8d8f');
    rMetal.addColorStop(0.45, '#e2e5e6');
    rMetal.addColorStop(1, '#787b7e');
    ctx.strokeStyle = rMetal;
    ctx.lineWidth = 1.6;
    roundRect(ctx, rX, ry + 4, rW, rh - 8, 3);
    ctx.stroke();
    ctx.fillStyle = rMetal;
    for (let y = ry + 12; y < ry + rh - 12; y += 11) {
      ctx.fillRect(rX + 1.5, y, rW - 3, 2.6);
    }

    // 2. Bottom horizontal linear floor drain grate (cleanly below bottom fringe!)
    const bY = ry + rh + 14;
    const bH = 9;
    ctx.fillStyle = '#2a2724';
    roundRect(ctx, rx + 4, bY, rw - 8, bH, 3);
    ctx.fill();
    if (runoffActive || cleanRatio > 0.05) {
      ctx.fillStyle = waterColor;
      roundRect(ctx, rx + 5, bY + 1, rw - 10, bH - 2, 2);
      ctx.fill();
    }
    const bMetal = ctx.createLinearGradient(0, bY, 0, bY + bH);
    bMetal.addColorStop(0, '#8a8d8f');
    bMetal.addColorStop(0.45, '#e2e5e6');
    bMetal.addColorStop(1, '#787b7e');
    ctx.strokeStyle = bMetal;
    ctx.lineWidth = 1.5;
    roundRect(ctx, rx + 4, bY, rw - 8, bH, 3);
    ctx.stroke();
    ctx.fillStyle = bMetal;
    for (let x = rx + 12; x < rx + rw - 12; x += 11) {
      ctx.fillRect(x, bY + 1.5, 2.6, bH - 3);
    }
    ctx.restore();
  }

  // Draw small autumn leaf stuck in swamp mud (for TT extreme visual shock!)
  function drawStuckLeaf(ctx, x, y, size, angle, rng) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = 'rgba(20, 12, 6, 0.45)';
    ctx.beginPath();
    ctx.ellipse(2, 3, size, size * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = rng() > 0.45 ? '#8f6832' : '#734d26';
    ctx.beginPath();
    ctx.moveTo(-size, 0);
    ctx.quadraticCurveTo(0, -size * 0.62, size, 0);
    ctx.quadraticCurveTo(0, size * 0.62, -size, 0);
    ctx.fill();
    ctx.strokeStyle = '#523418';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-size * 0.85, 0);
    ctx.lineTo(size * 0.85, 0);
    ctx.stroke();
    ctx.restore();
  }

  // Realistic wet murky soap-water & residual suds film left behind after thick mud is scraped away (rinsed crystal clear in Finale!)
  function createOrganicNoiseMask(res, scale, seed, threshold, softness, maxAlpha) {
    const mc = createCanvas(res, res);
    const mctx = mc.getContext('2d');
    const img = mctx.createImageData(res, res);
    const data = img.data;
    const invSoft = 1 / Math.max(0.01, softness);
    for (let y = 0; y < res; y++) {
      for (let x = 0; x < res; x++) {
        const n = fbm(x * scale, y * scale, seed, 4);
        let t = (n - threshold) * invSoft;
        if (t < 0) t = 0;
        else if (t > 1) t = 1;
        t = t * t * (3 - 2 * t);
        const idx = (y * res + x) * 4;
        data[idx] = 255;
        data[idx + 1] = 255;
        data[idx + 2] = 255;
        data[idx + 3] = Math.round(t * maxAlpha * 255);
      }
    }
    mctx.putImageData(img, 0, 0);
    return mc;
  }

  function createSoakFilmCanvas(size, seed, theme, isFinale) {
    const c = createCanvas(size, size);
    const ctx = c.getContext('2d');
    const rng = makeRng((seed || 303) + 419);
    const tKey = theme || 'swamp';
    const finale = !!isFinale;

    // 1. Wet liquid-mud photographic texture (subtle during puzzle, deeper soaked grime during Finale Rinse)
    const mudTile = getMudFluidTile(tKey);
    if (mudTile) {
      ctx.save();
      ctx.globalAlpha = finale ? (tKey === 'back' ? 0.44 : 0.50) : (tKey === 'back' ? 0.10 : 0.09);
      const pat = ctx.createPattern?.(mudTile, 'repeat') || '#77554a';
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, size, size);
      ctx.restore();
    } else {
      ctx.fillStyle = finale
        ? (tKey === 'moss' ? 'rgba(34, 48, 26, 0.46)' : tKey === 'wine' ? 'rgba(54, 20, 32, 0.48)' : 'rgba(46, 36, 24, 0.46)')
        : (tKey === 'moss' ? 'rgba(34, 48, 26, 0.26)' : tKey === 'wine' ? 'rgba(54, 20, 32, 0.28)' : 'rgba(46, 36, 24, 0.26)');
      ctx.fillRect(0, 0, size, size);
    }

    // 2. Organic non-uniform dirty soak variation (FBM noise mask — zero hard geometric ellipses!)
    if (finale) {
      // Soft milky-grey soapy water veil that lowers saturation of un-rinsed wool
      ctx.save();
      ctx.fillStyle =
        tKey === 'moss' ? 'rgba(196, 208, 192, 0.22)' :
        tKey === 'wine' ? 'rgba(176, 160, 166, 0.25)' :
        tKey === 'back' ? 'rgba(204, 196, 184, 0.22)' :
        'rgba(206, 198, 188, 0.22)';
      ctx.fillRect(0, 0, size, size);
      ctx.restore();

      // Organic darker murky water seepage patches via smooth FBM mask
      const darkLayer = createCanvas(size, size);
      const dctx = darkLayer.getContext('2d');
      dctx.fillStyle =
        tKey === 'moss' ? 'rgba(24, 38, 18, 1)' :
        tKey === 'wine' ? 'rgba(52, 16, 28, 1)' :
        tKey === 'back' ? 'rgba(44, 34, 22, 1)' :
        'rgba(38, 28, 18, 1)';
      dctx.fillRect(0, 0, size, size);
      const darkMask = createOrganicNoiseMask(96, 0.065, (seed || 303) + 17, 0.44, 0.26, 0.36);
      dctx.globalCompositeOperation = 'destination-in';
      dctx.imageSmoothingEnabled = true;
      dctx.drawImage(darkMask, 0, 0, size, size);
      ctx.drawImage(darkLayer, 0, 0);

      // Photorealistic lingering thin soap-suds patches using real foamTexture masked by organic FBM noise
      const foamTex = getAsset('foamTexture');
      if (foamTex) {
        const foamLayer = createCanvas(size, size);
        const fctx = foamLayer.getContext('2d');
        const pat = fctx.createPattern?.(foamTex, 'repeat') || '#e9f5fa';
        fctx.save();
        fctx.scale(0.68, 0.68);
        fctx.fillStyle = pat;
        fctx.fillRect(0, 0, size / 0.68, size / 0.68);
        fctx.restore();
        // Tint foam slightly murky-warm so it blends naturally with wet dirty soap water
        fctx.globalCompositeOperation = 'source-atop';
        fctx.fillStyle =
          tKey === 'moss' ? 'rgba(218, 226, 212, 0.32)' :
          tKey === 'wine' ? 'rgba(224, 210, 214, 0.34)' :
          'rgba(226, 220, 210, 0.32)';
        fctx.fillRect(0, 0, size, size);
        // Apply organic irregular cloud mask so suds cling naturally in uneven lacy patches
        const foamMask = createOrganicNoiseMask(112, 0.075, (seed || 303) + 91, 0.45, 0.24, 0.68);
        fctx.globalCompositeOperation = 'destination-in';
        fctx.imageSmoothingEnabled = true;
        fctx.drawImage(foamMask, 0, 0, size, size);
        ctx.drawImage(foamLayer, 0, 0);
      }
    } else {
      // Puzzle phase: keep original light wet sheen so block-clear mud contrast stays crisp
      const puddleDark =
        tKey === 'moss' ? 'rgba(26, 42, 20, 0.22)' :
        tKey === 'wine' ? 'rgba(58, 16, 30, 0.24)' :
        'rgba(38, 28, 16, 0.22)';
      for (let i = 0; i < 12; i++) {
        const x = rng() * size;
        const y = rng() * size;
        const rx = size * (0.08 + rng() * 0.14);
        const ry = rx * (0.52 + rng() * 0.42);
        const ang = (rng() - 0.5) * 0.9;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ang);
        const g = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
        g.addColorStop(0, puddleDark);
        g.addColorStop(0.6, puddleDark);
        g.addColorStop(1, 'rgba(32, 24, 15, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 3. Subtle wispy squeegee drag streaks
    const soapColor =
      tKey === 'moss' ? 'rgba(214, 224, 202, 0.20)' :
      tKey === 'wine' ? 'rgba(228, 206, 214, 0.20)' :
      'rgba(228, 220, 208, 0.20)';
    for (let i = 0; i < (finale ? 16 : 12); i++) {
      const x = rng() * size;
      const y = rng() * size;
      const w = size * (0.16 + rng() * 0.26);
      const h = size * (0.012 + rng() * 0.022);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((rng() - 0.5) * 0.14);
      const lg = ctx.createLinearGradient(-w * 0.5, 0, w * 0.5, 0);
      lg.addColorStop(0, 'rgba(228, 222, 212, 0)');
      lg.addColorStop(0.35, soapColor);
      lg.addColorStop(0.68, soapColor);
      lg.addColorStop(1, 'rgba(228, 222, 212, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.ellipse(0, 0, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (finale) {
      // A cool, foamy veil breaks apart along with the film as the jet passes.
      ctx.fillStyle='#3120673b';
      ctx.fillRect(0,0,size,size);
      const sud = bubbleSprite();
      for (let i=0;i<40;i++) {
        const x=rng()*size, y=rng()*size;
        for (let k=0;k<7;k++) {
          const d = size*(.008+rng()*.038);
          ctx.globalAlpha=.32+rng()*.47;
          ctx.drawImage(sud,x+(rng()-.5)*size*.1,y+(rng()-.5)*size*.06,d,d);
        }
      }
      ctx.globalAlpha = 1;
    }

    // 4. Fine lingering micro-bubbles clinging to soaked wool fibers
    const bubbleCount = finale ? 95 : 65;
    for (let i = 0; i < bubbleCount; i++) {
      const bx = rng() * size;
      const by = rng() * size;
      const br = 1.4 + rng() * 2.8;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(246, 242, 234, 0.36)' : 'rgba(224, 216, 204, 0.26)';
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
      ctx.beginPath();
      ctx.arc(bx - br * 0.3, by - br * 0.3, Math.max(0.6, br * 0.28), 0, Math.PI * 2);
      ctx.fill();
    }

    return c;
  }

  // The atlas contains grime alone. The carpet always comes from the clean layer.
  function spillRegion(atlas, theme) {
    const tile = { swamp:0, moss:1, wine:2, back:3, back_seep:3 }[theme] ?? 0;
    const half = (atlas.naturalWidth || atlas.width) / 2;
    return { x:(tile%2)*half+3, y:Math.floor(tile/2)*half+3, size:half-6 };
  }

  let spillMask;
  function paintSpill(canvas, theme, level) {
    const atlas = getAsset('spills');
    if (!atlas) return;
    const ctx = canvas.getContext('2d');
    const size = canvas.width;
    const region = spillRegion(atlas,theme);
    ctx.save();
    ctx.clearRect(0,0,size,size);
    ctx.translate(size/2,size/2);
    ctx.rotate((Math.floor((level-1)/3) % 4) * Math.PI/2);
    ctx.drawImage(atlas,region.x,region.y,region.size,region.size,-size/2,-size/2,size,size);
    ctx.restore();

    // Thin the deposit across the woven border and center motif. Only the
    // spill rotates; its mask is anchored to the rug in normalized coordinates.
    // The lobby and board use the same normalized mask. Keep only this level.
    if (spillMask?.level !== level) spillMask = {level, canvas:buildSpillMask(level)};
    ctx.save();
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(spillMask.canvas,0,0,size,size);
    ctx.restore();
  }

  function buildSpillMask(level) {
    const n = 192;
    const mask = createCanvas(n,n);
    const g = mask.getContext('2d');
    const pixels = g.createImageData(n,n);
    const seed = level*137;
    for (let y=0; y<n; y++) {
      for (let x=0; x<n; x++) {
        const u = (x+.5)/n, v = (y+.5)/n;
        const edge = Math.min(u,v,1-u,1-v);
        const noise = fbm(u*7,v*7,seed,5)-.5;
        const band = Math.min(1,Math.max(0,(edge + noise*.21 - .025)/.145));
        const center = Math.max(0,1-Math.hypot(u-.5,v-.5)/.21);
        const opacity = .26 + .49*band + noise*.85 - .29*center;
        pixels.data[(y*n+x)*4+3] = 255*Math.max(.11,Math.min(.96,opacity));
      }
    }
    g.putImageData(pixels,0,0);
    return mask;
  }

  function createMudLayers(dirtGrid, size, seed, dirtTheme, side, level = 1) {
    const S = size || 1024;
    const s = seed || 2026;
    const rng = makeRng(s);
    const theme = side === 'back' ? 'back_seep' : (dirtTheme || 'swamp');

    const lightCanvas = createCanvas(S, S);
    const lctx = lightCanvas.getContext('2d');

    const extDirty = getAsset('spills');
    if (extDirty) {
      paintSpill(lightCanvas,theme,level);
    } else {
      const nW = 256;
      const noiseCanvas = createCanvas(nW, nW);
      const nctx = noiseCanvas.getContext('2d');
      const img = nctx.createImageData(nW, nW);
      const d = img.data;

      for (let y = 0; y < nW; y++) {
        for (let x = 0; x < nW; x++) {
          const f = fbm(x / 28, y / 28, s, 4);
          const streak = fbm(x / 72, y / 16, s + 99, 3);
          const crack = fbm(x / 9, y / 9, s + 401, 3);
          const tone = Math.max(0, Math.min(1, f * 0.62 + streak * 0.28 + crack * 0.1));

          let r, g, b, a;
          if (theme === 'moss') {
            // Thick velvety forest-green moss + rust blotches
            const rust = fbm(x / 36, y / 36, s + 809, 3);
            if (rust > 0.63) {
              r = Math.round(92 + tone * 44);
              g = Math.round(58 + tone * 26);
              b = Math.round(32 + tone * 18);
            } else {
              r = Math.round(42 + tone * 38);
              g = Math.round(68 + tone * 52);
              b = Math.round(30 + tone * 24);
            }
            a = Math.round(244 + tone * 11);
          } else if (theme === 'wine') {
            // Deep fireplace charcoal soot + spilled wine/coffee rings
            const wine = fbm(x / 30, y / 30, s + 613, 3);
            if (wine > 0.60) {
              r = Math.round(86 + tone * 34);
              g = Math.round(28 + tone * 18);
              b = Math.round(38 + tone * 20);
            } else {
              r = Math.round(42 + tone * 36);
              g = Math.round(38 + tone * 34);
              b = Math.round(36 + tone * 32);
            }
            a = Math.round(242 + tone * 13);
          } else if (theme === 'back_seep') {
            // Dark soaked muddy water seepage across burlap backing
            r = Math.round(58 + tone * 46);
            g = Math.round(46 + tone * 38);
            b = Math.round(34 + tone * 28);
            a = Math.round(226 + tone * 26);
          } else {
            // Swamp bog mud: deep rich dark-brown opaque bog silt (96%+ opaque!)
            r = Math.round(54 + tone * 48);
            g = Math.round(40 + tone * 38);
            b = Math.round(28 + tone * 28);
            a = Math.round(244 + tone * 11);
          }

          // Barely hint a sliver of clean border at the extreme outer 3% corners for curiosity hook
          const edgeDist = Math.min(x, y, nW - 1 - x, nW - 1 - y);
          if (edgeDist < 6 && side !== 'back') {
            a = Math.round(a * (0.45 + (edgeDist / 6) * 0.55));
          }

          const idx = (y * nW + x) * 4;
          d[idx] = r;
          d[idx + 1] = g;
          d[idx + 2] = b;
          d[idx + 3] = a;
        }
      }
      nctx.putImageData(img, 0, 0);
      lctx.imageSmoothingEnabled = true;
      lctx.drawImage(noiseCanvas, 0, 0, S, S);

      // Dramatic surface grime blotches, water rings & debris
      for (let i = 0; i < 48; i++) {
        const px = rng() * S;
        const py = rng() * S;
        const rx = S * (0.04 + rng() * 0.14);
        const ry = S * (0.03 + rng() * 0.10);
        const grad = lctx.createRadialGradient(px, py, rx * 0.1, px, py, Math.max(rx, ry));
        if (theme === 'moss') {
          grad.addColorStop(0, i % 3 === 0 ? 'rgba(98, 52, 22, 0.38)' : 'rgba(28, 56, 18, 0.42)');
          grad.addColorStop(1, 'rgba(28, 56, 18, 0)');
        } else if (theme === 'wine') {
          grad.addColorStop(0, i % 2 === 0 ? 'rgba(104, 22, 38, 0.46)' : 'rgba(20, 18, 18, 0.42)');
          grad.addColorStop(1, 'rgba(20, 18, 18, 0)');
        } else {
          grad.addColorStop(0, i % 3 === 0 ? 'rgba(32, 21, 12, 0.44)' : 'rgba(108, 84, 56, 0.24)');
          grad.addColorStop(1, 'rgba(32, 21, 12, 0)');
        }
        lctx.save();
        lctx.translate(px, py);
        lctx.rotate(rng() * Math.PI);
        lctx.scale(1, ry / rx);
        lctx.beginPath();
        lctx.arc(0, 0, rx, 0, Math.PI * 2);
        lctx.fillStyle = grad;
        lctx.fill();
        lctx.restore();
      }

      // Scattered dried leaves & twigs embedded in swamp mud / moss tufts in moss rug
      if (theme === 'swamp') {
        for (let i = 0; i < 16; i++) {
          drawStuckLeaf(lctx, S * (0.08 + rng() * 0.84), S * (0.08 + rng() * 0.84), 14 + rng() * 14, rng() * Math.PI * 2, rng);
        }
      } else if (theme === 'moss') {
        for (let i = 0; i < 90; i++) {
          lctx.fillStyle = rng() > 0.35 ? 'rgba(72, 118, 44, 0.58)' : 'rgba(130, 74, 32, 0.46)';
          drawOrganicBlob(lctx, rng() * S, rng() * S, 6 + rng() * 16, 7, s + i * 19);
          lctx.fill();
        }
      }

      // Fine grit & earth speckles
      for (let i = 0; i < 1100; i++) {
        lctx.fillStyle = rng() > 0.45 ? 'rgba(24, 16, 10, 0.42)' : 'rgba(148, 126, 98, 0.28)';
        lctx.beginPath();
        lctx.arc(rng() * S, rng() * S, 1 + rng() * 2.6, 0, Math.PI * 2);
        lctx.fill();
      }
    }

    // 2. Stubborn Thick Crust Layer (continuous fBm-warped puddle over dirt === 2 cells)
    const thickCanvas = createCanvas(S, S);
    const tctx = thickCanvas.getContext('2d');
    const GRID = dirtGrid.length;
    const cell = S / GRID;

    const thickPts = [];
    for (let r = 0; r < GRID; r++) {
      for (let c = 0; c < GRID; c++) {
        if (dirtGrid[r][c] >= 2) {
          thickPts.push({ r: r, c: c, cx: (c + 0.5) * cell, cy: (r + 0.5) * cell });
        }
      }
    }

    if (thickPts.length > 0) {
      const mW = S <= 640 ? 160 : 256;
      const noiseScale = 256 / mW;
      const maskCanvas = createCanvas(mW, mW);
      const mctx = maskCanvas.getContext('2d');
      const mImg = mctx.createImageData(mW, mW);
      const md = mImg.data;
      const scale = mW / S;

      const blobs = thickPts.map(function (p, idx) {
        const jRng = makeRng(s + idx * 53);
        return {
          x: (p.cx + (jRng() - 0.5) * cell * 0.28) * scale,
          y: (p.cy + (jRng() - 0.5) * cell * 0.28) * scale,
          r: cell * (0.64 + jRng() * 0.16) * scale
        };
      });

      for (let y = 0; y < mW; y++) {
        for (let x = 0; x < mW; x++) {
          let field = 0;
          for (let b = 0; b < blobs.length; b++) {
            const bl = blobs[b];
            const dx = x - bl.x;
            const dy = y - bl.y;
            const d2 = dx * dx + dy * dy;
            const r2 = bl.r * bl.r;
            if (d2 < r2 * 2.2) field += Math.exp(-d2 / (r2 * 0.56));
          }
          const nx = x*noiseScale, ny = y*noiseScale;
          const warp = (fbm(nx / 18, ny / 18, s + 313, 4) - 0.5) * 0.62;
          const fine = (fbm(nx / 5.5, ny / 5.5, s + 719, 3) - 0.5) * 0.26;
          const val = field + warp + fine;

          const idx = (y * mW + x) * 4;
          if (val > 0.44) {
            const edgeBlend = Math.min(1, (val - 0.44) / 0.15);
            const crackNoise = fbm(nx / 7, ny / 7, s + 997, 3);
            const isRim = val < 0.55;
            let rCol, gCol, bCol;

            if (theme === 'moss') {
              rCol = isRim ? 20 : 32 + crackNoise * 32;
              gCol = isRim ? 40 : 66 + crackNoise * 44;
              bCol = isRim ? 14 : 20 + crackNoise * 16;
            } else if (theme === 'wine') {
              rCol = isRim ? 38 : 74 + crackNoise * 36;
              gCol = isRim ? 10 : 18 + crackNoise * 14;
              bCol = isRim ? 16 : 26 + crackNoise * 16;
            } else {
              rCol = isRim ? 28 : 48 + crackNoise * 30;
              gCol = isRim ? 18 : 32 + crackNoise * 22;
              bCol = isRim ? 11 : 20 + crackNoise * 14;
            }
            if (!isRim && crackNoise > 0.64) {
              rCol += 18; gCol += 14; bCol += 10;
            }
            md[idx] = Math.min(255, Math.round(rCol));
            md[idx + 1] = Math.min(255, Math.round(gCol));
            md[idx + 2] = Math.min(255, Math.round(bCol));
            md[idx + 3] = Math.round(edgeBlend * (extDirty ? 86 : 248));
          } else if (val > 0.33) {
            const haloA = (val - 0.33) / 0.11;
            md[idx] = 28; md[idx + 1] = 20; md[idx + 2] = 14;
            md[idx + 3] = Math.round(haloA * (extDirty ? 34 : 85));
          }
        }
      }
      mctx.putImageData(mImg, 0, 0);
      tctx.imageSmoothingEnabled = true;
      tctx.drawImage(maskCanvas, 0, 0, S, S);

      if (!extDirty) {
        for (let i = 0; i < thickPts.length; i++) {
          const p = thickPts[i];
          for (let k = 0; k < 5; k++) {
            const ang = rng() * Math.PI * 2;
            const dist = cell * (0.42 + rng() * 0.54);
            const dx = p.cx + Math.cos(ang) * dist;
            const dy = p.cy + Math.sin(ang) * dist;
            tctx.fillStyle = theme === 'moss' ? 'rgba(34, 62, 22, 0.8)' : theme === 'wine' ? 'rgba(72, 18, 28, 0.8)' : 'rgba(38, 24, 14, 0.82)';
            drawOrganicBlob(tctx, dx, dy, 3 + rng() * 7.5, 7, s + i * 29 + k * 11);
            tctx.fill();
          }
        }
      }
    }

    return { lightMudCanvas: lightCanvas, thickMudCanvas: thickCanvas };
  }

  function createDeckCanvas(w, h) {
    const canvas = createCanvas(w, h);
    const ctx = canvas.getContext('2d');

    const lab = getAsset('homeFloor');
    if (lab) {
      // Take just the tiled center so the props stay on the menu.
      const crop = Math.min((lab.naturalWidth || lab.width),(lab.naturalHeight || lab.height)*.5);
      const scale = crop / Math.max(w,h);
      ctx.drawImage(lab,((lab.naturalWidth || lab.width)-w*scale)/2,((lab.naturalHeight || lab.height)-h*scale)/2,w*scale,h*scale,0,0,w,h);
      ctx.fillStyle = '#170d4c59';
      ctx.fillRect(0,0,w,h);
      return canvas;
    }
    const extBg = getAsset('bgPatio');
    if (extBg) {
      // Cool the wash bay without tinting the revealed carpet.
      ctx.filter = "saturate(55%)";
      const scale = Math.max(w / (extBg.naturalWidth || extBg.width), h / (extBg.naturalHeight || extBg.height));
      const dw = (extBg.naturalWidth || extBg.width) * scale;
      const dh = (extBg.naturalHeight || extBg.height) * scale;
      ctx.drawImage(extBg, (w - dw) * 0.5, (h - dh) * 0.5, dw, dh);
      ctx.filter = "none";
      ctx.fillStyle = 'rgba(75,117,149,.18)';
      ctx.fillRect(0,0,w,h);
      return canvas;
    }

    const bg = ctx.createLinearGradient(0, 0, w * 0.85, h);
    bg.addColorStop(0, '#f3eadb');
    bg.addColorStop(0.5, '#e7dac5');
    bg.addColorStop(1, '#dac9ae');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const tileW = Math.max(96, Math.round(w * 0.32));
    const tileH = Math.round(tileW * 0.72);
    const rng = makeRng(9012);

    ctx.lineWidth = 1.5;
    for (let row = 0; row * tileH < h + tileH; row++) {
      const offsetX = (row % 2) * (tileW * 0.5);
      for (let col = -1; col * tileW < w + tileW; col++) {
        const tx = col * tileW + offsetX;
        const ty = row * tileH;
        const tint = (rng() - 0.5) * 8;
        ctx.fillStyle = tint > 0 ? 'rgba(255, 250, 240, 0.14)' : 'rgba(170, 146, 118, 0.08)';
        ctx.fillRect(tx + 2, ty + 2, tileW - 4, tileH - 4);
        ctx.strokeStyle = 'rgba(148, 126, 98, 0.15)';
        ctx.strokeRect(tx, ty, tileW, tileH);
      }
    }

    const sun = ctx.createRadialGradient(w * 0.18, h * 0.12, 20, w * 0.35, h * 0.25, h * 0.75);
    sun.addColorStop(0, 'rgba(255, 252, 242, 0.45)');
    sun.addColorStop(0.55, 'rgba(255, 248, 232, 0.12)');
    sun.addColorStop(1, 'rgba(155, 132, 102, 0.14)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    return canvas;
  }

  // Sprite cache for whipped creamy foam clouds
  const foamSpriteCache = new Map();
  // RGBA backing stores dominate the cache. Evict cold sprites instead of
  // periodically dropping every tray piece and rebuilding them on the next frame.
  const MAX_FOAM_PIXELS = 1536 * 1024;
  let foamPixels = 0;

  function buildFoamPuffs(cells, cellSize, seed, boardLocked) {
    const cellSet = {};
    let minR = Infinity, maxR = -Infinity, minC = Infinity, maxC = -Infinity;
    for (let i = 0; i < cells.length; i++) {
      const r = cells[i][0];
      const c = cells[i][1];
      cellSet[r + ',' + c] = true;
      if (r < minR) minR = r;
      if (r > maxR) maxR = r;
      if (c < minC) minC = c;
      if (c > maxC) maxC = c;
    }

    const puffs = [];
    const centers = [];

    for (let i = 0; i < cells.length; i++) {
      const origR = cells[i][0];
      const origC = cells[i][1];
      const r = origR - minR;
      const c = origC - minC;
      const cx = (c + 0.5) * cellSize;
      const cy = (r + 0.5) * cellSize;
      const cellRng = makeRng((seed || 777) + (boardLocked ? (origR * 197 + origC * 389) : (i * 131 + 17)));
      centers.push({ cx: cx, cy: cy, origR: origR, origC: origC });

      puffs.push({ x: cx, y: cy, r: cellSize * 0.455 });
      const angles = [0.2, 0.95, 1.75, 2.45, 3.25, 4.0, 4.8, 5.55];
      for (let a = 0; a < angles.length; a++) {
        const ang = angles[a] + (cellRng() - 0.5) * 0.25;
        const dist = cellSize * (0.24 + cellRng() * 0.08);
        puffs.push({ x: cx + Math.cos(ang) * dist, y: cy + Math.sin(ang) * dist, r: cellSize * (0.245 + cellRng() * 0.06) });
      }

      if (cellSet[origR + ',' + (origC + 1)]) {
        puffs.push({ x: cx + cellSize * 0.5, y: cy, r: cellSize * 0.44 });
        puffs.push({ x: cx + cellSize * 0.5, y: cy - cellSize * 0.18, r: cellSize * 0.30 });
        puffs.push({ x: cx + cellSize * 0.5, y: cy + cellSize * 0.18, r: cellSize * 0.30 });
      }
      if (cellSet[(origR + 1) + ',' + origC]) {
        puffs.push({ x: cx, y: cy + cellSize * 0.5, r: cellSize * 0.44 });
        puffs.push({ x: cx - cellSize * 0.18, y: cy + cellSize * 0.5, r: cellSize * 0.30 });
        puffs.push({ x: cx + cellSize * 0.18, y: cy + cellSize * 0.5, r: cellSize * 0.30 });
      }
      if (cellSet[origR + ',' + (origC + 1)] && cellSet[(origR + 1) + ',' + origC] && cellSet[(origR + 1) + ',' + (origC + 1)]) {
        puffs.push({ x: cx + cellSize * 0.5, y: cy + cellSize * 0.5, r: cellSize * 0.46 });
      }
    }

    return { puffs: puffs, centers: centers, cols: maxC - minC + 1, rows: maxR - minR + 1, minR: minR, minC: minC };
  }

  // One shared highlight/shadow sprite. Each cell keeps its own bubble clocks
  // even when a clear splits one blanket of suds into several smaller pieces.
  let soapBubble;
  function bubbleSprite() {
    if (soapBubble) return soapBubble;
    soapBubble = createCanvas(64,64);
    const g = soapBubble.getContext('2d');
    const film = g.createRadialGradient(25,20,2,32,31,27);
    film.addColorStop(0,'#fffffffa');
    film.addColorStop(.42,'#f6ffffc0');
    film.addColorStop(.76,'#b8edf49c');
    film.addColorStop(.96,'#649fb3bc');
    film.addColorStop(1,'#9fd7e2dc');
    g.beginPath();
    g.arc(32,31,26,0,Math.PI*2);
    g.fillStyle = film;
    g.shadowColor = '#16445666';
    g.shadowBlur = 3;
    g.shadowOffsetY = 3;
    g.fill();
    g.shadowColor = 'transparent';
    g.lineWidth = 3;
    g.strokeStyle = '#ffffffed';
    g.stroke();
    g.lineCap = 'round';
    g.beginPath();
    g.arc(32,31,18,3.56,4.58);
    g.lineWidth = 7;
    g.stroke();
    g.beginPath();
    g.arc(32,31,21,.38,1.49);
    g.lineWidth = 4;
    g.strokeStyle = '#ffedfaff';
    g.stroke();
    return soapBubble;
  }

  // Only exposed edges swell. Interior seams stay fused as the board fills.
  function foamEdges(centers, seed, cell) {
    const occupied = new Set(centers.map(p => p.origR * 32 + p.origC));
    const edges = [];
    for (const {cx,cy,origR,origC} of centers) {
      const index = origR * 32 + origC;
      const random = makeRng(seed + index * 607);
      for (const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]]) {
        const phase = random() * 2 * Math.PI;
        if (occupied.has(index + dy * 32 + dx)) continue;
        const offset = Math.cos(phase) * .22;
        edges.push({x:cx + cell * (.39 * dx + offset * dy),
          y:cy + cell * (.39 * dy - offset * dx), phase});
      }
    }
    return edges;
  }

  function drawEdges(ctx, sprite, x, y, cell, time) {
    ctx.fillStyle = '#f5fcfc';
    ctx.beginPath();
    for (const edge of sprite.edges) {
      const r = cell * (.15 + .074 * Math.sin(time * 3.6 + edge.phase) +
        .024 * Math.sin(time * 5.1 - edge.phase));
      ctx.moveTo(x + edge.x + r, y + edge.y);
      ctx.arc(x + edge.x, y + edge.y, r, 0, Math.PI * 2);
    }
    ctx.fill();
  }

  function foamBubbles(centers, seed, cell) {
    const bubbles = [];
    for (const {cx,cy,origR,origC} of centers) {
      const random = makeRng(seed + origR * 719 + origC * 433);
      const angle = random() * 2 * Math.PI;
      for (let i = 0; i < 3; i++) {
        const a = angle + i * 2.1;
        const distance = cell * [.16,.42,.32][i];
        bubbles.push({
          x:cx + Math.cos(a) * distance, y:cy + Math.sin(a) * distance,
          size:cell * (.38 - i * .07 + random() * .1),
          phase:random(), period:1.45 + random() * 1.75, angle:a
        });
      }
    }
    return bubbles;
  }

  function drawBubbles(ctx, bubbles, x, y, time) {
    const sprite = bubbleSprite();
    const alpha = ctx.globalAlpha;
    for (const b of bubbles) {
      const t = (time / b.period + b.phase) % 1;
      if (t > .9) continue;
      const progress = Math.min(t / .78, 1);
      const cx = x + b.x + Math.sin(progress * 4 + b.angle) * b.size * .13;
      const cy = y + b.y + (.42 - progress) * b.size * .52;
      if (t < .78) {
        // Inflate slowly, then stretch just before the film breaks.
        const size = b.size * (1 - (1 - progress) ** 3 + .09 * progress ** 8);
        ctx.drawImage(sprite, cx - size / 2, cy - size / 2, size, size);
      } else {
        const pop = (t - .78) / .12;
        ctx.globalAlpha = alpha * (1 - pop) ** 2;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = b.size * .11;
        ctx.beginPath();
        ctx.arc(cx, cy, b.size * (.43 + pop * .29), 0, 2 * Math.PI);
        ctx.stroke();
        const size = b.size * .31;
        for (let i = 0; i < 3; i++) {
          const a = b.angle + i * 2.094;
          const d = b.size * (.42 + pop * .62);
          ctx.drawImage(sprite, cx + Math.cos(a) * d - size/2, cy + Math.sin(a) * d - size/2, size, size);
        }
        ctx.globalAlpha = alpha;
      }
    }
  }

  // Both renderers centre this strip on the brush. Keep the opaque core of
  // every puff on the sloping mask edge, including at the ends of the strip.
  function createHomeFoam(canvas, visible) {
    const ctx = canvas.getContext('2d');
    const size = canvas.height;
    const count = 34;
    const clumps = Array.from({length:count}, (_, i) => {
      const y = i / (count-1);
      const offset = HOME_SWEEP.tilt * (1-2*y);
      const jitter = (i * 5 % 9 - 4) * .006;
      return {
        cx:canvas.width/2 + (offset+jitter)*size, cy:y*size,
        diameter:(11 + i * 7 % 9) * size / 100, angle:i * 71 * Math.PI / 180,
        origR:i, origC:0
      };
    });
    const bubbles = foamBubbles(clumps.filter((_,i) => i % 3 === 1), 913, size * .13);
    let last = -Infinity;
    let still = false;
    return (ts, reduced) => {
      if ((reduced && still) || ts - last < 1000 / 30 || !visible()) return;
      const image = getAsset('foamSuds');
      if (!image) return;
      last = ts;
      still = reduced;
      const time = ts / 1000;
      ctx.clearRect(0,0,canvas.width,size);
      for (const puff of clumps) {
        const wave = reduced ? 0 : Math.sin(time * 3.6 + puff.angle);
        const diameter = puff.diameter * (1 + .11 * wave);
        ctx.save();
        ctx.translate(puff.cx + wave * size * .008, puff.cy);
        ctx.rotate(puff.angle + .09 * wave);
        ctx.drawImage(image, -diameter / 2, -diameter / 2, diameter, diameter);
        ctx.restore();
      }
      if (!reduced) drawBubbles(ctx, bubbles, 0, 0, time);
    };
  }

  function getFoamSprite(cells, cellSize, seed, boardLocked, soapTint) {
    const extFoamTex = getAsset('foamTexture');
    const ordered = boardLocked
      ? cells.slice().sort(function (a, b) { return (a[0] - b[0]) || (a[1] - b[1]); })
      : cells;
    const tintKey = soapTint || 'white';
    const key = ordered.map(function (p) { return p[0] + '_' + p[1]; }).join('|') + '@' + Math.round(cellSize) + '@' + seed + '@' + (boardLocked ? 'BL' : 'P') + '@' + tintKey + '@' + (extFoamTex ? 'v3' : 'p3');
    const cached = foamSpriteCache.get(key);
    if (cached) {
      foamSpriteCache.delete(key);
      foamSpriteCache.set(key,cached);
      return cached;
    }

    const geom = buildFoamPuffs(ordered, cellSize, seed, boardLocked);
    const pad = Math.ceil(cellSize * 0.46);
    const w = Math.ceil(geom.cols * cellSize + pad * 2);
    const h = Math.ceil(geom.rows * cellSize + pad * 2);
    const canvas = createCanvas(w, h);
    const ctx = canvas.getContext('2d');

    // Build rich organic lobes for a unified, continuous foamy suds blanket (deterministic per cell!)
    const lobes = [];
    for (let i = 0; i < geom.puffs.length; i++) {
      const pf = geom.puffs[i];
      lobes.push({ x: pf.x, y: pf.y, r: pf.r });
    }
    for (let i = 0; i < geom.centers.length; i++) {
      const ctr = geom.centers[i];
      const crng = makeRng((seed || 777) + (boardLocked ? (ctr.origR * 251 + ctr.origC * 431) : (i * 193 + 41)));
      const subCount = 6;
      for (let s = 0; s < subCount; s++) {
        const a = (s / subCount) * Math.PI * 2 + crng() * 0.65;
        const d = cellSize * (0.25 + crng() * 0.16);
        lobes.push({
          x: ctr.cx + Math.cos(a) * d,
          y: ctr.cy + Math.sin(a) * d,
          r: cellSize * (0.19 + crng() * 0.14)
        });
      }
    }

    // Offscreen mask for the unified merged foam body
    const bodyCanvas = createCanvas(w, h);
    const bctx = bodyCanvas.getContext('2d');
    bctx.save();
    bctx.translate(pad, pad);

    bctx.fillStyle = '#ffffff';
    for (let i = 0; i < lobes.length; i++) {
      const lb = lobes[i];
      bctx.beginPath();
      bctx.arc(lb.x, lb.y, lb.r, 0, Math.PI * 2);
      bctx.fill();
    }

    // Clip all interior shading & seamless macro soap-suds photography to the unified organic silhouette
    bctx.globalCompositeOperation = 'source-atop';

    if (extFoamTex) {
      bctx.save();
      const pat = bctx.createPattern?.(extFoamTex, 'repeat') || '#eeffff';
      const scale = Math.max(0.22, (cellSize * 2.55) / (extFoamTex.naturalWidth || extFoamTex.width));
      const texRng = makeRng((seed || 777) + 991);
      // Lock UV to board coordinates when boardLocked so adding/merging pieces NEVER shifts existing foam texture!
      const baseOffX = texRng() * (extFoamTex.naturalWidth || extFoamTex.width);
      const baseOffY = texRng() * (extFoamTex.naturalHeight || extFoamTex.height);
      const offX = boardLocked ? (baseOffX + (geom.minC * cellSize) / scale) : baseOffX;
      const offY = boardLocked ? (baseOffY + (geom.minR * cellSize) / scale) : baseOffY;
      bctx.scale(scale, scale);
      bctx.translate(-offX, -offY);
      bctx.fillStyle = pat;
      bctx.fillRect(offX - pad / scale, offY - pad / scale, w / scale + 4, h / scale + 4);
      bctx.restore();
    } else {
      bctx.fillStyle = '#f8f8f5';
      bctx.fillRect(-pad, -pad, w, h);
    }

    // Clean, non-stacking sunlit top-left sheen on cell centers (keeps Voronoi bubble walls crisp & bright white!)
    for (let i = 0; i < geom.centers.length; i++) {
      const ctr = geom.centers[i];
      const hg = bctx.createRadialGradient(
        ctr.cx - cellSize * 0.14, ctr.cy - cellSize * 0.14, cellSize * 0.03,
        ctr.cx, ctr.cy, cellSize * 0.56
      );
      hg.addColorStop(0, 'rgba(255, 255, 255, 0.44)');
      hg.addColorStop(0.55, 'rgba(255, 255, 255, 0.10)');
      hg.addColorStop(1, 'rgba(255, 255, 255, 0)');
      bctx.fillStyle = hg;
      bctx.beginPath();
      bctx.arc(ctr.cx, ctr.cy, cellSize * 0.56, 0, Math.PI * 2);
      bctx.fill();
    }

    // Delicate aromatic pastel detergent whisper (keeps foam 90%+ creamy sunlit white!)
    const pastelMap = {
      mint: 'rgba(175, 240, 242, 0.14)',
      lemon: 'rgba(226, 246, 186, 0.14)',
      rose: 'rgba(255, 214, 228, 0.15)',
      gold: 'rgba(255, 238, 180, 0.15)'
    };
    if (pastelMap[tintKey]) {
      bctx.fillStyle = pastelMap[tintKey];
      bctx.fillRect(-pad, -pad, w, h);
    }

    // Subtle crisp micro-glints catching outdoor sunlight on random foam bubbles
    for (let i = 0; i < geom.centers.length; i++) {
      const ctr = geom.centers[i];
      const crng = makeRng((seed || 777) + (boardLocked ? (ctr.origR * 313 + ctr.origC * 521) : (i * 227 + 73)));
      for (let b = 0; b < 6; b++) {
        const a = crng() * Math.PI * 2;
        const d = cellSize * (0.10 + crng() * 0.36);
        const bx = ctr.cx + Math.cos(a) * d;
        const by = ctr.cy + Math.sin(a) * d;
        const br = Math.max(1.0, cellSize * (0.022 + crng() * 0.024));
        bctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
        bctx.beginPath();
        bctx.arc(bx, by, br, 0, Math.PI * 2);
        bctx.fill();
      }
    }
    bctx.restore();

    // Composite final layered foam onto output sprite canvas:
    ctx.save();
    ctx.translate(pad, pad);

    // Layer A: Soft grounding shadow under the unified foam blanket
    ctx.save();
    ctx.fillStyle = 'rgba(20, 16, 12, 0.30)';
    for (let i = 0; i < lobes.length; i++) {
      const lb = lobes[i];
      ctx.beginPath();
      ctx.arc(lb.x + cellSize * 0.045, lb.y + cellSize * 0.08, lb.r * 1.02, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Layer B: Soft translucent wet-soap seepage rim where thick suds melt into the wet rug
    ctx.save();
    ctx.fillStyle = 'rgba(248, 248, 244, 0.24)';
    for (let i = 0; i < lobes.length; i++) {
      const lb = lobes[i];
      ctx.beginPath();
      ctx.arc(lb.x, lb.y, lb.r * 1.09, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.restore();

    // Layer C: Draw the unified seamless frothy foam body
    ctx.drawImage(bodyCanvas, 0, 0);

    // Layer D: Tiny stray wet froth bubbles clinging right outside the rim
    ctx.save();
    ctx.translate(pad, pad);
    for (let i = 0; i < geom.centers.length; i++) {
      const ctr = geom.centers[i];
      const crng = makeRng((seed || 777) + (boardLocked ? (ctr.origR * 401 + ctr.origC * 613) : (i * 271 + 89)));
      for (let k = 0; k < 4; k++) {
        const a = crng() * Math.PI * 2;
        const d = cellSize * (0.48 + crng() * 0.14);
        const bx = ctr.cx + Math.cos(a) * d;
        const by = ctr.cy + Math.sin(a) * d;
        const br = cellSize * (0.025 + crng() * 0.036);
        ctx.fillStyle = 'rgba(248, 248, 245, 0.80)';
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
        ctx.beginPath();
        ctx.arc(bx - br * 0.3, by - br * 0.3, Math.max(0.7, br * 0.3), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    const result = {
      canvas, pad, minR:geom.minR, minC:geom.minC, cols:geom.cols, rows:geom.rows,
      edges:foamEdges(geom.centers, seed, cellSize),
      bubbles:foamBubbles(geom.centers, seed, cellSize)
    };
    while (foamSpriteCache.size && (foamPixels+w*h > MAX_FOAM_PIXELS || foamSpriteCache.size >= 40)) {
      const first = foamSpriteCache.keys().next().value;
      const old = foamSpriteCache.get(first).canvas;
      foamPixels -= old.width*old.height;
      foamSpriteCache.delete(first);
    }
    foamPixels += w*h;
    foamSpriteCache.set(key, result);
    return result;
  }

  function drawFoamPiece(ctx, cells, cellSize, originX, originY, options) {
    if (!cells || cells.length === 0) return;
    const opts = options || {};
    const sprite = getFoamSprite(cells, cellSize, opts.seed || 777, !!opts.boardLocked, opts.tint || null);
    const x = originX + sprite.minC * cellSize - sprite.pad;
    const y = originY + sprite.minR * cellSize - sprite.pad;

    ctx.save();
    if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
    const sx = opts.scaleX || opts.scale || 1;
    const sy = opts.scaleY || opts.scale || 1;
    if (sx !== 1 || sy !== 1) {
      const cx = originX + (sprite.minC + sprite.cols * 0.5) * cellSize;
      const cy = originY + (sprite.minR + sprite.rows * 0.5) * cellSize;
      ctx.translate(cx, cy);
      ctx.scale(sx, sy);
      ctx.translate(-cx, -cy);
    }
    if (opts.foamTime != null) drawEdges(ctx, sprite, x + sprite.pad, y + sprite.pad, cellSize, opts.foamTime);
    ctx.drawImage(sprite.canvas, x, y);
    if (opts.foamTime != null) drawBubbles(ctx, sprite.bubbles, x + sprite.pad, y + sprite.pad, opts.foamTime);
    ctx.restore();
  }

  // Strict Rigid-Body 3D Tapered Pole + Separated Ground Shadow (FIXED length & FIXED grip distance — ZERO stretching!)
  function draw3DPole(ctx, baseX, baseY, angleRad, fixedLen, baseR, farR, elevation, gripColor, gripStartPx, gripEndPx) {
    const ux = Math.cos(angleRad);
    const uy = Math.sin(angleRad);
    const nx = -uy;
    const ny = ux;

    const len = fixedLen || 420;
    const handX = baseX + ux * len;
    const handY = baseY + uy * len;

    const elev = elevation !== undefined ? elevation : 1;
    // Fixed elevation shadow offset (sun from top-left -> shadow shifts down-right proportional to elevation)
    const shBaseX = baseX + 4 + elev * 4;
    const shBaseY = baseY + 6 + elev * 5;
    const shHandX = handX + 46 + elev * 56;
    const shHandY = handY + 58 + elev * 68;

    const sdx = shHandX - shBaseX;
    const sdy = shHandY - shBaseY;
    const slen = Math.max(20, Math.hypot(sdx, sdy));
    const snx = -sdy / slen;
    const sny = sdx / slen;

    ctx.save();

    // 1. Separated angled ground shadow
    const shGrad = ctx.createLinearGradient(shBaseX, shBaseY, shHandX, shHandY);
    shGrad.addColorStop(0, 'rgba(18, 12, 8, 0.34)');
    shGrad.addColorStop(0.55, 'rgba(18, 12, 8, 0.16)');
    shGrad.addColorStop(1, 'rgba(18, 12, 8, 0.04)');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.moveTo(shBaseX + snx * baseR * 1.15, shBaseY + sny * baseR * 1.15);
    ctx.lineTo(shHandX + snx * farR * 1.45, shHandY + sny * farR * 1.45);
    ctx.lineTo(shHandX - snx * farR * 1.45, shHandY - sny * farR * 1.45);
    ctx.lineTo(shBaseX - snx * baseR * 1.15, shBaseY - sny * baseR * 1.15);
    ctx.closePath();
    ctx.fill();

    // 2. Rigid 3D Tapered Pole Body
    const midX = (baseX + handX) * 0.5;
    const midY = (baseY + handY) * 0.5;
    const midR = (baseR + farR) * 0.5;
    const pGrad = ctx.createLinearGradient(
      midX - nx * midR, midY - ny * midR,
      midX + nx * midR, midY + ny * midR
    );
    pGrad.addColorStop(0, '#6a7f87');
    pGrad.addColorStop(0.26, '#c4d5dc');
    pGrad.addColorStop(0.46, '#ffffff');
    pGrad.addColorStop(0.75, '#a0b4bc');
    pGrad.addColorStop(1, '#586c74');

    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.moveTo(baseX + nx * baseR, baseY + ny * baseR);
    ctx.lineTo(handX + nx * farR, handY + ny * farR);
    ctx.lineTo(handX - nx * farR, handY - ny * farR);
    ctx.lineTo(baseX - nx * baseR, baseY - ny * baseR);
    ctx.closePath();
    ctx.fill();

    // 3. FIXED-POSITION ergonomic grip sleeve (moves rigidly with tool head, never stretches!)
    const d0 = gripStartPx !== undefined ? gripStartPx : 115;
    const d1 = gripEndPx !== undefined ? gripEndPx : 195;
    const t0 = Math.min(0.9, d0 / len);
    const t1 = Math.min(0.98, d1 / len);
    const gx0 = baseX + ux * d0;
    const gy0 = baseY + uy * d0;
    const gx1 = baseX + ux * d1;
    const gy1 = baseY + uy * d1;
    const gr0 = (baseR + (farR - baseR) * t0) * 1.22;
    const gr1 = (baseR + (farR - baseR) * t1) * 1.24;

    const gGrad = ctx.createLinearGradient(
      gx0 - nx * gr0, gy0 - ny * gr0,
      gx0 + nx * gr0, gy0 + ny * gr0
    );
    gGrad.addColorStop(0, '#1f636b');
    gGrad.addColorStop(0.35, gripColor || '#58c0ca');
    gGrad.addColorStop(0.68, '#2f8c97');
    gGrad.addColorStop(1, '#194f56');

    ctx.fillStyle = gGrad;
    ctx.beginPath();
    ctx.moveTo(gx0 + nx * gr0, gy0 + ny * gr0);
    ctx.lineTo(gx1 + nx * gr1, gy1 + ny * gr1);
    ctx.lineTo(gx1 - nx * gr1, gy1 - ny * gr1);
    ctx.lineTo(gx0 - nx * gr0, gy0 - ny * gr0);
    ctx.closePath();
    ctx.fill();

    // Specular rim highlight along pole
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = Math.max(1.5, baseR * 0.32);
    ctx.beginPath();
    ctx.moveTo(baseX - nx * baseR * 0.25, baseY - ny * baseR * 0.25);
    ctx.lineTo(handX - nx * farR * 0.25, handY - ny * farR * 0.25);
    ctx.stroke();

    ctx.restore();
  }

  // 2026-12-04：局部坐标 +X 是推行方向。湿绒、水脊和越边水流共享同一接触线。
  // Crop the trail at the blade instead of stroking 19 dashed paths per frame.
  function createWetPile() {
    const cell = 128, distance = cell*8;
    const strip = createCanvas(distance,cell);
    const ctx = strip.getContext('2d');
    ctx.translate(0,cell/2);
    ctx.fillStyle = 'rgba(31,53,58,.06)';
    ctx.fillRect(0, -cell * 0.48, distance, cell * 0.96);
    ctx.beginPath();
    ctx.rect(0, -cell * 0.48, distance, cell * 0.96);
    ctx.clip();
    for (let i = 0; i < 19; i++) {
      const y = cell * ((i + 0.62) / 19 - 0.5);
      const phase = ((i * 37) % 23) / 23;
      ctx.strokeStyle = i % 3 ? 'rgba(246,251,243,.19)' : 'rgba(36,48,53,.18)';
      ctx.lineWidth = cell * (i % 3 ? 0.012 : 0.018);
      ctx.setLineDash([cell * (0.35 + phase * 0.85), cell * (0.13 + phase * 0.38)]);
      ctx.lineDashOffset = -cell * phase * 3;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(distance, y + cell * 0.012 * Math.sin(i));
      ctx.stroke();
    }
    return strip;
  }

  let wetPile;
  function drawWetPile(ctx, cell, distance, fade) {
    if (distance <= 0 || fade <= 0) return;
    if (!wetPile) wetPile = createWetPile();
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.drawImage(wetPile,0,0,wetPile.height*distance/cell,wetPile.height,0,-cell*.5,distance,cell);
    ctx.restore();
  }

  // Cached photographic fluid materials derived from loaded HD mud & foam assets per level theme
  const cachedMudTiles = {};
  const cachedTintedFoamsMap = {};

  function getMudFluidTile(theme) {
    const key = theme || 'swamp';
    if (cachedMudTiles[key]) return cachedMudTiles[key];
    const src = getAsset('spills');
    if (!src) return null;
    // Build a seamless 256x256 wet-mud tile mirrored from a rich region of the current level's dirty texture
    const half = 128;
    const tile = createCanvas(half * 2, half * 2);
    const tctx = tile.getContext('2d');
    const region = spillRegion(src,key);
    const sx = region.x + Math.round(region.size * .24);
    const sy = region.y + Math.round(region.size * .36);
    const sw = Math.round(region.size * .22);
    const sh = sw;
    tctx.drawImage(src, sx, sy, sw, sh, 0, 0, half, half);
    tctx.save(); tctx.translate(half * 2, 0); tctx.scale(-1, 1); tctx.drawImage(src, sx, sy, sw, sh, 0, 0, half, half); tctx.restore();
    tctx.save(); tctx.translate(0, half * 2); tctx.scale(1, -1); tctx.drawImage(src, sx, sy, sw, sh, 0, 0, half, half); tctx.restore();
    tctx.save(); tctx.translate(half * 2, half * 2); tctx.scale(-1, -1); tctx.drawImage(src, sx, sy, sw, sh, 0, 0, half, half); tctx.restore();
    cachedMudTiles[key] = tile;
    return tile;
  }

  function makeTintedFoam(srcImg, hexColor, strength) {
    const S = 128;
    const c = createCanvas(S, S);
    const g = c.getContext('2d');
    g.drawImage(srcImg, 0, 0, S, S);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = hexColor;
    g.globalAlpha = strength;
    g.fillRect(0, 0, S, S);
    // Slight multiply pass to keep authentic dark photographic foam crevices
    g.globalCompositeOperation = 'multiply';
    g.globalAlpha = strength * 0.65;
    g.fillRect(0, 0, S, S);
    return c;
  }

  function getTintedFoams(theme) {
    const key = theme || 'swamp';
    if (cachedTintedFoamsMap[key]) return cachedTintedFoamsMap[key];
    const src = getAsset('foamSuds');
    if (!src) return null;
    const palette =
      key === 'moss' ? { latte: '#b9c599', muddy: '#687843' } :
      key === 'wine' ? { latte: '#ddb9d0', muddy: '#89406d' } :
      key === 'back' ? { latte: '#d1caba', muddy: '#918272' } :
      { latte: '#cdbfb4', muddy: '#80695e' };
    cachedTintedFoamsMap[key] = {
      white: src,
      latte: makeTintedFoam(src, palette.latte, 0.50),
      muddy: makeTintedFoam(src, palette.muddy, 0.84)
    };
    return cachedTintedFoamsMap[key];
  }

  function drawRunoff(ctx, cell, pool, theme, clarity) {
    // 真实摄影级湿泥贴图实时向外漫延 + 随整毯清洁度从浑浊泥水逐渐转为清澈泡泡水
    const spread = 1 - Math.exp(-pool.life * 7.2);
    const fade = Math.min(1, (pool.maxLife - pool.life) / 0.9);
    const mudTile = getMudFluidTile(theme);
    const foams = getTintedFoams(theme);
    const clearMix = Math.max(0, Math.min(1, clarity || 0));
    const isDirty = pool.load > 0.12 && clearMix < 0.85;

    ctx.save();
    ctx.scale(cell, cell);
    ctx.globalAlpha = fade;

    // 1. 冲出毯边向前漫延的多指动态流体轮廓
    const sx = 0.20 + spread * (0.62 + pool.load * 0.28);
    const sy = 0.58 + spread * 1.48;

    function traceRunoffPath(scaleX, scaleY) {
      ctx.beginPath();
      ctx.moveTo(-0.08, -0.44 * scaleY);
      ctx.bezierCurveTo(0.22 * scaleX, -0.62 * scaleY, 0.34 * scaleX, -0.78 * scaleY, 0.54 * scaleX, -0.60 * scaleY);
      ctx.bezierCurveTo(0.76 * scaleX, -0.42 * scaleY, 0.56 * scaleX, -0.26 * scaleY, 0.88 * scaleX, -0.14 * scaleY);
      ctx.bezierCurveTo(1.12 * scaleX, -0.02 * scaleY, 0.78 * scaleX, 0.16 * scaleY, 0.92 * scaleX, 0.32 * scaleY);
      ctx.bezierCurveTo(0.84 * scaleX, 0.54 * scaleY, 0.52 * scaleX, 0.52 * scaleY, 0.40 * scaleX, 0.66 * scaleY);
      ctx.bezierCurveTo(0.18 * scaleX, 0.76 * scaleY, -0.02 * scaleX, 0.54 * scaleY, -0.08, 0.44 * scaleY);
      ctx.closePath();
    }

    // 外圈湿石板暗浸润晕边（证明水真渗进了石板）
    traceRunoffPath(sx * 1.12, sy * 1.08);
    ctx.fillStyle = isDirty ? 'rgba(42, 30, 18, 0.22)' : 'rgba(65, 92, 95, 0.18)';
    ctx.fill();

    // 2. 主流体区域：内部填充实时向右滚动的真实摄影级湿泥贴图！
    ctx.save();
    traceRunoffPath(sx, sy);
    ctx.clip();

    if (mudTile && isDirty) {
      ctx.save();
      const pat = ctx.createPattern?.(mudTile, 'repeat') || '#77554a';
      const tileScale = 1 / (cell * 2.4);
      ctx.translate(spread * 0.45, 0);
      ctx.scale(tileScale, tileScale);
      ctx.globalAlpha = fade * 0.86 * (1 - clearMix * 0.72);
      ctx.fillStyle = pat;
      ctx.fillRect(-cell * 4, -cell * 8, cell * 14, cell * 16);
      ctx.restore();
      if (clearMix > 0.15) {
        ctx.fillStyle = 'rgba(148, 206, 214, ' + (clearMix * 0.45).toFixed(3) + ')';
        ctx.fillRect(-0.5, -2.5, 3, 5);
      }
    } else {
      ctx.fillStyle = isDirty ? pool.color : 'rgba(136, 198, 206, 0.52)';
      ctx.fillRect(-0.5, -2.5, 3, 5);
    }

    // 真实湿润水面高光渐变（柔和液体光泽，彻底取代矢量线条）
    const sheen = ctx.createRadialGradient(0.28 * sx, -0.14 * sy, 0.04, 0.32 * sx, 0, 0.95 * Math.max(sx, sy));
    sheen.addColorStop(0, 'rgba(255, 250, 236, 0.36)');
    sheen.addColorStop(0.45, 'rgba(255, 248, 230, 0.08)');
    sheen.addColorStop(1, 'rgba(24, 16, 8, 0.38)');
    ctx.fillStyle = sheen;
    ctx.fillRect(-0.5, -2.5, 3, 5);
    ctx.restore();

    // 3. 随脏水冲上石板的真实摄影级碎泡沫团（动态向外翻滚扩散）
    if (foams) {
      for (let i = 0; i < 6; i++) {
        const ang = ((i + 0.5) / 6 - 0.5) * 1.45;
        const dist = (0.14 + spread * (0.34 + (i % 3) * 0.14)) * sx;
        const fx = Math.max(0.02, Math.cos(ang) * dist);
        const fy = Math.sin(ang) * dist * (sy / sx) * 0.72;
        const fsz = (0.14 + (i % 3) * 0.05) * (0.7 + spread * 0.45);
        const sprite = i % 3 === 0 ? foams.white : foams.latte;
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(i * 1.4 + spread * 2.2);
        ctx.globalAlpha = fade * 0.82;
        ctx.drawImage(sprite, -fsz * 0.5, -fsz * 0.5, fsz, fsz);
        ctx.restore();
      }
    }

    // 4. 甩出地毯的油亮泥水飞溅珠
    for (let n = 0; n < 8; n++) {
      const phase = Math.min(1, pool.life / (0.18 + (n % 4) * 0.055));
      const airborne = Math.sin(phase * Math.PI);
      const dx = (0.14 + (n % 3) * 0.16) * phase + airborne * 0.10;
      const dy = (n % 2 ? 1 : -1) * (0.28 + phase * (0.48 + (n % 4) * 0.18));
      const rx = 0.022 + phase * 0.022;
      const ry = 0.032 + phase * 0.026;
      ctx.fillStyle = 'rgba(24, 16, 8, 0.24)';
      ctx.beginPath(); ctx.ellipse(dx + 0.02 + airborne * 0.05, dy + 0.03, rx * 1.1, ry * 1.1, n, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = isDirty ? 'rgba(54, 37, 22, 0.88)' : 'rgba(116, 152, 154, 0.72)';
      ctx.beginPath(); ctx.ellipse(dx, dy, rx, ry, n, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255, 250, 232, 0.78)';
      ctx.beginPath(); ctx.arc(dx - rx * 0.25, dy - ry * 0.25, rx * 0.34, 0, Math.PI * 2); ctx.fill();
    }

    ctx.restore();
  }

  function drawFinaleRunoff(ctx, cell, pool, theme, clarity) {
    const t = Math.min(1, pool.life / pool.maxLife);
    const spread = 1 - Math.pow(1 - Math.min(1, t * 2.1), 2.4);
    const fadeIn = Math.min(1, t * 6.5);
    const fadeOut = Math.pow(1 - Math.max(0, (t - 0.35) / 0.65), 1.45);
    const fade = fadeIn * fadeOut;
    if (fade <= 0.005) return;

    const foams = getTintedFoams(theme);
    const clearMix = Math.max(0, Math.min(1, clarity || 0));
    const seed = pool.seed || 1;
    const rng = makeRng(seed * 7919 + 31);

    ctx.save();
    ctx.scale(cell, cell);
    ctx.globalAlpha = fade;

    // 1. Soft feathered wet stone darkening (realistic water seeping out from under rug onto patio tiles)
    const reachX = (0.32 + spread * (0.72 + (pool.strength || 0.5) * 0.45));
    const widthY = (0.55 + spread * 0.85);
    const lobes = 3;
    for (let i = 0; i < lobes; i++) {
      const ly = (i - 1) * widthY * 0.36 + (rng() - 0.5) * 0.16;
      const lx = reachX * (0.48 + (i === 1 ? 0.24 : 0.04) + rng() * 0.18);
      const rx = reachX * (0.46 + (i === 1 ? 0.18 : 0.06));
      const ry = widthY * (0.34 + rng() * 0.14);

      const dampG = ctx.createRadialGradient(lx * 0.55, ly, rx * 0.08, lx * 0.62, ly, Math.max(rx, ry));
      // Smoothly shifts from slightly murky soapy dampness -> clean translucent water sheen
      const wetAlpha = 0.26 - clearMix * 0.08;
      if (clearMix < 0.7) {
        dampG.addColorStop(0, 'rgba(72, 68, 58, ' + wetAlpha.toFixed(3) + ')');
        dampG.addColorStop(0.55, 'rgba(92, 96, 90, ' + (wetAlpha * 0.55).toFixed(3) + ')');
        dampG.addColorStop(1, 'rgba(92, 96, 90, 0)');
      } else {
        dampG.addColorStop(0, 'rgba(64, 96, 108, ' + wetAlpha.toFixed(3) + ')');
        dampG.addColorStop(0.55, 'rgba(96, 134, 146, ' + (wetAlpha * 0.48).toFixed(3) + ')');
        dampG.addColorStop(1, 'rgba(96, 134, 146, 0)');
      }
      ctx.save();
      ctx.translate(lx * 0.55, ly);
      ctx.scale(1, ry / Math.max(0.05, rx));
      ctx.fillStyle = dampG;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Subtle translucent milky-water film when rinsing dirty soap (vanishes as water runs clear)
    if (clearMix < 0.85) {
      const milkyA = (1 - clearMix / 0.85) * 0.24;
      const mg = ctx.createRadialGradient(reachX * 0.28, 0, 0.04, reachX * 0.34, 0, reachX * 0.92);
      mg.addColorStop(0, 'rgba(232, 234, 228, ' + milkyA.toFixed(3) + ')');
      mg.addColorStop(0.58, 'rgba(220, 226, 224, ' + (milkyA * 0.42).toFixed(3) + ')');
      mg.addColorStop(1, 'rgba(220, 226, 224, 0)');
      ctx.save();
      ctx.scale(1, (widthY * 0.72) / Math.max(0.1, reachX));
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(reachX * 0.32, 0, reachX * 0.88, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Soft sunlit water-surface specular reflection (subtle glossy liquid feel, zero hard outline)
    const sg = ctx.createRadialGradient(reachX * 0.32, -widthY * 0.12, 0.02, reachX * 0.36, -widthY * 0.08, reachX * 0.62);
    sg.addColorStop(0, 'rgba(255, 254, 248, 0.28)');
    sg.addColorStop(0.5, 'rgba(240, 248, 252, 0.10)');
    sg.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(reachX * 0.36, -widthY * 0.06, reachX * 0.52, widthY * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();

    // 4. Tiny realistic drifting soap flecks carried out by water (fewer & fainter as water runs clear)
    if (foams && clearMix < 0.78) {
      const fleckCount = clearMix < 0.4 ? 3 : 2;
      for (let i = 0; i < fleckCount; i++) {
        const fx = (0.14 + spread * (0.36 + rng() * 0.42)) * reachX;
        const fy = (rng() - 0.5) * widthY * 0.72;
        const fsz = (0.09 + rng() * 0.07) * (0.75 + spread * 0.35);
        const sprite = i === 0 ? foams.white : foams.latte;
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(rng() * Math.PI * 2 + spread * 1.4);
        ctx.globalAlpha = fade * (1 - clearMix) * 0.55;
        ctx.drawImage(sprite, -fsz * 0.5, -fsz * 0.5, fsz, fsz);
        ctx.restore();
      }
    }

    ctx.restore();
  }

  // Keep the moving joint and pressure animation independent of the artwork.
  // A single pair of small sprites covers every theme, row and column.
  let bladeHead, bladeArm;
  function prepareSqueegee(theme) {
    getTintedFoams(theme);
    if (bladeHead) return;
    const density = 160;
    bladeHead = createCanvas(density, density*1.5);
    bladeArm = createCanvas(density*5.5, density*1.5);
    let ctx = bladeHead.getContext('2d');
    ctx.scale(density,density);
    ctx.translate(.8,.75);
    function plate(x, y, width, height, radius, fill) {
      roundRect(ctx,x,y,width,height,radius);
      ctx.fillStyle = fill;
      ctx.fill();
    }
    const spread = .625;
    // White microfiber skirt, dark rubber lip, and a glossy enamel cover.
    plate(-.69,-spread,.72,2*spread,.13,'#113952');
    plate(-.66,-spread+.03,.64,2*spread-.06,.11,'#fffdf3');
    for (let j=-5; j<=5; j++) {
      plate(-.68,j*.094-.039,.15,.079,.036,j%2 ? '#d5e9ec' : '#fffcf2');
    }
    plate(-.57,-.54,.49,1.08,.09,'#09425c');
    const enamel = ctx.createLinearGradient(-.55,0,-.10,0);
    enamel.addColorStop(0,'#00889d');
    enamel.addColorStop(.32,'#61f6ef');
    enamel.addColorStop(.55,'#12cddd');
    enamel.addColorStop(1,'#07768d');
    plate(-.53,-.505,.415,1.01,.055,enamel);
    for (const y of [-.46,.385]) plate(-.49,y,.32,.075,.03,'#ffdc5b');

    ctx = bladeArm.getContext('2d');
    ctx.scale(density,density);
    ctx.translate(.25,.75);
    const grip = getAsset('cleanerGrip');
    const stem = 1.55;
    if (grip) {
      const height = 3.35*(grip.naturalHeight || grip.height)/(grip.naturalWidth || grip.width);
      ctx.drawImage(grip,stem,-height*.53,3.35,height);
    }
    const pole = ctx.createLinearGradient(0,-.09,0,.09);
    pole.addColorStop(0,'#35495b');
    pole.addColorStop(.36,'#fff');
    pole.addColorStop(.68,'#aacdd4');
    pole.addColorStop(1,'#294858');
    plate(0,-.112,stem+1.08,.224,.04,'#203f50');
    plate(0,-.082,stem+1.08,.164,.035,pole);
    plate(.02,-.15,.45,.30,.06,'#073e59');
    plate(.08,-.11,.30,.22,.04,'#ffbe32');
    for (const [radius, color] of [[.194,'#12384e'],[.147,'#ffee8c'],[.086,'#ef9121']]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0,0,radius,0,Math.PI*2);
      ctx.fill();
    }
  }

  // Submit the first translucent, textured and clipped draws before play.
  // Keep the scratch surface separate from the board and avoid a CPU readback.
  function warmSqueegee(theme) {
    prepareSqueegee(theme);
    const scratch = createCanvas(640,360);
    const ctx = scratch.getContext('2d');
    ctx.translate(390,158);
    const cell = 104;
    drawRunoff(ctx,cell,{life:.5,load:.74,maxLife:2},theme,0);
    ctx.beginPath();
    ctx.rect(-380,-130,600,300);
    ctx.clip();
    for (const progress of [.02,.55,1.02]) {
      const entering = progress === .02;
      drawWorkingSqueegee(ctx,cell,{
        type:'row',index:2,progress,rawProgress:entering ? .013 : progress*.7,
        lift:entering ? .8 : 0,load:progress
      },null,9,theme);
    }
    drawWetPile(ctx,cell,160,.84);
    createImageBitmap(scratch).then(image=>image.close()).catch(()=>{});
  }

  function drawWorkingSqueegee(ctx, cell, stroke, tint, reachCells, theme) {
    const travel = Math.max(0, Math.min(1, stroke.progress));
    const lift = stroke.lift;
    const pressure = 1 - lift;
    const spill = Math.max(0, Math.min(1, (1.048 - stroke.progress) / 0.065));
    const mudTile = getMudFluidTile(theme);
    const foams = getTintedFoams(theme);

    ctx.save();
    ctx.globalAlpha *= Math.min(1, stroke.rawProgress * 23, (1 - stroke.rawProgress) * 16);
    ctx.scale(cell, cell);

    // 真实摄影材质动态流体泥泡墙：底层流动湿泥贴图 + 22 颗翻滚三色阶摄影泡沫粒（零矢量穿帮！）
    const volume = pressure * spill * (0.34 + 0.72 * stroke.load + 0.32 * travel);
    if (volume > 0.01) {
      const edge = [];
      for (let i = 0; i <= 24; i++) {
        const f = i / 24;
        const lip = Math.pow(Math.sin(f * Math.PI), 0.42);
        const eddy = 0.88 + 0.20 * Math.sin(f * 13 + travel * 20) + 0.10 * Math.sin(f * 27 - travel * 13);
        edge.push([0.03 + volume * lip * eddy, (f - 0.5) * (1.14 + volume * 0.42)]);
      }

      // 1. 流体暗接触影
      ctx.beginPath();
      ctx.moveTo(0, edge[0][1] * 1.05);
      for (const pt of edge) ctx.lineTo(pt[0] * 1.18 + 0.04, pt[1] * 1.05 + 0.03);
      ctx.lineTo(0, edge[edge.length - 1][1] * 1.05);
      ctx.closePath();
      ctx.fillStyle = 'rgba(18, 11, 5, 0.36)';
      ctx.fill();

      // 2. 动态液体涌浪：内部填充实时向前滚动的真实湿泥贴图！
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-0.02, edge[0][1]);
      for (const pt of edge) ctx.lineTo(pt[0] * 1.14, pt[1]);
      ctx.lineTo(-0.02, edge[edge.length - 1][1]);
      ctx.closePath();
      ctx.clip();

      if (mudTile && stroke.load > 0.08) {
        ctx.save();
        const pat = ctx.createPattern?.(mudTile, 'repeat') || '#77554a';
        const tileScale = 1 / (cell * 2.2);
        // 纹理随推子推进实时向前滚动翻涌！
        ctx.translate(travel * 1.65, Math.sin(travel * 10) * 0.08);
        ctx.scale(tileScale, tileScale);
        ctx.fillStyle = pat;
        ctx.fillRect(-cell * 8, -cell * 4, cell * 16, cell * 8);
        ctx.restore();
      } else {
        ctx.fillStyle = 'rgba(126, 158, 158, 0.86)';
        ctx.fillRect(-0.1, -1, 2.5, 2);
      }

      // 油亮湿润液体曲面反光
      const wetGloss = ctx.createLinearGradient(0, -0.55, volume * 1.1, 0.55);
      wetGloss.addColorStop(0, 'rgba(255, 252, 240, 0.34)');
      wetGloss.addColorStop(0.45, 'rgba(255, 250, 236, 0.06)');
      wetGloss.addColorStop(1, 'rgba(20, 12, 6, 0.42)');
      ctx.fillStyle = wetGloss;
      ctx.fillRect(-0.1, -1, 2.5, 2);
      ctx.restore();

      // 3. 22 颗实时翻滚的摄影级三色阶泥泡粒（前排深褐泥泡 -> 中排拿铁混色泡 -> 贴刃纯白奶油泡）
      if (foams) {
        const count = 22;
        for (let i = 0; i < count; i++) {
          const layer = i < 7 ? 0 : (i < 15 ? 1 : 2); // 0=leading muddy, 1=mid latte, 2=blade white
          const rowFrac = ((i * 0.37 + 0.11) % 1) - 0.5;
          const ySpan = 0.94 + volume * 0.24;
          const py = rowFrac * ySpan + Math.sin(travel * 16 + i * 2.1) * 0.04;
          const depthBase = layer === 0 ? 0.68 : (layer === 1 ? 0.36 : 0.14);
          const px = 0.03 + volume * (depthBase + 0.14 * Math.sin(travel * 18 + i * 1.7));
          const sz = Math.min(0.62, (0.20 + volume * (layer === 2 ? 0.34 : 0.40)) * (0.82 + 0.28 * Math.cos(i * 2.3)));
          const sprite = layer === 0
            ? (stroke.load > 0.15 ? foams.muddy : foams.latte)
            : (layer === 1 ? (stroke.load > 0.10 ? foams.latte : foams.white) : foams.white);

          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(i * 1.35 + travel * (9 + (i % 4) * 3) * (i % 2 ? 1 : -1));
          ctx.globalAlpha = layer === 0 ? 0.88 : (layer === 1 ? 0.90 : 0.95);
          ctx.drawImage(sprite, -sz * 0.5, -sz * 0.5, sz, sz);
          ctx.restore();
        }
      }
    }

    // Blade contact stays at x=0 as the rubber compresses.
    const spread = .58 + .045 * pressure;
    roundRect(ctx,-.65+lift*.15,-spread+.08+lift*.16,.73,spread*2,.13);
    ctx.fillStyle = 'rgba(17,34,42,.38)';
    ctx.fill();
    ctx.translate(-lift*.10,-lift*.09);
    ctx.drawImage(bladeHead,-.8,-1.2*spread,1,2.4*spread);

    // The glove follows the head; extend only the sleeve past the edge of the board.
    ctx.translate(-.34,0);
    ctx.scale(-1,1);
    // Pivot the handle toward the board interior so the cleaned strip stays visible.
    const direction = (stroke.type === 'row' ? 1 : -1) * (stroke.index < 4 ? 1 : -1);
    const angle = direction * (.37 - .14 * travel + .06 * lift);
    ctx.rotate(angle);
    reachCells /= Math.cos(angle);
    const grip = getAsset('cleanerGrip');
    const gripWidth = 3.35;
    const stem = 1.55;
    if (grip) {
      const gripHeight = gripWidth * (grip.naturalHeight || grip.height) / (grip.naturalWidth || grip.width);
      const top = -gripHeight * .53;
      const sleeve = reachCells - stem - gripWidth;
      if (sleeve > 0) {
        ctx.drawImage(grip,(grip.naturalWidth || grip.width)*.93,0,(grip.naturalWidth || grip.width)*.05,(grip.naturalHeight || grip.height),
          stem+gripWidth-.02,top,sleeve+.02,gripHeight);
      }
    } else {
      ctx.fillStyle = "#35495b";
      ctx.fillRect(0,-.08,reachCells,.16);
    }
    ctx.drawImage(bladeArm,-.25,-.75,5.5,1.5);
    ctx.restore();
  }

  // Grand Final Rinse Squeegee (clean straight-pole high-res scraper + realistic mud-foam wave, zero cartoon circles!)
  function drawSqueegee(ctx, x, y, length, orientation, progress, mudLoad, mudTint, handX, handY, liftZ) {
    const lift = liftZ || 0;
    const headScale = 1 + lift * 0.08;
    const halfL = length * 0.51;
    const bladeThick = orientation === 'grand' ? 22 : Math.max(12, length * 0.12);
    const load = Math.max(0.18, Math.min(1.15, mudLoad || (0.22 + progress * 0.9)));
    const tint = mudTint || 'rgba(54, 37, 22, 0.84)';

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(headScale, headScale);
    if (orientation === 'horizontal') {
      ctx.rotate(-Math.PI / 2);
    }

    // 1. Tight Contact AO shadow pressed into wool right under rubber lip
    ctx.fillStyle = 'rgba(18, 11, 6, ' + (0.38 * (1 - lift * 0.65)) + ')';
    roundRect(ctx, -halfL + 2, 2 + lift * 10, halfL * 2 - 4, bladeThick * 0.72, 6);
    ctx.fill();

    // 2. Realistic compact surging rinse water + photorealistic foam wave directly IN FRONT (local +Y) of blade
    if (lift < 0.6) {
      const waveDepth = (orientation === 'grand' ? 26 : bladeThick * 1.1) * (0.65 + load * 0.65);
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - lift * 1.5);

      // Leading glossy dark rinse surge band
      const surgeGrad = ctx.createLinearGradient(0, 0, 0, waveDepth * 1.45);
      surgeGrad.addColorStop(0, 'rgba(244, 248, 246, 0.92)');
      surgeGrad.addColorStop(0.32, tint);
      surgeGrad.addColorStop(0.75, 'rgba(68, 52, 36, 0.55)');
      surgeGrad.addColorStop(1, 'rgba(68, 52, 36, 0)');
      ctx.fillStyle = surgeGrad;
      ctx.beginPath();
      ctx.moveTo(-halfL, 2);
      for (let i = 0; i <= 24; i++) {
        const f = i / 24;
        const bx = -halfL + f * halfL * 2;
        const ripple = Math.sin(f * Math.PI * 7 + progress * 24) * 4.5 + Math.cos(f * Math.PI * 13 - progress * 15) * 2.5;
        const arch = Math.pow(Math.sin(f * Math.PI), 0.35);
        ctx.lineTo(bx, 6 + waveDepth * arch + ripple);
      }
      ctx.lineTo(halfL, 2);
      ctx.closePath();
      ctx.fill();

      // Photorealistic foam puffs rolling along the blade lip
      const extFoamWave = getAsset('foamSuds');
      if (extFoamWave) {
        const count = orientation === 'grand' ? 12 : 6;
        for (let i = 0; i < count; i++) {
          const f = (i + 0.5) / count;
          const bx = -halfL * 0.92 + f * halfL * 1.84;
          const sz = (orientation === 'grand' ? 34 : 24) * (0.85 + 0.25 * Math.sin(i * 2.1 + progress * 16));
          ctx.globalAlpha = 0.78 * (1 - lift * 1.4);
          ctx.drawImage(extFoamWave, bx - sz * 0.5, 2 + Math.sin(i * 1.7 + progress * 18) * 3, sz, sz * 0.72);
        }
      }
      ctx.restore();
    }

    // 3. High-res straight-pole squeegee asset (blade cleanly aligned at y=0, straight pole extending up!)
    const extSq = getAsset('squeegee');
    if (extSq) {
      const drawW = halfL * 2;
      const drawH = Math.min(drawW * ((extSq.naturalHeight || extSq.height) / (extSq.naturalWidth || extSq.width)), orientation === 'grand' ? 420 : 320);
      ctx.drawImage(extSq, -halfL, -drawH + 8, drawW, drawH);
      ctx.restore();
      return;
    }

    // Procedural fallback rail
    ctx.fillStyle = '#144952';
    roundRect(ctx, -halfL, 2, halfL * 2, bladeThick * 0.48, 3);
    ctx.fill();
    const bodyGrad = ctx.createLinearGradient(0, -bladeThick * 0.7, 0, bladeThick * 0.2);
    bodyGrad.addColorStop(0, '#eef7f9');
    bodyGrad.addColorStop(0.42, '#59b9c3');
    bodyGrad.addColorStop(1, '#26727c');
    ctx.fillStyle = bodyGrad;
    roundRect(ctx, -halfL, -bladeThick * 0.62, halfL * 2, bladeThick * 0.8, 5);
    ctx.fill();
    ctx.restore();
  }

  // 2A: Long-Handle Electric Rotary Floor Scrubber with Human-Anchored 3D Tapered Pole + Separated Shadow!
  function drawLongHandleScrubber(ctx, x, y, radius, spinAngle, handX, handY, liftZ, alpha) {
    const lift = liftZ || 0;
    const sc = 1 + lift * 0.1;

    ctx.save();
    if (alpha !== undefined) ctx.globalAlpha = alpha;

    // 1. Scrubber base & foam ring at (x, y)
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);

    // Contact AO shadow pressed into mud
    ctx.beginPath();
    ctx.arc(3 + lift * 8, 6 + lift * 12, radius * 1.06, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(16, 12, 8, ' + (0.36 * (1 - lift * 0.55)) + ')';
    ctx.fill();

    // Churning whipped soap foam halo around brush (uses photorealistic foam asset when loaded!)
    const extFoamHalo = getAsset('foamSuds');
    const foamR = radius * 1.28;
    const haloCount = extFoamHalo ? 10 : 16;
    for (let i = 0; i < haloCount; i++) {
      const a = spinAngle * 1.25 + (Math.PI * 2 * i) / haloCount;
      const dist = foamR * (0.78 + 0.16 * Math.sin(spinAngle * 3 + i));
      const r = radius * (0.28 + 0.08 * Math.cos(i * 2.1));
      if (extFoamHalo) {
        const sz = r * 2.4;
        ctx.save();
        ctx.translate(Math.cos(a) * dist, Math.sin(a) * dist);
        ctx.rotate(a);
        ctx.globalAlpha = 0.88;
        ctx.drawImage(extFoamHalo, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      } else {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.94)' : 'rgba(204, 243, 250, 0.86)';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * dist, Math.sin(a) * dist, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const extBrush = getAsset('scrubberBrush');
    const extBody = getAsset('scrubberBody');

    if (extBody) {
      ctx.save();
      ctx.rotate(spinAngle * 0.85);
      const hs = radius * 2.25;
      ctx.drawImage(extBody, -hs * 0.5, -hs * 0.5, hs, hs);
      ctx.restore();
    } else {
      ctx.save();
      ctx.rotate(spinAngle);
      if (extBrush) {
        const bs = radius * 2.3;
        ctx.drawImage(extBrush, -bs * 0.5, -bs * 0.5, bs, bs);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, radius * 1.08, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(242, 251, 253, 0.9)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(78, 174, 186, 0.52)';
        ctx.lineWidth = radius * 0.15;
        ctx.setLineDash([radius * 0.34, radius * 0.18]);
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.96, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      const hood = ctx.createRadialGradient(-radius * 0.24, -radius * 0.24, radius * 0.08, 0, 0, radius * 0.82);
      hood.addColorStop(0, '#aef0f4');
      hood.addColorStop(0.45, '#59b9c3');
      hood.addColorStop(1, '#2b7882');
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.82, 0, Math.PI * 2);
      ctx.fillStyle = hood;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.42, 0, Math.PI * 2);
      ctx.fillStyle = '#eaf2f5';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#9bb5bc';
      ctx.stroke();

      ctx.save();
      ctx.rotate(-spinAngle * 1.5);
      ctx.strokeStyle = '#3f95a0';
      ctx.lineWidth = Math.max(3, radius * 0.09);
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const a = (Math.PI * 2 * i) / 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * radius * 0.28, Math.sin(a) * radius * 0.28);
        ctx.stroke();
      }
      ctx.restore();

      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.14, 0, Math.PI * 2);
      ctx.fillStyle = '#fff';
      ctx.fill();
    }
    ctx.restore();

    // 2. Rigid 3D Tapered Chrome Pole (fixed length & fixed grip — ZERO stretching!)
    const poleAngle = Math.atan2((handY !== undefined ? handY : y + 210) - y, (handX !== undefined ? handX : x + 280) - x);
    draw3DPole(ctx, x + radius * 0.25, y + radius * 0.18, poleAngle, 460, Math.max(5.5, radius * 0.13), Math.max(15, radius * 0.36), 1.05 + lift * 0.5, '#49b5c0', 110, 195);

    ctx.restore();
  }

  // 2B: Back-Side High-Pressure Power Washer (Human-Anchored Wrist Pivot + 3D Tapered Lance + Separated Shadow!)
  function drawPowerWasherJet(ctx, handX, handY, targetX, targetY, fanWidth, time, alpha) {
    const dx = targetX - handX;
    const dy = targetY - handY;
    const totalDist = Math.max(80, Math.hypot(dx, dy));
    const ux = dx / totalDist;
    const uy = dy / totalDist;
    const angle = Math.atan2(dy, dx);

    // Brass nozzle sits ~105px back along the aiming ray from the impact zone on the carpet
    const jetLen = Math.min(115, totalDist * 0.44);
    const nozzleX = targetX - ux * jetLen;
    const nozzleY = targetY - uy * jetLen;

    ctx.save();
    if (alpha !== undefined) ctx.globalAlpha = alpha;

    // 1. High-pressure white fan-shaped water jet sheet from nozzle -> carpet impact
    ctx.save();
    ctx.translate(nozzleX, nozzleY);
    ctx.rotate(angle);

    const extJet = getAsset('washerJet');
    if (extJet) {
      const jitterY = Math.sin(time * 68) * 2.5;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.drawImage(extJet, -2, -fanWidth * 0.58 + jitterY, jetLen + 14, fanWidth * 1.16);
      // Bright impact splash mist where pressurized water hits the burlap backing
      const impGrad = ctx.createRadialGradient(jetLen, 0, 2, jetLen, 0, fanWidth * 0.56);
      impGrad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
      impGrad.addColorStop(0.55, 'rgba(218, 248, 255, 0.35)');
      impGrad.addColorStop(1, 'rgba(218, 248, 255, 0)');
      ctx.fillStyle = impGrad;
      ctx.beginPath();
      ctx.ellipse(jetLen, 0, 18, fanWidth * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      const jitter = Math.sin(time * 75) * 3;
      const jetGrad = ctx.createLinearGradient(0, 0, jetLen, 0);
      jetGrad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
      jetGrad.addColorStop(0.55, 'rgba(220, 248, 255, 0.80)');
      jetGrad.addColorStop(0.92, 'rgba(255, 255, 255, 0.90)');
      jetGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');

      ctx.fillStyle = jetGrad;
      ctx.beginPath();
      ctx.moveTo(4, -3);
      ctx.lineTo(jetLen, -fanWidth * 0.52 + jitter);
      ctx.lineTo(jetLen + 9, 0);
      ctx.lineTo(jetLen, fanWidth * 0.52 - jitter);
      ctx.lineTo(4, 3);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.lineWidth = 1.6;
      for (let i = -4; i <= 4; i++) {
        const spread = (i / 4) * fanWidth * 0.44;
        const offset = ((time * 18 + i * 0.37) % 1) * 18;
        ctx.beginPath();
        ctx.moveTo(8 + offset, (i / 4) * 2);
        ctx.lineTo(jetLen - 4, spread);
        ctx.stroke();
      }

      ctx.fillStyle = 'rgba(246, 253, 255, 0.92)';
      ctx.beginPath();
      ctx.ellipse(jetLen, 0, 9, fanWidth * 0.54, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 2. Rigid 3D Tapered Stainless Steel Lance (fixed length & fixed grip — ZERO stretching!)
    const backAngle = angle + Math.PI;
    draw3DPole(ctx, nozzleX, nozzleY, backAngle, 420, 5.5, 14.5, 1.25, '#2b8691', 125, 205);

    // Brass fan-nozzle tip right at (nozzleX, nozzleY)
    ctx.save();
    ctx.translate(nozzleX, nozzleY);
    ctx.rotate(angle);
    const brass = ctx.createLinearGradient(0, -8, 0, 8);
    brass.addColorStop(0, '#ffe399');
    brass.addColorStop(0.5, '#d49d3a');
    brass.addColorStop(1, '#8c5e14');
    ctx.fillStyle = brass;
    roundRect(ctx, -12, -8, 18, 16, 4);
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  function drawImpact(ctx, x, y, cell, impact) {
    const t = (impact.age - impact.delay) / .72;
    const reach = impact.cross ? 5 : 3.6;
    const r = cell * (t < 0 ? .34 - t*3 : .34 + reach * (1-(1-t)**2));
    ctx.save();
    ctx.translate(x,y);
    ctx.globalAlpha = t < 0 ? .7 : (1-t)**1.35;
    ctx.strokeStyle = '#74faff';
    ctx.lineWidth = cell * .18;
    ctx.beginPath();
    ctx.arc(0,0,r,0,Math.PI*2);
    ctx.stroke();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = cell * .065;
    ctx.stroke();
    if (t >= 0) {
      const sprite = bubbleSprite();
      for (let i=0; i<72; i++) {
        const a = i * Math.PI / 36;
        const d = r + cell * .18 * Math.sin(31*i);
        const s = cell * (.23 + .16 * Math.cos(7*i));
        ctx.drawImage(sprite,Math.cos(a)*d-s/2,Math.sin(a)*d-s/2,s,s);
      }
      if (impact.cross) {
        ctx.fillStyle = '#fff';
        for (let i=0;i<4;i++) {
          ctx.rotate(Math.PI/2);
          ctx.beginPath();
          ctx.moveTo(r*1.35,0);
          ctx.lineTo(.6*r,-cell*.12);
          ctx.lineTo(.34*r,0);
          ctx.lineTo(.6*r,cell*.12);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  // Glossy pockets of slime cling to stubborn debris and leave with it.
  const gels = new Map();
  function slimeSprite(theme) {
    if (gels.has(theme)) return gels.get(theme);
    const canvas = createCanvas(128,128);
    const g = canvas.getContext('2d');
    const colors = theme === 'wine' ? ['#ffb08a','#ef4179','#771046']
      : theme === 'moss' ? ['#eaff80','#9db729','#45511a'] : ['#c6ff77','#50bc72','#12534f'];
    const gel = g.createRadialGradient(49,36,4,64,64,60);
    colors.forEach((color,i) => gel.addColorStop(i/2,color));
    g.fillStyle = gel;
    g.shadowColor = '#21102dcc';
    g.shadowBlur = 7;
    g.shadowOffsetY = 5;
    g.beginPath();
    g.moveTo(13,65);
    g.bezierCurveTo(2,40,30,13,50,19);
    g.bezierCurveTo(79,-4,89,31,102,32);
    g.bezierCurveTo(129,35,102,65,115,79);
    g.bezierCurveTo(123,108,78,99,66,111);
    g.bezierCurveTo(43,128,40,95,24,98);
    g.quadraticCurveTo(2,97,13,65);
    g.fill();
    g.shadowColor = 'transparent';
    g.fillStyle = '#ffffffc9';
    for (const [x,y,r] of [[31,32,10],[23,44,4],[75,19,6],[101,46,5],[48,101,4]]) {
      g.beginPath();
      g.ellipse(x,y,r,r*.44,-.55,0,Math.PI*2);
      g.fill();
    }
    gels.set(theme,canvas);
    return canvas;
  }

  function drawLivingDirt(ctx,item,x,y,cell,time,theme) {
    const t = time + item.rot * 4;
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(item.rot + .08*Math.sin(3*t));
    const size = cell * (1.13 + .08*Math.sin(t*3.4));
    ctx.drawImage(slimeSprite(theme),-size/2,-cell*.56,size,cell*1.12);
    if (item.bugs) {
      // Stagger the beetles' excursions from under the crust.
      for (let i=0;i<3;i++) {
        const k = t*2.8+i*2.1;
        ctx.save();
        ctx.rotate(i*2.1 + .24*Math.sin(k));
        ctx.translate(cell*(.38+.23*Math.sin(k)),0);
        ctx.scale(cell/80,cell/80);
        ctx.strokeStyle = '#27142a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let j=-1;j<=1;j++) {
          const dx = 3*Math.sin(7*k+j*2);
          ctx.moveTo(j*5+dx,-11);
          ctx.lineTo(j*4,0);
          ctx.lineTo(j*5-dx,11);
        }
        ctx.stroke();
        ctx.fillStyle = '#251326';
        ctx.beginPath();
        ctx.ellipse(0,0,10,7,0,0,Math.PI*2);
        ctx.fill();
        ctx.fillStyle = '#ff9950';
        ctx.fillRect(-5,-5,7,3);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  // A lost googly eye, partly submerged until the brush throws it free.
  // Painted at a fixed scale, then reused for every frame of the free rinse.
  let nozzleArt, chargeArt;
  function rinseNozzle() {
    if (nozzleArt) return nozzleArt;
    const art = nozzleArt = createCanvas(260,548);
    const g = art.getContext('2d');
    g.scale(2,2);
    g.translate(65,6);
    function sleeve(y,w,h,r,colors,outline=5) {
      const enamel = g.createLinearGradient(-w/2,0,w/2,0);
      colors.forEach((c,i)=>enamel.addColorStop(i/(colors.length-1),c));
      roundRect(g,-w/2,y,w,h,r);
      g.fillStyle = enamel;
      g.fill();
      g.strokeStyle = '#241044';
      g.lineWidth = outline;
      g.stroke();
    }
    const rubber = ['#281d59','#634088','#3c286a','#1f1748'];
    const chrome = ['#4391bd','#f7ffff','#95e8ff','#3076ab','#99edff'];
    const candy = ['#cd165c','#ff9ccc','#ff3985','#ee1670','#ac135e'];
    const gold = ['#f68a14','#fff7a1','#ffdb38','#ff931c','#fc6920'];
    const body = ['#0187b9','#66fff8','#13e6ee','#00adce','#056bad'];
    sleeve(194,46,66,13,rubber);
    sleeve(160,64,76,13,body);
    sleeve(221,58,14,6,chrome,4);
    for (let i=0;i<3;i++) sleeve(170+i*15,67,13,6,rubber,3);
    sleeve(49,98,117,34,body,7);
    sleeve(142,83,24,11,gold);
    sleeve(10,62,48,8,chrome);
    sleeve(1,79,23,8,gold);
    sleeve(40,111,42,13,candy,7);
    for (let i=-2;i<=2;i++) {
      roundRect(g,i*19-4,48,8,25,4);
      g.fillStyle='#81104f9e';
      g.fill();
    }
    g.fillStyle='#fff9';
    roundRect(g,-42,89,7,35,4);
    g.fill();
    return art;
  }

  function lightningBubble() {
    if (chargeArt) return chargeArt;
    const art = chargeArt = createCanvas(156,156);
    const g = art.getContext('2d');
    g.translate(78,78);
    const film = g.createRadialGradient(-9,-11,3,0,0,65);
    for (const [stop,c] of [[0,'#1e3cbbcf'],[.54,'#034dceea'],[.76,'#00c7ff'],[.91,'#73fff9'],[1,'#ae5afb']]) {
      film.addColorStop(stop,c);
    }
    g.fillStyle=film;
    g.beginPath();
    g.arc(0,0,64,0,Math.PI*2);
    g.shadowColor='#170037';
    g.shadowBlur=8;
    g.shadowOffsetY=6;
    g.fill();
    g.shadowColor='transparent';
    g.strokeStyle='white';
    g.lineWidth=4;
    g.stroke();
    g.lineCap='round';
    for (const [a,b,color] of [[3.54,4.35,'#fff'],[.48,1.67,'#ffb2f3'],[2.16,2.77,'#87ffff']]) {
      g.beginPath();
      g.arc(0,0,53,a,b);
      g.strokeStyle=color;
      g.lineWidth=8;
      g.stroke();
    }
    g.beginPath();
    g.moveTo(6,-44); g.lineTo(-33,6); g.lineTo(-7,6); g.lineTo(-16,44);
    g.lineTo(35,-9); g.lineTo(9,-9); g.lineTo(26,-44); g.closePath();
    g.strokeStyle='#311159';
    g.lineWidth=12;
    g.lineJoin='round';
    g.stroke();
    const gold=g.createLinearGradient(0,-40,0,40);
    gold.addColorStop(0,'#fff792');
    gold.addColorStop(.48,'#ffda21');
    gold.addColorStop(1,'#ff7c00');
    g.fillStyle=gold;
    g.fill();
    g.lineWidth=3;
    g.strokeStyle='#fffdce';
    g.stroke();
    return art;
  }

  // Local origin is the impact point. The fan width follows the actual wash footprint.
  function drawWaterFan(ctx,length,width,time) {
    const TAU = 2*Math.PI;
    const half = width*.5;
    const sheet = ctx.createLinearGradient(0,0,0,length);
    sheet.addColorStop(0,'#bcffff44');
    sheet.addColorStop(.13,'#63f8ffbd');
    sheet.addColorStop(.55,'#15c6ffdf');
    sheet.addColorStop(.93,'#bffaff');
    sheet.addColorStop(1,'white');
    ctx.fillStyle=sheet;
    ctx.beginPath();
    ctx.moveTo(-half,0);
    ctx.quadraticCurveTo(0,-width*.21,half,0);
    ctx.lineTo(width*.067,length);
    ctx.lineTo(-width*.067,length);
    ctx.fill();
    ctx.lineCap='round';
    for (let i=0;i<27;i++) {
      const side = (i/13-1);
      const end = side*half;
      const t = (time*5.9+i*.381)%1;
      const head = i%6 === 0 ? 1 : Math.min(1,t+.2);
      const tail = i%6 === 0 ? 0 : Math.max(0,t-.34);
      ctx.beginPath();
      ctx.moveTo(end*(.12+.88*tail),length*(1-tail));
      ctx.lineTo(end*(.12+.88*head),length*(1-head));
      ctx.strokeStyle=i%3 ? '#fcffffb3':'#eefeffef';
      ctx.lineWidth=width*(i%3 ? .014 : .03);
      ctx.stroke();
    }
    // Breaking wave at the point of contact and little arcs of thrown water.
    const froth = bubbleSprite();
    for (let i=0;i<26;i++) {
      const u = i/25*2-1;
      const y = (u*u-.69)*width*.17 + width*.036*Math.sin(i*13+time*17);
      const size = width*(.15+.054*Math.sin(time*24+i*34));
      ctx.drawImage(froth,u*half-size/2,y-size/2,size,size);
    }
    for (let i=0;i<24;i++) {
      const a = Math.PI*(1.19*(i/23)-.095);
      const t = (time*(1.7+i%4*.35)+i*.618)%1;
      const d = width*(.44+t*(.11+.12*(i%3)));
      const x = Math.cos(a)*d;
      const y = -Math.sin(a)*d*.78 + t*t*width*.19;
      ctx.fillStyle = i%3 ? '#f9ffff' : '#72f6ff';
      const r = width*.025*(1-t);
      ctx.beginPath();
      ctx.ellipse(x,y,r,r*2.8,TAU*.25-a,0,TAU);
      ctx.fill();
    }
  }

  function drawRinse(ctx,layout,fw,time) {
    const {cell,rugX,rugY,rugSize,h} = layout;
    const x = fw.x, y = fw.y;
    for (const b of fw.bubbles) {
      const phase = time ? time*3.9+b.index : 0;
      const r = cell*(.64+.037*Math.cos(phase));
      const bx = rugX+b.u*rugSize, by = rugY+b.v*rugSize+cell*.075*Math.sin(phase);
      ctx.drawImage(lightningBubble(),bx-r,by-r,2*r,2*r);
    }
    ctx.save();
    ctx.translate(x,y);
    // Aim inward near the edges and shorten the lance near the bottom of a short screen.
    const angle = fw.holding ? Math.max(-.56, Math.min(.56,((x-rugX)/rugSize-.62)*1.55)) : -.32;
    ctx.rotate(angle);
    const length = Math.min(cell*2.32,Math.max(cell*.86,(h-y)*.62));
    if (fw.holding) drawWaterFan(ctx,length,cell*fw.reach*1.95,time);

    ctx.translate(0,length+(fw.holding ? 0 : Math.sin(time*3)*cell*.06));
    const scale = cell/100;
    ctx.scale(scale,scale);
    // Flexible hose attached to the grip.
    ctx.beginPath();
    ctx.moveTo(0,236);
    ctx.bezierCurveTo(0,400,92,365,80,554);
    ctx.bezierCurveTo(68,743,-12,781,0,h/scale*2);
    for (const [w,c] of [[40,'#1a1038'],[29,'#543489'],[10,'#8f69bc']]) {
      ctx.lineWidth=w;
      ctx.strokeStyle=c;
      ctx.stroke();
    }
    ctx.drawImage(rinseNozzle(),-65,-6,130,274);
    drawLostEye(ctx,0,112,76,angle,1,0,time);
    ctx.restore();
  }

  function drawLostEye(ctx,x,y,size,rot,alpha,lift,time) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x,y-lift*18);
    ctx.scale(size/100,size/100);
    ctx.rotate(rot*.35);
    const blink = time ? Math.max(.12, 1 - Math.max(0,Math.sin(time*1.8+rot)-.97)*32) : 1;
    ctx.scale(1,blink);
    for (const [cx,cy,r,color] of [[0,4,42,'#371739'],[0,0,39,'#ffebad'],[0,-3,36,'#fffbea'],
        [7*Math.sin(time*2+rot),0,26,'#5a2090'],[7*Math.sin(time*2+rot),0,19,'#1c1230'],[-6,-11,7,'white'],[8,7,3,'white']]) {
      ctx.fillStyle=color;
      ctx.beginPath();
      ctx.arc(cx,cy,r,0,Math.PI*2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawDebrisItem(ctx, kind, cx, cy, size, rot, alpha, liftZ, time = 0) {
    if (kind === 'lostEye') return drawLostEye(ctx,cx,cy,size,rot,alpha,liftZ,time);
    const img = getAsset(kind);
    if (!img) return;
    const lift = liftZ || 0;
    const scale = 1 + lift * 0.36;
    const aspect = (img.naturalWidth || img.width) / Math.max(1, (img.naturalHeight || img.height));
    const drawW = (aspect >= 1 ? size : size * aspect) * scale;
    const drawH = (aspect >= 1 ? size / aspect : size) * scale;

    ctx.save();
    if (alpha !== undefined) ctx.globalAlpha = alpha;

    // Embedded dark mud contact shadow (separates & softens as debris flies airborne!)
    ctx.save();
    ctx.translate(cx + 2 + lift * 16, cy + 4 + lift * 22);
    ctx.rotate(rot || 0);
    ctx.fillStyle = 'rgba(14, 9, 4, ' + (0.46 * Math.max(0.15, 1 - lift * 0.7)) + ')';
    ctx.beginPath();
    ctx.ellipse(0, 0, drawW * 0.44, drawH * 0.40, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Debris sprite lifted slightly upward when airborne
    ctx.translate(cx, cy - lift * 18);
    ctx.rotate(rot || 0);
    ctx.drawImage(img, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
    ctx.restore();
  }

  return {
    RUG_PALETTES: RUG_PALETTES,
    createRugCanvas: createRugCanvas,
    createRugBackCanvas: createRugBackCanvas,
    drawRugFringe: drawRugFringe,
    drawWashBayDrain: drawWashBayDrain,
    createSoakFilmCanvas: createSoakFilmCanvas,
    paintSpill, createMudLayers,
    createDeckCanvas: createDeckCanvas,
    createHomeFoam,
    drawFoamPiece: drawFoamPiece,
    drawImpact, drawLivingDirt, drawDebrisItem,
    drawWetPile: drawWetPile,
    drawRunoff: drawRunoff,
    drawFinaleRunoff: drawFinaleRunoff,
    warmSqueegee, prepareSqueegee, drawWorkingSqueegee,
    drawSqueegee: drawSqueegee,
    drawLongHandleScrubber: drawLongHandleScrubber,
    drawPowerWasherJet: drawPowerWasherJet,
    drawRinse, bubbleSprite,
    clearFoamCache() {foamSpriteCache.clear();foamPixels=0;},
    roundRect: roundRect
  };
})();
