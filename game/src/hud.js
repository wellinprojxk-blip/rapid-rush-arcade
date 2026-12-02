// Every number and word drawn over the water: score, best, lives, rapid, combo,
// supplies, power-ups, floating points, the rapid banner and both full screens.
import { W, H, C, TUNING, RAPIDS } from './config.js';

const TAU = Math.PI * 2;
const FONT = "'Arial Black', 'Segoe UI', system-ui, sans-serif";

export const comboMult = (combo) => Math.min(8, 1 + Math.floor(combo / 3));

export const fmt = (n) => Math.max(0, Math.floor(n)).toLocaleString('en-US');

function shadowText(ctx, text, x, y, fill, size, align = 'center', weight = 900) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2, size * 0.11);
  ctx.strokeStyle = 'rgba(4, 22, 28, 0.85)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

function panel(ctx, x, y, w, h, alpha = 0.55) {
  ctx.fillStyle = `rgba(4, 22, 28, ${alpha})`;
  ctx.strokeStyle = 'rgba(210, 252, 255, 0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function keycap(ctx, x, y, w, h, label, accent = false) {
  ctx.fillStyle = accent ? 'rgba(255, 210, 63, 0.18)' : 'rgba(230, 252, 255, 0.13)';
  ctx.strokeStyle = accent ? 'rgba(255, 210, 63, 0.9)' : 'rgba(230, 252, 255, 0.62)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 9);
  ctx.fill();
  ctx.stroke();
  shadowText(ctx, label, x + w / 2, y + h / 2 + 1, accent ? C.accent : C.white, label.length > 4 ? 16 : 22);
}

function meter(ctx, x, y, w, h, frac, fill, back = 'rgba(230, 252, 255, 0.16)') {
  ctx.fillStyle = back;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2);
    ctx.fill();
  }
}

export class Hud {
  constructor() {
    this.floats = [];
    this.banner = null;
    this.bannerT = 0;
    this.bannerMax = 0;
    this.best = 0;
    this.pulse = 0;
    try {
      this.best = Number(localStorage.getItem('rapidrush.best')) || 0;
    } catch {
      this.best = 0;
    }
  }

  reset() {
    this.floats.length = 0;
    this.banner = null;
    this.bannerT = 0;
  }

  addFloat(text, x, y, colour = C.accent, size = 28) {
    this.floats.push({ text, x, y, colour, size, life: 1.1, max: 1.1 });
    if (this.floats.length > 24) this.floats.shift();
  }

  announce(rapid) {
    this.banner = rapid;
    this.bannerT = 2.5;
    this.bannerMax = 2.5;
  }

  saveBest(score) {
    if (score > this.best) {
      this.best = Math.floor(score);
      try {
        localStorage.setItem('rapidrush.best', String(this.best));
      } catch {
        // Storage may be blocked; the best score just stays for this run.
      }
    }
  }

  update(dt) {
    this.pulse += dt;
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.life -= dt;
      f.y -= 52 * dt;
      if (f.life <= 0) this.floats.splice(i, 1);
    }
    if (this.bannerT > 0) this.bannerT -= dt;
  }

  draw(ctx, game) {
    const inGame = game.state === 'playing' || game.state === 'over';
    if (inGame) {
      this.drawLives(ctx, game);
      this.drawScore(ctx, game);
      this.drawRapid(ctx, game);
      this.drawBottom(ctx, game);
      if (game.state === 'playing') {
        this.drawPushChip(ctx, game);
        if (game.rapidIndex === 0) this.drawControlRibbon(ctx);
        this.drawFloats(ctx);
        this.drawBanner(ctx);
        if (game.centerBonus) this.drawCenterBonus(ctx, game);
      }
    } else {
      // On the title screen the HUD still lives: best, a ghost score and the river name.
      shadowText(ctx, 'BEST', W / 2, 108, 'rgba(230, 252, 255, 0.75)', 15);
      shadowText(ctx, fmt(Math.max(this.best, game.score)), W / 2, 140, C.white, 34);
      this.drawRapidPlate(ctx, 1, 0, 152, true);
      ctx.globalAlpha = 0.7;
      this.drawLivesStatic(ctx, TUNING.startLives);
      ctx.globalAlpha = 1;
      shadowText(ctx, 'SUPPLIES', 70, H - 34, 'rgba(230, 252, 255, 0.7)', 14, 'left');
      shadowText(ctx, '0', 70, H - 12, C.crate, 22, 'left');
    }
  }

  drawLives(ctx, game) {
    const n = Math.max(0, game.lives);
    for (let i = 0; i < n; i++) {
      this.drawRaftIcon(ctx, 34 + i * 42, 44, 1, game.shield && i === 0);
    }
    if (game.lives === 0) {
      shadowText(ctx, 'NO RAFTS', 34, 44, C.danger, 18, 'left');
    }
    // Shield on the lead raft.
    if (game.shield) {
      ctx.strokeStyle = 'rgba(89, 200, 255, 0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(34, 44, 21, 0, TAU);
      ctx.stroke();
    }
  }

  drawLivesStatic(ctx, n) {
    for (let i = 0; i < n; i++) this.drawRaftIcon(ctx, 34 + i * 42, 44, 1, false);
  }

  // The PUSH OFF key is always on screen while playing, with its cooldown, so
  // the move is discovered even if the title screen was skipped.
  drawPushChip(ctx, game) {
    const x = 34;
    const y = 78;
    const ready = game.pushCooldown <= 0;
    keycap(ctx, x, y, 78, 28, 'SPACE', ready);
    shadowText(ctx, 'PUSH OFF', x + 88, y + 10, ready ? C.accent : 'rgba(230, 252, 255, 0.62)', 15, 'left');
    shadowText(ctx, ready ? 'READY' : 'RECHARGING', x + 88, y + 26, 'rgba(230, 252, 255, 0.48)', 10, 'left');
    const frac = ready ? 1 : 1 - game.pushCooldown / TUNING.pushCooldown;
    meter(ctx, x, y + 36, 176, 5, frac, ready ? C.accent : 'rgba(230, 252, 255, 0.5)', 'rgba(230, 252, 255, 0.14)');
  }

  // The teaching ribbon: only while the first rapid is running, so it is never
  // clutter once the player knows the two moves.
  drawControlRibbon(ctx) {
    const cx = W / 2;
    const y = H - 148;
    ctx.save();
    ctx.fillStyle = 'rgba(4, 22, 28, 0.62)';
    ctx.strokeStyle = 'rgba(230, 252, 255, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cx - 312, y, 624, 54, 12);
    ctx.fill();
    ctx.stroke();
    keycap(ctx, cx - 296, y + 11, 104, 32, '← →');
    shadowText(ctx, 'STEER', cx - 182, y + 21, C.white, 17, 'left');
    shadowText(ctx, 'slide left / right', cx - 182, y + 38, 'rgba(230, 252, 255, 0.6)', 11, 'left');
    keycap(ctx, cx - 48, y + 11, 78, 32, 'SPACE', true);
    shadowText(ctx, 'PUSH OFF', cx + 40, y + 21, C.accent, 17, 'left');
    shadowText(ctx, 'quick sideways burst', cx + 40, y + 38, 'rgba(230, 252, 255, 0.6)', 11, 'left');
    ctx.restore();
  }

  drawRaftIcon(ctx, x, y, s, shield) {
    ctx.fillStyle = C.raftDark;
    ctx.beginPath();
    ctx.roundRect(x - 17 * s, y - 8 * s, 34 * s, 18 * s, 8 * s);
    ctx.fill();
    ctx.fillStyle = C.raft;
    ctx.beginPath();
    ctx.roundRect(x - 16 * s, y - 12 * s, 32 * s, 17 * s, 8 * s);
    ctx.fill();
    ctx.fillStyle = C.raftLight;
    ctx.fillRect(x - 12 * s, y - 10 * s, 24 * s, 3 * s);
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 12 * s, y - 12 * s);
    ctx.lineTo(x - 12 * s, y + 5 * s);
    ctx.moveTo(x, y - 12 * s);
    ctx.lineTo(x, y + 5 * s);
    ctx.stroke();
    if (shield) {
      ctx.strokeStyle = 'rgba(89, 200, 255, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y - 4, 20, 0, TAU);
      ctx.stroke();
    }
  }

  drawScore(ctx, game) {
    shadowText(ctx, 'SCORE', W / 2, 30, 'rgba(230, 252, 255, 0.8)', 14);
    ctx.save();
    const bump = game.scoreBump > 0 ? 1 + game.scoreBump * 0.12 : 1;
    ctx.translate(W / 2, 72);
    ctx.scale(bump, bump);
    shadowText(ctx, fmt(game.score), 0, 0, C.white, 46);
    ctx.restore();
    shadowText(ctx, `BEST ${fmt(Math.max(this.best, game.score))}`, W / 2, 116, C.accent, 17);
  }

  drawRapid(ctx, game) {
    const rapid = game.rapid;
    this.drawRapidPlate(ctx, rapid.n, game.rapidProgress, rapid.speed, true);
    // Speed / current meter.
    const x = W - 42;
    const speed = game.speed;
    meter(ctx, x - 200, 108, 200, 6, Math.min(1, speed / 430), C.foam, 'rgba(230, 252, 255, 0.15)');
    shadowText(ctx, 'CURRENT', x - 200, 124, 'rgba(230, 252, 255, 0.6)', 11, 'left');
    shadowText(ctx, `${Math.round(speed)}`, x, 124, C.foam, 11, 'right');
  }

  drawRapidPlate(ctx, n, progress, speed, full) {
    const x = W - 42;
    const label = `RAPID ${n}`;
    shadowText(ctx, full ? label : 'NEXT RAPID', x, 34, 'rgba(230, 252, 255, 0.7)', 14, 'right');
    const rapid = RAPIDS[Math.min(RAPIDS.length - 1, n - 1)];
    shadowText(ctx, rapid.name, x, 62, C.white, 23, 'right');
    meter(ctx, x - 200, 82, 200, 7, progress, C.accent, 'rgba(230, 252, 255, 0.16)');
    shadowText(ctx, 'RAPID PROGRESS', x - 200, 98, 'rgba(230, 252, 255, 0.6)', 11, 'left');
  }

  drawBottom(ctx, game) {
    // Combo meter, bottom left.
    const tier = comboMult(game.combo);
    const nextAt = tier >= 8 ? 8 : tier * 3;
    const frac = tier >= 8 ? 1 : (game.combo % 3) / 3;
    shadowText(ctx, 'COMBO', 34, H - 104, 'rgba(230, 252, 255, 0.7)', 13, 'left');
    shadowText(ctx, `x${tier}`, 34, H - 76, tier >= 4 ? C.accent : C.white, 34, 'left');
    meter(ctx, 104, H - 88, 200, 14, frac, tier >= 4 ? C.accent : C.foam, 'rgba(230, 252, 255, 0.16)');
    shadowText(ctx, `${game.combo} HIT STREAK`, 104, H - 60, 'rgba(230, 252, 255, 0.55)', 11, 'left');

    // Supplies collected, bottom centre.
    shadowText(ctx, 'SUPPLIES', W / 2, H - 52, 'rgba(230, 252, 255, 0.7)', 13);
    shadowText(ctx, `${game.supplies}`, W / 2, H - 24, C.crate, 30);

    // Active power-ups, bottom right.
    const px = W - 42;
    shadowText(ctx, 'POWER-UPS', px, H - 104, 'rgba(230, 252, 255, 0.7)', 13, 'right');
    let y = H - 80;
    let any = false;
    for (const [name, timeLeft, colour] of [
      ['MAGNET', game.magnetTime, C.magnet],
      ['DAYUNG', game.paddleTime, C.paddle],
      ['ROMBI', game.shield ? 1 : 0, C.vest],
    ]) {
      if (timeLeft <= 0) continue;
      any = true;
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.arc(px - 164, y - 6, 8, 0, TAU);
      ctx.fill();
      shadowText(ctx, name, px - 150, y - 6, colour, 15, 'left');
      if (name !== 'ROMBI') {
        meter(ctx, px - 150, y + 5, 74, 5, Math.min(1, timeLeft / 8), colour, 'rgba(230, 252, 255, 0.15)');
      }
      y -= 30;
    }
    if (!any) shadowText(ctx, 'NONE', px, H - 54, 'rgba(230, 252, 255, 0.45)', 16, 'right');
  }

  drawCenterBonus(ctx, game) {
    const x = W / 2;
    const y = 340;
    ctx.save();
    ctx.globalAlpha = 0.75 + Math.sin(this.pulse * 6) * 0.15;
    ctx.fillStyle = C.accent;
    ctx.beginPath();
    ctx.roundRect(x - 118, y - 20, 236, 40, 8);
    ctx.fill();
    shadowText(ctx, 'CENTRE CURRENT x2', x, y + 1, C.ink, 17);
    ctx.restore();
  }

  drawFloats(ctx) {
    for (const f of this.floats) {
      const a = Math.min(1, f.life / (f.max * 0.55));
      ctx.globalAlpha = a;
      const grow = 1 + (1 - f.life / f.max) * 0.15;
      shadowText(ctx, f.text, f.x, f.y, f.colour, f.size * grow);
    }
    ctx.globalAlpha = 1;
  }

  drawBanner(ctx) {
    if (!this.banner || this.bannerT <= 0) return;
    const r = this.banner;
    const t = this.bannerT / this.bannerMax;
    const slide = t > 0.88 ? (1 - t) / 0.12 : t < 0.18 ? t / 0.18 : 1;
    const y = 252;
    ctx.save();
    ctx.globalAlpha = slide;
    ctx.fillStyle = 'rgba(4, 22, 28, 0.72)';
    ctx.fillRect(0, y - 44, W, 92);
    ctx.fillStyle = C.accent;
    ctx.fillRect(0, y - 46, W, 5);
    ctx.fillRect(0, y + 48, W, 5);
    shadowText(ctx, `RAPID ${r.n}`, W / 2, y - 20, C.accent, 20);
    shadowText(ctx, r.name, W / 2, y + 12, C.white, 40);
    shadowText(ctx, this.bannerHint(r), W / 2, y + 40, 'rgba(230, 252, 255, 0.75)', 14);
    ctx.restore();
  }

  bannerHint(rapid) {
    if (rapid.n >= 5) return 'EVERY HAZARD AT ONCE — HOLD THE CENTRE FOR x2';
    if (rapid.n === 4) return 'NEW HAZARD: SMALL WATERFALLS — BIG AIR!';
    if (rapid.n === 3) return 'NEW HAZARD: WHIRLPOOLS — THEY PULL YOU IN';
    if (rapid.n === 2) return 'NEW HAZARD: DRIFTING LOGS';
    return 'NEW HAZARD: ROCKS — CLOSE CALLS PAY';
  }

  drawTitle(ctx, game, time) {
    // The logo: RAPID in foam white, RUSH in hot orange with speed streaks.
    const cx = W / 2;
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = 'rgba(4, 22, 28, 0.55)';
    ctx.beginPath();
    ctx.roundRect(cx - 330, 196, 660, 268, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(230, 252, 255, 0.25)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    for (let i = 0; i < 5; i++) {
      const y = 250 + i * 16;
      const off = ((time * 160 + i * 71) % 360) - 180;
      ctx.strokeStyle = `rgba(230, 252, 255, ${0.06 + i * 0.012})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 300 + off, y);
      ctx.lineTo(cx - 180 + off, y);
      ctx.stroke();
    }

    shadowText(ctx, 'RAPID', cx, 252, C.foam, 40);
    ctx.save();
    ctx.translate(cx, 320);
    ctx.rotate(-0.02 + Math.sin(time * 1.6) * 0.008);
    shadowText(ctx, 'RUSH', 0, 0, C.raft, 96);
    ctx.restore();
    shadowText(ctx, 'WHITEWATER ARCADE', cx, 392, C.white, 22);
    shadowText(ctx, 'STEER THE RAFT • DODGE THE ROCK • TAKE THE SUPPLY', cx, 428, 'rgba(230, 252, 255, 0.8)', 15);

    // Three big control cards: what to press, what it does, in plain words.
    const cards = [
      { x: cx - 446, w: 282, key: '← →', kw: 126, label: 'STEER', desc: 'slide the raft left / right' },
      { x: cx - 150, w: 340, key: 'SPACE', kw: 154, label: 'PUSH OFF', desc: 'a quick sideways burst to dodge', hint: 'also starts every run', accent: true },
      { x: cx + 204, w: 242, key: 'MOUSE', kw: 126, label: 'STEER', desc: 'raft follows your pointer' },
    ];
    const cardY = 470;
    for (const card of cards) {
      ctx.fillStyle = card.accent ? 'rgba(255, 210, 63, 0.07)' : 'rgba(4, 22, 28, 0.5)';
      ctx.strokeStyle = card.accent ? 'rgba(255, 210, 63, 0.5)' : 'rgba(230, 252, 255, 0.24)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(card.x, cardY, card.w, 112, 12);
      ctx.fill();
      ctx.stroke();
      keycap(ctx, card.x + (card.w - card.kw) / 2, cardY + 11, card.kw, 34, card.key, !!card.accent);
      shadowText(ctx, card.label, card.x + card.w / 2, cardY + 63, card.accent ? C.accent : C.white, 20);
      shadowText(ctx, card.desc, card.x + card.w / 2, cardY + 83, 'rgba(230, 252, 255, 0.72)', 12);
      if (card.hint) shadowText(ctx, card.hint, card.x + card.w / 2, cardY + 100, 'rgba(230, 252, 255, 0.5)', 11);
    }
    shadowText(ctx, 'PUSH OFF = PADDLE BURST TO THE SIDE • R RESTARTS • M MUTES', cx, 604, 'rgba(230, 252, 255, 0.55)', 13);

    ctx.save();
    ctx.globalAlpha = 0.72 + Math.sin(time * 4) * 0.28;
    shadowText(ctx, 'PRESS SPACE TO PUSH OFF AND START', cx, 640, C.accent, 25);
    ctx.restore();
  }

  drawGameOver(ctx, game, time) {
    ctx.fillStyle = 'rgba(3, 18, 24, 0.78)';
    ctx.fillRect(0, 0, W, H);

    shadowText(ctx, 'GAME OVER', W / 2, 150, C.danger, 68);
    shadowText(ctx, game.deathReason || 'HIT A ROCK!', W / 2, 208, C.white, 24);

    panel(ctx, W / 2 - 300, 244, 600, 232, 0.6);
    shadowText(ctx, 'FINAL SCORE', W / 2, 278, 'rgba(230, 252, 255, 0.7)', 17);
    shadowText(ctx, fmt(game.score), W / 2, 340, C.accent, 76);
    const bestNow = Math.max(this.best, game.score);
    shadowText(ctx, `BEST ${fmt(bestNow)}`, W / 2, 398, C.white, 20);
    shadowText(ctx, `RAPID ${game.maxRapid.n} — ${game.maxRapid.name}`, W / 2, 432, C.foam, 18);
    shadowText(ctx, `SUPPLIES ${game.supplies}   •   COMBO x${comboMult(game.combo)}`, W / 2, 460, 'rgba(230, 252, 255, 0.75)', 15);

    ctx.save();
    ctx.globalAlpha = 0.7 + Math.sin(time * 4) * 0.3;
    shadowText(ctx, 'PRESS R OR SPACE TO PUSH OFF AGAIN', W / 2, 538, C.accent, 27);
    ctx.restore();
    shadowText(ctx, 'RESTARTS INSTANTLY • KEEP YOUR BEST', W / 2, 574, 'rgba(230, 252, 255, 0.55)', 13);
    shadowText(ctx, `BEST EVER ${fmt(this.best)}`, W / 2, 626, 'rgba(230, 252, 255, 0.45)', 14);
  }
}
