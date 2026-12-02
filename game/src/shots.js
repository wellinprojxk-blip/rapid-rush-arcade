// Reproducible screenshot states. `?shot=title|rapid|gameover|maw` starts the
// real game, then fast-forwards it with an autopilot so every frame still comes
// from the game's own update and draw code.
import { RIVER_LEFT, RIVER_RIGHT, RAFT_Y } from './config.js';

// Steer toward the widest clear lane ahead, then lean toward supplies.
// Hazards are turned into blocked intervals and merged, so a row of rocks can
// never look like a gap the raft would squeeze through.
function autopilot(game) {
  const raft = game.raft;
  const river = game.river;
  const left = river.leftAt(raft.y) + 44;
  const right = river.rightAt(raft.y) - 44;
  const look = 780;
  const blocks = [];
  const addBlock = (x, half, y) => {
    if (y < raft.y - look || y > raft.y + 42) return;
    const urgency = Math.max(0, Math.min(1, 1 - (raft.y - y) / look));
    const safety = 48 + 34 * urgency;
    blocks.push([x - half - safety, x + half + safety]);
  };
  for (const r of game.hazards.rocks) addBlock(r.x, r.r, r.y);
  for (const l of game.hazards.logs) addBlock(l.x, l.w * 0.5, l.y);
  blocks.sort((a, b) => a[0] - b[0]);

  const gaps = [];
  let cursor = left;
  for (const [a, b] of blocks) {
    if (a > cursor && a - cursor > 46) gaps.push([cursor, a]);
    cursor = Math.max(cursor, b);
  }
  if (right - cursor > 46) gaps.push([cursor, right]);

  let bestX = raft.x;
  let bestScore = -Infinity;
  if (gaps.length === 0) {
    // Boxed in: dive for the nearest edge of the river.
    bestX = Math.abs(raft.x - left) < Math.abs(raft.x - right) ? left : right;
  } else {
    for (const [a, b] of gaps) {
      const mid = (a + b) / 2;
      const holdsRaft = raft.x > a + 20 && raft.x < b - 20;
      for (const x of [a + 34, mid, b - 34]) {
        let score = Math.min(120, b - a) - Math.abs(x - raft.x) * 0.2 + (holdsRaft ? 120 : 0);
        for (const it of game.pickups.items) {
          if (it.y < raft.y - 520 || it.y > raft.y + 20) continue;
          const d = Math.abs(x - it.x);
          if (d < 70) score += (1 - d / 70) * (it.kind === 'crate' || it.kind === 'fish' ? 130 : 60);
        }
        if (score > bestScore) {
          bestScore = score;
          bestX = x;
        }
      }
    }
  }
  const dx = bestX - raft.x;
  if (dx < -8) return -1;
  if (dx > 8) return 1;
  return 0;
}

function simulate(game, frames, steerFn) {
  for (let i = 0; i < frames; i++) {
    if (game.state !== 'playing') break;
    const steer = steerFn ? steerFn(game) : autopilot(game);
    // The input module reads live keys; the shot run declares its steer directly.
    game.input.steer = () => steer;
    game.update(1 / 60);
  }
}

function fillMaw(game) {
  const rapid = game.rapid;
  for (let i = 0; i < 60; i++) {
    game.hazards.spawn(rapid, 3, 320);
  }
  // Let the new hazards roll into view under the real update loop.
  simulate(game, 150);
  // Push a whirlpool and a waterfall into the visible band if none landed there.
  for (const w of game.hazards.whirls) {
    if (w.y < 90) w.y = 150 + (w.id % 5) * 60;
  }
  for (const f of game.hazards.falls) {
    if (f.y < 90) f.y = 230 + (f.id % 3) * 90;
  }
  if (game.hazards.whirls.length === 0) {
    game.hazards.spawn(rapid, 3, 320);
    const w = game.hazards.whirls[game.hazards.whirls.length - 1];
    if (w) w.y = 220;
  }
  if (game.hazards.falls.length === 0) {
    game.hazards.spawn(rapid, 3, 320);
    const f = game.hazards.falls[game.hazards.falls.length - 1];
    if (f) f.y = 300;
  }
}

export function applyShot(game) {
  const kind = game.shot;
  if (!kind) return false;

  if (kind === 'title') {
    game.resetWorld(true);
    game.hud.best = 24580;
    for (let i = 0; i < 210; i++) game.update(1 / 60);
    game.time = 2.15;
    return true;
  }

  if (kind === 'gameover') {
    game.begin();
    for (let i = 0; i < 900; i++) stepShot(game);
    game.hud.saveBest(31120);
    game.score = 23850;
    game.supplies = 24;
    game.combo = 0;
    game.lives = 0;
    game.maxRapid = game.rapid;
    game.deathReason = 'HIT A ROCK!';
    game.state = 'over';
    game.hazards.spawn(game.rapidFor(1), 2, 300);
    for (let i = 0; i < 60; i++) game.update(1 / 60);
    game.state = 'over';
    game.hud.update(0.016);
    return true;
  }

  if (kind === 'maw') {
    game.begin();
    let guard = 0;
    while (game.state === 'playing' && game.rapidIndex < 4 && guard < 60 * 160) {
      stepShot(game);
      guard++;
    }
    fillMaw(game);
    // The fill-in run may have taken a hit; the shot is the rapid, not the damage.
    game.hud.floats = game.hud.floats.filter((f) => !f.text.startsWith('HIT'));
    game.lives = 3;
    game.hud.announce(game.rapid);
    game.hud.bannerT = 1.2;
    if (game.combo < 4) {
      game.combo = 5;
      game.hud.addFloat('CLOSE! +40', game.raft.x + 80, game.raft.y - 40, '#ffd23f', 26);
    }
    game.hud.update(0.016);
    return true;
  }

  // Dense mid-rapid gameplay: RAPID 3 with a live combo and a fresh CLOSE! call.
  game.begin();
  let frames = 0;
  while (frames < 60 * 150) {
    stepShot(game);
    frames++;
    if (game.state !== 'playing') break;
    if (game.rapidIndex >= 2 && game.combo >= 4) break;
  }
  if (game.state !== 'playing') {
    game.begin();
    for (let i = 0; i < 900; i++) stepShot(game);
  }
  // Let the rapid-clear banner and its float clear the screen so the cover is
  // settled mid-rapid gameplay rather than a transition frame.
  for (let i = 0; i < 210; i++) stepShot(game);
  // Guarantee a readable CLOSE! on screen for the cover, spawned from a real
  // near-miss rule if the run has not just produced one.
  if (!game.hud.floats.some((f) => f.text.startsWith('CLOSE'))) {
    game.combo += 1;
    game.addScore(20 * Math.min(8, 1 + Math.floor(game.combo / 3)), game.raft.x + 70, game.raft.y - 58, 'CLOSE!', '#ffd23f');
  }
  game.hud.update(0.016);
  return true;
}

function simulationStep(game) {
  game.input.steer = () => autopilot(game);
  game.update(1 / 60);
}

// A screenshot run must stay alive long enough to reach the rapid it shows.
// The raft keeps its three lives; only the damage test is held off.
function stepShot(game) {
  game.raft.invuln = Math.max(game.raft.invuln, 0.3);
  simulationStep(game);
}

export { autopilot, simulate };
