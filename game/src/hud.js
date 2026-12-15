// hud.js — everything around the pictures. One job: frame the hunt.
// Top bar (title, score, streak, hints, timer), the two panel frames
// with their markers, the centre counter column, the set-select strip,
// buttons, the magnifier lens and the overlay cards. The pictures
// themselves are render.js; the rules are world.js.

import { W, H, PANEL_W, PANEL_H, PANEL_Y, PANEL_LX, PANEL_RX, SETS } from './data.js';
import { remainingCount, setDef, streakMultiplier, totalStars } from './world.js';
import { paintScene } from './render.js';

export const BUTTONS = [
  { id: 'hint', label: 'HINT  H', x: 982, y: 592, w: 92, h: 40 },
  { id: 'lens', label: 'LENS  L', x: 1082, y: 592, w: 92, h: 40 },
  { id: 'pause', label: 'PAUSE  P', x: 1182, y: 592, w: 92, h: 40 },
  { id: 'mute', label: 'SOUND  M', x: 982, y: 640, w: 92, h: 40 },
  { id: 'restart', label: 'RESTART  R', x: 1082, y: 640, w: 92, h: 40 },
  { id: 'menu', label: 'MENU  Esc', x: 1182, y: 640, w: 92, h: 40 },
];

export const SET_CARDS = SETS.map((set, i) => ({
  index: i,
  x: 18 + i * 160,
  y: 592,
  w: 152,
  h: 88,
}));

const INK = '#f6ead2';
const DIM = '#b9aed6';
const GOLD = '#ffd23c';

function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function text(c, str, x, y, size, fill = INK, align = 'center', weight = 800) {
  c.fillStyle = fill;
  c.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillText(str, x, y);
}

function fmtTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function drawFrame(c, game, view) {
  const { now } = view;
  // backdrop: deep indigo with a vignette and faint lantern dots
  const bg = c.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#221a3e');
  bg.addColorStop(1, '#14101f');
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);

  drawTopBar(c, game, now);
  drawPanel(c, game, 0, PANEL_LX, 'ORIGINAL', view);
  drawPanel(c, game, 1, PANEL_RX, 'THE TWIN', view);
  drawCentreColumn(c, game, now);
  if (view.lensOn && view.mouse) drawLens(c, game, view);
  drawBottom(c, game, view);
  if (game.mode === 'menu' || game.mode === 'pause' || game.mode === 'setlose') {
    drawVeilCard(c, game, now);
  }
}

function drawTopBar(c, game, now) {
  const set = setDef(game);
  text(c, 'TWIN LANTERNS', 20, 30, 34, GOLD, 'left');
  text(c, 'the mirrored market · spot the difference', 22, 60, 15, DIM, 'left', 600);
  text(c, `SET ${game.setIndex + 1} OF 6 — ${set.name.toUpperCase()}`, 640, 30, set.name.length > 16 ? 21 : 25, INK);
  text(c, set.place, 640, 58, 15, DIM, 'center', 600);

  // score / streak / hints cluster, three tidy columns
  text(c, 'HINTS', 924, 18, 13, DIM);
  for (let i = 0; i < 3; i++) {
    c.fillStyle = i < game.hintsLeft ? GOLD : 'rgba(246,234,210,0.18)';
    c.beginPath();
    c.arc(902 + i * 22, 42, 8, 0, Math.PI * 2);
    c.fill();
    if (i < game.hintsLeft) text(c, '?', 902 + i * 22, 43, 12, '#4a3200');
  }
  const streakHot = game.streak >= 3;
  text(c, 'STREAK', 1036, 18, 13, DIM);
  text(c, game.streak > 1 ? `×${game.streak}` : '—', 1036, 40, 26, streakHot ? '#ff9e57' : DIM);
  // the combo is worth points, so say what the next find pays
  const mult = streakMultiplier(game.streak);
  text(c, game.streak > 0 ? `combo ${mult.toFixed(2).replace(/0$/, '')}× pts` : 'chain finds!', 1036, 63, 13.5, streakHot ? '#ffb37a' : DIM, 'center', 700);
  text(c, 'SCORE', 1260, 18, 13, DIM, 'right');
  text(c, game.score.toLocaleString('en-US'), 1260, 42, 30, INK, 'right');

  // timer bar: the pressure, always in frame
  const frac = Math.max(0, Math.min(1, game.timeLeft / game.timeTotal));
  const urgent = game.timeLeft <= 30 && game.mode === 'play';
  rr(c, 18, 80, W - 36, 14, 7);
  c.fillStyle = 'rgba(246,234,210,0.14)';
  c.fill();
  const barColour = urgent ? '#e63946' : frac < 0.35 ? '#f2a541' : '#2a9d8f';
  if (frac > 0) {
    rr(c, 18, 80, Math.max(14, (W - 36) * frac), 14, 7);
    c.fillStyle = barColour;
    c.globalAlpha = urgent ? 0.75 + 0.25 * Math.sin(now * 9) : 1;
    c.fill();
    c.globalAlpha = 1;
  }
  // quarter ticks so the drain reads at a glance
  c.fillStyle = 'rgba(20,16,31,0.55)';
  for (const q of [0.25, 0.5, 0.75]) c.fillRect(18 + (W - 36) * q - 1, 81, 2, 12);
  rr(c, W - 92, 78, 74, 18, 9);
  c.fillStyle = 'rgba(20,16,31,0.85)';
  c.fill();
  text(c, fmtTime(game.timeLeft), W - 55, 88, 15, urgent ? '#ffb3ba' : INK);
  if (urgent) text(c, 'HURRY', 30, 87, 13, '#ffb3ba', 'left');
}

function drawPanel(c, game, side, px, label, view) {
  const { now } = view;
  const set = setDef(game);
  // frame + shadow
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.55)';
  c.shadowBlur = 18;
  c.shadowOffsetY = 6;
  rr(c, px - 5, PANEL_Y - 5, PANEL_W + 10, PANEL_H + 10, 14);
  c.fillStyle = '#0f0b1e';
  c.fill();
  c.restore();
  rr(c, px - 5, PANEL_Y - 5, PANEL_W + 10, PANEL_H + 10, 14);
  c.strokeStyle = set.accent;
  c.lineWidth = 3;
  c.stroke();

  c.save();
  rr(c, px, PANEL_Y, PANEL_W, PANEL_H, 10);
  c.clip();
  c.translate(px, PANEL_Y);
  paintScene(c, set.id, side);

  // hint pulse: a soft neighbourhood, identical on both twins
  if (game.hint && game.mode === 'play') {
    const pulse = 0.5 + 0.5 * Math.sin(now * 5.2);
    rr(c, game.hint.x - 95, game.hint.y - 75, 190, 150, 26);
    c.fillStyle = `rgba(255,210,60,${0.1 + 0.1 * pulse})`;
    c.fill();
    c.strokeStyle = `rgba(255,210,60,${0.55 + 0.4 * pulse})`;
    c.lineWidth = 3.4;
    c.setLineDash([12, 8]);
    c.stroke();
    c.setLineDash([]);
  }

  // markers on found differences, ringed in both pictures
  const order = [...game.found];
  for (const diff of set.diffs) {
    if (!game.found.has(diff.id)) continue;
    const n = order.indexOf(diff.id) + 1;
    const pulse = 1 + 0.07 * Math.sin(now * 4 + n);
    const halo = c.createRadialGradient(diff.x, diff.y, 18, diff.x, diff.y, 46);
    halo.addColorStop(0, 'rgba(255,210,60,0)');
    halo.addColorStop(0.72, 'rgba(255,210,60,0.28)');
    halo.addColorStop(1, 'rgba(255,210,60,0)');
    c.fillStyle = halo;
    c.beginPath();
    c.arc(diff.x, diff.y, 46, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.arc(diff.x, diff.y, 27 * pulse, 0, Math.PI * 2);
    c.strokeStyle = 'rgba(20,16,31,0.65)';
    c.lineWidth = 9;
    c.stroke();
    c.beginPath();
    c.arc(diff.x, diff.y, 27 * pulse, 0, Math.PI * 2);
    c.strokeStyle = GOLD;
    c.lineWidth = 5;
    c.stroke();
    c.beginPath();
    c.arc(diff.x, diff.y, 21.5 * pulse, 0, Math.PI * 2);
    c.strokeStyle = 'rgba(255,255,255,0.9)';
    c.lineWidth = 2;
    c.stroke();
    // number badge
    c.fillStyle = GOLD;
    c.beginPath();
    c.arc(diff.x + 21, diff.y - 21, 11, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#4a3200';
    c.lineWidth = 2;
    c.stroke();
    text(c, String(n), diff.x + 21, diff.y - 20, 14, '#4a3200');
  }

  // on a loss, reveal what was missed with dashed red rings
  if (game.mode === 'setlose') {
    for (const diff of set.diffs) {
      if (game.found.has(diff.id)) continue;
      c.beginPath();
      c.arc(diff.x, diff.y, 26, 0, Math.PI * 2);
      c.strokeStyle = '#ff5d6c';
      c.lineWidth = 3.4;
      c.setLineDash([7, 6]);
      c.stroke();
      c.setLineDash([]);
    }
  }

  // transient effects: sparkle burst on a find, crack on a miss
  for (const fx of game.fx) {
    if (fx.kind === 'found' || fx.side === side) drawFx(c, fx, now, side);
  }

  // keyboard reticle, mirrored on both pictures
  if (view.reticleOn && game.mode === 'play') {
    const { x, y } = view.reticle;
    c.strokeStyle = '#ffffff';
    c.lineWidth = 2.6;
    c.beginPath();
    c.arc(x, y, 17, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = GOLD;
    for (const [dx, dy] of [[0, -26], [0, 26], [-26, 0], [26, 0]]) {
      c.beginPath();
      c.moveTo(x + dx * 0.72, y + dy * 0.72);
      c.lineTo(x + dx, y + dy);
      c.stroke();
    }
    c.fillStyle = GOLD;
    c.beginPath();
    c.arc(x, y, 2.6, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();

  // panel label chip
  rr(c, px + 12, PANEL_Y + 10, 118, 26, 13);
  c.fillStyle = 'rgba(20,16,31,0.78)';
  c.fill();
  c.strokeStyle = 'rgba(246,234,210,0.5)';
  c.lineWidth = 1.6;
  c.stroke();
  text(c, label, px + 71, PANEL_Y + 24, 14, INK);
}

function drawFx(c, fx, now, side) {
  const age = now - fx.t;
  if (age < 0 || age > 1.4) return;
  const k = age / 1.4;
  if (fx.kind === 'found') {
    // expanding ring + sparkles, in both panels
    c.beginPath();
    c.arc(fx.x, fx.y, 27 + age * 46, 0, Math.PI * 2);
    c.strokeStyle = `rgba(255,210,60,${0.85 * (1 - k)})`;
    c.lineWidth = 4;
    c.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + fx.x * 0.01;
      const dist = 18 + age * 62;
      const x = fx.x + Math.cos(a) * dist;
      const y = fx.y + Math.sin(a) * dist - age * 18;
      const s = 6.5 * (1 - k) + 1.5;
      c.fillStyle = i % 3 ? `rgba(255,230,140,${1 - k})` : `rgba(255,158,87,${1 - k})`;
      // four-point sparkle star, not a dot
      c.beginPath();
      c.moveTo(x, y - s);
      c.quadraticCurveTo(x, y, x + s, y);
      c.quadraticCurveTo(x, y, x, y + s);
      c.quadraticCurveTo(x, y, x - s, y);
      c.quadraticCurveTo(x, y, x, y - s);
      c.fill();
    }
    if (side === fx.side) {
      text(c, fx.label, fx.x, fx.y - 44 - age * 30, 24, GOLD);
    }
  } else if (fx.kind === 'wrong') {
    // cracked glass: jagged red spokes and a cross
    c.strokeStyle = `rgba(255,70,85,${1 - k * 0.7})`;
    c.lineWidth = 3.4;
    c.lineCap = 'round';
    const spokes = [[-26, -20], [24, -26], [30, 14], [-30, 18], [2, -34], [-8, 32]];
    for (const [dx, dy] of spokes) {
      c.beginPath();
      c.moveTo(fx.x, fx.y);
      c.lineTo(fx.x + dx * 0.55, fx.y + dy * 0.55 + (dx > 0 ? 4 : -4));
      c.lineTo(fx.x + dx, fx.y + dy);
      c.stroke();
    }
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(fx.x - 13, fx.y - 13);
    c.lineTo(fx.x + 13, fx.y + 13);
    c.moveTo(fx.x + 13, fx.y - 13);
    c.lineTo(fx.x - 13, fx.y + 13);
    c.stroke();
    text(c, fx.label, fx.x, fx.y - 46 - age * 22, 23, '#ff8b96');
  }
}

function drawCentreColumn(c, game, now) {
  const cx = 640;
  const left = remainingCount(game);
  const set = setDef(game);
  // two little lanterns bookending the column
  for (const y of [PANEL_Y + 26, PANEL_Y + PANEL_H - 26]) {
    const g = c.createRadialGradient(cx, y, 2, cx, y, 34);
    g.addColorStop(0, 'rgba(255,190,90,0.55)');
    g.addColorStop(1, 'rgba(255,190,90,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(cx, y, 34, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#e4572e';
    c.beginPath();
    c.ellipse(cx, y, 13, 16, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#5a3a22';
    c.fillRect(cx - 6, y - 19, 12, 5);
    c.fillRect(cx - 6, y + 14, 12, 5);
  }
  text(c, 'STILL TO FIND', cx, PANEL_Y + 70, 15, DIM);
  const big = left === 0 ? '0' : String(left);
  text(c, big, cx, PANEL_Y + 124, 84, left <= 2 && game.mode === 'play' ? '#ff9e57' : GOLD);
  text(c, left === 1 ? 'difference left' : 'differences left', cx, PANEL_Y + 168, 16, INK, 'center', 600);
  // progress bar: found share of the set, gold on indigo
  rr(c, cx - 48, PANEL_Y + 182, 96, 9, 4.5);
  c.fillStyle = 'rgba(246,234,210,0.16)';
  c.fill();
  const doneFrac = set.diffs.length ? game.found.size / set.diffs.length : 0;
  if (doneFrac > 0) {
    rr(c, cx - 48, PANEL_Y + 182, Math.max(9, 96 * doneFrac), 9, 4.5);
    c.fillStyle = GOLD;
    c.fill();
  }
  text(c, `${game.found.size} of ${set.diffs.length} found`, cx, PANEL_Y + 202, 12.5, DIM, 'center', 700);

  // pips: one per difference, gold when ringed
  const total = set.diffs.length;
  const cols = 2;
  const rows = Math.ceil(total / cols);
  const order = [...game.found];
  set.diffs.forEach((diff, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = cx - 23 + col * 46;
    const y = PANEL_Y + 232 + row * 24 - Math.max(0, rows - 4) * 4;
    const found = game.found.has(diff.id);
    c.beginPath();
    c.arc(x, y, 11.5, 0, Math.PI * 2);
    c.fillStyle = found ? GOLD : 'rgba(246,234,210,0.13)';
    c.fill();
    c.strokeStyle = found ? '#4a3200' : 'rgba(246,234,210,0.4)';
    c.lineWidth = 2;
    c.stroke();
    if (found) text(c, String(order.indexOf(diff.id) + 1), x, y + 1, 12.5, '#4a3200');
    else text(c, '?', x, y + 1, 12.5, DIM);
  });

  // the latest word from the market, wrapped in the column
  if (game.mode === 'play' && game.message && now < game.messageUntil) {
    const words = game.message.split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      if ((line + ' ' + word).trim().length > 17 && line) {
        lines.push(line);
        line = word;
      } else line = (line + ' ' + word).trim();
    }
    if (line) lines.push(line);
    lines.slice(0, 4).forEach((ln, i) => {
      text(c, ln, cx, PANEL_Y + PANEL_H - 86 + i * 19, 14.5, INK, 'center', 600);
    });
  }
}

let lensCanvas = null;
function drawLens(c, game, view) {
  const { mouse } = view;
  const side = mouse.x >= PANEL_RX - 40 ? 1 : 0;
  const px = side === 1 ? PANEL_RX : PANEL_LX;
  const lx = Math.max(0, Math.min(PANEL_W, mouse.x - px));
  const ly = Math.max(0, Math.min(PANEL_H, mouse.y - PANEL_Y));
  if (!lensCanvas) {
    lensCanvas = document.createElement('canvas');
    lensCanvas.width = PANEL_W;
    lensCanvas.height = PANEL_H;
  }
  const lc = lensCanvas.getContext('2d');
  lc.clearRect(0, 0, PANEL_W, PANEL_H);
  paintScene(lc, setDef(game).id, side);
  // ring found differences inside the lens too
  for (const diff of setDef(game).diffs) {
    if (!game.found.has(diff.id)) continue;
    lc.beginPath();
    lc.arc(diff.x, diff.y, 27, 0, Math.PI * 2);
    lc.strokeStyle = GOLD;
    lc.lineWidth = 5;
    lc.stroke();
  }
  const R = 78;
  const zoom = 2.1;
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)';
  c.shadowBlur = 16;
  c.beginPath();
  c.arc(mouse.x, mouse.y, R, 0, Math.PI * 2);
  c.fillStyle = '#0f0b1e';
  c.fill();
  c.restore();
  c.save();
  c.beginPath();
  c.arc(mouse.x, mouse.y, R - 4, 0, Math.PI * 2);
  c.clip();
  c.drawImage(
    lensCanvas,
    lx - R / zoom, ly - R / zoom, (2 * R) / zoom, (2 * R) / zoom,
    mouse.x - R, mouse.y - R, 2 * R, 2 * R,
  );
  c.restore();
  c.beginPath();
  c.arc(mouse.x, mouse.y, R, 0, Math.PI * 2);
  c.strokeStyle = GOLD;
  c.lineWidth = 6;
  c.stroke();
  c.beginPath();
  c.arc(mouse.x, mouse.y, R - 7, 0, Math.PI * 2);
  c.strokeStyle = 'rgba(255,255,255,0.65)';
  c.lineWidth = 2;
  c.stroke();
  // handle
  c.strokeStyle = '#8a5a30';
  c.lineWidth = 15;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(mouse.x + R * 0.72, mouse.y + R * 0.72);
  c.lineTo(mouse.x + R * 1.12, mouse.y + R * 1.12);
  c.stroke();
  text(c, '×2', mouse.x, mouse.y - R - 14, 16, GOLD);
}

function drawBottom(c, game, view) {
  if (game.mode === 'setwin' || game.mode === 'campaign') {
    drawWinBanner(c, game);
  } else {
    // set-select strip: every set visible, locked ones dimmed
    for (const card of SET_CARDS) {
      const set = SETS[card.index];
      const current = card.index === game.setIndex;
      const locked = card.index > game.unlocked;
      const result = game.results[card.index];
      rr(c, card.x, card.y, card.w, card.h, 12);
      c.fillStyle = current ? '#3a2c5e' : 'rgba(246,234,210,0.06)';
      c.fill();
      c.strokeStyle = current ? GOLD : 'rgba(246,234,210,0.22)';
      c.lineWidth = current ? 3 : 1.6;
      c.stroke();
      // palette stripe
      rr(c, card.x + 10, card.y + 10, card.w - 20, 12, 6);
      const g = c.createLinearGradient(card.x, 0, card.x + card.w, 0);
      g.addColorStop(0, set.sky[0]);
      g.addColorStop(1, set.accent);
      c.fillStyle = g;
      c.globalAlpha = locked ? 0.35 : 1;
      c.fill();
      c.globalAlpha = 1;
      const short = ['Dawn Market', 'Harbor', 'Greenhouse', 'Night Station', 'Snow Village', 'Observatory'][card.index];
      text(c, `${card.index + 1}. ${short}`, card.x + card.w / 2, card.y + 42, 16.5, locked ? DIM : INK);
      const sub = locked
        ? `locked · ${set.difficulty}`
        : result
          ? `${'★'.repeat(result.stars)}${'☆'.repeat(3 - result.stars)}  grade ${result.grade}`
          : `${set.diffs.length} diffs · ${set.difficulty}`;
      text(c, sub, card.x + card.w / 2, card.y + 66, 13.5, result ? GOLD : DIM, 'center', 600);
    }
  }

  for (const btn of BUTTONS) {
    const active =
      (btn.id === 'lens' && view.lensOn) ||
      (btn.id === 'mute' && view.muted) ||
      (btn.id === 'pause' && game.mode === 'pause');
    rr(c, btn.x, btn.y, btn.w, btn.h, 10);
    c.fillStyle = active ? GOLD : 'rgba(246,234,210,0.08)';
    c.fill();
    c.strokeStyle = active ? '#4a3200' : 'rgba(246,234,210,0.3)';
    c.lineWidth = 1.8;
    c.stroke();
    const label = btn.id === 'hint' ? `HINT (${game.hintsLeft})` : btn.id === 'mute' && view.muted ? 'MUTED  M' : btn.label;
    text(c, label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1, 14.5, active ? '#4a3200' : INK);
  }

  text(
    c,
    'Click a difference in either picture  ·  H hint  ·  L or hold Shift for the lens  ·  arrows + Enter to mark  ·  P pause  ·  R restart  ·  1–6 sets',
    640, 702, 15.5, DIM, 'center', 600,
  );
}

function drawWinBanner(c, game) {
  const set = setDef(game);
  const result = game.results[game.setIndex] ?? { stars: 3, grade: 'S' };
  rr(c, 18, 592, 952, 88, 14);
  const g = c.createLinearGradient(18, 0, 970, 0);
  g.addColorStop(0, '#4a3200');
  g.addColorStop(0.5, '#7a5510');
  g.addColorStop(1, '#4a3200');
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = GOLD;
  c.lineWidth = 3;
  c.stroke();
  const title = game.mode === 'campaign'
    ? `CAMPAIGN COMPLETE — ${totalStars(game)} of 18 stars`
    : `${set.name.toUpperCase()} COMPLETE`;
  text(c, title, 44, 622, 30, '#fff3c4', 'left');
  const stars = '★'.repeat(result.stars) + '☆'.repeat(3 - result.stars);
  text(c, `${stars}   GRADE ${result.grade}   ·   set score ${game.setScore.toLocaleString('en-US')}${result.bonus ? ` (bonuses +${result.bonus})` : ''}   ·   mistakes ${game.mistakes}   ·   hints ${game.hintsUsed}`, 44, 656, 19, INK, 'left', 700);
  const prompt = game.mode === 'campaign' ? 'Enter — play again' : 'Enter / click — next set';
  text(c, prompt, 946, 640, 20, GOLD, 'right');
}

function drawVeilCard(c, game, now) {
  c.fillStyle = 'rgba(14,10,28,0.62)';
  c.fillRect(PANEL_LX - 5, PANEL_Y - 5, PANEL_RX + PANEL_W - PANEL_LX + 10, PANEL_H + 10);
  const cx = 640;
  const cy = PANEL_Y + PANEL_H / 2;
  rr(c, cx - 330, cy - 168, 660, 336, 20);
  c.fillStyle = 'rgba(34,26,62,0.96)';
  c.fill();
  c.strokeStyle = GOLD;
  c.lineWidth = 3;
  c.stroke();

  if (game.mode === 'menu') {
    text(c, 'TWIN LANTERNS', cx, cy - 118, 46, GOLD);
    text(c, 'the mirrored market', cx, cy - 78, 21, DIM, 'center', 600);
    const lines = [
      'Two pictures, almost the same. Somewhere in the twin,',
      'things have quietly changed — a colour, a count, a cat.',
      'Click a difference in either picture to ring it in both.',
      'Wrong clicks crack the glass and cost 5 seconds.',
      'Hints glow around a neighbourhood, never the exact spot.',
      'Six sets, 63 differences, one patient market cat.',
    ];
    lines.forEach((ln, i) => text(c, ln, cx, cy - 34 + i * 27, 19, INK, 'center', 600));
    const pulse = 0.75 + 0.25 * Math.sin(now * 4);
    c.globalAlpha = pulse;
    text(c, 'CLICK OR PRESS ENTER TO BEGIN', cx, cy + 140, 23, GOLD);
    c.globalAlpha = 1;
  } else if (game.mode === 'pause') {
    text(c, 'PAUSED', cx, cy - 60, 52, GOLD);
    text(c, 'the lanterns wait, the clock waits', cx, cy - 6, 20, DIM, 'center', 600);
    text(c, 'P or click — keep hunting', cx, cy + 52, 23, INK);
    text(c, 'Esc — menu', cx, cy + 92, 19, DIM, 'center', 600);
  } else if (game.mode === 'setlose') {
    const left = remainingCount(game);
    text(c, 'TIME UP', cx, cy - 92, 52, '#ff8b96');
    text(c, `${setDef(game).name} keeps ${left} secret${left === 1 ? '' : 's'} — ringed in red behind this card`, cx, cy - 34, 19, INK, 'center', 600);
    text(c, `found ${game.found.size} of ${setDef(game).diffs.length}  ·  score ${game.score.toLocaleString('en-US')}`, cx, cy + 6, 20, DIM, 'center', 600);
    const pulse = 0.75 + 0.25 * Math.sin(now * 4);
    c.globalAlpha = pulse;
    text(c, 'ENTER / CLICK — TRY THE SET AGAIN', cx, cy + 72, 24, GOLD);
    c.globalAlpha = 1;
    text(c, 'Esc — menu', cx, cy + 114, 18, DIM, 'center', 600);
  }
}
