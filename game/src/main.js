// main.js — input, the frame loop and screenshot staging. One job:
// connect the player's hands to world.js and the world's state to
// hud.js, and keep time. Rules live in world.js, paint in render.js,
// frame in hud.js, sound in audio.js.

import { W, H, PANEL_W, PANEL_H, PANEL_Y, PANEL_LX, PANEL_RX, SETS } from './data.js';
import { createGame, startSet, markAt, useHint, tick, remainingCount } from './world.js';
import { drawFrame, BUTTONS, SET_CARDS } from './hud.js';
import { ensureAudio, setMuted, isMuted, sfx } from './audio.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');

const game = createGame();
const view = {
  now: 0,
  mouse: null, // in 1280x720 game coordinates
  lensOn: false,
  lensHeld: false,
  reticle: { x: PANEL_W / 2, y: PANEL_H / 2 },
  reticleOn: false,
  muted: false,
};

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const frozen = Boolean(shot);
game.frozen = frozen;

// ---- screenshot staging ---------------------------------------------------
// ?shot=cover|play|hint|station&seed=1 freezes a representative hunt: the
// clock never moves, markers are already ringed, and the frame shows
// exactly what a player mid-hunt sees. Deterministic by construction —
// the scenes are fixed paintings, the seed is accepted for symmetry
// with the other make.fun games.
function stageShot(name) {
  const find = (ids) => ids.forEach((id) => game.found.add(id));
  // Prior sets already cleared, so the strip shows a campaign in
  // progress (stars and grades) behind the current hunt.
  const cleared = (n) => {
    game.results = [
      { stars: 3, grade: 'S', score: 1890, bonus: 740 },
      { stars: 3, grade: 'A', score: 2010, bonus: 690 },
      { stars: 2, grade: 'B', score: 1640, bonus: 420 },
      { stars: 3, grade: 'A', score: 2280, bonus: 610 },
      { stars: 2, grade: 'B', score: 1970, bonus: 380 },
    ].slice(0, n);
    game.unlocked = Math.min(5, n);
  };
  if (name === 'cover') {
    // The densest scene first: the Expert observatory mid-hunt, seven
    // ringed in both twins, six still hiding, no lens in the way.
    startSet(game, 5);
    cleared(5);
    find(['planet-ring', 'big-gear', 'banner', 'telescope', 'book-spine', 'owl-eyes', 'comet']);
    game.score = 8120;
    game.setScore = 1330;
    game.streak = 7;
    game.bestStreak = 7;
    game.hintsLeft = 2;
    game.hintsUsed = 1;
    game.timeLeft = 76; // amber stretch of the timer bar
    game.message = 'Quick combo ×7: the telescope tilted  (+295)';
    game.messageUntil = 99;
    game.fx = [{ kind: 'found', x: 316, y: 276, side: 1, t: 1.55, label: '+295' }];
  } else if (name === 'play') {
    // Dawn Market, the title scene: four ringed, four to go.
    startSet(game, 0);
    find(['lantern-colour', 'awning-stripe', 'sign-word', 'cat']);
    game.score = 1450;
    game.setScore = 1450;
    game.streak = 4;
    game.bestStreak = 4;
    game.hintsLeft = 2;
    game.hintsUsed = 1;
    game.timeLeft = 104;
    game.message = 'Found: the cat on the crates is gone  (+175)';
    game.messageUntil = 99;
    game.fx = [{ kind: 'found', x: 452, y: 352, side: 1, t: 1.55, label: '+175' }];
  } else if (name === 'hint') {
    // Snow Village under time pressure: the hint neighbourhood glows
    // in both pictures, the timer is red, five ringed, seven hiding.
    startSet(game, 4);
    cleared(4);
    find(['tree-star', 'ornament', 'snowman-scarf', 'house-window', 'sled']);
    game.score = 7340;
    game.setScore = 1100;
    game.streak = 2;
    game.bestStreak = 6;
    game.hintsLeft = 1;
    game.hintsUsed = 2;
    game.timeLeft = 24; // the red end of the timer bar
    game.hint = { id: 'snowman-hat', x: 430, y: 286, until: 99 };
    game.message = 'Hint: search the glowing neighbourhood  (-150)';
    game.messageUntil = 99;
  } else if (name === 'station') {
    // Night Station mid-hunt: five ringed, six still hiding, the lens
    // parked on an arched window and the timer into its amber stretch.
    startSet(game, 3);
    cleared(3);
    find(['clock-hands', 'platform-sign', 'poster', 'train-stripe', 'suitcase']);
    game.score = 6620;
    game.setScore = 1080;
    game.streak = 5;
    game.bestStreak = 7;
    game.mistakes = 1;
    game.hintsLeft = 2;
    game.hintsUsed = 1;
    game.timeLeft = 68;
    game.message = 'Found: the suitcase changed colour  (+200)';
    game.messageUntil = 99;
    game.fx = [{ kind: 'found', x: 472, y: 414, side: 1, t: 1.55, label: '+200' }];
    view.lensOn = true;
    view.mouse = { x: PANEL_LX + 118, y: PANEL_Y + 392 };
  } else if (name === 'harbor') {
    startSet(game, 1);
    cleared(1);
    find(['lighthouse-band', 'mast-flag', 'sail-stripe', 'hull-number', 'buoy-colour']);
    game.score = 3980;
    game.setScore = 1230;
    game.streak = 5;
    game.bestStreak = 5;
    game.hintsLeft = 2;
    game.hintsUsed = 1;
    game.timeLeft = 82;
    game.message = 'Found: the number on the hull changed  (+200)';
    game.messageUntil = 99;
    game.fx = [{ kind: 'found', x: 268, y: 362, side: 0, t: 1.55, label: '+200' }];
  } else if (name === 'greenhouse') {
    startSet(game, 2);
    cleared(2);
    find(['butterfly', 'bee', 'big-leaf', 'flower-colour', 'dragonfly']);
    game.score = 5560;
    game.setScore = 1180;
    game.streak = 5;
    game.bestStreak = 6;
    game.hintsLeft = 2;
    game.hintsUsed = 1;
    game.timeLeft = 96;
    game.message = 'Found: the dragonfly changed colour  (+200)';
    game.messageUntil = 99;
    game.fx = [{ kind: 'found', x: 339, y: 168, side: 1, t: 1.55, label: '+200' }];
  }
  game.mode = 'play';
}

if (shot) stageShot(shot);

// ---- canvas scaling: fixed 1280x720 stage, letterboxed -------------------

let scale = 1;
let offsetX = 0;
let offsetY = 0;
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  scale = Math.min(canvas.width / W, canvas.height / H);
  offsetX = (canvas.width - W * scale) / 2;
  offsetY = (canvas.height - H * scale) / 2;
}
window.addEventListener('resize', resize);
resize();

function toGame(event) {
  const rect = canvas.getBoundingClientRect();
  const px = (event.clientX - rect.left) * (canvas.width / rect.width);
  const py = (event.clientY - rect.top) * (canvas.height / rect.height);
  return { x: (px - offsetX) / scale, y: (py - offsetY) / scale };
}

// ---- actions ---------------------------------------------------------------

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function act(event) {
  if (!event) return;
  if (event.kind === 'found') {
    sfx.found(event.streak);
    announce(`Found. ${remainingCount(game)} left.`);
  } else if (event.kind === 'wrong') {
    sfx.wrong();
    announce('Not a difference. Minus five seconds.');
  } else if (event.kind === 'hint') {
    sfx.hint();
    announce('Hint: search the glowing neighbourhood.');
  } else if (event.kind === 'setwin' || event.kind === 'campaign') {
    sfx.win();
    announce('Set complete.');
  } else if (event.kind === 'lose') {
    sfx.lose();
    announce('Time up.');
  }
}

function begin() {
  ensureAudio();
  if (game.mode === 'menu') {
    startSet(game, game.setIndex);
    sfx.click();
  } else if (game.mode === 'pause') {
    game.mode = 'play';
    sfx.click();
  } else if (game.mode === 'setwin') {
    const next = Math.min(SETS.length - 1, game.setIndex + 1);
    startSet(game, next);
    sfx.click();
  } else if (game.mode === 'campaign') {
    game.results = [];
    game.score = 0;
    game.unlocked = 0;
    startSet(game, 0);
    sfx.click();
  } else if (game.mode === 'setlose') {
    startSet(game, game.setIndex);
    sfx.click();
  }
}

function pressButton(id) {
  ensureAudio();
  if (id === 'hint') act(useHint(game, view.now));
  else if (id === 'lens') {
    view.lensOn = !view.lensOn;
    sfx.click();
  } else if (id === 'pause') {
    if (game.mode === 'play') game.mode = 'pause';
    else if (game.mode === 'pause') game.mode = 'play';
    sfx.click();
  } else if (id === 'mute') {
    view.muted = setMuted(!isMuted());
    if (!view.muted) sfx.click();
  } else if (id === 'restart') {
    if (game.mode !== 'menu') startSet(game, game.setIndex);
    sfx.click();
  } else if (id === 'menu') {
    game.mode = 'menu';
    sfx.click();
  }
}

function panelAt(point) {
  if (point.y < PANEL_Y || point.y > PANEL_Y + PANEL_H) return null;
  if (point.x >= PANEL_LX && point.x <= PANEL_LX + PANEL_W) {
    return { side: 0, x: point.x - PANEL_LX, y: point.y - PANEL_Y };
  }
  if (point.x >= PANEL_RX && point.x <= PANEL_RX + PANEL_W) {
    return { side: 1, x: point.x - PANEL_RX, y: point.y - PANEL_Y };
  }
  return null;
}

canvas.addEventListener('pointermove', (event) => {
  view.mouse = toGame(event);
  view.reticleOn = false;
});

canvas.addEventListener('pointerdown', (event) => {
  ensureAudio();
  const point = toGame(event);
  view.mouse = point;
  view.reticleOn = false;
  for (const btn of BUTTONS) {
    if (point.x >= btn.x && point.x <= btn.x + btn.w && point.y >= btn.y && point.y <= btn.y + btn.h) {
      pressButton(btn.id);
      return;
    }
  }
  if (game.mode !== 'setwin' && game.mode !== 'campaign') {
    for (const card of SET_CARDS) {
      if (point.x >= card.x && point.x <= card.x + card.w && point.y >= card.y && point.y <= card.y + card.h) {
        if (card.index <= game.unlocked) {
          startSet(game, card.index);
          sfx.click();
        }
        return;
      }
    }
  }
  if (game.mode !== 'play') {
    begin();
    return;
  }
  const hit = panelAt(point);
  if (hit) act(markAt(game, hit.x, hit.y, hit.side, view.now));
});

const keysDown = new Set();
window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  keysDown.add(key);
  if (event.key === 'Shift') view.lensHeld = true;
  ensureAudio();

  if (key === 'enter' || key === ' ') {
    event.preventDefault();
    if (game.mode === 'play' && view.reticleOn) {
      act(markAt(game, view.reticle.x, view.reticle.y, 0, view.now));
    } else if (game.mode !== 'play') begin();
    return;
  }
  if (key === 'escape') {
    game.mode = game.mode === 'menu' ? 'play' : 'menu';
    return;
  }
  if (key === 'h') act(useHint(game, view.now));
  else if (key === 'l') view.lensOn = !view.lensOn;
  else if (key === 'p') pressButton('pause');
  else if (key === 'm') pressButton('mute');
  else if (key === 'r') pressButton('restart');
  else if (/^[1-6]$/.test(key)) {
    const index = Number(key) - 1;
    if (index <= game.unlocked) startSet(game, index);
  } else if (key.startsWith('arrow') || 'wasd'.includes(key)) {
    event.preventDefault();
    view.reticleOn = true;
    const step = event.shiftKey ? 4 : 14;
    if (key === 'arrowleft' || key === 'a') view.reticle.x -= step;
    if (key === 'arrowright' || key === 'd') view.reticle.x += step;
    if (key === 'arrowup' || key === 'w') view.reticle.y -= step;
    if (key === 'arrowdown' || key === 's') view.reticle.y += step;
    view.reticle.x = Math.max(8, Math.min(PANEL_W - 8, view.reticle.x));
    view.reticle.y = Math.max(8, Math.min(PANEL_H - 8, view.reticle.y));
  }
});
window.addEventListener('keyup', (event) => {
  keysDown.delete(event.key.toLowerCase());
  if (event.key === 'Shift') view.lensHeld = false;
});

// ---- frame loop --------------------------------------------------------------

let last = performance.now();
function frame(stamp) {
  const dt = Math.min(0.05, (stamp - last) / 1000);
  last = stamp;
  view.now = frozen ? 2.0 : stamp / 1000;
  const event = tick(game, dt, view.now);
  if (event === 'tick') sfx.tick();
  else if (event === 'lose') act({ kind: 'lose' });

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#14101f';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
  drawFrame(ctx, game, { ...view, lensOn: view.lensOn || view.lensHeld });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
