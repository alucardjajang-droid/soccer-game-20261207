// Derby Senja — one clear job: draw the world on the canvas.
// Every picture comes from game/assets; the HUD is drawn in the same style.

import { GOAL_BOTTOM, GOAL_TOP, PITCH_BOTTOM, PITCH_LEFT, PITCH_RIGHT, PITCH_TOP } from './config.js';

function fmtClock(seconds) {
  const s = Math.floor(Math.min(seconds, 90));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function banner(ctx, text, sub, color, top = false) {
  ctx.save();
  ctx.textAlign = 'center';
  // The kickoff banner sits high so the ball and forwards at centre stay
  // visible; goal and full-time banners take the middle of the pitch.
  const bx = top ? 240 : 180;
  const by = top ? 80 : 236;
  const bw = top ? 480 : 600;
  const bh = sub ? (top ? 100 : 116) : 84;
  ctx.fillStyle = 'rgba(6, 12, 30, 0.72)';
  ctx.fillRect(bx, by, bw, bh);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.strokeRect(bx, by, bw, bh);
  ctx.fillStyle = color;
  // Shrink the title until it fits the box, so a long result still fits.
  let size = top ? 40 : 52;
  ctx.font = `bold ${size}px system-ui, sans-serif`;
  while (ctx.measureText(text).width > bw - 40 && size > 24) {
    size -= 2;
    ctx.font = `bold ${size}px system-ui, sans-serif`;
  }
  ctx.fillText(text, bx + bw / 2, by + (sub ? 60 : 58));
  if (sub) {
    ctx.fillStyle = '#f5e9c8';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText(sub, bx + bw / 2, by + (sub ? (top ? 88 : 94) : 0));
  }
  ctx.restore();
}

export function drawWorld(ctx, world, images) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  // Night stadium pitch, stretched to the canvas.
  if (images.pitch) ctx.drawImage(images.pitch, 0, 0, W, H);
  else { ctx.fillStyle = '#14532d'; ctx.fillRect(0, 0, W, H); }

  // Goals sit on the mouths at each end.
  if (images.goalLeft) ctx.drawImage(images.goalLeft, PITCH_LEFT - 32, GOAL_TOP - 18, 64, 176);
  if (images.goalRight) ctx.drawImage(images.goalRight, PITCH_RIGHT - 32, GOAL_TOP - 18, 64, 176);

  // Crowd excitement: a row of dots under the HUD that jumps when the
  // crowd roars (after a goal, and at full time).
  const jump = world.crowd;
  ctx.save();
  for (let i = 0; i < 48; i++) {
    const x = 12 + i * 20;
    const y = 56 + Math.sin(world.stateTime * 9 + i * 1.7) * 6 * jump;
    ctx.fillStyle = i % 3 === 0 ? '#f5c542' : i % 3 === 1 ? '#e8e8e8' : '#7fb3ff';
    ctx.beginPath();
    ctx.arc(x, y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Players, goalkeepers with their own sprites.
  for (const p of world.players) {
    const img = p.role === 'gk'
      ? (p.team === 'red' ? images.gkRed : images.gkBlue)
      : (p.team === 'red' ? images.playerRed : images.playerBlue);
    const size = p.role === 'gk' ? 52 : 46;
    if (img) ctx.drawImage(img, p.x - size / 2, p.y - size / 2, size, size);
    else {
      ctx.fillStyle = p.team === 'red' ? '#d33' : '#36c';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 18, 0, Math.PI * 2);
      ctx.fill();
    }
    // The driven player gets a ring so the eye finds them instantly.
    if (p === world.controlled && world.state !== 'fulltime') {
      ctx.strokeStyle = '#ffd94d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 27, 0, Math.PI * 2);
      ctx.stroke();
      // Stamina bar under the driven player.
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(p.x - 20, p.y + 30, 40, 6);
      ctx.fillStyle = p.stamina > 30 ? '#7ee081' : '#ff9d5c';
      ctx.fillRect(p.x - 20, p.y + 30, 40 * (p.stamina / 100), 6);
    }
  }

  // Ball: shadow on the grass, sprite above it by its height, so a shot rises.
  const b = world.ball;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 8, 12, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (images.ball) ctx.drawImage(images.ball, b.x - 14, b.y - 14 - b.z, 28, 28);
  else {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(b.x, b.y - b.z, 10, 0, Math.PI * 2);
    ctx.fill();
  }

  // Scoreboard: DERBY SENJA, the score, and the match clock.
  ctx.save();
  ctx.fillStyle = 'rgba(6, 12, 30, 0.88)';
  ctx.fillRect(0, 0, W, 46);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ff6b6b';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`MERAH ${world.scoreRed}`, 20, 31);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#6bb8ff';
  ctx.fillText(`${world.scoreBlue} BIRU`, W - 20, 31);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f5e9c8';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(fmtClock(world.clock), W / 2, 32);
  ctx.fillStyle = '#c9b98a';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('DERBY SENJA', W / 2, 14);
  ctx.restore();

  // State banners.
  if (world.state === 'kickoff') {
    banner(ctx, 'KICK-OFF', 'WASD bergerak  ·  Spasi tendang  ·  Q ganti pemain', '#ffd94d', true);
  } else if (world.state === 'goal') {
    banner(ctx, world.message, `MERAH ${world.scoreRed} — ${world.scoreBlue} BIRU`, '#ffd94d');
  } else if (world.state === 'penalty') {
    const pen = world.penalty;
    if (pen.phase === 'aim') {
      const zone = pen.aimZone === -1 ? 'KIRI' : pen.aimZone === 1 ? 'KANAN' : 'TENGAH';
      banner(ctx, 'ADU PENALTI!', `Arah: ${zone}  (← → pilih, Spasi tendang)`, '#ffd94d');
    } else if (pen.phase === 'flight') {
      banner(ctx, '...', '', '#ffd94d');
    } else {
      banner(ctx, world.message, `MERAH ${world.scoreRed} — ${world.scoreBlue} BIRU`, '#ffd94d');
    }
  } else if (world.state === 'fulltime') {
    banner(ctx, world.result || 'FULL-TIME', `MERAH ${world.scoreRed} — ${world.scoreBlue} BIRU   ·   Tekan R untuk main lagi`, '#ffd94d');
  }

  // Touchline hint during play.
  if (world.state === 'playing') {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(245, 233, 200, 0.75)';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('Spasi tendang  ·  Shift lari cepat  ·  Q ganti pemain  ·  Mouse: klik arah tujuan', W / 2, PITCH_BOTTOM + 26);
    ctx.restore();
  }
}
