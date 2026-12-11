import * as THREE from 'three';
import { formatDateVN, getProductById } from '../data/products.js';
import { cloneKayKitAsset, cloneRebuildAsset, hasKayKitAsset, hasRebuildAsset } from './assetRegistry.js';

const frontTextureCache = new Map();
const backTextureCache = new Map();

function drawPattern(ctx, w, h, stripe, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.16;
  if (stripe === 'watermelon_rind') {
    ctx.fillStyle = '#1b8a5a';
    ctx.globalAlpha = 0.26;
    for (const sx of [16, w - 50]) {
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      for (let y = 0; y <= h; y += 32) ctx.lineTo(sx + Math.sin(y * 0.05) * 10, y);
      for (let y = h; y >= 0; y -= 32) ctx.lineTo(sx + 28 + Math.sin(y * 0.05) * 10, y);
      ctx.closePath();
      ctx.fill();
    }
  } else if (stripe === 'wave') {
    for (let y = 30; y < h; y += 72) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= w; x += 32) ctx.lineTo(x, y + Math.sin(x * 0.04) * 14);
      ctx.lineTo(w, y + 24);
      ctx.lineTo(0, y + 24);
      ctx.closePath();
      ctx.fill();
    }
  } else if (stripe === 'dots') {
    for (let y = 24; y < h; y += 48) {
      for (let x = 24; x < w; x += 48) {
        ctx.beginPath();
        ctx.arc(x + ((y / 48) % 2) * 18, y, 10, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (stripe === 'diagonal') {
    for (let i = -h; i < w + h; i += 52) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 20, 0);
      ctx.lineTo(i + 20 - h * 0.45, h);
      ctx.lineTo(i - h * 0.45, h);
      ctx.closePath();
      ctx.fill();
    }
  } else if (stripe === 'chevron') {
    for (let y = 0; y < h; y += 56) {
      ctx.beginPath();
      ctx.moveTo(0, y + 20);
      ctx.lineTo(w * 0.25, y);
      ctx.lineTo(w * 0.5, y + 20);
      ctx.lineTo(w * 0.75, y);
      ctx.lineTo(w, y + 20);
      ctx.lineTo(w, y + 34);
      ctx.lineTo(w * 0.75, y + 14);
      ctx.lineTo(w * 0.5, y + 34);
      ctx.lineTo(w * 0.25, y + 14);
      ctx.lineTo(0, y + 34);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    ctx.fillRect(0, h * 0.14, w, 28);
    ctx.fillRect(0, h * 0.8, w, 28);
  }
  ctx.restore();
}

function drawKawaiiFace(ctx, x, y, scale = 1, sleepy = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(255, 118, 148, 0.65)';
  ctx.beginPath();
  ctx.ellipse(-18, 6, 7, 4.5, 0, 0, Math.PI * 2);
  ctx.ellipse(18, 6, 7, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1b2838';
  ctx.strokeStyle = '#1b2838';
  ctx.lineWidth = 3;
  if (sleepy) {
    for (const sx of [-11, 11]) {
      ctx.beginPath();
      ctx.arc(sx, -2, 5, 0, Math.PI);
      ctx.stroke();
    }
  } else {
    for (const sx of [-11, 11]) {
      ctx.beginPath();
      ctx.arc(sx, -3, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sx - 1.4, -4.5, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1b2838';
    }
  }

  ctx.strokeStyle = '#d62828';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 3, 6.5, 0.15, Math.PI - 0.15);
  ctx.stroke();
  ctx.restore();
}

function drawFoodIllustration(ctx, cx, cy, product) {
  const { art, secondary, accent } = product.palette;
  ctx.save();
  ctx.translate(cx, cy);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.beginPath();
  ctx.arc(0, 0, 74, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = accent;
  ctx.stroke();

  ctx.fillStyle = '#ffd166';
  for (const [sx, sy, sr] of [[-52, -40, 7], [54, -36, 6], [48, 44, 5]]) {
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  if (art === 'cloud_cow') {
    ctx.fillStyle = '#d8f3ff';
    ctx.beginPath();
    ctx.arc(-22, 6, 22, 0, Math.PI * 2);
    ctx.arc(22, 6, 22, 0, Math.PI * 2);
    ctx.arc(0, -10, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0, 6, 32, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b2d42';
    ctx.beginPath();
    ctx.ellipse(-26, -16, 10, 6, -0.5, 0, Math.PI * 2);
    ctx.ellipse(26, -16, 10, 6, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffcad4';
    ctx.beginPath();
    ctx.ellipse(0, 14, 15, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    drawKawaiiFace(ctx, 0, -2, 0.95);
  } else if (art === 'sunny_drop' || art === 'star_moon' || art === 'water_drop') {
    ctx.fillStyle = art === 'water_drop' ? '#48cae4' : secondary;
    ctx.beginPath();
    ctx.moveTo(0, -44);
    ctx.bezierCurveTo(38, -2, 40, 42, 0, 42);
    ctx.bezierCurveTo(-40, 42, -38, -2, 0, -44);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(-12, -4, 6, 14, 0.35, 0, Math.PI * 2);
    ctx.fill();
    drawKawaiiFace(ctx, 0, 12, 0.95, art === 'star_moon');
  } else if (art === 'meadow') {
    ctx.fillStyle = '#74c69d';
    ctx.beginPath();
    ctx.arc(0, 26, 36, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#2d6a4f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-22, -26, 44, 54, 10);
    ctx.fill();
    ctx.stroke();
    drawKawaiiFace(ctx, 0, 2, 0.9);
  } else if (art === 'strawberry') {
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.moveTo(0, 42);
    ctx.bezierCurveTo(-44, 22, -38, -26, 0, -22);
    ctx.bezierCurveTo(38, -26, 44, 22, 0, 42);
    ctx.fill();
    ctx.fillStyle = '#2ec4b6';
    ctx.beginPath();
    ctx.ellipse(0, -26, 26, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3b0';
    for (const [sx, sy] of [[-18, -6], [18, -6], [-16, 16], [16, 16], [0, 26]]) {
      ctx.beginPath();
      ctx.arc(sx, sy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    drawKawaiiFace(ctx, 0, 4, 0.9);
  } else if (art === 'mango') {
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath();
    ctx.moveTo(-6, -38);
    ctx.bezierCurveTo(38, -34, 40, 26, 8, 38);
    ctx.bezierCurveTo(-18, 46, -38, 16, -24, -10);
    ctx.bezierCurveTo(-18, -26, -20, -38, -6, -38);
    ctx.fill();
    ctx.fillStyle = '#2b9348';
    ctx.beginPath();
    ctx.ellipse(14, -36, 15, 7, -0.45, 0, Math.PI * 2);
    ctx.fill();
    drawKawaiiFace(ctx, 2, 4, 0.92);
  } else if (art === 'orange') {
    ctx.fillStyle = '#fb8500';
    ctx.beginPath();
    ctx.arc(-6, 2, 33, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b9348';
    ctx.beginPath();
    ctx.ellipse(6, -32, 14, 7, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffb703';
    ctx.beginPath();
    ctx.arc(24, 18, 22, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(24, 18, 17, 0, Math.PI);
    ctx.fill();
    drawKawaiiFace(ctx, -6, 4, 0.88);
  } else if (art === 'peach') {
    ctx.fillStyle = '#ff857a';
    ctx.beginPath();
    ctx.moveTo(0, 38);
    ctx.bezierCurveTo(-44, 16, -38, -32, 0, -20);
    ctx.bezierCurveTo(38, -32, 44, 16, 0, 38);
    ctx.fill();
    ctx.fillStyle = '#52b788';
    ctx.beginPath();
    ctx.ellipse(14, -28, 15, 7, -0.4, 0, Math.PI * 2);
    ctx.fill();
    drawKawaiiFace(ctx, 0, 6, 0.92);
  } else if (art === 'lemon_honey') {
    ctx.fillStyle = '#ffca3a';
    ctx.beginPath();
    ctx.ellipse(0, 6, 38, 28, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f4a261';
    ctx.beginPath();
    ctx.arc(0, -14, 24, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#e0f7ff';
    ctx.beginPath();
    ctx.ellipse(-22, -22, 12, 7, -0.6, 0, Math.PI * 2);
    ctx.ellipse(22, -22, 12, 7, 0.6, 0, Math.PI * 2);
    ctx.fill();
    drawKawaiiFace(ctx, 0, 8, 0.9);
  } else if (art === 'purple_grain') {
    ctx.fillStyle = '#e0c3fc';
    ctx.beginPath();
    ctx.arc(0, 4, 34, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#7b2cbf';
    ctx.beginPath();
    ctx.ellipse(0, 4, 32, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(16, -32, 7, 34);
    drawKawaiiFace(ctx, 0, 18, 0.8);
  } else if (art === 'grape') {
    ctx.fillStyle = secondary;
    for (const [gx, gy] of [[-18, -14], [0, -16], [18, -14], [-11, 4], [11, 4], [0, 22]]) {
      ctx.beginPath();
      ctx.arc(gx, gy, 13, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#40916c';
    ctx.fillRect(-4, -40, 8, 16);
    drawKawaiiFace(ctx, 0, 2, 0.85);
  } else if (art === 'watermelon') {
    ctx.fillStyle = '#1b8a5a';
    ctx.beginPath();
    ctx.arc(-28, -14, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f4c35';
    ctx.lineWidth = 3.2;
    for (const ox of [-35, -28, -21]) {
      ctx.beginPath();
      ctx.moveTo(ox, -31);
      ctx.lineTo(ox, 3);
      ctx.stroke();
    }
    ctx.fillStyle = '#40916c';
    ctx.beginPath();
    ctx.ellipse(-28, -37, 8, 4.5, -0.45, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1b8a5a';
    ctx.beginPath();
    ctx.moveTo(6, -38);
    ctx.lineTo(48, 24);
    ctx.quadraticCurveTo(6, 46, -36, 24);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f8fff8';
    ctx.beginPath();
    ctx.moveTo(6, -31);
    ctx.lineTo(41, 20);
    ctx.quadraticCurveTo(6, 38, -29, 20);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#e63946';
    ctx.beginPath();
    ctx.moveTo(6, -24);
    ctx.lineTo(35, 16);
    ctx.quadraticCurveTo(6, 31, -23, 16);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#1b2838';
    for (const [sx, sy] of [[-7, 13], [19, 13], [6, -9]]) {
      ctx.beginPath();
      ctx.ellipse(sx, sy, 2.3, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    drawKawaiiFace(ctx, 6, 5, 0.72);
  } else if (art === 'guava') {
    ctx.fillStyle = '#52b788';
    ctx.beginPath();
    ctx.arc(0, 6, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff758f';
    ctx.beginPath();
    ctx.arc(0, 6, 27, 0, Math.PI * 2);
    ctx.fill();
    drawKawaiiFace(ctx, 0, 6, 0.9);
  } else if (art === 'apple_slice') {
    for (const [sx, rot] of [[-16, -0.35], [16, 0.35]]) {
      ctx.save();
      ctx.translate(sx, 6);
      ctx.rotate(rot);
      ctx.fillStyle = '#e63946';
      ctx.beginPath();
      ctx.arc(0, 0, 24, Math.PI * 0.15, Math.PI * 0.85);
      ctx.fill();
      ctx.fillStyle = '#fff8dc';
      ctx.beginPath();
      ctx.arc(0, -2, 19, Math.PI * 0.15, Math.PI * 0.85);
      ctx.fill();
      ctx.restore();
    }
    drawKawaiiFace(ctx, 0, 12, 0.85);
  } else if (art === 'apple') {
    ctx.fillStyle = '#52b788';
    ctx.beginPath();
    ctx.arc(-12, 4, 24, 0, Math.PI * 2);
    ctx.arc(12, 4, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b9348';
    ctx.beginPath();
    ctx.ellipse(12, -28, 13, 6, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6b4c35';
    ctx.fillRect(-3, -36, 6, 14);
    drawKawaiiFace(ctx, 0, 6, 0.95);
  } else if (art === 'cheese_wedge') {
    ctx.fillStyle = '#ffb703';
    ctx.beginPath();
    ctx.moveTo(-38, 26);
    ctx.lineTo(38, 26);
    ctx.lineTo(18, -30);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fb8500';
    for (const [hx, hy] of [[-16, 16], [20, 14], [12, -12]]) {
      ctx.beginPath();
      ctx.arc(hx, hy, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
    drawKawaiiFace(ctx, 2, 6, 0.82);
  } else if (art === 'coconut') {
    ctx.fillStyle = '#6f4e37';
    ctx.beginPath();
    ctx.arc(0, 6, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0, -18, 24, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ef476f';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(8, -18);
    ctx.lineTo(22, -42);
    ctx.stroke();
    drawKawaiiFace(ctx, 0, 10, 0.9);
  } else if (art === 'wheat_bread') {
    ctx.fillStyle = '#b07237';
    ctx.beginPath();
    ctx.roundRect(-34, -18, 68, 52, 14);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-16, -16, 20, 0, Math.PI * 2);
    ctx.arc(16, -16, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8e3ba';
    ctx.beginPath();
    ctx.roundRect(-27, -12, 54, 40, 10);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-13, -12, 15, 0, Math.PI * 2);
    ctx.arc(13, -12, 15, 0, Math.PI * 2);
    ctx.fill();
    drawKawaiiFace(ctx, 0, 6, 0.9);
  } else if (art === 'cookie') {
    ctx.fillStyle = '#e09f3e';
    ctx.beginPath();
    ctx.arc(0, 2, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5c3a21';
    for (const [cx2, cy2] of [[-18, -16], [19, -12], [-20, 16], [18, 18], [0, -24]]) {
      ctx.beginPath();
      ctx.arc(cx2, cy2, 4.8, 0, Math.PI * 2);
      ctx.fill();
    }
    drawKawaiiFace(ctx, 0, 4, 0.92);
  } else if (art === 'granola') {
    ctx.save();
    ctx.rotate(-0.2);
    ctx.fillStyle = '#c88a3b';
    ctx.beginPath();
    ctx.roundRect(-38, -20, 76, 42, 12);
    ctx.fill();
    ctx.fillStyle = '#f4a261';
    ctx.fillRect(-32, -8, 64, 8);
    ctx.restore();
    drawKawaiiFace(ctx, 0, 4, 0.88);
  } else if (art === 'nuts') {
    ctx.fillStyle = '#9c6644';
    ctx.beginPath();
    ctx.ellipse(-18, 4, 15, 22, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7f5539';
    ctx.beginPath();
    ctx.ellipse(18, 6, 15, 21, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b08968';
    ctx.beginPath();
    ctx.arc(0, -4, 21, 0, Math.PI * 2);
    ctx.fill();
    drawKawaiiFace(ctx, 0, -2, 0.85);
  } else if (art === 'spoon_swirl') {
    ctx.fillStyle = '#8ecae6';
    ctx.beginPath();
    ctx.arc(0, 8, 34, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0, 6, 32, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a86ff';
    ctx.fillRect(14, -34, 7, 36);
    drawKawaiiFace(ctx, 0, 12, 0.85);
  } else if (art === 'passion') {
    ctx.fillStyle = '#7b2cbf';
    ctx.beginPath();
    ctx.arc(-8, 4, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffb703';
    ctx.beginPath();
    ctx.arc(14, 12, 24, 0, Math.PI * 2);
    ctx.fill();
    drawKawaiiFace(ctx, 14, 12, 0.78);
  } else if (art === 'walnut_milk') {
    ctx.fillStyle = '#a47148';
    ctx.beginPath();
    ctx.ellipse(-10, 4, 22, 26, -0.2, 0, Math.PI * 2);
    ctx.ellipse(12, 4, 22, 26, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 12, 20, 0, Math.PI * 2);
    ctx.fill();
    drawKawaiiFace(ctx, 0, 10, 0.85);
  } else if (art === 'blueberry') {
    ctx.fillStyle = '#4f46e5';
    for (const [bx, by, br] of [[-18, 6, 18], [18, 6, 18], [0, -8, 22]]) {
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.ellipse(0, -30, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    drawKawaiiFace(ctx, 0, -4, 0.82);
  } else if (art === 'cheese_stick') {
    ctx.fillStyle = '#ffb703';
    for (const [sx, rot] of [[-16, -0.15], [0, 0], [16, 0.15]]) {
      ctx.save();
      ctx.translate(sx, 2);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.roundRect(-9, -30, 18, 60, 7);
      ctx.fill();
      ctx.restore();
    }
    drawKawaiiFace(ctx, 0, 2, 0.8);
  } else if (art === 'wintermelon') {
    ctx.fillStyle = '#2d936c';
    ctx.beginPath();
    ctx.ellipse(0, 4, 24, 34, 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#95d5b2';
    ctx.beginPath();
    ctx.ellipse(-7, -8, 6, 14, 0.12, 0, Math.PI * 2);
    ctx.fill();
    drawKawaiiFace(ctx, 0, 6, 0.85);
  } else if (art === 'sponge_cake') {
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.roundRect(-34, -14, 68, 42, 12);
    ctx.fill();
    ctx.fillStyle = '#f4a261';
    ctx.beginPath();
    ctx.roundRect(-36, -22, 72, 16, 10);
    ctx.fill();
    drawKawaiiFace(ctx, 0, 8, 0.88);
  } else if (art === 'rice_cracker') {
    ctx.fillStyle = '#d4a373';
    ctx.beginPath();
    ctx.arc(0, 4, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#faedcd';
    for (const [rx, ry] of [[-14, -12], [14, -12], [-16, 14], [16, 14], [0, -22]]) {
      ctx.beginPath();
      ctx.arc(rx, ry, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    drawKawaiiFace(ctx, 0, 4, 0.88);
  } else {
    ctx.fillStyle = '#ff6d00';
    ctx.beginPath();
    ctx.arc(-14, 6, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2ec4b6';
    ctx.beginPath();
    ctx.arc(16, -6, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(4, 12, 24, 0, Math.PI * 2);
    ctx.fill();
    drawKawaiiFace(ctx, 4, 12, 0.85);
  }

  ctx.restore();
}

function drawStoragePictogram(ctx, x, y, storageType) {
  ctx.save();
  ctx.translate(x, y);

  ctx.fillStyle = storageType === 'fridge' ? '#dff4ff' : '#fff4db';
  ctx.strokeStyle = storageType === 'fridge' ? '#219ebc' : '#e09f3e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(-58, -38, 116, 76, 18);
  ctx.fill();
  ctx.stroke();

  if (storageType === 'fridge') {
    ctx.fillStyle = '#8ecae6';
    ctx.strokeStyle = '#023047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-40, -25, 32, 50, 6);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-40, -4);
    ctx.lineTo(-8, -4);
    ctx.stroke();

    ctx.strokeStyle = '#0077b6';
    ctx.lineWidth = 3.5;
    for (let a = 0; a < 3; a++) {
      ctx.save();
      ctx.translate(22, 0);
      ctx.rotate((a * Math.PI) / 3);
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.lineTo(16, 0);
      ctx.stroke();
      ctx.restore();
    }
  } else {
    ctx.fillStyle = '#f4a261';
    ctx.beginPath();
    ctx.moveTo(-40, 2);
    ctx.lineTo(-20, -18);
    ctx.lineTo(0, 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e76f51';
    ctx.fillRect(-35, 2, 28, 22);

    ctx.fillStyle = '#ffb703';
    ctx.beginPath();
    ctx.arc(24, -4, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d62828';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(10, -18);
    ctx.lineTo(38, 10);
    ctx.stroke();
  }

  ctx.restore();
}

function wrapCenterText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  const lines = [];
  let current = '';
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = w;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  const startY = y - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((line, idx) => {
    ctx.fillText(line, x, startY + idx * lineHeight);
  });
}

function getLabelTextures(product, maxAniso = 4) {
  const skuKey = product.skuId || product.id;
  const backKey = `${skuKey}__${product.mfgDate}__${product.expDate}__${product.storageType}`;

  let frontTex = frontTextureCache.get(skuKey);
  if (!frontTex) {
    const fCanvas = document.createElement('canvas');
    fCanvas.width = 512;
    fCanvas.height = 512;
    const fCtx = fCanvas.getContext('2d');

    fCtx.fillStyle = product.palette.primary;
    fCtx.fillRect(0, 0, 512, 512);
    drawPattern(fCtx, 512, 512, product.palette.stripe, product.palette.secondary);

    fCtx.strokeStyle = product.palette.secondary;
    fCtx.lineWidth = 14;
    fCtx.strokeRect(7, 7, 498, 498);

    // 1. HERO PRODUCT NAME AT TOP
    fCtx.fillStyle = 'rgba(255, 255, 255, 0.98)';
    fCtx.strokeStyle = product.palette.secondary;
    fCtx.lineWidth = 6;
    fCtx.beginPath();
    fCtx.roundRect(22, 20, 468, 128, 26);
    fCtx.fill();
    fCtx.stroke();

    fCtx.fillStyle = product.palette.text;
    fCtx.font = '900 46px Nunito, sans-serif';
    fCtx.textAlign = 'center';
    fCtx.textBaseline = 'middle';
    wrapCenterText(fCtx, product.name, 256, 84, 434, 48);

    // 2. LARGE FRUIT / FOOD CHARACTER ART
    drawFoodIllustration(fCtx, 256, 252, product);

    // 3. BRAND RIBBON
    fCtx.fillStyle = product.palette.secondary;
    fCtx.beginPath();
    fCtx.roundRect(56, 354, 400, 62, 31);
    fCtx.fill();
    fCtx.fillStyle = '#ffffff';
    fCtx.font = '800 31px Nunito, sans-serif';
    fCtx.fillText(product.brand.toUpperCase(), 256, 386);

    // 4. PRICE PILL
    fCtx.fillStyle = product.palette.accent;
    fCtx.beginPath();
    fCtx.roundRect(124, 432, 264, 52, 26);
    fCtx.fill();
    fCtx.fillStyle = '#ffffff';
    fCtx.font = '900 28px Nunito, sans-serif';
    fCtx.fillText(`${product.price} FOOD COINS`, 256, 459);

    frontTex = new THREE.CanvasTexture(fCanvas);
    frontTex.flipY = false;
    frontTex.colorSpace = THREE.SRGBColorSpace;
    frontTex.anisotropy = Math.min(8, maxAniso);
    frontTextureCache.set(skuKey, frontTex);
  }

  let backTex = backTextureCache.get(backKey);
  if (!backTex) {
    const bCanvas = document.createElement('canvas');
    bCanvas.width = 512;
    bCanvas.height = 512;
    const bCtx = bCanvas.getContext('2d');

    bCtx.fillStyle = product.palette.primary;
    bCtx.fillRect(0, 0, 512, 512);
    drawPattern(bCtx, 512, 512, product.palette.stripe, product.palette.secondary);

    bCtx.fillStyle = '#ffffff';
    bCtx.strokeStyle = product.palette.secondary;
    bCtx.lineWidth = 8;
    bCtx.beginPath();
    bCtx.roundRect(24, 24, 464, 464, 28);
    bCtx.fill();
    bCtx.stroke();

    bCtx.fillStyle = product.palette.secondary;
    bCtx.font = '800 28px Nunito, sans-serif';
    bCtx.textAlign = 'center';
    bCtx.fillText(`${product.brand} • ${product.name}`, 256, 66);

    bCtx.fillStyle = '#eaf5ff';
    bCtx.beginPath();
    bCtx.roundRect(48, 98, 416, 80, 18);
    bCtx.fill();
    bCtx.fillStyle = '#1d3557';
    bCtx.font = '800 25px Nunito, sans-serif';
    bCtx.fillText('NGÀY SẢN XUẤT (NSX)', 256, 122);
    bCtx.font = '900 35px Nunito, sans-serif';
    bCtx.fillText(formatDateVN(product.mfgDate), 256, 157);

    bCtx.fillStyle = '#fff4d6';
    bCtx.strokeStyle = '#ff9f1c';
    bCtx.lineWidth = 4;
    bCtx.beginPath();
    bCtx.roundRect(48, 194, 416, 88, 18);
    bCtx.fill();
    bCtx.stroke();
    bCtx.fillStyle = '#7c3f00';
    bCtx.font = '800 25px Nunito, sans-serif';
    bCtx.fillText('HẠN SỬ DỤNG (HSD)', 256, 220);
    bCtx.fillStyle = '#1f2d3d';
    bCtx.font = '900 39px Nunito, sans-serif';
    bCtx.fillText(formatDateVN(product.expDate), 256, 258);

    bCtx.fillStyle = '#4e6174';
    bCtx.font = '800 23px Nunito, sans-serif';
    bCtx.fillText('BIỂU TƯỢNG BẢO QUẢN', 256, 316);
    drawStoragePictogram(bCtx, 256, 392, product.storageType);

    backTex = new THREE.CanvasTexture(bCanvas);
    backTex.flipY = false;
    backTex.colorSpace = THREE.SRGBColorSpace;
    backTex.anisotropy = Math.min(8, maxAniso);
    backTextureCache.set(backKey, backTex);
  }

  return { frontTex, backTex };
}

/**
 * Explicit mapping of ALL 32 SKUs to our 24 distinct Blender 5.3.0 packaging GLBs,
 * with distinct proportion variants & body/cap tint rules so every product stands out!
 */
export const REBUILD_SKU_SPECS = {
  // Nhóm 1: Sữa & Sữa hạt
  milk_fresh_a: { asset: 'pack_gable_milk', bodyRole: 'primary', capRole: 'accent', accRole: 'secondary', scale: [1.35, 1.37, 1.35] },
  milk_fresh_b: { asset: 'pack_gable_milk', bodyRole: 'primary', capRole: 'secondary', accRole: 'accent', scale: [1.27, 1.32, 1.40], crestBadge: true },
  milk_fresh_c: { asset: 'pack_brick_tetra', bodyRole: 'primary', capRole: 'accent', accRole: 'secondary', scale: [1.26, 1.26, 1.26] },
  milk_strawberry: { asset: 'pack_straw_pouch', bodyRole: 'primary', capRole: 'secondary', accRole: 'accent', scale: [1.34, 1.34, 1.34] },
  milk_box: { asset: 'pack_tall_milk_bottle', bodyRole: 'primary', capRole: 'secondary', accRole: 'accent', scale: [1.41, 1.34, 1.41] },
  milk_walnut: { asset: 'pack_brick_tetra', bodyRole: 'secondary', capRole: 'accent', accRole: 'primary', scale: [1.54, 1.27, 1.51] },

  // Nhóm 2: Sữa chua & Phô mai
  yogurt_plain: { asset: 'pack_yogurt_cup', bodyRole: 'primary', capRole: 'secondary', accRole: 'accent', scale: [1.45, 1.45, 1.45] },
  yogurt_strawberry: { asset: 'pack_yogurt_drink_bottle', bodyRole: 'primary', capRole: 'secondary', accRole: 'accent', scale: [1.51, 1.51, 1.51] },
  yogurt_mango: { asset: 'pack_yogurt_round_pot', bodyRole: 'primary', capRole: 'accent', accRole: 'secondary', scale: [1.49, 1.49, 1.49] },
  yogurt_black_rice: { asset: 'pack_yogurt_jar', bodyRole: 'secondary', capRole: 'accent', accRole: 'primary', scale: [1.51, 1.51, 1.51] },
  yogurt_blueberry: { asset: 'pack_yogurt_cup', bodyRole: 'primary', capRole: 'secondary', accRole: 'accent', scale: [1.27, 1.51, 1.27], berryDome: true },
  cheese_slices: { asset: 'pack_cheese_tray', bodyRole: 'primary', capRole: 'secondary', accRole: 'accent', scale: [1.48, 1.48, 1.48] },
  cheese_sticks: { asset: 'pack_tall_snack_box', bodyRole: 'secondary', capRole: 'accent', accRole: 'primary', scale: [1.23, 1.33, 1.23] },

  // Nhóm 3: Đồ uống giải khát
  drink_coconut: { asset: 'pack_coconut_bottle', bodyRole: 'primary', capRole: 'secondary', accRole: 'accent', scale: [1.52, 1.52, 1.52] },
  drink_grape: { asset: 'pack_fluted_juice_bottle', bodyRole: 'secondary', capRole: 'accent', accRole: 'primary', scale: [1.45, 1.45, 1.45] },
  drink_apple: { asset: 'pack_soda_can', bodyRole: 'secondary', capRole: 'accent', accRole: 'primary', scale: [1.64, 1.64, 1.64] },
  drink_juice_mix: { asset: 'pack_carafe_juice', bodyRole: 'primary', capRole: 'accent', accRole: 'secondary', scale: [1.39, 1.39, 1.39] },
  drink_water: { asset: 'pack_pet_water', bodyRole: 'primary', capRole: 'secondary', accRole: 'accent', scale: [1.47, 1.47, 1.47] },
  drink_orange: { asset: 'pack_citrus_bottle', bodyRole: 'secondary', capRole: 'accent', accRole: 'primary', scale: [1.52, 1.49, 1.52] },
  drink_honey_lemon: { asset: 'pack_hex_honey_bottle', bodyRole: 'secondary', capRole: 'accent', accRole: 'primary', scale: [1.50, 1.47, 1.50] },
  drink_watermelon: { asset: 'pack_watermelon_jug', bodyRole: 'secondary', capRole: 'accent', accRole: 'accent', scale: [1.48, 1.48, 1.48] },
  drink_peach_tea: { asset: 'pack_square_tea_bottle', bodyRole: 'primary', capRole: 'secondary', accRole: 'accent', scale: [1.41, 1.41, 1.41] },
  drink_pink_guava: { asset: 'pack_fluted_juice_bottle', bodyRole: 'primary', capRole: 'secondary', accRole: 'accent', scale: [1.58, 1.40, 1.58], nozzleCap: true },
  drink_passion: { asset: 'pack_pear_bottle', bodyRole: 'secondary', capRole: 'accent', accRole: 'primary', scale: [1.54, 1.51, 1.54] },
  drink_wintermelon: { asset: 'pack_soda_can', bodyRole: 'secondary', capRole: 'accent', accRole: 'primary', scale: [1.49, 1.75, 1.49] },

  // Nhóm 4: Bánh & Đồ ăn nhẹ
  snack_bread: { asset: 'pack_bakery_bag', bodyRole: 'secondary', capRole: 'accent', accRole: 'accent', scale: [1.55, 1.55, 1.55] },
  snack_oat_cookie: { asset: 'pack_tall_snack_box', bodyRole: 'primary', capRole: 'secondary', accRole: 'accent', scale: [1.61, 1.32, 1.79] },
  snack_granola_bar: { asset: 'pack_granola_bar', bodyRole: 'primary', capRole: 'secondary', accRole: 'accent', scale: [1.63, 1.67, 1.63] },
  snack_apple: { asset: 'pack_fruit_clamshell', bodyRole: 'primary', capRole: 'secondary', accRole: 'accent', scale: [2.00, 2.03, 2.00] },
  snack_nuts: { asset: 'pack_zip_pouch', bodyRole: 'primary', capRole: 'secondary', accRole: 'accent', scale: [1.63, 1.63, 1.63] },
  snack_sponge_cake: { asset: 'pack_bakery_bag', bodyRole: 'primary', capRole: 'secondary', accRole: 'accent', scale: [1.49, 1.74, 1.49] },
  snack_rice_cracker: { asset: 'pack_zip_pouch', bodyRole: 'secondary', capRole: 'accent', accRole: 'primary', scale: [1.86, 1.50, 1.44] }
};

function deformMeshLocalSpace(mesh, condition, rootBox, rootGroup) {
  if (condition !== 'bloated' && condition !== 'dented') return;
  const geom = mesh.geometry;
  if (!geom || !geom.attributes?.position) return;

  mesh.updateWorldMatrix(true, false);
  const rootInv = new THREE.Matrix4().copy(rootGroup?.matrixWorld || new THREE.Matrix4()).invert();
  const toRoot = new THREE.Matrix4().multiplyMatrices(rootInv, mesh.matrixWorld);
  const toLocal = new THREE.Matrix4().copy(toRoot).invert();

  const size = rootBox.getSize(new THREE.Vector3());
  const center = rootBox.getCenter(new THREE.Vector3());
  const hw = Math.max(0.03, size.x * 0.5);
  const hh = Math.max(0.04, size.y * 0.5);
  const hd = Math.max(0.03, size.z * 0.5);

  const pos = geom.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(toRoot);

    if (condition === 'bloated') {
      const ny = (v.y - rootBox.min.y) / Math.max(0.01, size.y);
      const belly = Math.sin(Math.max(0, Math.min(1, ny)) * Math.PI);
      const rx = v.x - center.x;
      const rz = v.z - center.z;
      const radial = Math.hypot(rx, rz);
      if (radial > 0.004) {
        const swell = 1 + belly * 0.30;
        v.x = center.x + rx * swell;
        v.z = center.z + rz * swell;
      }
    } else if (condition === 'dented') {
      const tx = center.x + hw * 0.42;
      const ty = center.y + hh * 0.25;
      const tz = center.z + hd * 0.88;
      const dist = Math.hypot(v.x - tx, v.y - ty, v.z - tz);
      const rad = Math.max(hw, hd) * 1.15;
      if (dist < rad) {
        const isLabel = mesh.name === 'Label_Front' || mesh.name === 'Label_Back';
        const push = Math.pow(1 - dist / rad, 1.35) * (hd * (isLabel ? 0.36 : 0.46));
        v.z -= push;
        v.x -= push * 0.32;
        if (isLabel) {
          v.z += mesh.name === 'Label_Front' ? 0.0028 : -0.0028;
        }
      }
    }

    v.applyMatrix4(toLocal);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
  geom.computeVertexNormals();
}

function addDefectOverlays(group, product, boundsHint) {
  const cond = product.packagingCondition;
  const { w, h, d, originY } = boundsHint;

  if (cond === 'torn') {
    const holeMat = new THREE.MeshStandardMaterial({ color: 0x2a1b14, roughness: 0.92 });
    const hole = new THREE.Mesh(new THREE.BoxGeometry(w * 0.38, h * 0.32, 0.014), holeMat);
    hole.position.set(w * 0.18, originY - h * 0.14, d * 0.5 + 0.004);
    hole.rotation.z = -0.22;
    group.add(hole);

    const flapMat = new THREE.MeshStandardMaterial({
      color: product.palette.primary,
      side: THREE.DoubleSide,
      roughness: 0.72
    });
    const flap1 = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.28, h * 0.17), flapMat);
    flap1.position.set(w * 0.11, originY - h * 0.02, d * 0.5 + 0.024);
    flap1.rotation.set(0.78, -0.32, 0.28);
    group.add(flap1);

    const flap2 = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.26, h * 0.16), flapMat);
    flap2.position.set(w * 0.24, originY - h * 0.24, d * 0.5 + 0.024);
    flap2.rotation.set(-0.78, 0.28, -0.22);
    group.add(flap2);
  }

  if (cond === 'leaking') {
    const leakColor = new THREE.Color(product.palette.secondary);
    const liquidMat = new THREE.MeshPhysicalMaterial({
      color: leakColor,
      roughness: 0.16,
      metalness: 0.04,
      clearcoat: 0.85,
      transparent: true,
      opacity: 0.94
    });

    for (const [dx, dy, dz, len] of [
      [w * 0.34, originY - h * 0.05, d * 0.34, h * 0.42],
      [w * 0.26, originY - h * 0.18, d * 0.38, h * 0.32],
      [-w * 0.32, originY - h * 0.08, d * 0.32, h * 0.36]
    ]) {
      const drip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0095, len, 4, 8), liquidMat);
      drip.position.set(dx, dy, dz);
      group.add(drip);
    }

    const puddle = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.74, w * 0.82, 0.009, 16), liquidMat);
    puddle.position.set(0.012, 0.0045, 0.022);
    group.add(puddle);
  }

  if (cond === 'moldy') {
    const moldMat1 = new THREE.MeshStandardMaterial({ color: 0x3b7a57, roughness: 0.92 });
    const moldMat2 = new THREE.MeshStandardMaterial({ color: 0x7cb585, roughness: 0.92 });
    const spots = [
      [-w * 0.24, originY + h * 0.44, 0.018, 0.022],
      [w * 0.15, originY + h * 0.46, -0.015, 0.020],
      [-w * 0.02, originY + h * 0.48, 0.022, 0.019],
      [-w * 0.44, originY + h * 0.14, 0.018, 0.020],
      [-w * 0.44, originY - h * 0.08, -0.018, 0.018],
      [w * 0.44, originY - h * 0.04, -0.018, 0.020],
      [w * 0.44, originY + h * 0.16, 0.018, 0.018]
    ];
    spots.forEach(([sx, sy, sz, sr], idx) => {
      const spot = new THREE.Mesh(
        new THREE.DodecahedronGeometry(sr, 0),
        idx % 2 === 0 ? moldMat1 : moldMat2
      );
      spot.position.set(sx, sy, sz);
      spot.scale.set(1.2, 1.0, 0.85);
      group.add(spot);
    });
  }
}

export function createProductMesh(productOrId, maxAniso = 4) {
  const product = typeof productOrId === 'string' ? getProductById(productOrId) : productOrId;
  if (!product) return new THREE.Group();

  const textures = getLabelTextures(product, maxAniso);
  const group = new THREE.Group();
  const skuId = product.skuId || product.id;
  const instanceId = product.instanceId || product.id;

  group.name = `product_${instanceId}`;
  group.userData.productId = instanceId;
  group.userData.instanceId = instanceId;
  group.userData.skuId = skuId;

  const spec = REBUILD_SKU_SPECS[skuId] || { asset: 'pack_tall_snack_box', bodyRole: 'primary', capRole: 'secondary', accRole: 'accent', scale: [1, 1, 1] };
  const cond = product.packagingCondition;
  const needsDeform = cond === 'bloated' || cond === 'dented';

  const paletteLookup = {
    primary: product.palette.primary,
    secondary: product.palette.secondary,
    accent: product.palette.accent
  };

  let model = hasRebuildAsset(spec.asset)
    ? cloneRebuildAsset(spec.asset, { cloneGeometry: needsDeform, cloneMaterials: true })
    : null;

  if (!model) {
    // Graceful safety net if called before preload finishes
    model = new THREE.Group();
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.18, 0.08),
      new THREE.MeshStandardMaterial({ color: product.palette.primary, roughness: 0.6 })
    );
    box.position.y = 0.09;
    model.add(box);
  }

  model.scale.set(...(spec.scale || [1, 1, 1]));

  model.traverse((child) => {
    if (!child.isMesh) return;
    child.castShadow = true;
    child.receiveShadow = true;

    const mName = child.material?.name || '';
    const nName = child.name || '';

    if (nName === 'Label_Front' || mName.startsWith('Mat_LabelFront')) {
      child.material = new THREE.MeshStandardMaterial({
        map: textures.frontTex,
        roughness: 0.68,
        metalness: 0.0,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2
      });
    } else if (nName === 'Label_Back' || mName.startsWith('Mat_LabelBack')) {
      child.material = new THREE.MeshStandardMaterial({
        map: textures.backTex,
        roughness: 0.68,
        metalness: 0.0,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2
      });
    } else if (mName.startsWith('Mat_Clear')) {
      child.material = new THREE.MeshPhysicalMaterial({
        color: 0xf4fbff,
        roughness: 0.14,
        metalness: 0.0,
        clearcoat: 0.65,
        clearcoatRoughness: 0.15,
        transparent: true,
        opacity: 0.44
      });
    } else if (mName.startsWith('Mat_Silver')) {
      child.material = new THREE.MeshStandardMaterial({
        color: 0xe3e8ed,
        roughness: 0.24,
        metalness: 0.78
      });
    } else if (mName.startsWith('Mat_Cap') && child.material?.color) {
      child.material.color.set(paletteLookup[spec.capRole || 'secondary']);
    } else if (mName.startsWith('Mat_Accent') && child.material?.color) {
      child.material.color.set(paletteLookup[spec.accRole || 'accent']);
    } else if (mName.startsWith('Mat_Body') && child.material?.color) {
      child.material.color.set(paletteLookup[spec.bodyRole || 'primary']);
    }
  });

  // Extra sculpted sibling/KayKit signature touches so shared templates stay 100% distinct
  if (spec.crestBadge) {
    const crest = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 0.012, 12),
      new THREE.MeshStandardMaterial({ color: product.palette.secondary, roughness: 0.35 })
    );
    crest.position.set(0, 0.205, 0);
    model.add(crest);
  }
  if (spec.berryDome) {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 14, 10),
      new THREE.MeshPhysicalMaterial({ color: 0xeaf4ff, transparent: true, opacity: 0.45, roughness: 0.15 })
    );
    dome.scale.set(1.1, 0.55, 1.1);
    dome.position.set(0, 0.115, 0);
    model.add(dome);
  }
  if (spec.nozzleCap) {
    const nozzle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.018, 0.022, 14),
      new THREE.MeshStandardMaterial({ color: product.palette.accent, roughness: 0.35 })
    );
    nozzle.position.set(0, 0.222, 0);
    model.add(nozzle);
  }
  if (spec.kaykitAccent && hasKayKitAsset(spec.kaykitAccent)) {
    const miniProp = cloneKayKitAsset(spec.kaykitAccent);
    if (miniProp) {
      miniProp.scale.setScalar(0.11);
      miniProp.position.set(0, 0.132, 0);
      model.add(miniProp);
    }
  }

  group.add(model);

  // Compute exact world bounds (in model local coordinates grounded at y=0)
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());

  if (needsDeform) {
    const deformTargets = [];
    model.traverse((c) => {
      if (c.isMesh) deformTargets.push(c);
    });
    for (const m of deformTargets) {
      deformMeshLocalSpace(m, cond, box, group);
    }
    group.updateMatrixWorld(true);
  }

  const finalBox = new THREE.Box3().setFromObject(group);
  const fSize = finalBox.getSize(new THREE.Vector3());
  const fCenter = finalBox.getCenter(new THREE.Vector3());

  // Re-ground bottom cleanly at y = 0 in group space
  if (Math.abs(finalBox.min.y) > 0.0005) {
    model.position.y -= finalBox.min.y;
  }

  addDefectOverlays(group, product, {
    w: fSize.x,
    h: fSize.y,
    d: fSize.z,
    originY: fCenter.y - finalBox.min.y
  });

  // Mold tint subtlety on cap/body if moldy so kids can spot it at a glance too
  if (cond === 'moldy') {
    model.traverse((c) => {
      if (c.isMesh && c.material && c.material.name?.startsWith('Mat_Body') && c.material.color) {
        c.material.color.lerp(new THREE.Color(0x9ec49f), 0.28);
      }
    });
  }

  return group;
}
