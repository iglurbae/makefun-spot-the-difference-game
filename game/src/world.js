// world.js — game state and rules. One job: decide what a click means.
// No drawing, no DOM, no audio: main.js feeds it input and time, hud.js
// and render.js read it, audio.js reacts to the events it returns.
// Keeping the rules pure is what lets them be unit-tested headlessly.

import { SETS, MARK_RADIUS } from './data.js';

export const HINTS_PER_SET = 3;
export const HINT_COST = 150;
export const WRONG_TIME_COST = 5;
export const BASE_POINTS = 100;
export const QUICK_WINDOW = 6; // seconds between finds for a combo bonus
export const CLEAN_SET_BONUS = 250; // finish with no wrong clicks
export const NO_HINT_BONUS = 150; // finish without spending a hint

export function createGame() {
  return {
    mode: 'menu', // menu | play | pause | setwin | setlose | campaign
    setIndex: 0,
    unlocked: 0, // highest set index the player may open
    found: new Set(), // difference ids found in the current set
    score: 0, // campaign score
    setScore: 0,
    streak: 0,
    bestStreak: 0,
    lastFindAt: -Infinity, // for the quick-combo bonus
    mistakes: 0,
    hintsLeft: HINTS_PER_SET,
    hintsUsed: 0,
    hint: null, // { id, x, y, until } — a soft area pulse, never a point
    timeLeft: SETS[0].time,
    timeTotal: SETS[0].time,
    results: [], // per set: { stars, grade, score } once finished
    fx: [], // transient effects: { kind, x, y, side, t, label }
    message: '',
    messageUntil: 0,
    lastTickSecond: -1,
    frozen: false, // screenshot mode: the clock never moves
  };
}

export function setDef(game) {
  return SETS[game.setIndex];
}

export function remaining(game) {
  return setDef(game).diffs.filter((diff) => !game.found.has(diff.id));
}

export function remainingCount(game) {
  return remaining(game).length;
}

export function streakMultiplier(streak) {
  return 1 + 0.25 * Math.min(streak, 8);
}

export function startSet(game, index) {
  game.setIndex = index;
  game.found = new Set();
  game.setScore = 0;
  game.streak = 0;
  game.lastFindAt = -Infinity;
  game.mistakes = 0;
  game.hintsLeft = HINTS_PER_SET;
  game.hintsUsed = 0;
  game.hint = null;
  game.fx = [];
  game.timeTotal = SETS[index].time;
  game.timeLeft = SETS[index].time;
  game.lastTickSecond = -1;
  game.mode = 'play';
  say(game, `${SETS[index].name} — find ${SETS[index].diffs.length} differences`, 3.2);
}

export function say(game, text, seconds, now = 0) {
  game.message = text;
  game.messageUntil = now + seconds;
}

// A click at panel-local (x, y) on side 0 (left) or 1 (right).
// Returns an event object for audio/announcements; mutates the game.
export function markAt(game, x, y, side, now = 0) {
  if (game.mode !== 'play') return { kind: 'ignored' };
  const diffs = setDef(game).diffs;

  // Clicking an already-ringed difference is free: no reward, no penalty.
  for (const diff of diffs) {
    if (game.found.has(diff.id) && dist(x, y, diff) <= MARK_RADIUS + 8) {
      return { kind: 'already', diff };
    }
  }

  // Nearest unfound difference inside the tolerance wins.
  let best = null;
  let bestDist = Infinity;
  for (const diff of diffs) {
    if (game.found.has(diff.id)) continue;
    const dd = dist(x, y, diff);
    if (dd <= MARK_RADIUS && dd < bestDist) {
      best = diff;
      bestDist = dd;
    }
  }

  if (best) {
    game.found.add(best.id);
    game.streak += 1;
    game.bestStreak = Math.max(game.bestStreak, game.streak);
    // Quick combo: chaining finds inside the window pays extra, more
    // the longer the chain — speed is a skill, not just survival.
    const quick = game.streak >= 2 && now - game.lastFindAt <= QUICK_WINDOW
      ? 20 + 10 * Math.min(game.streak - 2, 6)
      : 0;
    game.lastFindAt = now;
    const points = Math.round(BASE_POINTS * streakMultiplier(game.streak - 1)) + quick;
    game.score += points;
    game.setScore += points;
    if (game.hint && game.hint.id === best.id) game.hint = null;
    game.fx.push({ kind: 'found', x: best.x, y: best.y, side, t: now, label: `+${points}` });
    say(game, quick
      ? `Quick combo ×${game.streak}: ${best.label}  (+${points})`
      : `Found: ${best.label}  (+${points})`, 2.6, now);
    if (remainingCount(game) === 0) return finishSet(game, now, best, points);
    return { kind: 'found', diff: best, points, streak: game.streak, quick };
  }

  // A wrong click cracks the glass, costs time and breaks the streak.
  game.mistakes += 1;
  game.streak = 0;
  game.lastFindAt = -Infinity;
  game.timeLeft = Math.max(0, game.timeLeft - WRONG_TIME_COST);
  game.fx.push({ kind: 'wrong', x, y, side, t: now, label: `-${WRONG_TIME_COST}s` });
  say(game, `Not a difference — minus ${WRONG_TIME_COST} seconds`, 2.2, now);
  if (game.timeLeft <= 0) {
    game.mode = 'setlose';
    return { kind: 'lose', reason: 'time' };
  }
  return { kind: 'wrong', mistakes: game.mistakes };
}

function finishSet(game, now, lastDiff, lastPoints) {
  const timeBonus = Math.round(game.timeLeft) * 5;
  const cleanBonus = game.mistakes === 0 ? CLEAN_SET_BONUS : 0;
  const noHintBonus = game.hintsUsed === 0 ? NO_HINT_BONUS : 0;
  const bonus = timeBonus + cleanBonus + noHintBonus;
  game.score += bonus;
  game.setScore += bonus;
  const stars = starsFor(game);
  const grade = gradeFor(game, stars);
  game.results[game.setIndex] = { stars, grade, score: game.setScore, bonus };
  game.unlocked = Math.max(game.unlocked, Math.min(SETS.length - 1, game.setIndex + 1));
  const campaignDone = game.results.filter(Boolean).length === SETS.length;
  game.mode = campaignDone ? 'campaign' : 'setwin';
  const extras = [
    cleanBonus ? `clean set +${cleanBonus}` : '',
    noHintBonus ? `no hints +${noHintBonus}` : '',
  ].filter(Boolean).join(' · ');
  say(game, `${setDef(game).name} complete — time bonus +${timeBonus}${extras ? ` · ${extras}` : ''}`, 4, now);
  return {
    kind: campaignDone ? 'campaign' : 'setwin',
    diff: lastDiff,
    points: lastPoints,
    timeBonus,
    cleanBonus,
    noHintBonus,
    stars,
    grade,
  };
}

export function starsFor(game) {
  if (game.mistakes <= 1 && game.hintsUsed === 0) return 3;
  if (game.mistakes <= 4 && game.hintsUsed <= 1) return 2;
  return 1;
}

export function gradeFor(game, stars) {
  const pace = game.timeLeft / game.timeTotal;
  if (stars === 3 && pace > 0.35) return 'S';
  if (stars === 3) return 'A';
  if (stars === 2) return 'B';
  return 'C';
}

// Spend a hint: pulse a soft area around one unfound difference.
// The area is offset from the true point on purpose — it narrows the
// search to a neighbourhood, it never points at the object itself.
export function useHint(game, now = 0) {
  if (game.mode !== 'play') return { kind: 'ignored' };
  if (game.hintsLeft <= 0) {
    say(game, 'No hints left in this set', 2, now);
    return { kind: 'nohints' };
  }
  const left = remaining(game);
  if (left.length === 0) return { kind: 'ignored' };
  // Hint the difference the player has been missing longest in list
  // order, but skip one already being hinted.
  const target = left.find((diff) => !game.hint || game.hint.id !== diff.id) ?? left[0];
  game.hintsLeft -= 1;
  game.hintsUsed += 1;
  game.score = Math.max(0, game.score - HINT_COST);
  game.setScore = Math.max(0, game.setScore - HINT_COST);
  // Deterministic offset so the pulse centre is never the exact point.
  const ox = ((target.x * 7) % 61) - 30;
  const oy = ((target.y * 11) % 51) - 25;
  game.hint = {
    id: target.id,
    x: clamp(target.x + ox, 70, 490),
    y: clamp(target.y + oy, 60, 410),
    until: now + 3.6,
  };
  say(game, `Hint: search the glowing neighbourhood  (-${HINT_COST})`, 2.6, now);
  return { kind: 'hint', diff: target };
}

// Advance the clock. Returns 'tick' in the last 30 seconds (once per
// second, for the heartbeat sound), 'lose' when time runs out.
export function tick(game, dt, now = 0) {
  // Effects always age, even on overlay screens.
  game.fx = game.fx.filter((fx) => now - fx.t < 1.4);
  if (game.hint && now > game.hint.until) game.hint = null;
  if (game.mode !== 'play' || game.frozen) return null;
  game.timeLeft = Math.max(0, game.timeLeft - dt);
  if (game.timeLeft <= 0) {
    game.mode = 'setlose';
    say(game, 'Time up — the lanterns go out', 4, now);
    return 'lose';
  }
  const whole = Math.ceil(game.timeLeft);
  if (whole <= 30 && whole !== game.lastTickSecond) {
    game.lastTickSecond = whole;
    return 'tick';
  }
  return null;
}

export function totalStars(game) {
  return game.results.reduce((n, r) => n + (r ? r.stars : 0), 0);
}

function dist(x, y, diff) {
  return Math.hypot(x - diff.x, y - diff.y);
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
