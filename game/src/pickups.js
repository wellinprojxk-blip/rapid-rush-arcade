// Supplies floating down the river: crates, goldfish, buoys and power-ups.
// Supplies are drawn in bright warm colours so they stand out from the cool water.
import { C, RIVER_LEFT, RIVER_RIGHT, TUNING } from './config.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

const ITEMS = {
  crate: { value: TUNING.cratePoints, r: 24, weight: 1 },
  fish: { value: TUNING.fishPoints, r: 19, weight: 0.3 },
  buoy: { value: 0, r: 21, weight: 0.12 },
  magnet: { value: 0, r: 21, weight: 0.14 },
  paddle: { value: 0, r: 21, weight: 0.14 },
  vest: { value: 0, r: 21, weight: 0.12 },
  star: { value: 0, r: 19, weight: 0.1 },
};

export class PickupField {
  constructor(rng) {
    this.rng = rng;
    this.items = [];
    this.spawnTimer = 1.5;
  }

  reset() {
    this.items.length = 0;
    this.spawnTimer = 1.6;
  }

  spawn(rapidIndex, difficulty, at = null) {
    // Supplies are plentiful early, then rarer as the river speeds up.
    const roll = this.rng.next();
    let kind = 'crate';
    if (roll > 0.97) kind = 'buoy';
    else if (roll > 0.9) kind = this.rng.pick(['magnet', 'paddle', 'vest', 'star']);
    else if (roll > 0.74) kind = 'fish';
    if (at) kind = at.kind;

    const margin = 34;
    const x = at ? at.x : this.rng.range(RIVER_LEFT + margin + 10, RIVER_RIGHT - margin - 10);
    this.items.push({
      kind,
      x,
      y: at ? at.y : -40,
      bob: this.rng.range(0, TAU),
      spin: this.rng.range(-0.5, 0.5),
      rot: 0,
      collected: false,
    });
  }

  // Magnet: pull every supply toward the raft while it is inside range.
  update(dt, river, flow, raft, game) {
    const magnetTime = game.magnetTime;
    for (const it of this.items) {
      it.y += flow * 0.92 * dt;
      it.bob += dt * 3;
      it.rot += it.spin * dt;
      if (magnetTime > 0) {
        const dx = raft.x - it.x;
        const dy = raft.y - it.y;
        const d = Math.hypot(dx, dy);
        if (d < 420 && d > 6) {
          const pull = 540 * (1 - d / 420) + 160;
          it.x += (dx / d) * pull * dt;
          it.y += (dy / d) * pull * 0.7 * dt;
        }
      }
      // Attract toward the centre lane current a touch.
      it.x += Math.sin(it.y * 0.02 + it.bob) * 8 * dt;
      if (it.y > 780) it.collected = true;
    }

    const events = [];
    const box = raft.box();
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      if (it.collected) {
        this.items.splice(i, 1);
        continue;
      }
      const dx = Math.abs(it.x - box.x);
      const dy = Math.abs(it.y - box.y);
      if (dx < box.hw + ITEMS[it.kind].r && dy < box.hh + ITEMS[it.kind].r * 0.9) {
        this.items.splice(i, 1);
        events.push({ type: 'pickup', kind: it.kind, x: it.x, y: it.y });
      }
    }
    return events;
  }

  draw(ctx, time) {
    for (const it of this.items) this.drawItem(ctx, it, time);
  }

  drawItem(ctx, it, time) {
    const bobY = Math.sin(it.bob) * 3;
    const x = it.x;
    const y = it.y + bobY;
    ctx.save();
    ctx.translate(x, y);

    // Glow and shadow.
    ctx.fillStyle = 'rgba(4, 26, 32, 0.35)';
    ctx.beginPath();
    ctx.ellipse(4, 9, 24, 11, 0, 0, TAU);
    ctx.fill();

    if (it.kind === 'crate') {
      ctx.save();
      ctx.rotate(Math.sin(it.rot + time) * 0.09);
      ctx.fillStyle = C.crate;
      ctx.fillRect(-23, -21, 46, 42);
      ctx.strokeStyle = C.crateDark;
      ctx.lineWidth = 4;
      ctx.strokeRect(-23, -21, 46, 42);
      ctx.strokeStyle = C.crateDark;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-23, -8);
      ctx.lineTo(23, -8);
      ctx.moveTo(-23, 9);
      ctx.lineTo(23, 9);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.fillRect(-16, -17, 10, 5);
      ctx.restore();
      // A little "+" marking the supply.
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(0, 7);
      ctx.moveTo(-6, 1);
      ctx.lineTo(6, 1);
      ctx.stroke();
    } else if (it.kind === 'fish') {
      ctx.save();
      ctx.rotate(Math.sin(it.rot * 1.7) * 0.2);
      ctx.fillStyle = C.fishFin;
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(-30, -13);
      ctx.lineTo(-27, 0);
      ctx.lineTo(-30, 13);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = C.fish;
      ctx.beginPath();
      ctx.ellipse(0, 0, 20, 13, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#b56a00';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-2, -9);
      ctx.lineTo(10, 0);
      ctx.moveTo(-2, 3);
      ctx.lineTo(10, 0);
      ctx.stroke();
      ctx.fillStyle = C.ink;
      ctx.beginPath();
      ctx.arc(11, -3, 2.4, 0, TAU);
      ctx.fill();
      ctx.restore();
    } else if (it.kind === 'buoy') {
      ctx.fillStyle = '#fff4e2';
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = C.buoy;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = C.buoy;
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, TAU);
      ctx.stroke();
    } else if (it.kind === 'magnet') {
      this.drawPowerDisc(ctx, C.magnet);
      ctx.strokeStyle = C.white;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, 10, Math.PI, TAU);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(-10, 7);
      ctx.moveTo(10, 0);
      ctx.lineTo(10, 7);
      ctx.stroke();
    } else if (it.kind === 'paddle') {
      this.drawPowerDisc(ctx, C.paddle);
      ctx.fillStyle = C.white;
      ctx.beginPath();
      ctx.ellipse(2, -2, 8, 12, 0.5, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-3, 3);
      ctx.lineTo(-10, 11);
      ctx.stroke();
    } else if (it.kind === 'star') {
      // Combo star: warm gold, with a turning sparkle halo.
      const pulse = 0.72 + Math.sin(time * 5 + it.bob) * 0.28;
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 38);
      glow.addColorStop(0, `rgba(255, 214, 90, ${0.4 * pulse})`);
      glow.addColorStop(1, 'rgba(255, 190, 60, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(-40, -40, 80, 80);
      ctx.save();
      ctx.rotate(Math.sin(time * 2 + it.bob) * 0.16);
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const rad = i % 2 === 0 ? 20 : 8.4;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = C.accent;
      ctx.fill();
      ctx.strokeStyle = '#a87300';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.ellipse(-4, -7, 4, 7, -0.5, 0, TAU);
      ctx.fill();
      ctx.restore();
    } else if (it.kind === 'vest') {
      this.drawPowerDisc(ctx, C.vest);
      ctx.fillStyle = C.white;
      ctx.beginPath();
      ctx.moveTo(-9, -10);
      ctx.lineTo(-4, -10);
      ctx.lineTo(0, -5);
      ctx.lineTo(4, -10);
      ctx.lineTo(9, -10);
      ctx.lineTo(10, 3);
      ctx.lineTo(6, 12);
      ctx.lineTo(-6, 12);
      ctx.lineTo(-10, 3);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#1b6f96';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#1b6f96';
      ctx.fillRect(-2, -6, 4, 14);
    }
    ctx.restore();
  }

  drawPowerDisc(ctx, colour) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = C.white;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(4, 22, 28, 0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, TAU);
    ctx.stroke();
  }
}
