// Derby Senja — one clear job: boot the game and run the frame loop.
// Loading, the clock, and the wiring between input, world and render live here.

import { SEED } from './config.js';
import { createInput } from './input.js';
import { drawWorld } from './render.js';
import { createWorld, stepWorld } from './world.js';

const ASSET_FILES = {
  pitch: 'assets/stadium-pitch.jpg',
  ball: 'assets/ball.png',
  playerRed: 'assets/player-red.png',
  playerBlue: 'assets/player-blue.png',
  gkRed: 'assets/gk-red.png',
  gkBlue: 'assets/gk-blue.png',
  goalLeft: 'assets/goal-left.png',
  goalRight: 'assets/goal-right.png',
};

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function boot() {
  const canvas = document.getElementById('pitch');
  const ctx = canvas.getContext('2d');
  const status = document.getElementById('status');

  const entries = await Promise.all(
    Object.entries(ASSET_FILES).map(async ([key, src]) => [key, await loadImage(src)]),
  );
  const images = Object.fromEntries(entries);
  const missing = entries.filter(([, img]) => img === null).map(([key]) => key);
  if (missing.length > 0 && status) status.textContent = `Derby Senja — gambar tidak termuat: ${missing.join(', ')} (game tetap jalan).`;

  const world = createWorld(SEED);
  const input = createInput(canvas);
  let last = performance.now();

  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    stepWorld(world, dt, input.read());
    drawWorld(ctx, world, images);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot();
