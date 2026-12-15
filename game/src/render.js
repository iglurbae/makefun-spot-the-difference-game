// render.js — the scene painter. One job: paint a mirrored picture.
// Every scene is drawn procedurally on canvas (no image files) in
// panel-local coordinates, 560x470. paintScene(ctx, setId, variant)
// paints the original for variant 0 and the altered twin for variant 1;
// inside a painter, alt('some-id') is true only for the twin, and each
// alt() branch is one planted difference from data.js. Scatter detail
// (cobbles, stars, snow, leaves) comes from a seeded generator keyed by
// scene alone, so both twins share every speck that is not a difference.

import { PANEL_W, PANEL_H } from './data.js';

// ---- small drawing vocabulary -------------------------------------------

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function circ(c, x, y, r, fill) {
  c.fillStyle = fill;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}

function ell(c, x, y, rx, ry, fill) {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
}

function rect(c, x, y, w, h, fill) {
  c.fillStyle = fill;
  c.fillRect(x, y, w, h);
}

function poly(c, pts, fill) {
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath();
  c.fill();
}

function line(c, x1, y1, x2, y2, stroke, width = 2) {
  c.strokeStyle = stroke;
  c.lineWidth = width;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.stroke();
}

function sky(c, top, bottom, horizon = PANEL_H) {
  const g = c.createLinearGradient(0, 0, 0, horizon);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  c.fillStyle = g;
  c.fillRect(0, 0, PANEL_W, horizon);
}

function cloud(c, x, y, s, fill) {
  ell(c, x, y, 34 * s, 13 * s, fill);
  ell(c, x - 22 * s, y + 4 * s, 22 * s, 10 * s, fill);
  ell(c, x + 24 * s, y + 4 * s, 24 * s, 11 * s, fill);
  ell(c, x + 2 * s, y - 8 * s, 22 * s, 12 * s, fill);
}

function bird(c, x, y, s, stroke) {
  c.strokeStyle = stroke;
  c.lineWidth = 2.4 * s;
  c.lineCap = 'round';
  c.beginPath();
  c.arc(x - 8 * s, y, 8 * s, Math.PI * 1.15, Math.PI * 1.95);
  c.stroke();
  c.beginPath();
  c.arc(x + 8 * s, y, 8 * s, Math.PI * 1.05, Math.PI * 1.85);
  c.stroke();
}

function glow(c, x, y, r, colour) {
  const g = c.createRadialGradient(x, y, 2, x, y, r);
  g.addColorStop(0, colour);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}

function text(c, str, x, y, size, fill, align = 'center', weight = 800) {
  c.fillStyle = fill;
  c.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillText(str, x, y);
}

function windowPane(c, x, y, w, h, lit, frame = '#4a3226') {
  rect(c, x - 2, y - 2, w + 4, h + 4, frame);
  rect(c, x, y, w, h, lit ? '#ffd97a' : '#33415e');
  if (lit) glow(c, x + w / 2, y + h / 2, w * 1.5, 'rgba(255,205,90,0.35)');
  line(c, x + w / 2, y, x + w / 2, y + h, frame, 2);
  line(c, x, y + h / 2, x + w, y + h / 2, frame, 2);
}

function lantern(c, x, y, colour, s = 1) {
  line(c, x, y - 34 * s, x, y - 14 * s, '#3a2a20', 2);
  glow(c, x, y, 34 * s, 'rgba(255,190,90,0.4)');
  ell(c, x, y, 15 * s, 18 * s, colour);
  c.strokeStyle = 'rgba(60,30,20,0.45)';
  c.lineWidth = 1.4;
  for (const dx of [-9, -4.5, 0, 4.5, 9]) {
    c.beginPath();
    c.ellipse(x, y, Math.abs(dx) * s + 1.5, 18 * s, 0, 0, Math.PI * 2);
    c.stroke();
  }
  rect(c, x - 7 * s, y - 21 * s, 14 * s, 5 * s, '#5a3a22');
  rect(c, x - 7 * s, y + 16 * s, 14 * s, 5 * s, '#5a3a22');
  line(c, x, y + 21 * s, x, y + 30 * s, '#c9a227', 2.4);
}

function crate(c, x, y, w, h) {
  rect(c, x, y, w, h, '#a9713d');
  rect(c, x, y, w, 6, '#c08447');
  c.strokeStyle = '#7c5227';
  c.lineWidth = 2;
  c.strokeRect(x + 1, y + 1, w - 2, h - 2);
  line(c, x, y + h / 2, x + w, y + h / 2, '#7c5227', 2);
  line(c, x + w / 3, y, x + w / 3, y + h, 'rgba(124,82,39,0.6)', 1.6);
  line(c, x + (2 * w) / 3, y, x + (2 * w) / 3, y + h, 'rgba(124,82,39,0.6)', 1.6);
}

function barrel(c, x, y, s = 1) {
  ell(c, x, y - 34 * s, 17 * s, 6 * s, '#b07a42');
  poly(c, [[x - 17 * s, y - 34 * s], [x + 17 * s, y - 34 * s], [x + 14 * s, y], [x - 14 * s, y]], '#96622f');
  ell(c, x, y - 17 * s, 18.5 * s, 5 * s, 'rgba(70,45,25,0.0)');
  line(c, x - 17 * s, y - 26 * s, x + 17 * s, y - 26 * s, '#5f4126', 3);
  line(c, x - 15 * s, y - 8 * s, x + 15 * s, y - 8 * s, '#5f4126', 3);
  ell(c, x, y - 34 * s, 12 * s, 4 * s, '#c98f52');
}

function cat(c, x, y, s = 1, colour = '#3c3a4a') {
  ell(c, x, y, 20 * s, 11 * s, colour); // body
  circ(c, x + 17 * s, y - 9 * s, 9.5 * s, colour); // head
  poly(c, [[x + 10 * s, y - 16 * s], [x + 13 * s, y - 24 * s], [x + 16 * s, y - 16 * s]], colour);
  poly(c, [[x + 19 * s, y - 17 * s], [x + 23 * s, y - 24 * s], [x + 25 * s, y - 15 * s]], colour);
  c.strokeStyle = colour;
  c.lineWidth = 4.5 * s;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x - 18 * s, y - 2 * s);
  c.quadraticCurveTo(x - 30 * s, y - 14 * s, x - 24 * s, y - 26 * s);
  c.stroke();
  circ(c, x + 20 * s, y - 10 * s, 1.6 * s, '#ffd97a');
  line(c, x + 24 * s, y - 6 * s, x + 31 * s, y - 7 * s, 'rgba(255,255,255,0.7)', 1);
  line(c, x + 24 * s, y - 4 * s, x + 31 * s, y - 3 * s, 'rgba(255,255,255,0.7)', 1);
}

function cobbles(c, seed, y0, colour) {
  const r = rng(seed);
  for (let i = 0; i < 90; i++) {
    const x = r() * PANEL_W;
    const y = y0 + r() * (PANEL_H - y0 - 8);
    ell(c, x, y, 7 + r() * 12, 3 + r() * 4, colour);
  }
}

// A little person, feet at (x, y): coat, hat, scarf, optional basket.
// People are pure set dressing — identical in both twins, never a
// difference — but they give every scene its scale and foreground.
function person(c, x, y, s, coat, hat, opts = {}) {
  const skin = opts.skin ?? '#e8b08a';
  line(c, x - 6 * s, y - 26 * s, x - 7 * s, y, '#3a3348', 6 * s); // legs
  line(c, x + 6 * s, y - 26 * s, x + 8 * s, y, '#3a3348', 6 * s);
  ell(c, x - 8 * s, y, 6 * s, 2.6 * s, '#241c2e'); // shoes
  ell(c, x + 9 * s, y, 6 * s, 2.6 * s, '#241c2e');
  poly(c, [[x - 13 * s, y - 24 * s], [x + 13 * s, y - 24 * s], [x + 9 * s, y - 58 * s], [x - 9 * s, y - 58 * s]], coat);
  line(c, x - 10 * s, y - 54 * s, x - 17 * s, y - 34 * s, coat, 6 * s); // arms
  line(c, x + 10 * s, y - 54 * s, x + 17 * s, y - 34 * s, coat, 6 * s);
  circ(c, x - 17 * s, y - 33 * s, 3.4 * s, skin);
  circ(c, x + 17 * s, y - 33 * s, 3.4 * s, skin);
  if (opts.scarf) {
    rr(c, x - 8 * s, y - 62 * s, 16 * s, 7 * s, 3 * s);
    c.fillStyle = opts.scarf;
    c.fill();
    rect(c, x + 3 * s, y - 56 * s, 6 * s, 16 * s, opts.scarf);
  }
  circ(c, x, y - 68 * s, 9.5 * s, skin); // head
  if (opts.hair) {
    c.fillStyle = opts.hair;
    c.beginPath();
    c.arc(x, y - 70 * s, 9.5 * s, Math.PI, 0);
    c.fill();
    rect(c, x - 10 * s, y - 70 * s, 4 * s, 14 * s, opts.hair);
    rect(c, x + 6 * s, y - 70 * s, 4 * s, 14 * s, opts.hair);
  }
  ell(c, x, y - 75 * s, 14 * s, 3.6 * s, hat); // hat brim + crown
  poly(c, [[x - 8 * s, y - 75 * s], [x + 8 * s, y - 75 * s], [x + 6 * s, y - 88 * s], [x - 6 * s, y - 88 * s]], hat);
  rect(c, x - 8 * s, y - 79 * s, 16 * s, 4 * s, 'rgba(255,255,255,0.35)');
  if (opts.basket) {
    poly(c, [[x + 12 * s, y - 34 * s], [x + 30 * s, y - 34 * s], [x + 26 * s, y - 18 * s], [x + 16 * s, y - 18 * s]], '#b07a42');
    line(c, x + 13 * s, y - 28 * s, x + 29 * s, y - 28 * s, '#7c5227', 2 * s);
    circ(c, x + 18 * s, y - 36 * s, 4.4 * s, '#d62839');
    circ(c, x + 25 * s, y - 36 * s, 4.4 * s, '#f2a541');
  }
  if (opts.bag) {
    rr(c, x - 30 * s, y - 36 * s, 15 * s, 19 * s, 3 * s);
    c.fillStyle = opts.bag;
    c.fill();
    line(c, x - 26 * s, y - 36 * s, x - 18 * s, y - 34 * s, '#5a3a22', 2.4 * s);
  }
}

// Faint brick courses over a wall rectangle, seeded so twins match.
function brickWall(c, seed, x, y, w, h, colour) {
  const r = rng(seed);
  c.fillStyle = colour;
  for (let row = 0; row * 13 < h; row++) {
    const off = row % 2 ? 16 : 0;
    for (let bx = x - 32 + off; bx < x + w; bx += 32) {
      if (r() < 0.72) c.fillRect(bx + 2, y + row * 13 + 2, 28, 9);
    }
  }
}

// Tile arcs clipped to a roof triangle.
function roofTiles(c, x, y, w, peakY, baseY) {
  c.save();
  c.beginPath();
  c.moveTo(x - 8, baseY);
  c.lineTo(x + w / 2, peakY);
  c.lineTo(x + w + 8, baseY);
  c.closePath();
  c.clip();
  c.strokeStyle = 'rgba(0,0,0,0.18)';
  c.lineWidth = 2;
  for (let ty = peakY + 12; ty < baseY + 6; ty += 11) {
    for (let tx = x - 10; tx < x + w + 12; tx += 18) {
      c.beginPath();
      c.arc(tx + ((ty / 11) % 2) * 9, ty, 9, 0, Math.PI);
      c.stroke();
    }
  }
  c.restore();
}

// A sagging string of glowing bulbs between two points.
function stringLights(c, x1, y1, x2, y2, sag, n, cols = ['#ffd97a', '#ff9e7d', '#9be3c9']) {
  c.strokeStyle = 'rgba(40,28,30,0.75)';
  c.lineWidth = 1.8;
  c.beginPath();
  c.moveTo(x1, y1);
  c.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + sag * 2, x2, y2);
  c.stroke();
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const x = x1 + (x2 - x1) * t;
    const y = y1 + (y2 - y1) * t + Math.sin(t * Math.PI) * sag;
    glow(c, x, y + 7, 15, 'rgba(255,205,110,0.4)');
    circ(c, x, y + 7, 4.2, cols[i % cols.length]);
    line(c, x, y, x, y + 3, '#3a2a20', 2);
  }
}

function jar(c, x, y, s, fill) {
  rr(c, x - 8 * s, y - 20 * s, 16 * s, 20 * s, 4 * s);
  c.fillStyle = fill;
  c.fill();
  rect(c, x - 6 * s, y - 25 * s, 12 * s, 6 * s, '#8a5a30');
  circ(c, x - 3 * s, y - 13 * s, 2.4 * s, 'rgba(255,255,255,0.55)');
}

function sack(c, x, y, s, fill = '#c9a86a') {
  ell(c, x, y - 13 * s, 15 * s, 14 * s, fill);
  poly(c, [[x - 6 * s, y - 24 * s], [x + 6 * s, y - 24 * s], [x + 3 * s, y - 31 * s], [x - 3 * s, y - 31 * s]], fill);
  line(c, x - 7 * s, y - 24 * s, x + 7 * s, y - 24 * s, '#8a6a3d', 2.4 * s);
  ell(c, x - 4 * s, y - 16 * s, 5 * s, 7 * s, 'rgba(255,255,255,0.22)');
}

// Round-canopy tree for headlands, villages and platforms.
function roundTree(c, x, y, s, dark = '#3e7d4f', light = '#57a05e') {
  rect(c, x - 3 * s, y - 26 * s, 6 * s, 26 * s, '#6e4525');
  circ(c, x, y - 44 * s, 21 * s, dark);
  circ(c, x - 16 * s, y - 32 * s, 14 * s, dark);
  circ(c, x + 16 * s, y - 32 * s, 14 * s, dark);
  circ(c, x - 6 * s, y - 50 * s, 12 * s, light);
  circ(c, x + 10 * s, y - 40 * s, 9 * s, light);
}

function stars(c, seed, n, ymax = 300, colour = '#ffffff') {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = r() * PANEL_W;
    const y = r() * ymax;
    const s = 0.8 + r() * 1.7;
    c.globalAlpha = 0.45 + r() * 0.55;
    circ(c, x, y, s, colour);
  }
  c.globalAlpha = 1;
}

// ---- foreground dressing shared by several scenes -------------------------
// Cropped, near-silhouette props along the frame edges: they sit in
// front of the picture plane, so every scene reads in three layers
// (far backdrop, the hunted middle, a foreground you look past).
// Identical in both twins and kept to the corners, clear of every
// planted difference.

function vignette(c, colour = 'rgba(16,10,28,0.34)') {
  const g = c.createRadialGradient(280, 225, 240, 280, 235, 430);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, colour);
  c.fillStyle = g;
  c.fillRect(0, 0, PANEL_W, PANEL_H);
}

function pigeon(c, x, y, s = 1, flip = 1) {
  ell(c, x, y, 13 * s, 8.5 * s, '#8b93a7');
  ell(c, x - 2 * s * flip, y - 2 * s, 8 * s, 5 * s, '#a7b0c2');
  circ(c, x + 12 * s * flip, y - 8 * s, 6 * s, '#5f7d8c');
  poly(c, [[x + 17 * s * flip, y - 8 * s], [x + 24 * s * flip, y - 5.5 * s], [x + 17 * s * flip, y - 4 * s]], '#e8843c');
  circ(c, x + 13.5 * s * flip, y - 9.5 * s, 1.6 * s, '#14101f');
  poly(c, [[x - 12 * s * flip, y - 2 * s], [x - 26 * s * flip, y + 3 * s], [x - 11 * s * flip, y + 5 * s]], '#6d7688');
  line(c, x - 3 * s, y + 8 * s, x - 3 * s, y + 13 * s, '#d62839', 2 * s);
  line(c, x + 4 * s, y + 8 * s, x + 4 * s, y + 13 * s, '#d62839', 2 * s);
}

function dog(c, x, y, s = 1, colour = '#b07a42') {
  ell(c, x, y - 16 * s, 22 * s, 12 * s, colour); // body
  circ(c, x + 22 * s, y - 26 * s, 11 * s, colour); // head
  ell(c, x + 31 * s, y - 21 * s, 8 * s, 5.5 * s, colour); // muzzle
  circ(c, x + 38 * s, y - 23 * s, 2.6 * s, '#2c2a3a'); // nose
  circ(c, x + 24 * s, y - 29 * s, 2.2 * s, '#2c2a3a'); // eye
  ell(c, x + 16 * s, y - 30 * s, 5 * s, 10 * s, '#7c5227'); // floppy ear
  for (const dx of [-15, -7, 11, 18]) line(c, x + dx * s, y - 10 * s, x + dx * s, y, colour, 6 * s);
  c.strokeStyle = colour;
  c.lineWidth = 5 * s;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x - 21 * s, y - 22 * s);
  c.quadraticCurveTo(x - 34 * s, y - 34 * s, x - 30 * s, y - 44 * s);
  c.stroke();
  rect(c, x + 12 * s, y - 20 * s, 12 * s, 5 * s, '#b83a48'); // collar
  circ(c, x + 18 * s, y - 13 * s, 2.6 * s, '#f2b544');
}

// Pennant flags strung along a sagging line (rigging, eaves, dome ribs).
function pennants(c, x1, y1, x2, y2, sag, n, cols) {
  c.strokeStyle = 'rgba(50,36,30,0.7)';
  c.lineWidth = 1.7;
  c.beginPath();
  c.moveTo(x1, y1);
  c.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + sag * 2, x2, y2);
  c.stroke();
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const x = x1 + (x2 - x1) * t;
    const y = y1 + (y2 - y1) * t + Math.sin(t * Math.PI) * sag;
    poly(c, [[x - 7, y], [x + 7, y], [x, y + 15]], cols[i % cols.length]);
  }
}

// Big soft leaves cropped by a bottom corner — the classic foreground
// frame. side: -1 bottom-left, 1 bottom-right.
function cornerLeaves(c, side, dark, light, seed) {
  const r = rng(seed);
  const bx = side < 0 ? -14 : PANEL_W + 14;
  for (let i = 0; i < 15; i++) {
    const x = bx - side * r() * 86;
    const y = PANEL_H + 8 - r() * 78;
    ell(c, x, y, 17 + r() * 17, 8 + r() * 8, i % 3 ? dark : light);
  }
}

// ---- scene 1: Dawn Market ------------------------------------------------

function paintMarket(c, alt) {
  sky(c, '#ffe3ae', '#ffab7a', 330);
  glow(c, 486, 66, 90, 'rgba(255,240,190,0.85)');
  circ(c, 486, 66, 30, '#fff3c4');
  cloud(c, 110, 52, 0.9, 'rgba(255,246,230,0.9)');
  cloud(c, 330, 38, 0.7, 'rgba(255,246,230,0.8)');
  cloud(c, 196, 30, 0.55, 'rgba(255,240,220,0.75)');
  cloud(c, 452, 118, 0.5, 'rgba(255,240,220,0.65)');
  bird(c, 210, 66, 0.8, '#7a4a3a');
  bird(c, 252, 84, 0.6, '#7a4a3a');
  bird(c, 162, 92, 0.55, '#8a5a44');
  bird(c, 372, 58, 0.6, '#8a5a44');

  // distant old town behind the square: domed tower, clock tower and a
  // hazy second row of roofs, so the sky is never an empty wash
  const haze = 'rgba(166,92,96,0.55)';
  rect(c, 12, 104, 36, 96, haze);
  poly(c, [[8, 106], [30, 72], [52, 106]], 'rgba(146,74,84,0.6)');
  circ(c, 30, 68, 5, 'rgba(146,74,84,0.65)');
  windowPane(c, 24, 124, 12, 18, true, 'rgba(90,50,60,0.6)');
  rect(c, 276, 88, 30, 96, haze);
  poly(c, [[271, 90], [291, 58], [311, 90]], 'rgba(146,74,84,0.6)');
  circ(c, 291, 106, 10, 'rgba(255,240,210,0.85)');
  line(c, 291, 106, 291, 99, '#7a4a3a', 2);
  line(c, 291, 106, 296, 109, '#7a4a3a', 2);
  for (const [x, y, w] of [[44, 152, 92], [150, 140, 110], [316, 146, 96], [420, 138, 104]]) {
    rect(c, x, y + 22, w, 60, 'rgba(222,164,128,0.55)');
    poly(c, [[x - 6, y + 24], [x + w / 2, y - 12], [x + w + 6, y + 24]], haze);
  }

  // rooftops behind the stalls
  const roofs = [
    [0, 150, 128, '#b85c48'], [118, 128, 118, '#a34a52'], [226, 156, 120, '#c46a4a'],
    [336, 122, 112, '#9c4a56'], [438, 148, 122, '#b85c48'],
  ];
  for (const [x, y, w, col] of roofs) {
    const wall = c.createLinearGradient(x, y, x, 330);
    wall.addColorStop(0, '#f0d0a4');
    wall.addColorStop(1, '#dfae7e');
    c.fillStyle = wall;
    c.fillRect(x, y + 26, w, 330 - y);
    brickWall(c, 100 + x, x + 4, y + 34, w - 8, 320 - y, 'rgba(160,104,66,0.16)');
    poly(c, [[x - 8, y + 30], [x + w / 2, y - 16], [x + w + 8, y + 30]], col);
    roofTiles(c, x, y, w, y - 16, y + 30);
    line(c, x - 8, y + 30, x + w + 8, y + 30, 'rgba(70,36,28,0.55)', 4);
    // chimney with a lazy smoke curl on every other house
    if (x % 3 === 0) {
      rect(c, x + w - 30, y - 2, 15, 30, '#9c6a52');
      rect(c, x + w - 33, y - 7, 21, 7, '#7c5040');
      cloud(c, x + w - 18, y - 22, 0.34, 'rgba(255,248,238,0.75)');
      cloud(c, x + w - 6, y - 40, 0.26, 'rgba(255,248,238,0.55)');
    }
  }
  // climbing vines soften the wall seams between houses
  const vineR = rng(17);
  for (const vx of [118, 232, 342, 442]) {
    for (let i = 0; i < 16; i++) {
      const vy = 196 + vineR() * 118;
      ell(c, vx + (vineR() - 0.5) * 22, vy, 7 + vineR() * 6, 5 + vineR() * 4, i % 3 ? 'rgba(74,124,89,0.8)' : 'rgba(110,160,90,0.8)');
    }
  }
  // painted wall signs between the windows
  for (const [x, y, word, col] of [[300, 196, 'SPICE', '#7d4a2d']]) {
    rr(c, x - 34, y - 13, 68, 26, 5);
    c.fillStyle = col;
    c.fill();
    text(c, word, x, y + 1, 15, '#f6ead2');
  }
  // windows (one goes dark in the twin)
  windowPane(c, 54, 202, 24, 30, !alt('lit-window'));
  windowPane(c, 92, 262, 22, 28, true);
  windowPane(c, 158, 196, 22, 28, false);
  windowPane(c, 196, 256, 22, 28, true);
  windowPane(c, 262, 220, 22, 28, true);
  windowPane(c, 374, 192, 22, 28, false);
  windowPane(c, 408, 252, 22, 28, true);
  windowPane(c, 500, 214, 22, 28, true);
  // shutters, flower boxes and wall pots so the plaster is never bare
  for (const [x, y] of [[54, 202], [158, 196], [262, 220], [374, 192], [500, 214]]) {
    rect(c, x - 11, y, 8, 30, '#7d9b76');
    rect(c, x + 27, y, 8, 30, '#7d9b76');
    rect(c, x - 3, y + 32, 32, 7, '#8a5a30');
    for (let i = 0; i < 4; i++) circ(c, x + 2 + i * 8, y + 30, 3.6, ['#e76f9a', '#f2b544', '#e63946'][i % 3]);
  }
  for (const [x, y] of [[130, 300], [316, 296], [428, 306]]) {
    poly(c, [[x - 10, y], [x + 10, y], [x + 7, y + 16], [x - 7, y + 16]], '#b85c48');
    ell(c, x, y - 4, 12, 6, '#4a7c59');
    circ(c, x - 6, y - 9, 4, '#e76f9a');
    circ(c, x + 6, y - 10, 4, '#f2b544');
  }

  // bunting across the square (one flag changes colour)
  const flagCols = ['#e4572e', '#f2b544', '#2a9d8f', '#e76f9a', '#f2b544', '#2a9d8f', '#e4572e', '#e76f9a', '#f2b544', '#2a9d8f'];
  c.strokeStyle = '#5a3a2a';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(6, 66);
  c.quadraticCurveTo(280, 128, 554, 60);
  c.stroke();
  for (let i = 0; i < 10; i++) {
    const t = 0.06 + i * 0.098;
    const x = 6 + (554 - 6) * t;
    const y = 66 + (60 - 66) * t + Math.sin(t * Math.PI) * 34;
    let col = flagCols[i];
    if (i === 7 && alt('bunting-flag')) col = '#7b5ea7';
    poly(c, [[x - 11, y], [x + 11, y], [x, y + 24]], col);
  }
  // the difference point for the flag sits on flag 7, around (415, 96)

  // left stall: fruit
  rect(c, 30, 300, 10, 104, '#6e4525');
  rect(c, 196, 300, 10, 104, '#6e4525');
  rect(c, 22, 356, 196, 14, '#8a5a30');
  for (let i = 0; i < 7; i++) {
    poly(c, [[18 + i * 29, 300], [47 + i * 29, 300], [40 + i * 29, 262], [25 + i * 29, 262]], i % 2 ? '#f6ead2' : '#e4572e');
  }
  rect(c, 18, 296, 204, 8, '#c94f30');
  // fruit piles
  const piles = [[58, '#e63946'], [104, '#f2a541'], [150, '#7fb069'], [190, '#e76f9a']];
  for (const [x, col] of piles) {
    for (let i = 0; i < 6; i++) circ(c, x - 14 + (i % 3) * 14, 348 - Math.floor(i / 3) * 12, 8, col);
    circ(c, x, 332, 8, col);
    ell(c, x + 4, 324, 5, 3, '#4a7c59');
  }

  // centre stall: cloth, with the striped awning (one stripe recolours)
  rect(c, 244, 312, 10, 96, '#6e4525');
  rect(c, 402, 312, 10, 96, '#6e4525');
  rect(c, 236, 366, 186, 13, '#8a5a30');
  for (let i = 0; i < 6; i++) {
    let col = i % 2 ? '#f6ead2' : '#2a9d8f';
    if (i === 2 && alt('awning-stripe')) col = '#7b5ea7';
    poly(c, [[232 + i * 33, 312], [265 + i * 33, 312], [258 + i * 33, 268], [239 + i * 33, 268]], col);
  }
  rect(c, 232, 308, 198, 8, '#1f7a6d');
  // bolts of cloth
  const cloth = ['#e76f9a', '#f2b544', '#5e8ce6', '#7fb069', '#e4572e'];
  cloth.forEach((col, i) => {
    rr(c, 252 + i * 34, 330, 26, 36, 4);
    c.fillStyle = col;
    c.fill();
    line(c, 252 + i * 34, 342, 278 + i * 34, 342, 'rgba(255,255,255,0.5)', 3);
  });

  // right stall: tea house sign (the word changes)
  rect(c, 438, 306, 10, 100, '#6e4525');
  rect(c, 532, 306, 10, 100, '#6e4525');
  rect(c, 430, 360, 118, 13, '#8a5a30');
  for (let i = 0; i < 4; i++) {
    poly(c, [[426 + i * 31, 306], [457 + i * 31, 306], [450 + i * 31, 266], [433 + i * 31, 266]], i % 2 ? '#f6ead2' : '#b83a48');
  }
  rect(c, 426, 302, 124, 8, '#93303c');
  rr(c, 440, 196, 66, 40, 6);
  c.fillStyle = '#5a3a22';
  c.fill();
  rr(c, 444, 200, 58, 32, 4);
  c.fillStyle = '#f6ead2';
  c.fill();
  text(c, alt('sign-word') ? 'PIE' : 'TEA', 473, 217, 24, '#93303c');
  line(c, 452, 196, 452, 182, '#5a3a22', 3);
  line(c, 494, 196, 494, 182, '#5a3a22', 3);
  // teapots and cups on the counter
  for (const x of [456, 492, 522]) {
    ell(c, x, 348, 13, 10, '#2a9d8f');
    circ(c, x, 337, 4, '#1f7a6d');
    poly(c, [[x + 11, 344], [x + 20, 338], [x + 12, 350]], '#2a9d8f');
  }

  // stall dressing: pepper garlands, onion strings, jars, bread, cheese
  for (const gx of [36, 202]) {
    line(c, gx, 304, gx, 352, '#5a4630', 2);
    for (let i = 0; i < 5; i++) ell(c, gx, 312 + i * 10, 5, 7, i % 2 ? '#d62839' : '#e4572e');
  }
  for (const gx of [250, 406]) {
    line(c, gx, 316, gx, 360, '#5a4630', 2);
    for (let i = 0; i < 4; i++) circ(c, gx, 324 + i * 11, 6, i % 2 ? '#e8dcc0' : '#d9b8d0');
  }
  jar(c, 44, 356, 0.9, '#e8a13c');
  jar(c, 66, 356, 0.75, '#b83a48');
  jar(c, 402, 366, 0.85, '#7fb069');
  // cheese wheels stacked by the cloth stall post
  ell(c, 230, 398, 17, 8, '#f2c94c');
  ell(c, 230, 388, 15, 7, '#f6d878');
  poly(c, [[230, 388], [244, 384], [244, 392]], '#e8b83c');
  // price tags pinned to the counters (the centre one is repriced)
  for (const [x, y] of [[84, 374], [286, 384], [472, 378]]) {
    rr(c, x - 15, y - 10, 30, 20, 3);
    c.fillStyle = '#f6ead2';
    c.fill();
    c.strokeStyle = 'rgba(124,68,54,0.6)';
    c.lineWidth = 1.4;
    c.stroke();
    text(c, x === 286 && alt('price-tag') ? '5¢' : '2¢', x, y + 1, 14, '#7c4436');
  }
  // bulb strings under each awning lip
  stringLights(c, 24, 304, 216, 304, 12, 8);
  stringLights(c, 238, 316, 424, 316, 12, 8);
  stringLights(c, 432, 310, 544, 310, 10, 6);

  // hanging lanterns (the big one changes colour)
  lantern(c, 118, 128, alt('lantern-colour') ? '#2a9d8f' : '#e63946', 1.15);
  lantern(c, 330, 150, '#f2b544', 0.85);
  lantern(c, 520, 140, '#e76f9a', 0.8);
  lantern(c, 228, 118, '#f6ead2', 0.7);

  // ground, crates, apples, cat
  rect(c, 0, 404, PANEL_W, PANEL_H - 404, '#c98a5a');
  rect(c, 0, 404, PANEL_W, 6, '#b57a4c');
  cobbles(c, 11, 414, 'rgba(146,96,58,0.55)');
  crate(c, 128, 392, 96, 52);
  const apples = [[146, 388], [168, 384], [190, 388], [157, 372], [180, 370]];
  apples.forEach(([x, y], i) => {
    if (i === 4 && alt('apple-count')) return;
    circ(c, x, y, 11, '#d62839');
    ell(c, x + 4, y - 11, 5, 3, '#4a7c59');
    circ(c, x - 4, y - 4, 3, 'rgba(255,255,255,0.55)');
  });
  crate(c, 252, 406, 78, 42);
  for (let i = 0; i < 5; i++) circ(c, 266 + i * 14, 402, 9, '#f2a541');
  crate(c, 408, 398, 92, 50);
  crate(c, 424, 360, 64, 40);
  if (!alt('cat')) cat(c, 452, 352, 1);
  barrel(c, 66, 452, 1.05);
  barrel(c, 102, 456, 0.85);
  // flower pots along the front
  for (const x of [24, 356, 528]) {
    poly(c, [[x - 13, 446], [x + 13, 446], [x + 9, 468], [x - 9, 468]], '#b85c48');
    for (let i = 0; i < 5; i++) circ(c, x - 10 + i * 5, 440 - (i % 2) * 5, 5, ['#e76f9a', '#f2b544', '#e63946'][i % 3]);
    ell(c, x, 444, 13, 5, '#4a7c59');
  }
  // woven rug, grain sacks and a bread basket on the cobbles
  poly(c, [[238, 470], [262, 434], [398, 434], [424, 470]], '#93303c');
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    line(c, 248 + t * 162, 468, 268 + t * 122, 436, i % 2 ? '#f2b544' : '#2a9d8f', 5);
  }
  sack(c, 112, 468, 1.05);
  sack(c, 140, 470, 0.85, '#b8935a');
  poly(c, [[492, 452], [536, 452], [528, 470], [500, 470]], '#a9713d');
  for (let i = 0; i < 3; i++) ell(c, 502 + i * 13, 450, 10, 6.5, '#d9a05a');
  // fallen petals scattered on the ground, seeded alike in both twins
  const petal = rng(19);
  for (let i = 0; i < 46; i++) {
    ell(c, petal() * PANEL_W, 412 + petal() * 54, 3.4, 1.8, ['rgba(231,111,154,0.75)', 'rgba(242,181,68,0.75)', 'rgba(255,246,230,0.8)'][i % 3]);
  }
  // shoppers in the foreground give the square its morning crowd
  person(c, 242, 464, 0.98, '#2a7d6f', '#f2b544', { basket: true, scarf: '#e76f9a' });
  person(c, 372, 466, 0.66, '#e4572e', '#2a9d8f', { hair: '#4a2c1c' });
  person(c, 528, 462, 0.9, '#7b5ea7', '#93303c', { bag: '#2a9d8f', hair: '#2c2a3a' });
  // leafy branches frame the top corners
  const branch = rng(29);
  for (const bx of [6, 554]) {
    for (let i = 0; i < 22; i++) {
      ell(c, bx + (branch() - 0.5) * 96, branch() * 52, 11 + branch() * 9, 6 + branch() * 5, i % 3 ? 'rgba(62,110,72,0.9)' : 'rgba(96,150,84,0.9)');
    }
  }
  // v3 depth: pigeons working the cobbles, a market dog, a second cat
  // asleep on the centre roof, laundry strung between the back houses,
  // and a cropped foreground crate of oranges in the near corner
  pigeon(c, 318, 452, 0.85);
  pigeon(c, 352, 458, 0.7, -1);
  dog(c, 168, 466, 0.82);
  cat(c, 490, 128, 0.72, '#8a6a52');
  line(c, 356, 168, 438, 160, 'rgba(90,58,42,0.75)', 1.8);
  rect(c, 366, 166, 17, 22, '#f6ead2');
  rect(c, 390, 164, 15, 19, '#9be3c9');
  rect(c, 412, 162, 16, 23, '#f2b8c6');
  crate(c, -26, 436, 92, 44);
  for (let i = 0; i < 4; i++) circ(c, 2 + i * 17, 434, 10, '#f28c28');
  cornerLeaves(c, 1, 'rgba(52,96,64,0.92)', 'rgba(84,138,76,0.92)', 97);
  vignette(c, 'rgba(90,40,20,0.26)');
}

// ---- scene 2: Harbor Morning ----------------------------------------------

function paintHarbor(c, alt) {
  sky(c, '#cdeefb', '#8fd0e8', 300);
  glow(c, 92, 64, 80, 'rgba(255,244,200,0.9)');
  circ(c, 92, 64, 27, '#fff3c4');
  cloud(c, 250, 54, 1, 'rgba(255,255,255,0.92)');
  cloud(c, 420, 40, 0.75, 'rgba(255,255,255,0.85)');
  cloud(c, 140, 118, 0.6, 'rgba(255,255,255,0.7)');
  cloud(c, 356, 132, 0.55, 'rgba(255,255,255,0.65)');
  cloud(c, 62, 172, 0.5, 'rgba(255,255,255,0.55)');
  // shaded bellies under the big clouds
  ell(c, 250, 66, 52, 9, 'rgba(160,200,225,0.5)');
  ell(c, 420, 50, 38, 7, 'rgba(160,200,225,0.45)');
  if (!alt('gull')) bird(c, 326, 88, 1, '#33566b');
  bird(c, 366, 66, 0.75, '#33566b');
  bird(c, 292, 112, 0.65, '#33566b');
  bird(c, 168, 156, 0.6, '#4a7089');
  bird(c, 206, 140, 0.5, '#4a7089');
  bird(c, 120, 196, 0.55, '#4a7089');
  bird(c, 410, 168, 0.55, '#4a7089');

  // hazy far mountains across the bay, behind everything
  poly(c, [[180, 300], [268, 232], [340, 272], [408, 224], [486, 278], [560, 244], [560, 300]], 'rgba(110,160,190,0.5)');
  poly(c, [[268, 232], [292, 252], [268, 262], [246, 250]], 'rgba(255,255,255,0.65)');
  poly(c, [[408, 224], [430, 244], [408, 254], [388, 242]], 'rgba(255,255,255,0.65)');

  // distant headland + a little harbour town: houses, church, trees
  poly(c, [[0, 300], [0, 252], [90, 228], [190, 246], [240, 300]], '#6fa8a0');
  poly(c, [[0, 300], [0, 272], [120, 256], [240, 300]], '#5d968c');
  for (const [x, y, col] of [[52, 240, '#f6ead2'], [96, 232, '#ffd9a0'], [140, 240, '#f6ead2'], [176, 252, '#ffe3c2'], [20, 254, '#ffd9a0']]) {
    rect(c, x, y, 26, 20, col);
    poly(c, [[x - 3, y], [x + 13, y - 12], [x + 29, y]], '#b85c48');
    rect(c, x + 9, y + 7, 8, 10, '#5a3a22');
    rect(c, x + 3, y + 5, 6, 7, '#ffd97a');
  }
  rect(c, 118, 210, 16, 34, '#f6ead2'); // church tower
  poly(c, [[114, 212], [126, 188], [138, 212]], '#33566b');
  line(c, 126, 188, 126, 178, '#33566b', 2.4);
  line(c, 121, 183, 131, 183, '#33566b', 2.4);
  roundTree(c, 44, 262, 0.55);
  roundTree(c, 162, 266, 0.5);
  roundTree(c, 208, 278, 0.62);
  // texture on the headland grass
  const grass = rng(43);
  for (let i = 0; i < 60; i++) {
    const gx = grass() * 230;
    const gy = 238 + grass() * 56;
    line(c, gx, gy, gx + 2, gy - 6, 'rgba(46,110,84,0.55)', 1.8);
  }

  // lighthouse on its rock (band colour + window light differ)
  poly(c, [[428, 330], [452, 282], [520, 282], [546, 330]], '#5d6d7e');
  poly(c, [[440, 330], [462, 292], [512, 292], [534, 330]], '#71879c');
  const bands = ['#f6f1e7', '#d62839', '#f6f1e7', '#d62839', '#f6f1e7'];
  bands.forEach((col, i) => {
    const y = 128 + i * 32;
    const wTop = 30 - i * 1.6;
    const wBot = 30 - (i + 1) * 1.6;
    let fill = col;
    if (i === 1 && alt('lighthouse-band')) fill = '#2a6fdb';
    poly(c, [[484 - wBot, y + 32], [484 + wBot, y + 32], [484 + wTop, y], [484 - wTop, y]], fill);
  });
  rect(c, 456, 116, 56, 12, '#33415e');
  rect(c, 466, 92, 36, 26, '#ffd97a');
  glow(c, 484, 105, 44, 'rgba(255,215,110,0.55)');
  poly(c, [[460, 92], [484, 68], [508, 92]], '#33415e');
  windowPane(c, 474, 214, 20, 26, !alt('lighthouse-window'), '#33415e');
  rect(c, 474, 258, 20, 30, '#5a3a22');
  circ(c, 489, 274, 2.4, '#f2b544');
  // keeper's cottage tucked against the rock, washing on a line
  rect(c, 416, 296, 44, 30, '#f6ead2');
  poly(c, [[412, 298], [438, 278], [464, 298]], '#b85c48');
  rect(c, 430, 308, 11, 18, '#5a3a22');
  rect(c, 448, 304, 9, 9, '#ffd97a');
  line(c, 404, 292, 416, 300, '#5a4630', 1.8);
  rect(c, 405, 293, 8, 10, '#e76f9a');
  // rock strata and foam where the sea meets the stone
  for (const [x1, y1, x2, y2] of [[448, 306, 478, 298], [492, 312, 526, 304], [458, 322, 500, 316]]) {
    line(c, x1, y1, x2, y2, 'rgba(30,42,56,0.4)', 2.6);
  }
  ell(c, 486, 332, 62, 7, 'rgba(255,255,255,0.55)');
  ell(c, 438, 330, 30, 5, 'rgba(255,255,255,0.4)');

  // two distant sailboats on the horizon
  for (const [x, s] of [[300, 0.55], [392, 0.4]]) {
    poly(c, [[x, 296], [x, 296 - 44 * s], [x + 30 * s, 296]], 'rgba(251,246,234,0.92)');
    poly(c, [[x - 4, 296], [x - 4, 296 - 34 * s], [x - 26 * s, 296]], 'rgba(243,231,207,0.92)');
    poly(c, [[x - 30 * s, 298], [x + 34 * s, 298], [x + 24 * s, 306], [x - 20 * s, 306]], '#6e4525');
  }

  // sea
  const sea = c.createLinearGradient(0, 300, 0, PANEL_H);
  sea.addColorStop(0, '#3d9db8');
  sea.addColorStop(1, '#1d6f8e');
  c.fillStyle = sea;
  c.fillRect(0, 300, PANEL_W, PANEL_H - 300);
  const r = rng(23);
  for (let i = 0; i < 70; i++) {
    const x = r() * PANEL_W;
    const y = 308 + r() * 150;
    const w = 12 + r() * 30;
    c.strokeStyle = `rgba(255,255,255,${0.14 + r() * 0.25})`;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + w / 2, y - 3, x + w, y);
    c.stroke();
  }
  // sun glitter path
  for (let i = 0; i < 26; i++) {
    const y = 306 + i * 6.4;
    const w = 8 + r() * 26;
    rect(c, 92 - w / 2 + (r() - 0.5) * 22, y, w, 2.4, 'rgba(255,240,190,0.5)');
  }
  // foam crests and the lighthouse's striped reflection in the swell
  const foam = rng(47);
  for (let i = 0; i < 44; i++) {
    const x = foam() * PANEL_W;
    const y = 312 + foam() * 148;
    ell(c, x, y, 6 + foam() * 13, 2 + foam() * 2, `rgba(255,255,255,${0.18 + foam() * 0.3})`);
  }
  for (let i = 0; i < 12; i++) {
    const y = 340 + i * 10;
    const w = 30 - i * 1.4;
    rect(c, 484 - w / 2 + Math.sin(i * 1.7) * 5, y, w, 4.5, i % 2 ? 'rgba(214,40,57,0.34)' : 'rgba(246,241,231,0.34)');
  }

  // big sailboat (flag, sail stripe, hull number differ)
  line(c, 182, 196, 182, 348, '#6e4525', 5);
  poly(c, [[182, 188], [182, 204], [212, 196]], alt('mast-flag') ? '#2a9d8f' : '#e63946');
  // mainsail with stripe
  poly(c, [[188, 210], [188, 336], [268, 336]], '#fbf6ea');
  c.save();
  c.beginPath();
  c.moveTo(188, 210);
  c.lineTo(188, 336);
  c.lineTo(268, 336);
  c.closePath();
  c.clip();
  rect(c, 186, 282, 86, 20, alt('sail-stripe') ? '#7b5ea7' : '#e4572e');
  rect(c, 186, 238, 86, 8, 'rgba(51,65,94,0.18)');
  c.restore();
  poly(c, [[176, 224], [176, 336], [116, 336]], '#f3e7cf');
  line(c, 182, 196, 268, 338, 'rgba(70,50,35,0.55)', 1.6);
  line(c, 182, 196, 116, 338, 'rgba(70,50,35,0.55)', 1.6);
  // hull
  poly(c, [[104, 344], [282, 344], [256, 380], [132, 380]], '#8a4b2d');
  rect(c, 104, 344, 178, 9, '#6e3a20');
  text(c, alt('hull-number') ? '3' : '7', 268, 364, 26, '#f6ead2');
  circ(c, 160, 364, 7, '#f6ead2');
  circ(c, 160, 364, 4, '#33415e');
  circ(c, 196, 364, 7, '#f6ead2');
  circ(c, 196, 364, 4, '#33415e');
  ell(c, 193, 386, 92, 7, 'rgba(255,255,255,0.35)');
  // sail seams, a sailor at the tiller, deck cargo and a bow gull
  line(c, 188, 252, 232, 336, 'rgba(150,130,100,0.4)', 1.6);
  line(c, 188, 292, 252, 336, 'rgba(150,130,100,0.35)', 1.6);
  person(c, 146, 346, 0.52, '#b83a48', '#f6ead2', { skin: '#c98a5e' });
  crate(c, 214, 322, 34, 22);
  barrel(c, 128, 344, 0.62);
  ell(c, 364, 326, 10, 6, '#f6f9fb');
  circ(c, 373, 320, 5, '#f6f9fb');
  poly(c, [[377, 320], [385, 322], [377, 324]], '#f2a541');
  ell(c, 362, 324, 7, 4, '#c3d5e2');

  // small fishing boat
  poly(c, [[316, 386], [412, 386], [392, 410], [334, 410]], '#2a7d6f');
  rect(c, 316, 386, 96, 7, '#1f5f54');
  line(c, 364, 386, 364, 330, '#6e4525', 4);
  poly(c, [[368, 336], [368, 382], [404, 382]], '#fbf6ea');
  circ(c, 344, 398, 6, '#f6ead2');
  ell(c, 364, 414, 52, 5, 'rgba(255,255,255,0.3)');
  // fisherman silhouette
  circ(c, 338, 366, 8, '#e8b08a');
  poly(c, [[324, 362], [352, 362], [344, 352], [332, 352]], '#f2b544');
  rect(c, 330, 374, 16, 14, '#33566b');

  // dock, barrels (one missing), crates, buoy (colour), rope coils
  rect(c, 0, 424, 300, 14, '#8a5a30');
  for (let i = 0; i < 8; i++) line(c, 8 + i * 38, 424, 8 + i * 38, 438, '#6e4525', 3);
  rect(c, 18, 438, 12, 32, '#6e4525');
  rect(c, 150, 438, 12, 32, '#6e4525');
  rect(c, 268, 438, 12, 32, '#6e4525');
  barrel(c, 52, 424, 1);
  barrel(c, 88, 424, 1);
  if (!alt('barrel-count')) barrel(c, 124, 424, 1);
  crate(c, 176, 386, 66, 38);
  for (let i = 0; i < 4; i++) {
    ell(c, 192 + i * 13, 384, 9, 5, '#bcd8e8');
    poly(c, [[201 + i * 13, 384], [208 + i * 13, 378], [208 + i * 13, 390]], '#8fb6cc');
  }
  // coiled rope + lantern post on the dock
  c.strokeStyle = '#c9a86a';
  c.lineWidth = 4;
  for (const rad of [16, 11, 6]) {
    c.beginPath();
    c.ellipse(272, 418, rad, rad * 0.42, 0, 0, Math.PI * 2);
    c.stroke();
  }
  line(c, 24, 424, 24, 344, '#33415e', 5);
  lantern(c, 24, 330, '#f2b544', 0.75);
  // buoy bobbing right of the dock
  ell(c, 398, 420, 30, 6, 'rgba(255,255,255,0.35)');
  poly(c, [[382, 420], [414, 420], [406, 392], [390, 392]], alt('buoy-colour') ? '#2a9d8f' : '#e4572e');
  rect(c, 386, 402, 24, 7, '#f6f1e7');
  circ(c, 398, 388, 5, '#33415e');
  // second small buoy far right (its colour changes in the twin)
  poly(c, [[508, 428], [534, 428], [528, 408], [514, 408]], alt('far-buoy') ? '#e76f9a' : '#f2b544');
  rect(c, 512, 416, 18, 6, '#f6f1e7');
  ell(c, 521, 432, 22, 4.5, 'rgba(255,255,255,0.4)');

  // a rowboat crossing to the lighthouse, oars mid-stroke
  ell(c, 492, 388, 52, 6, 'rgba(255,255,255,0.35)');
  poly(c, [[444, 366], [540, 366], [520, 386], [462, 386]], '#7c4a2d');
  rect(c, 444, 366, 96, 7, '#5f3a20');
  line(c, 470, 362, 438, 384, '#8a6a45', 4);
  line(c, 514, 362, 544, 382, '#8a6a45', 4);
  person(c, 492, 368, 0.55, '#33566b', '#e4572e', { skin: '#8a5a3d' });
  crate(c, 452, 348, 30, 18);
  jar(c, 528, 366, 0.8, '#2a9d8f');

  // foreground dock planks, a life ring, bucket and a standing gull
  rect(c, 0, 446, 330, 24, '#7c5227');
  for (let i = 0; i < 9; i++) line(c, i * 40, 446, i * 40 - 12, 470, '#5f3f1e', 3);
  line(c, 0, 446, 330, 446, '#96622f', 4);
  line(c, 296, 446, 296, 392, '#5a4630', 6);
  c.strokeStyle = '#f6f1e7';
  c.lineWidth = 9;
  c.beginPath();
  c.arc(296, 410, 17, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = '#d62839';
  for (const a of [0.4, 1.9, 3.5, 5.1]) {
    c.beginPath();
    c.arc(296, 410, 17, a, a + 0.7);
    c.stroke();
  }
  poly(c, [[238, 446], [262, 446], [258, 424], [242, 424]], '#8b93a7');
  ell(c, 250, 424, 10, 3.4, '#bcd8e8');
  ell(c, 210, 440, 13, 8, '#f6f9fb');
  circ(c, 222, 431, 6.5, '#f6f9fb');
  poly(c, [[228, 431], [238, 434], [228, 437]], '#f2a541');
  circ(c, 224, 430, 1.7, '#14101f');
  ell(c, 208, 438, 9, 5, '#c3d5e2');
  line(c, 208, 447, 208, 454, '#e4572e', 2.4);
  line(c, 216, 447, 216, 454, '#e4572e', 2.4);
  // harbour cat watching the fish crates
  cat(c, 168, 442, 0.85, '#e8e2d5');
  // v3 depth: pennants along the jib stay, the mast shimmering in the
  // swell, a drying net on the dock post, and near-water foreground —
  // a drifting crate and a gull riding the chop, cropped by the frame
  pennants(c, 184, 202, 120, 332, 5, 7, ['#e4572e', '#f2b544', '#2a9d8f', '#e76f9a']);
  for (let i = 0; i < 5; i++) {
    rect(c, 176 + Math.sin(i * 1.9) * 7, 390 + i * 7, 15, 3, 'rgba(246,234,210,0.4)');
  }
  c.strokeStyle = 'rgba(90,70,45,0.75)';
  c.lineWidth = 1.6;
  for (let i = 0; i < 5; i++) {
    line(c, 30 + i * 9, 356, 22 + i * 9, 404, 'rgba(90,70,45,0.65)', 1.5);
    line(c, 28, 364 + i * 9, 68, 358 + i * 9, 'rgba(90,70,45,0.5)', 1.3);
  }
  ell(c, 452, 456, 46, 7, 'rgba(255,255,255,0.4)');
  crate(c, 424, 428, 56, 30);
  ell(c, 452, 458, 40, 6, 'rgba(29,111,142,0.55)');
  ell(c, 524, 454, 17, 9, '#f6f9fb');
  circ(c, 539, 445, 7.5, '#f6f9fb');
  poly(c, [[546, 445], [557, 448], [546, 451]], '#f2a541');
  ell(c, 520, 451, 11, 5.5, '#c3d5e2');
  vignette(c, 'rgba(18,52,80,0.24)');
}

// ---- scene 3: The Greenhouse ----------------------------------------------

function leaf(c, x, y, s, angle, fill) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(16 * s, -12 * s, 38 * s, 0);
  c.quadraticCurveTo(16 * s, 12 * s, 0, 0);
  c.fill();
  line(c, 2 * s, 0, 34 * s, 0, 'rgba(20,60,35,0.45)', 1.6);
  c.restore();
}

function flowerPot(c, x, y, s, petal) {
  poly(c, [[x - 20 * s, y], [x + 20 * s, y], [x + 14 * s, y + 34 * s], [x - 14 * s, y + 34 * s]], '#b85c48');
  rect(c, x - 22 * s, y - 7 * s, 44 * s, 9 * s, '#a34a38');
  ell(c, x, y - 10 * s, 20 * s, 9 * s, '#3e7d4f');
  const blooms = [[-14, -22], [0, -30], [14, -22], [-7, -14], [8, -15]];
  for (const [dx, dy] of blooms) {
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      circ(c, x + dx * s + Math.cos(a) * 5 * s, y + dy * s + Math.sin(a) * 5 * s, 4.6 * s, petal);
    }
    circ(c, x + dx * s, y + dy * s, 3.4 * s, '#f2b544');
  }
}

function paintGreenhouse(c, alt) {
  sky(c, '#e6f5da', '#b5dfae', 360);
  glow(c, 70, 58, 76, 'rgba(255,246,200,0.9)');
  circ(c, 70, 58, 25, '#fff3c4');
  // glasshouse frame: arched panes
  c.strokeStyle = 'rgba(70,110,90,0.55)';
  c.lineWidth = 4;
  for (let i = 0; i <= 6; i++) {
    const x = 20 + i * 88;
    c.beginPath();
    c.moveTo(x, 360);
    c.quadraticCurveTo(x, 90, 280 + (x - 280) * 0.35, 34);
    c.stroke();
  }
  for (const y of [110, 190, 270]) {
    c.beginPath();
    c.moveTo(8, y + 30);
    c.quadraticCurveTo(280, y - 46, 552, y + 30);
    c.stroke();
  }
  // one pane tinted differently in the twin
  c.fillStyle = alt('pane-tint') ? 'rgba(240,180,90,0.5)' : 'rgba(170,220,240,0.4)';
  c.beginPath();
  c.moveTo(470, 140);
  c.quadraticCurveTo(516, 128, 540, 150);
  c.lineTo(540, 232);
  c.quadraticCurveTo(505, 218, 470, 230);
  c.closePath();
  c.fill();
  // pale glass sheen elsewhere
  c.fillStyle = 'rgba(255,255,255,0.16)';
  poly(c, [[120, 360], [210, 90], [252, 90], [180, 360]], 'rgba(255,255,255,0.16)');
  poly(c, [[330, 360], [392, 110], [420, 110], [372, 360]], 'rgba(255,255,255,0.12)');

  // hanging plants (one pot loses its stripe)
  for (const [x, y, s] of [[120, 128, 0.8], [404, 112, 1], [510, 150, 0.7]]) {
    line(c, x, y - 66 * s, x, y - 16 * s, '#5a7a5e', 2);
    poly(c, [[x - 22 * s, y - 16 * s], [x + 22 * s, y - 16 * s], [x + 13 * s, y + 20 * s], [x - 13 * s, y + 20 * s]], '#a85f3d');
    if (!(x === 404 && alt('hanging-pot'))) rect(c, x - 19 * s, y - 4 * s, 38 * s, 7 * s, '#f2b544');
    for (let i = 0; i < 7; i++) {
      const a = -0.4 + i * 0.42;
      leaf(c, x, y - 18 * s, 0.75 * s, a - 1.2, i % 2 ? '#4a9d5f' : '#35784a');
    }
    // trailing vines
    c.strokeStyle = '#35784a';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x - 14 * s, y + 14 * s);
    c.quadraticCurveTo(x - 22 * s, y + 44 * s, x - 12 * s, y + 66 * s);
    c.stroke();
    circ(c, x - 13 * s, y + 52 * s, 4 * s, '#4a9d5f');
    circ(c, x - 18 * s, y + 34 * s, 3.4 * s, '#4a9d5f');
  }

  // butterfly (colour) and bee (vanishes)
  const wing = alt('butterfly') ? '#5e8ce6' : '#e76f9a';
  ell(c, 136, 128, 15, 10, wing);
  ell(c, 162, 128, 15, 10, wing);
  ell(c, 138, 146, 11, 8, wing);
  ell(c, 160, 146, 11, 8, wing);
  circ(c, 136, 128, 3.4, '#fff');
  circ(c, 162, 128, 3.4, '#fff');
  ell(c, 149, 138, 4, 13, '#3c3a4a');
  line(c, 147, 126, 138, 114, '#3c3a4a', 1.8);
  line(c, 151, 126, 160, 114, '#3c3a4a', 1.8);
  if (!alt('bee')) {
    ell(c, 258, 158, 13, 10, '#f2b544');
    rect(c, 250, 149, 5, 18, '#3c3a4a');
    rect(c, 260, 149, 5, 18, '#3c3a4a');
    ell(c, 254, 144, 9, 5, 'rgba(255,255,255,0.75)');
    ell(c, 266, 144, 8, 4.4, 'rgba(255,255,255,0.6)');
    c.strokeStyle = 'rgba(60,58,74,0.5)';
    c.setLineDash([3, 5]);
    c.beginPath();
    c.moveTo(196, 186);
    c.quadraticCurveTo(226, 140, 246, 156);
    c.stroke();
    c.setLineDash([]);
  }

  // dragonfly over the monstera (its body changes colour)
  const dfly = alt('dragonfly') ? '#7b5ea7' : '#1f9d8f';
  ell(c, 322, 156, 17, 5, 'rgba(255,255,255,0.65)');
  ell(c, 356, 156, 17, 5, 'rgba(255,255,255,0.65)');
  ell(c, 324, 170, 13, 4.4, 'rgba(255,255,255,0.5)');
  ell(c, 354, 170, 13, 4.4, 'rgba(255,255,255,0.5)');
  line(c, 339, 150, 339, 190, dfly, 6);
  circ(c, 339, 147, 6, dfly);
  circ(c, 336, 145, 2.4, '#2c2a3a');
  circ(c, 342, 145, 2.4, '#2c2a3a');

  // monstera-like plant centre (one big leaf missing)
  rect(c, 268, 330, 66, 12, '#7c5227');
  poly(c, [[272, 342], [330, 342], [322, 392], [280, 392]], '#96622f');
  const leaves = [
    [300, 330, 1.5, -1.9], [300, 330, 1.7, -1.2], [300, 330, 1.4, -0.5],
    [300, 330, 1.2, -2.5], [300, 330, 1.1, 0.05],
  ];
  leaves.forEach(([x, y, s, a], i) => {
    if (i === 1 && alt('big-leaf')) return;
    line(c, x, y, x + Math.cos(a) * 44 * s * 0.55, y + Math.sin(a) * 44 * s * 0.55, '#2e6b42', 3.4);
    leaf(c, x + Math.cos(a) * 20, y + Math.sin(a) * 20, s, a, i % 2 ? '#3e8f57' : '#2e7d4f');
  });
  // the missing leaf is the tall centre one, around (302,238)

  // tomato vine on a trellis, left
  for (let i = 0; i < 4; i++) line(c, 44 + i * 26, 356, 44 + i * 26, 216, '#8a6a45', 3);
  for (let i = 0; i < 4; i++) line(c, 36, 232 + i * 36, 128, 232 + i * 36, '#8a6a45', 3);
  const vine = rng(31);
  for (let i = 0; i < 26; i++) {
    leaf(c, 44 + vine() * 84, 224 + vine() * 124, 0.55, vine() * 6.28, i % 2 ? '#4a9d5f' : '#35784a');
  }
  for (const [x, y] of [[62, 262], [104, 300], [76, 330], [116, 246]]) {
    circ(c, x, y, 9, '#d62839');
    ell(c, x, y - 9, 6, 3, '#2e7d4f');
    circ(c, x - 3, y - 3, 2.6, 'rgba(255,255,255,0.6)');
  }

  // shelf with seedling pots, right
  rect(c, 392, 286, 150, 10, '#8a5a30');
  rect(c, 402, 296, 9, 64, '#6e4525');
  rect(c, 522, 296, 9, 64, '#6e4525');
  for (let i = 0; i < 4; i++) flowerPot(c, 418 + i * 36, 256, 0.62, ['#e76f9a', '#f2a541', '#b388e6', '#e63946'][i]);

  // ground: soil beds and stone path
  rect(c, 0, 360, PANEL_W, PANEL_H - 360, '#7a5a3d');
  rect(c, 0, 360, PANEL_W, 8, '#8a6a45');
  cobbles(c, 37, 392, 'rgba(210,190,160,0.5)');
  const sprouts = rng(41);
  for (let i = 0; i < 40; i++) {
    const x = sprouts() * PANEL_W;
    const y = 372 + sprouts() * 86;
    leaf(c, x, y, 0.32, -1.9 + sprouts() * 0.8, '#4a9d5f');
    leaf(c, x, y, 0.32, -0.6 - sprouts() * 0.8, '#35784a');
  }

  // foreground flower pot (petals change colour), snail on a leaf
  flowerPot(c, 92, 392, 1.15, alt('flower-colour') ? '#f2d13c' : '#e63946');
  leaf(c, 168, 344, 1.15, -0.25, '#3e8f57');
  if (!alt('snail')) {
    ell(c, 206, 332, 17, 7, '#c9b458');
    circ(c, 196, 322, 13, '#e4572e');
    c.strokeStyle = '#93303c';
    c.lineWidth = 2.4;
    c.beginPath();
    c.arc(196, 322, 8, 0, Math.PI * 2);
    c.stroke();
    c.beginPath();
    c.arc(196, 322, 3.6, 0, Math.PI * 2);
    c.stroke();
    line(c, 220, 326, 228, 314, '#c9b458', 3);
    line(c, 214, 325, 218, 312, '#c9b458', 3);
    circ(c, 228, 313, 3, '#3c3a4a');
    circ(c, 218, 311, 3, '#3c3a4a');
  }

  // mushrooms (one missing) and the watering can (vanishes)
  const shrooms = [[318, 442, 1], [344, 450, 0.8], [368, 440, 0.9]];
  shrooms.forEach(([x, y, s], i) => {
    if (i === 1 && alt('mushroom-count')) return;
    rect(c, x - 4 * s, y - 14 * s, 8 * s, 14 * s, '#f3e7cf');
    c.fillStyle = '#d62839';
    c.beginPath();
    c.arc(x, y - 12 * s, 14 * s, Math.PI, 0);
    c.fill();
    circ(c, x - 6 * s, y - 20 * s, 2.6 * s, '#fff');
    circ(c, x + 5 * s, y - 16 * s, 2.2 * s, '#fff');
  });
  if (!alt('watering-can')) {
    rr(c, 442, 388, 52, 40, 8);
    c.fillStyle = '#2a9d8f';
    c.fill();
    poly(c, [[442, 396], [416, 374], [424, 366], [448, 388]], '#1f7a6d');
    ell(c, 420, 368, 9, 6, '#1f7a6d');
    c.strokeStyle = '#1f7a6d';
    c.lineWidth = 6;
    c.beginPath();
    c.arc(468, 388, 18, Math.PI, 0);
    c.stroke();
    line(c, 494, 398, 512, 384, '#1f7a6d', 7);
    circ(c, 456, 406, 5, 'rgba(255,255,255,0.5)');
  }
  flowerPot(c, 524, 420, 0.85, '#b388e6');
  // v3 depth: festoon bulbs under the arch, a wind chime and birdhouse
  // in the rafters, seed packets and tools by the beds, a ladybug on a
  // foreground leaf, and big cropped fern fronds framing both corners
  stringLights(c, 26, 96, 280, 58, 26, 9, ['#ffd97a', '#ffb3c6', '#b5e3a8']);
  stringLights(c, 280, 58, 534, 96, 26, 9, ['#b5e3a8', '#ffd97a', '#ffb3c6']);
  line(c, 196, 84, 196, 112, '#5a7a5e', 2);
  for (let i = 0; i < 4; i++) {
    rect(c, 186 + i * 7, 112, 4, 20 + (i % 2) * 8, '#c9b458');
    circ(c, 188 + i * 7, 138 + (i % 2) * 8, 2.6, '#8a6a35');
  }
  poly(c, [[452, 64], [478, 44], [504, 64]], '#8a5a30');
  rect(c, 458, 64, 40, 36, '#c98a5a');
  circ(c, 478, 80, 9, '#4a3226');
  line(c, 470, 94, 486, 94, '#6e4525', 3.4);
  for (const [x, col] of [[150, '#e76f9a'], [172, '#f2a541'], [194, '#5e8ce6']]) {
    rr(c, x, 428, 19, 26, 2);
    c.fillStyle = '#f6ead2';
    c.fill();
    circ(c, x + 9.5, 439, 6, col);
    rect(c, x + 3, 448, 13, 3, 'rgba(90,70,45,0.7)');
  }
  line(c, 398, 462, 414, 428, '#8a6a45', 4.4);
  poly(c, [[414, 428], [426, 416], [420, 432]], '#8b93a7');
  ell(c, 238, 452, 11, 8, '#d62839');
  line(c, 238, 444, 238, 460, '#2c2a3a', 2.4);
  circ(c, 233, 449, 2.2, '#2c2a3a');
  circ(c, 243, 455, 2.2, '#2c2a3a');
  circ(c, 238, 443, 4.4, '#2c2a3a');
  cornerLeaves(c, -1, 'rgba(34,92,52,0.94)', 'rgba(62,140,84,0.94)', 101);
  cornerLeaves(c, 1, 'rgba(34,92,52,0.94)', 'rgba(62,140,84,0.94)', 103);
  vignette(c, 'rgba(24,64,38,0.24)');
}

// ---- scene 4: Night Station ------------------------------------------------

function paintStation(c, alt) {
  sky(c, '#33305e', '#191735', 340);
  stars(c, 53, 90, 250);
  // moon (crescent flips)
  glow(c, 502, 72, 52, 'rgba(240,235,200,0.5)');
  circ(c, 502, 72, 24, '#f3ead0');
  circ(c, alt('moon') ? 488 : 516, 64, 20, '#2c2a55');
  cloud(c, 140, 62, 0.85, 'rgba(70,68,120,0.8)');
  cloud(c, 330, 44, 0.65, 'rgba(70,68,120,0.7)');
  cloud(c, 58, 116, 0.55, 'rgba(70,68,120,0.6)');
  // rooftops and a water tower of the sleeping town behind the station
  const town = 'rgba(34,30,66,0.9)';
  for (const [x, y, w] of [[0, 118, 84], [92, 104, 66], [392, 110, 78], [478, 122, 82]]) {
    rect(c, x, y, w, 52, town);
    poly(c, [[x - 4, y], [x + w / 2, y - 24], [x + w + 4, y]], town);
    for (let i = 0; i < 4; i++) rect(c, x + 10 + i * (w / 4), y + 14, 7, 9, 'rgba(255,205,110,0.75)');
  }
  rect(c, 176, 84, 34, 30, town); // water tower tank on legs
  poly(c, [[172, 86], [193, 66], [214, 86]], town);
  line(c, 182, 114, 178, 152, town, 5);
  line(c, 204, 114, 208, 152, town, 5);
  line(c, 360, 150, 360, 84, town, 4); // antenna with a red beacon
  line(c, 344, 104, 376, 104, town, 3);
  line(c, 348, 122, 372, 122, town, 3);
  glow(c, 360, 80, 16, 'rgba(255,90,100,0.55)');
  circ(c, 360, 80, 3.6, '#ff5d6c');

  // station building
  rect(c, 0, 150, PANEL_W, 196, '#4a3f5e');
  rect(c, 0, 150, PANEL_W, 14, '#3a3150');
  brickWall(c, 59, 0, 166, PANEL_W, 180, 'rgba(18,12,38,0.28)');
  brickWall(c, 60, 0, 166, PANEL_W, 180, 'rgba(190,170,230,0.07)');
  // canopy valance with a scalloped hem across the facade
  rect(c, 0, 150, PANEL_W, 16, '#274b73');
  for (let x = 0; x < PANEL_W; x += 28) {
    c.fillStyle = '#274b73';
    c.beginPath();
    c.arc(x + 14, 166, 14, 0, Math.PI);
    c.fill();
    circ(c, x + 14, 172, 2.6, '#f2b544');
  }
  line(c, 0, 150, PANEL_W, 150, '#f2b544', 3);
  // arched windows along the building
  for (const x of [36, 128, 380, 472]) {
    c.fillStyle = '#ffd97a';
    c.beginPath();
    c.moveTo(x, 300);
    c.lineTo(x, 226);
    c.arc(x + 22, 226, 22, Math.PI, 0);
    c.lineTo(x + 44, 300);
    c.closePath();
    c.fill();
    glow(c, x + 22, 258, 46, 'rgba(255,205,90,0.3)');
    line(c, x + 22, 206, x + 22, 300, '#3a3150', 3);
    line(c, x, 252, x + 44, 252, '#3a3150', 3);
  }
  // one more arched window between poster and clock, with a silhouette
  c.fillStyle = '#ffd97a';
  c.beginPath();
  c.moveTo(216, 300);
  c.lineTo(216, 226);
  c.arc(238, 226, 22, Math.PI, 0);
  c.lineTo(260, 300);
  c.closePath();
  c.fill();
  glow(c, 238, 258, 46, 'rgba(255,205,90,0.3)');
  circ(c, 238, 252, 10, 'rgba(90,60,40,0.65)');
  poly(c, [[224, 300], [252, 300], [246, 264], [230, 264]], 'rgba(90,60,40,0.65)');
  line(c, 238, 206, 238, 300, '#3a3150', 3);
  // hanging flower baskets under the canopy
  for (const x of [180, 340, 524]) {
    line(c, x, 176, x, 196, '#221d38', 2.4);
    poly(c, [[x - 15, 196], [x + 15, 196], [x + 10, 212], [x - 10, 212]], '#7c4a2d');
    ell(c, x, 194, 16, 7, '#3e7d4f');
    for (let i = 0; i < 4; i++) circ(c, x - 10 + i * 7, 190 - (i % 2) * 4, 3.6, ['#e76f9a', '#f2b544', '#e63946'][i % 3]);
  }
  // festoon lights strung the length of the platform
  stringLights(c, 74, 238, 282, 224, 22, 9);
  stringLights(c, 282, 224, 516, 238, 22, 9);
  // in the twin the waiting silhouette in the middle window wears a hat
  if (alt('window-hat')) {
    ell(c, 238, 244, 15, 4, 'rgba(50,34,52,0.92)');
    poly(c, [[229, 244], [247, 244], [244, 231], [232, 231]], 'rgba(50,34,52,0.92)');
    rect(c, 230, 239, 16, 4, '#b83a48');
  }

  // poster (sun changes colour)
  rr(c, 92, 160, 52, 62, 4);
  c.fillStyle = '#f3ead0';
  c.fill();
  circ(c, 118, 188, 15, alt('poster') ? '#5e8ce6' : '#e4572e');
  poly(c, [[98, 216], [118, 196], [138, 216]], '#2a7d6f');
  rect(c, 100, 222, 36, 4, '#8a7a5e');

  // station clock (the hour hand moves)
  glow(c, 282, 116, 62, 'rgba(255,220,150,0.4)');
  circ(c, 282, 116, 40, '#2c2440');
  circ(c, 282, 116, 35, '#f6ead2');
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    line(c, 282 + Math.cos(a) * 29, 116 + Math.sin(a) * 29, 282 + Math.cos(a) * 33, 116 + Math.sin(a) * 33, '#2c2440', i % 3 === 0 ? 3.4 : 1.8);
  }
  const hourAngle = ((alt('clock-hands') ? 9 : 8) / 12) * Math.PI * 2 - Math.PI / 2;
  line(c, 282, 116, 282 + Math.cos(hourAngle) * 19, 116 + Math.sin(hourAngle) * 19, '#2c2440', 5);
  line(c, 282, 116, 282 + 24, 116 - 6, '#b83a48', 3.4);
  circ(c, 282, 116, 3.6, '#2c2440');
  rect(c, 276, 70, 12, 10, '#2c2440');

  // platform sign (the number changes)
  line(c, 400, 140, 400, 196, '#2c2440', 4);
  line(c, 464, 140, 464, 196, '#2c2440', 4);
  rr(c, 384, 150, 96, 46, 6);
  c.fillStyle = '#1f3a5f';
  c.fill();
  c.strokeStyle = '#f6ead2';
  c.lineWidth = 2.4;
  c.stroke();
  text(c, 'PLATFORM', 432, 166, 15, '#f6ead2');
  text(c, alt('platform-sign') ? '5' : '2', 432, 188, 26, '#ffd97a');

  // train (window, stripe, number differ)
  rect(c, 56, 282, 360, 96, '#274b73');
  rect(c, 56, 282, 360, 16, '#1c3857');
  rect(c, 56, 338, 360, 12, alt('train-stripe') ? '#2a9d8f' : '#f2b544');
  for (let i = 0; i < 6; i++) {
    const x = 76 + i * 56;
    const lit = !(i === 1 && alt('train-window'));
    rr(c, x, 308, 40, 34, 5);
    c.fillStyle = lit ? '#ffd97a' : '#16283f';
    c.fill();
    if (lit && i % 2 === 0) circ(c, x + 20, 328, 8, 'rgba(90,60,40,0.55)'); // passenger
  }
  text(c, alt('train-number') ? '47' : '42', 216, 368, 22, '#f6ead2');
  circ(c, 110, 392, 17, '#1c1c28');
  circ(c, 110, 392, 7, '#5d6d7e');
  circ(c, 330, 392, 17, '#1c1c28');
  circ(c, 330, 392, 7, '#5d6d7e');
  // locomotive nose + headlamp
  poly(c, [[416, 378], [416, 300], [452, 322], [452, 378]], '#1c3857');
  glow(c, 448, 346, 40, 'rgba(255,230,160,0.65)');
  circ(c, 448, 346, 9, '#fff3c4');
  // steam
  cloud(c, 452, 282, 0.55, 'rgba(230,230,245,0.75)');
  cloud(c, 478, 252, 0.45, 'rgba(230,230,245,0.6)');
  cloud(c, 496, 226, 0.36, 'rgba(230,230,245,0.5)');
  cloud(c, 508, 202, 0.28, 'rgba(230,230,245,0.4)');
  // carriage door with the conductor, rivets, roof vents, wheel rods
  rect(c, 350, 302, 62, 44, '#274b73');
  rr(c, 374, 300, 34, 78, 5);
  c.fillStyle = '#1c3857';
  c.fill();
  rr(c, 380, 308, 22, 30, 4);
  c.fillStyle = '#ffd97a';
  c.fill();
  circ(c, 391, 326, 8, 'rgba(90,60,40,0.7)');
  poly(c, [[382, 322], [400, 322], [396, 314], [386, 314]], '#274b73');
  circ(c, 402, 352, 3, '#f2b544');
  rect(c, 350, 338, 24, 12, alt('train-stripe') ? '#2a9d8f' : '#f2b544');
  rect(c, 408, 338, 8, 12, alt('train-stripe') ? '#2a9d8f' : '#f2b544');
  for (let i = 0; i < 16; i++) circ(c, 66 + i * 22, 292, 2, 'rgba(246,234,210,0.5)');
  for (const x of [110, 210, 310]) {
    rr(c, x, 272, 30, 12, 5);
    c.fillStyle = '#16283f';
    c.fill();
  }
  line(c, 110, 392, 330, 392, '#8b93a7', 5);
  circ(c, 220, 392, 13, '#1c1c28');
  circ(c, 220, 392, 5.5, '#5d6d7e');
  // headlamp beam spilling down the platform
  poly(c, [[452, 338], [560, 318], [560, 392], [452, 356]], 'rgba(255,230,160,0.13)');

  // platform
  rect(c, 0, 404, PANEL_W, PANEL_H - 404, '#3d3654');
  rect(c, 0, 404, PANEL_W, 7, '#f2b544');
  cobbles(c, 61, 420, 'rgba(20,16,40,0.5)');
  // rails glint
  line(c, 0, 400, PANEL_W, 400, '#8b93a7', 3);

  // platform lamps (the left one goes out)
  for (const x of [74, 516]) {
    line(c, x, 404, x, 282, '#221d38', 6);
    const on = !(x === 74 && alt('lamp'));
    if (on) glow(c, x, 262, 56, 'rgba(255,205,90,0.55)');
    circ(c, x, 262, 13, on ? '#ffd97a' : '#4a4468');
    poly(c, [[x - 18, 254], [x, 238], [x + 18, 254]], '#221d38');
  }

  // bench, pigeon (vanishes), suitcase (colour), crates
  rect(c, 300, 402, 104, 9, '#7c5227');
  rect(c, 300, 384, 104, 8, '#8a5a30');
  rect(c, 308, 411, 9, 26, '#5a3a22');
  rect(c, 388, 411, 9, 26, '#5a3a22');
  if (!alt('pigeon')) {
    ell(c, 352, 400, 15, 10, '#8b93a7');
    circ(c, 365, 392, 7, '#6d7688');
    poly(c, [[371, 392], [379, 395], [371, 397]], '#f2a541');
    circ(c, 367, 391, 1.8, '#14101f');
    poly(c, [[338, 398], [322, 404], [340, 406]], '#6d7688');
    ell(c, 350, 398, 9, 6, '#a7b0c2');
  }
  rr(c, 444, 392, 56, 44, 7);
  c.fillStyle = alt('suitcase') ? '#2a7d6f' : '#b83a48';
  c.fill();
  rect(c, 444, 410, 56, 6, 'rgba(0,0,0,0.25)');
  line(c, 462, 392, 462, 382, '#5a3a22', 4);
  line(c, 482, 392, 482, 382, '#5a3a22', 4);
  line(c, 462, 382, 482, 382, '#5a3a22', 4);
  rect(c, 452, 400, 12, 9, '#f6ead2');
  crate(c, 120, 410, 62, 38);
  crate(c, 186, 418, 50, 32);
  barrel(c, 262, 448, 0.9);
  // paving slabs, lamp-lit puddles and yesterday's newspaper
  for (let i = 0; i < 8; i++) line(c, i * 72, 412, i * 72 - 18, 470, 'rgba(16,12,34,0.55)', 3);
  line(c, 0, 440, PANEL_W, 440, 'rgba(16,12,34,0.45)', 3);
  ell(c, 96, 458, 44, 7, 'rgba(255,205,110,0.28)');
  ell(c, 500, 462, 40, 6.5, 'rgba(255,205,110,0.24)');
  ell(c, 330, 464, 34, 5.5, 'rgba(150,170,255,0.2)');
  poly(c, [[196, 458], [224, 454], [228, 464], [200, 468]], 'rgba(240,234,216,0.85)');
  line(c, 202, 459, 222, 457, 'rgba(60,50,80,0.7)', 2);
  // waiting passengers: a woman with a bag, a man reading, a child
  person(c, 96, 462, 0.95, '#93303c', '#f2b544', { bag: '#2a7d6f', hair: '#3a2418', scarf: '#f6ead2' });
  person(c, 420, 464, 0.92, '#33566b', '#221d38', { skin: '#c98a5e' });
  rr(c, 400, 414, 40, 26, 2);
  c.fillStyle = '#f3ead0';
  c.fill();
  line(c, 420, 414, 420, 440, 'rgba(60,50,80,0.6)', 2);
  for (let i = 0; i < 3; i++) {
    line(c, 404, 421 + i * 7, 416, 421 + i * 7, 'rgba(60,50,80,0.55)', 2);
    line(c, 424, 421 + i * 7, 436, 421 + i * 7, 'rgba(60,50,80,0.55)', 2);
  }
  person(c, 528, 464, 0.6, '#e4572e', '#2a9d8f', { hair: '#241c2e' });
  // a second pigeon pecking by the crates, and the station cat
  ell(c, 158, 452, 12, 8, '#8b93a7');
  circ(c, 168, 445, 6, '#6d7688');
  poly(c, [[173, 445], [180, 448], [173, 450]], '#f2a541');
  poly(c, [[147, 450], [134, 455], [149, 457]], '#6d7688');
  cat(c, 292, 458, 0.8, '#3c3a4a');
  // v3 depth: pigeons roosting on the canopy, a departure board over
  // the train, a luggage trolley cropped by the near corner and steam
  // drifting across the foreground
  pigeon(c, 168, 142, 0.72);
  pigeon(c, 352, 142, 0.62, -1);
  rr(c, 306, 236, 66, 42, 4);
  c.fillStyle = '#141126';
  c.fill();
  c.strokeStyle = 'rgba(246,234,210,0.55)';
  c.lineWidth = 1.8;
  c.stroke();
  text(c, '9:05', 339, 250, 17, '#ffd97a');
  text(c, 'NORTH', 339, 267, 11, '#b9aed6');
  rr(c, -14, 424, 74, 40, 6);
  c.fillStyle = '#5e4a7d';
  c.fill();
  rect(c, -14, 440, 74, 6, 'rgba(0,0,0,0.3)');
  rr(c, -6, 392, 58, 34, 6);
  c.fillStyle = '#2a7d6f';
  c.fill();
  rect(c, -6, 406, 58, 5, 'rgba(0,0,0,0.3)');
  circ(c, 8, 468, 9, '#1c1c28');
  circ(c, 48, 468, 9, '#1c1c28');
  cloud(c, 548, 452, 0.85, 'rgba(230,230,245,0.34)');
  cloud(c, 512, 466, 0.65, 'rgba(230,230,245,0.28)');
  vignette(c, 'rgba(8,6,24,0.4)');
}

// ---- scene 5: Snow Village -------------------------------------------------

function pine(c, x, y, s, snow = true) {
  rect(c, x - 4 * s, y - 18 * s, 8 * s, 18 * s, '#5a3a22');
  const tiers = [[46, 0], [38, 34], [29, 64], [19, 90]];
  for (const [w, dy] of tiers) {
    poly(c, [[x - w * s, y - dy * s], [x + w * s, y - dy * s], [x, y - (dy + 44) * s]], '#2e6b4f');
    if (snow) poly(c, [[x - w * 0.55 * s, y - (dy + 22) * s], [x + w * 0.55 * s, y - (dy + 22) * s], [x, y - (dy + 44) * s]], 'rgba(240,248,255,0.85)');
  }
}

function paintSnow(c, alt) {
  sky(c, '#d7e9f8', '#9fc2e4', 340);
  glow(c, 76, 60, 70, 'rgba(255,246,210,0.8)');
  circ(c, 76, 60, 24, '#fff6d8');
  cloud(c, 240, 52, 0.9, 'rgba(255,255,255,0.9)');
  cloud(c, 440, 42, 0.7, 'rgba(255,255,255,0.85)');
  // far hills + pines
  poly(c, [[0, 320], [0, 240], [150, 196], [300, 238], [420, 206], [560, 250], [560, 320]], '#e8f2fb');
  pine(c, 44, 268, 0.75);
  pine(c, 516, 262, 0.85);
  pine(c, 478, 282, 0.6);

  // left house (window darkens, icicle missing)
  rect(c, 66, 238, 150, 132, '#a85f4d');
  poly(c, [[52, 242], [141, 178], [230, 242]], '#7c4436');
  poly(c, [[52, 242], [141, 178], [230, 242], [214, 242], [141, 192], [68, 242]], '#f4f9ff');
  rect(c, 184, 188, 22, 42, '#8a5a4a');
  rect(c, 180, 182, 30, 10, '#f4f9ff');
  windowPane(c, 110, 258, 26, 32, !alt('house-window'), '#5a3a2a');
  windowPane(c, 162, 258, 24, 30, true, '#5a3a2a');
  rect(c, 122, 314, 34, 56, '#5a3a2a');
  circ(c, 149, 344, 3, '#f2b544');
  // icicles along the eave (one missing)
  for (let i = 0; i < 6; i++) {
    if (i === 3 && alt('icicles')) continue;
    const x = 78 + i * 24;
    poly(c, [[x - 4, 240], [x + 4, 240], [x, 240 + 16 + (i % 3) * 6]], 'rgba(220,240,255,0.95)');
  }
  // icicle difference point (198,196): the row under the roof peak eave
  for (let i = 0; i < 4; i++) {
    if (i === 1 && alt('icicles')) continue;
    const x = 176 + i * 18;
    poly(c, [[x - 3.4, 206 + i * 2], [x + 3.4, 206 + i * 2], [x, 226 + i * 2]], 'rgba(220,240,255,0.95)');
  }

  // right house (smoke puff missing, wreath gone)
  rect(c, 300, 252, 128, 118, '#7d8fb0');
  poly(c, [[288, 256], [364, 196], [440, 256]], '#5a6d8f');
  poly(c, [[288, 256], [364, 196], [440, 256], [424, 256], [364, 210], [304, 256]], '#f4f9ff');
  rect(c, 350, 176, 24, 44, '#6d7f9e');
  rect(c, 346, 170, 32, 10, '#f4f9ff');
  cloud(c, 362, 148, 0.5, 'rgba(255,255,255,0.9)');
  if (!alt('chimney-smoke')) cloud(c, 362, 118, 0.62, 'rgba(255,255,255,0.85)');
  cloud(c, 384, 92, 0.45, 'rgba(255,255,255,0.7)');
  windowPane(c, 368, 272, 24, 30, true, '#43536e');
  rect(c, 316, 316, 34, 54, '#43536e');
  if (!alt('wreath')) {
    c.strokeStyle = '#2e7d4f';
    c.lineWidth = 8;
    c.beginPath();
    c.arc(333, 340, 12, 0, Math.PI * 2);
    c.stroke();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      circ(c, 333 + Math.cos(a) * 12, 340 + Math.sin(a) * 12, 3, '#d62839');
    }
    poly(c, [[333, 356], [324, 366], [342, 366]], '#b83a48');
  }
  circ(c, 343, 346, 3, '#f2b544');

  // decorated tree (star + ornament change)
  pine(c, 264, 398, 1.55);
  const ornCols = ['#d62839', '#f2b544', '#5e8ce6', '#e76f9a', '#2a9d8f', '#d62839', '#f2b544', '#5e8ce6'];
  const ornPos = [[240, 330], [288, 322], [262, 292], [232, 282], [296, 282], [248, 246], [282, 240], [264, 216]];
  ornPos.forEach(([x, y], i) => {
    let col = ornCols[i];
    if (i === 5 && alt('ornament')) col = '#7b5ea7';
    circ(c, x, y, 7, col);
    circ(c, x - 2, y - 2, 2.2, 'rgba(255,255,255,0.7)');
  });
  c.strokeStyle = '#f2b544';
  c.lineWidth = 2.4;
  c.beginPath();
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const x = 264 + Math.sin(t * Math.PI * 3.2) * (44 - t * 30);
    const y = 356 - t * 150;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.stroke();
  // star on top
  const starCol = alt('tree-star') ? '#5e8ce6' : '#f2b544';
  glow(c, 264, 182, 40, 'rgba(255,220,120,0.55)');
  c.fillStyle = starCol;
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? 8 : 19;
    const x = 264 + Math.cos(a) * rad;
    const y = 182 + Math.sin(a) * rad;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.closePath();
  c.fill();

  // snow ground
  rect(c, 0, 368, PANEL_W, PANEL_H - 368, '#f2f8ff');
  ell(c, 120, 392, 170, 26, '#ffffff');
  ell(c, 450, 402, 180, 30, '#ffffff');
  cobbles(c, 67, 410, 'rgba(180,205,235,0.5)');

  // snowman (hat + scarf change)
  ell(c, 452, 428, 46, 12, 'rgba(160,190,225,0.6)');
  circ(c, 452, 402, 34, '#ffffff');
  circ(c, 452, 350, 25, '#ffffff');
  circ(c, 452, 312, 18, '#ffffff');
  circ(c, 445, 308, 2.6, '#2c2a3a');
  circ(c, 459, 308, 2.6, '#2c2a3a');
  poly(c, [[452, 314], [476, 318], [452, 320]], '#e4572e');
  circ(c, 452, 344, 3.2, '#2c2a3a');
  circ(c, 452, 360, 3.2, '#2c2a3a');
  line(c, 430, 346, 398, 322, '#7c5227', 4);
  line(c, 474, 346, 504, 326, '#7c5227', 4);
  // scarf
  const scarf = alt('snowman-scarf') ? '#2a9d8f' : '#b83a48';
  rr(c, 428, 324, 48, 13, 6);
  c.fillStyle = scarf;
  c.fill();
  rr(c, 462, 334, 14, 34, 5);
  c.fill();
  line(c, 462, 348, 476, 348, 'rgba(255,255,255,0.55)', 3);
  line(c, 462, 358, 476, 358, 'rgba(255,255,255,0.55)', 3);
  // hat: top hat vs bobble hat
  if (alt('snowman-hat')) {
    c.fillStyle = '#2a6fdb';
    c.beginPath();
    c.arc(452, 298, 19, Math.PI, 0);
    c.fill();
    rect(c, 431, 294, 42, 9, '#f6ead2');
    circ(c, 452, 276, 7, '#f6ead2');
  } else {
    rect(c, 434, 262, 36, 34, '#2c2a3a');
    rect(c, 424, 292, 56, 8, '#2c2a3a');
    rect(c, 434, 284, 36, 8, '#b83a48');
  }

  // sled (vanishes), snowball stack (one missing), fence (picket missing)
  if (!alt('sled')) {
    poly(c, [[112, 428], [204, 428], [196, 414], [122, 414]], '#b83a48');
    line(c, 106, 440, 212, 440, '#7c5227', 5);
    c.strokeStyle = '#7c5227';
    c.lineWidth = 5;
    c.beginPath();
    c.arc(212, 434, 8, -Math.PI / 2, Math.PI / 2);
    c.stroke();
    line(c, 128, 428, 128, 440, '#7c5227', 4);
    line(c, 188, 428, 188, 440, '#7c5227', 4);
    rr(c, 138, 398, 34, 18, 4);
    c.fillStyle = '#2a7d6f';
    c.fill();
    line(c, 138, 407, 172, 407, '#f2b544', 3);
  }
  circ(c, 66, 442, 15, '#ffffff');
  circ(c, 96, 444, 13, '#ffffff');
  if (!alt('snowballs')) circ(c, 81, 422, 12, '#ffffff');
  for (let i = 0; i < 5; i++) {
    if (i === 3 && alt('fence-picket')) continue;
    const x = 470 + i * 20;
    poly(c, [[x, 452], [x + 12, 452], [x + 12, 408], [x + 6, 400], [x, 408]], '#8a6a45');
  }
  line(c, 464, 420, 556, 420, '#7c5227', 5);
  line(c, 464, 442, 556, 442, '#7c5227', 5);
  // lamppost, gift boxes under the tree, footprints in the snow
  line(c, 30, 452, 30, 344, '#33415e', 6);
  glow(c, 30, 330, 48, 'rgba(255,205,90,0.55)');
  circ(c, 30, 330, 12, '#ffd97a');
  poly(c, [[12, 324], [30, 308], [48, 324]], '#33415e');
  ell(c, 30, 322, 26, 6, '#ffffff');
  for (const [x, y, s, col] of [[212, 428, 1, '#b83a48'], [238, 438, 0.8, '#2a7d6f'], [306, 434, 0.9, '#5e8ce6']]) {
    rr(c, x, y, 30 * s, 24 * s, 3);
    // the blue gift by the path is pink in the twin
    c.fillStyle = x === 306 && alt('gift-colour') ? '#e76f9a' : col;
    c.fill();
    rect(c, x + 12 * s, y, 6 * s, 24 * s, '#f2b544');
    rect(c, x, y + 9 * s, 30 * s, 5 * s, '#f2b544');
    ell(c, x + 15 * s, y - 3 * s, 8 * s, 4 * s, '#f2b544');
  }
  const steps = rng(73);
  for (let i = 0; i < 14; i++) {
    ell(c, 150 + i * 22 + (steps() - 0.5) * 8, 452 - i * 2.4 + (i % 2) * 7, 7, 3.4, 'rgba(160,190,225,0.65)');
  }
  pine(c, 540, 356, 0.8);
  // v3 depth: festoon lights along both eaves, a child and the village
  // dog in the foreground, a robin on the fence, snow-laden branches
  // cropped by the top corners and a drift along the near edge
  stringLights(c, 294, 248, 434, 248, 7, 7, ['#9be3c9', '#ffd97a', '#ff9e7d']);
  person(c, 388, 466, 0.58, '#2a7d6f', '#b83a48', { scarf: '#f2b544', hair: '#4a2c1c' });
  dog(c, 196, 468, 0.72, '#e8e2d5');
  ell(c, 550, 392, 10, 7.5, '#6d7688');
  ell(c, 554, 396, 6, 5, '#d62839');
  circ(c, 558, 386, 5.5, '#6d7688');
  poly(c, [[563, 386], [571, 388], [563, 390]], '#f2a541');
  const bough = rng(107);
  for (const bx of [-8, 568]) {
    for (let i = 0; i < 16; i++) {
      const x = bx + (bough() - 0.5) * 110;
      const y = bough() * 46;
      ell(c, x, y, 15 + bough() * 13, 7 + bough() * 5, i % 3 ? 'rgba(38,94,66,0.95)' : 'rgba(240,248,255,0.95)');
    }
  }
  ell(c, 90, 480, 190, 26, '#ffffff');
  ell(c, 430, 484, 210, 28, '#f7fbff');
  vignette(c, 'rgba(70,110,160,0.2)');
  // falling snow, identical in both twins
  const flake = rng(71);
  for (let i = 0; i < 110; i++) {
    c.globalAlpha = 0.5 + flake() * 0.5;
    circ(c, flake() * PANEL_W, flake() * PANEL_H, 1 + flake() * 2.2, '#ffffff');
  }
  c.globalAlpha = 1;
}

// ---- scene 6: Clockwork Observatory ----------------------------------------

function gear(c, x, y, r, teeth, fill, angle = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.fillStyle = fill;
  for (let i = 0; i < teeth; i++) {
    c.save();
    c.rotate((i / teeth) * Math.PI * 2);
    c.fillRect(-r * 0.16, -r * 1.18, r * 0.32, r * 0.34);
    c.restore();
  }
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = 'rgba(0,0,0,0.22)';
  c.beginPath();
  c.arc(0, 0, r * 0.62, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = fill;
  for (let i = 0; i < 4; i++) {
    c.save();
    c.rotate((i / 4) * Math.PI * 2 + 0.4);
    c.fillRect(-r * 0.11, -r * 0.62, r * 0.22, r * 0.62);
    c.restore();
  }
  circ(c, 0, 0, r * 0.24, '#3a2c1c');
  circ(c, 0, 0, r * 0.11, '#d9a441');
  c.restore();
}

function paintObservatory(c, alt) {
  sky(c, '#2a2158', '#14102f', PANEL_H);
  stars(c, 83, 130, 330);
  // ringed planet through the dome opening (ring colour)
  glow(c, 196, 92, 58, 'rgba(190,170,255,0.45)');
  circ(c, 196, 92, 26, '#c9a8e8');
  ell(c, 186, 84, 12, 7, 'rgba(255,255,255,0.35)');
  c.strokeStyle = alt('planet-ring') ? '#2a9d8f' : '#f2b544';
  c.lineWidth = 6;
  c.beginPath();
  c.ellipse(196, 92, 46, 13, -0.32, 0, Math.PI * 2);
  c.stroke();
  circ(c, 118, 52, 7, '#e8e2f5');
  circ(c, 300, 44, 5, '#e8e2f5');
  // a comet crossing the dome opening (gone in the twin)
  if (!alt('comet')) {
    glow(c, 72, 88, 30, 'rgba(160,220,255,0.55)');
    for (const [dx, dy, w] of [[-52, -34, 5], [-58, -22, 3.4], [-46, -44, 3]]) {
      line(c, 72, 88, 72 + dx, 88 + dy, 'rgba(170,225,255,0.8)', w);
    }
    circ(c, 72, 88, 8, '#eaf7ff');
    circ(c, 72, 88, 4, '#9fd8f2');
  }

  // dome ribs
  c.strokeStyle = 'rgba(150,130,200,0.5)';
  c.lineWidth = 5;
  for (let i = 0; i <= 4; i++) {
    const x = 30 + i * 125;
    c.beginPath();
    c.moveTo(x, 300);
    c.quadraticCurveTo(x, 70, 280 + (x - 280) * 0.3, 26);
    c.stroke();
  }
  c.beginPath();
  c.moveTo(0, 168);
  c.quadraticCurveTo(280, 96, 560, 168);
  c.stroke();
  // dome window (goes dark)
  rr(c, 262, 104, 40, 46, 18);
  c.fillStyle = alt('dome-window') ? '#1c1838' : '#ffd97a';
  c.fill();
  if (!alt('dome-window')) glow(c, 282, 127, 44, 'rgba(255,205,90,0.4)');
  line(c, 282, 104, 282, 150, '#3a3150', 3);

  // floor
  rect(c, 0, 392, PANEL_W, PANEL_H - 392, '#241c42');
  const plank = rng(89);
  for (let i = 0; i < 40; i++) rect(c, plank() * PANEL_W, 398 + plank() * 64, 30, 4, 'rgba(0,0,0,0.25)');
  ell(c, 300, 446, 190, 20, 'rgba(120,90,180,0.35)');

  // big gear (metal changes) + small gear (vanishes) + friends
  gear(c, 118, 158, 44, 10, alt('big-gear') ? '#c97b4a' : '#d9a441', 0.2);
  gear(c, 196, 206, 26, 8, '#b08a3e', 0.7);
  gear(c, 66, 238, 22, 8, '#8a6a35', 0.1);
  if (!alt('small-gear')) gear(c, 182, 336, 24, 8, '#d9a441', 0.45);
  gear(c, 128, 312, 17, 7, '#b08a3e', 0.9);
  line(c, 118, 202, 118, 392, 'rgba(150,130,200,0.35)', 4);

  // star chart on the wall (a star missing)
  rr(c, 420, 92, 104, 104, 6);
  c.fillStyle = '#efe3c2';
  c.fill();
  c.strokeStyle = '#8a6a45';
  c.lineWidth = 4;
  c.stroke();
  const chart = [[442, 118], [466, 106], [472, 142], [496, 128], [502, 160], [470, 172], [444, 160]];
  c.strokeStyle = 'rgba(70,60,120,0.65)';
  c.lineWidth = 1.8;
  c.beginPath();
  chart.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
  c.stroke();
  chart.forEach(([x, y], i) => {
    if (i === 2 && alt('star-chart')) return;
    circ(c, x, y, i === 2 ? 5 : 3.6, '#e4572e');
  });
  circ(c, 502, 112, 9, '#f2b544');
  text(c, 'CHART', 472, 188, 13, '#6e5636');

  // banner (sun becomes moon)
  line(c, 340, 150, 424, 150, '#8a6a45', 4);
  poly(c, [[348, 150], [416, 150], [416, 232], [382, 214], [348, 232]], '#5e2a4d');
  poly(c, [[348, 150], [416, 150], [416, 162], [348, 162]], '#d9a441');
  if (alt('banner')) {
    circ(c, 382, 192, 17, '#f3ead0');
    circ(c, 392, 186, 14, '#5e2a4d');
  } else {
    circ(c, 382, 192, 14, '#f2b544');
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      line(c, 382 + Math.cos(a) * 18, 192 + Math.sin(a) * 18, 382 + Math.cos(a) * 25, 192 + Math.sin(a) * 25, '#f2b544', 3.4);
    }
  }

  // telescope on its mount (tilt changes)
  const tilt = alt('telescope') ? -0.52 : -0.78;
  line(c, 332, 330, 306, 404, '#6e5636', 7);
  line(c, 332, 330, 360, 404, '#6e5636', 7);
  line(c, 332, 330, 332, 404, '#5a4630', 6);
  circ(c, 332, 330, 11, '#8a6a45');
  c.save();
  c.translate(332, 306);
  c.rotate(tilt);
  rr(c, -18, -92, 36, 118, 10);
  c.fillStyle = '#b08a3e';
  c.fill();
  rect(c, -18, -92, 36, 16, '#d9a441');
  rect(c, -18, -30, 36, 10, '#8a6a35');
  rect(c, -18, 8, 36, 10, '#8a6a35');
  ell(c, 0, -92, 18, 6, '#7fd4e8');
  rr(c, -8, 26, 16, 22, 5);
  c.fillStyle = '#5a4630';
  c.fill();
  c.restore();
  glow(c, 332 + Math.sin(-tilt) * 92, 306 - Math.cos(tilt) * 92, 26, 'rgba(160,220,255,0.4)');

  // wall clock (hour changes)
  circ(c, 502, 308, 34, '#3a2c1c');
  circ(c, 502, 308, 29, '#f6ead2');
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    line(c, 502 + Math.cos(a) * 23, 308 + Math.sin(a) * 23, 502 + Math.cos(a) * 27, 308 + Math.sin(a) * 27, '#3a2c1c', 2.2);
  }
  const hourAngle = ((alt('wall-clock') ? 11 : 10) / 12) * Math.PI * 2 - Math.PI / 2;
  line(c, 502, 308, 502 + Math.cos(hourAngle) * 15, 308 + Math.sin(hourAngle) * 15, '#3a2c1c', 4.4);
  line(c, 502, 308, 502 - 4, 308 - 21, '#b83a48', 3);
  circ(c, 502, 308, 3, '#3a2c1c');
  // pendulum
  line(c, 502, 342, 490, 384, '#8a6a45', 3);
  circ(c, 489, 390, 9, '#d9a441');

  // bookshelf (one spine changes), owl on books (eyes open), candle (out)
  rect(c, 36, 356, 128, 10, '#5a4630');
  rect(c, 36, 428, 128, 10, '#5a4630');
  const spines = ['#b83a48', '#2a7d6f', '#5e8ce6', '#f2a541', '#7b5ea7', '#2e7d4f', '#e76f9a'];
  spines.forEach((col, i) => {
    let fill = col;
    if (i === 2 && alt('book-spine')) fill = '#d9a441';
    rr(c, 44 + i * 17, 392 - (i % 3) * 4, 14, 36 + (i % 3) * 4, 2);
    c.fillStyle = fill;
    c.fill();
    line(c, 44 + i * 17, 402, 58 + i * 17, 402, 'rgba(255,255,255,0.55)', 2.4);
  });
  for (let i = 0; i < 5; i++) {
    rr(c, 48 + i * 22, 322, 18, 34, 2);
    c.fillStyle = spines[(i + 3) % spines.length];
    c.fill();
  }
  // owl
  ell(c, 252, 424, 24, 28, '#8a6a9e');
  ell(c, 252, 432, 15, 19, '#cbb8dd');
  circ(c, 242, 408, 10, '#e8ddf2');
  circ(c, 262, 408, 10, '#e8ddf2');
  if (alt('owl-eyes')) {
    circ(c, 242, 408, 4.6, '#241c42');
    circ(c, 262, 408, 4.6, '#241c42');
    circ(c, 243.5, 406.5, 1.6, '#fff');
    circ(c, 263.5, 406.5, 1.6, '#fff');
  } else {
    c.strokeStyle = '#241c42';
    c.lineWidth = 2.6;
    c.beginPath();
    c.arc(242, 406, 5, Math.PI * 0.15, Math.PI * 0.85);
    c.stroke();
    c.beginPath();
    c.arc(262, 406, 5, Math.PI * 0.15, Math.PI * 0.85);
    c.stroke();
  }
  poly(c, [[252, 414], [246, 420], [258, 420]], '#f2a541');
  poly(c, [[232, 392], [238, 380], [244, 392]], '#8a6a9e');
  poly(c, [[260, 392], [266, 380], [272, 392]], '#8a6a9e');
  rr(c, 224, 448, 56, 12, 3);
  c.fillStyle = '#b83a48';
  c.fill();
  // candle on a desk
  rect(c, 396, 424, 92, 10, '#5a4630');
  rect(c, 404, 434, 9, 30, '#46351f');
  rect(c, 472, 434, 9, 30, '#46351f');
  rect(c, 424, 396, 16, 28, '#f3ead0');
  ell(c, 432, 424, 15, 4, '#8a6a45');
  if (!alt('candle')) {
    glow(c, 432, 384, 42, 'rgba(255,190,90,0.6)');
    ell(c, 432, 384, 6, 12, '#f2a541');
    ell(c, 432, 388, 3.2, 7, '#fff3c4');
  } else {
    line(c, 432, 396, 432, 388, '#3a2c1c', 2.4);
    c.strokeStyle = 'rgba(200,200,220,0.6)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(432, 388);
    c.quadraticCurveTo(440, 376, 434, 364);
    c.stroke();
  }
  // open star atlas on the desk
  poly(c, [[448, 424], [474, 416], [474, 404], [448, 412]], '#efe3c2');
  poly(c, [[474, 416], [488, 424], [488, 412], [474, 404]], '#e2d2ac');
  // astrolabe on a stand (ring colour)
  line(c, 508, 448, 508, 430, '#5a4630', 5);
  c.strokeStyle = alt('astrolabe') ? '#2a9d8f' : '#d9a441';
  c.lineWidth = 5;
  c.beginPath();
  c.arc(508, 412, 19, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = 'rgba(217,164,65,0.75)';
  c.lineWidth = 3;
  c.beginPath();
  c.ellipse(508, 412, 19, 7, 0.5, 0, Math.PI * 2);
  c.stroke();
  circ(c, 508, 412, 4, '#f2b544');
  // cat asleep by the telescope
  cat(c, 392, 452, 0.9, '#4a4468');
  // v3 depth: a hanging lantern, brass pipework behind the desk, a
  // patterned rug, a globe by the shelves, a floor lantern, and two
  // cropped foreground gears turning in front of the picture plane
  lantern(c, 534, 66, '#f2b544', 0.8);
  line(c, 336, 364, 556, 364, '#8a6a35', 7);
  line(c, 336, 364, 556, 364, '#d9a441', 2.4);
  for (const x of [372, 452, 532]) circ(c, x, 364, 7, '#b08a3e');
  c.strokeStyle = 'rgba(217,164,65,0.5)';
  c.lineWidth = 3;
  c.beginPath();
  c.ellipse(300, 446, 150, 15, 0, 0, Math.PI * 2);
  c.stroke();
  c.beginPath();
  c.ellipse(300, 446, 104, 10, 0, 0, Math.PI * 2);
  c.stroke();
  circ(c, 186, 438, 21, '#5e8ce6');
  ell(c, 178, 432, 10, 7, '#7fb069');
  ell(c, 196, 446, 8, 6, '#7fb069');
  c.strokeStyle = '#d9a441';
  c.lineWidth = 3;
  c.beginPath();
  c.ellipse(186, 438, 21, 8, -0.5, 0, Math.PI * 2);
  c.stroke();
  line(c, 186, 459, 186, 468, '#5a4630', 5);
  glow(c, 350, 444, 34, 'rgba(255,190,90,0.5)');
  ell(c, 350, 444, 11, 14, '#f2b544');
  rect(c, 343, 428, 14, 5, '#5a3a22');
  rect(c, 343, 456, 14, 5, '#5a3a22');
  gear(c, -8, 484, 46, 9, 'rgba(32,24,58,0.92)', 0.3);
  gear(c, 570, 488, 52, 10, 'rgba(32,24,58,0.92)', 0.8);
  vignette(c, 'rgba(6,4,20,0.42)');
}

const PAINTERS = {
  market: paintMarket,
  harbor: paintHarbor,
  greenhouse: paintGreenhouse,
  station: paintStation,
  snow: paintSnow,
  observatory: paintObservatory,
};

// Paint one twin of a scene into the current transform. The caller has
// translated to the panel's top-left and clipped to the panel.
export function paintScene(c, setId, variant) {
  const painter = PAINTERS[setId];
  if (!painter) return;
  painter(c, (id) => variant === 1 && id !== undefined);
}
