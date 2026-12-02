// The river: water, banks, cliffs, foam and the current that carries the raft.
// Geometry and decoration live here; gameplay speed comes from the rapid passed in.
import { W, H, RIVER_LEFT, RIVER_RIGHT, RIVER_MID, CENTER_HALF, C } from './config.js';

// Small seeded PRNG so a screenshot run always lands on the same river.
export class Rng {
  constructor(seed = 1) {
    this.s = (seed >>> 0) || 1;
  }
  next() {
    // xorshift32
    let x = this.s;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.s = x >>> 0;
    return this.s / 4294967296;
  }
  range(a, b) {
    return a + (b - a) * this.next();
  }
  pick(list) {
    return list[(this.next() * list.length) | 0];
  }
}

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export class River {
  constructor(seed = 1) {
    this.rng = new Rng(seed);
    this.scroll = 0;
    this.time = 0;
    this.streaks = [];
    this.bubbles = [];
    this.trees = [];
    this.cliffRocks = [];
    this.spray = [];

    // Long white foam lines drawn on the water, scrolling downward.
    for (let i = 0; i < 46; i++) {
      this.streaks.push({
        x: this.rng.range(RIVER_LEFT + 18, RIVER_RIGHT - 18),
        y: this.rng.range(-200, H),
        len: this.rng.range(26, 110),
        speed: this.rng.range(0.55, 1.25),
        alpha: this.rng.range(0.12, 0.4),
        width: this.rng.range(1.2, 3.6),
      });
    }
    // Tiny bubbles sparkling in the current.
    for (let i = 0; i < 70; i++) {
      this.bubbles.push({
        x: this.rng.range(RIVER_LEFT + 10, RIVER_RIGHT - 10),
        y: this.rng.range(0, H),
        r: this.rng.range(0.8, 2.6),
        speed: this.rng.range(0.8, 1.6),
        alpha: this.rng.range(0.2, 0.7),
      });
    }
    // Forested banks: trees with a trunk and two canopy blobs.
    for (let side = 0; side < 2; side++) {
      for (let i = 0; i < 26; i++) {
        const x = side === 0 ? this.rng.range(8, RIVER_LEFT - 14) : this.rng.range(RIVER_RIGHT + 14, W - 8);
        this.trees.push({
          x,
          y: this.rng.range(-120, H + 120),
          s: this.rng.range(0.7, 1.5),
          hue: this.rng.range(0, 1),
        });
      }
    }
    // Loose boulders along the cliff foot.
    for (let i = 0; i < 40; i++) {
      const side = i % 2;
      this.cliffRocks.push({
        x: side === 0 ? this.rng.range(18, RIVER_LEFT - 8) : this.rng.range(RIVER_RIGHT + 8, W - 18),
        y: this.rng.range(-100, H + 100),
        r: this.rng.range(5, 15),
      });
    }
    this.refreshBankShapes();
  }

  // Slightly wavy water lines make the river feel hand-cut rather than a pipe.
  edgeLeft(y) {
    return RIVER_LEFT + Math.sin(y * 0.0055) * 11 + Math.sin(y * 0.013 + 1.7) * 5;
  }
  edgeRight(y) {
    return RIVER_RIGHT + Math.sin(y * 0.0048 + 2.2) * 12 + Math.sin(y * 0.011 + 0.4) * 5;
  }
  leftAt(y) {
    return RIVER_LEFT + 22;
  }
  rightAt(y) {
    return RIVER_RIGHT - 22;
  }
  centerAt(x) {
    return x > RIVER_MID - CENTER_HALF && x < RIVER_MID + CENTER_HALF;
  }

  // The current at x: the rapid's base speed, faster down the middle lane.
  flowAt(x, rapidSpeed, distance = 0) {
    const lane = clamp(1 - Math.abs(x - RIVER_MID) / (CENTER_HALF * 1.35), 0, 1);
    const surge = 1 + Math.sin(distance * 0.0021 + this.time * 0.7) * 0.035;
    return (rapidSpeed + lane * rapidSpeed * TUNE_CENTER) * surge;
  }

  update(dt, speed) {
    this.time += dt;
    this.scroll += speed * dt;
    for (const s of this.streaks) {
      s.y += speed * s.speed * dt;
      if (s.y > H + 140) {
        s.y = -140;
        s.x = this.rng.range(RIVER_LEFT + 18, RIVER_RIGHT - 18);
        s.len = this.rng.range(26, 110);
        s.speed = this.rng.range(0.55, 1.25);
      }
    }
    for (const b of this.bubbles) {
      b.y += speed * 0.5 * b.speed * dt;
      b.x += Math.sin(b.y * 0.02 + b.r * 9) * 12 * dt;
      if (b.y > H + 8) {
        b.y = -8;
        b.x = this.rng.range(RIVER_LEFT + 10, RIVER_RIGHT - 10);
      }
    }
    for (const t of this.trees) {
      t.y += speed * 0.14 * dt;
      if (t.y > H + 150) {
        t.y = -150;
        t.x = t.x < RIVER_LEFT ? this.rng.range(8, RIVER_LEFT - 14) : this.rng.range(RIVER_RIGHT + 14, W - 8);
      }
    }
    for (const r of this.cliffRocks) {
      r.y += speed * 0.32 * dt;
      if (r.y > H + 30) {
        r.y = -30;
        r.x = r.x < RIVER_LEFT ? this.rng.range(18, RIVER_LEFT - 8) : this.rng.range(RIVER_RIGHT + 8, W - 18);
      }
    }
    for (let i = this.spray.length - 1; i >= 0; i--) {
      const p = this.spray[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 380 * dt;
      if (p.life <= 0) this.spray.splice(i, 1);
    }
  }

  splash(x, y, power = 1) {
    const n = 5 + ((power * 5) | 0);
    for (let i = 0; i < n; i++) {
      this.spray.push({
        x: x + this.rng.range(-12, 12),
        y: y + this.rng.range(-4, 6),
        vx: this.rng.range(-150, 150) * power,
        vy: this.rng.range(-230, -60) * power,
        life: this.rng.range(0.25, 0.6),
        max: 0.6,
        r: this.rng.range(1.2, 3.6),
      });
    }
  }

  refreshBankShapes() {
    this.bankStones = [];
    for (let y = -80; y < H + 80; y += 26) {
      this.bankStones.push({
        y,
        w: 10 + ((Math.sin(y * 0.07) + 1) * 9),
        left: this.edgeLeft(y),
        right: this.edgeRight(y),
      });
    }
  }

  // Water first: everything above the surface, then the banks on top of the edges.
  drawWater(ctx, rapidIndex, distance) {
    ctx.fillStyle = C.night;
    ctx.fillRect(0, 0, W, H);

    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, C.waterDeep);
    grad.addColorStop(0.45, C.waterMid);
    grad.addColorStop(1, C.waterDeep);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(this.edgeLeft(-20), -20);
    for (let y = -20; y <= H + 20; y += 22) ctx.lineTo(this.edgeLeft(y), y);
    ctx.lineTo(this.edgeRight(H + 20), H + 20);
    for (let y = H + 20; y >= -20; y -= 22) ctx.lineTo(this.edgeRight(y), y);
    ctx.closePath();
    ctx.fill();

    // Deep shadow along each bank.
    for (const side of [-1, 1]) {
      const g = ctx.createLinearGradient(side < 0 ? RIVER_LEFT : RIVER_RIGHT, 0, side < 0 ? RIVER_LEFT + 70 : RIVER_RIGHT - 70, 0);
      g.addColorStop(0, 'rgba(2, 30, 38, 0.8)');
      g.addColorStop(1, 'rgba(2, 30, 38, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(side < 0 ? RIVER_LEFT - 20 : RIVER_MID, 0, side < 0 ? CENTER_HALF + 120 : RIVER_RIGHT - RIVER_MID + 20, H);
    }

    // The fast centre lane: brighter water and chevrons racing downstream.
    const lane = ctx.createLinearGradient(RIVER_MID - CENTER_HALF, 0, RIVER_MID + CENTER_HALF, 0);
    lane.addColorStop(0, 'rgba(38, 150, 160, 0)');
    lane.addColorStop(0.5, 'rgba(70, 190, 196, 0.3)');
    lane.addColorStop(1, 'rgba(38, 150, 160, 0)');
    ctx.fillStyle = lane;
    ctx.fillRect(RIVER_MID - CENTER_HALF, 0, CENTER_HALF * 2, H);

    ctx.save();
    ctx.globalAlpha = 0.32;
    ctx.strokeStyle = C.foam;
    ctx.lineWidth = 3;
    const step = 90;
    const off = (this.scroll * 1.45) % step;
    for (let y = -step + off; y < H + step; y += step) {
      const wobble = Math.sin(y * 0.02 + rapidIndex) * 14;
      ctx.beginPath();
      ctx.moveTo(RIVER_MID - 70 + wobble, y);
      ctx.lineTo(RIVER_MID + wobble, y + 16);
      ctx.lineTo(RIVER_MID + 70 + wobble, y);
      ctx.stroke();
    }
    ctx.restore();

    // Foam streaks.
    ctx.lineCap = 'round';
    for (const s of this.streaks) {
      ctx.strokeStyle = `rgba(238, 253, 255, ${s.alpha})`;
      ctx.lineWidth = s.width;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.quadraticCurveTo(s.x + 6, s.y + s.len * 0.5, s.x - 3, s.y + s.len);
      ctx.stroke();
    }

    // Bubbles.
    ctx.fillStyle = C.foam;
    for (const b of this.bubbles) {
      ctx.globalAlpha = b.alpha;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Foam where the water meets the rocks on each side.
    ctx.strokeStyle = C.foamSoft;
    ctx.lineWidth = 4;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      const edge = side < 0 ? RIVER_LEFT : RIVER_RIGHT;
      for (let y = 0; y <= H; y += 24) {
        const wob = Math.sin(y * 0.05 + this.time * 3 + side) * 4;
        const x = edge + side * -6 + wob;
        if (y === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Distance timed ripple lines for the current.
    ctx.strokeStyle = 'rgba(210, 250, 255, 0.08)';
    ctx.lineWidth = 1.5;
    for (let y = (this.scroll * 0.6) % 60; y < H; y += 60) {
      ctx.beginPath();
      ctx.moveTo(RIVER_LEFT + 20, y);
      ctx.lineTo(RIVER_RIGHT - 20, y);
      ctx.stroke();
    }
  }

  drawBanks(ctx) {
    // Cliff faces fill everything outside the water.
    for (const side of [-1, 1]) {
      const near = side < 0 ? RIVER_LEFT + 16 : RIVER_RIGHT - 16;
      const far = side < 0 ? 0 : W;
      const g = ctx.createLinearGradient(near, 0, far, 0);
      g.addColorStop(0, C.cliffLight);
      g.addColorStop(0.4, C.cliff);
      g.addColorStop(1, C.cliffDark);
      ctx.fillStyle = g;
      ctx.beginPath();
      if (side < 0) {
        ctx.moveTo(0, 0);
        for (let y = 0; y <= H + 30; y += 22) ctx.lineTo(this.edgeLeft(y) - 14, y);
        ctx.lineTo(0, H);
      } else {
        ctx.moveTo(W, 0);
        for (let y = 0; y <= H + 30; y += 22) ctx.lineTo(this.edgeRight(y) + 14, y);
        ctx.lineTo(W, H);
      }
      ctx.closePath();
      ctx.fill();

      // Vertical strata on the cliff.
      ctx.strokeStyle = 'rgba(10, 14, 12, 0.35)';
      ctx.lineWidth = 2;
      for (let i = 1; i < 5; i++) {
        const x = side < 0 ? (RIVER_LEFT - 10) * (i / 5) : W - (W - RIVER_RIGHT - 10) * (i / 5);
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + Math.sin(i * 2.3) * 18, H);
        ctx.stroke();
      }

      // Moss along the cliff top edge.
      ctx.strokeStyle = C.moss;
      ctx.lineWidth = 9;
      ctx.beginPath();
      for (let y = 0; y <= H + 20; y += 18) {
        const x = (side < 0 ? this.edgeLeft(y) : this.edgeRight(y)) + side * -2;
        if (y === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Bank boulders.
    for (const r of this.cliffRocks) {
      ctx.fillStyle = C.cliffDark;
      ctx.beginPath();
      ctx.arc(r.x + 2, r.y + 2, r.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = C.cliffLight;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Trees: shadow, trunk, two canopies.
    for (const t of this.trees) {
      const s = t.s;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.beginPath();
      ctx.ellipse(t.x + 7 * s, t.y + 9 * s, 22 * s, 14 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = C.treeDark;
      ctx.fillRect(t.x - 3 * s, t.y - 2 * s, 6 * s, 20 * s);
      ctx.fillStyle = t.hue > 0.5 ? C.tree : C.treeDark;
      ctx.beginPath();
      ctx.arc(t.x - 9 * s, t.y - 10 * s, 16 * s, 0, Math.PI * 2);
      ctx.arc(t.x + 9 * s, t.y - 13 * s, 18 * s, 0, Math.PI * 2);
      ctx.arc(t.x, t.y - 24 * s, 14 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = C.mossLight;
      ctx.beginPath();
      ctx.arc(t.x - 5 * s, t.y - 22 * s, 7 * s, 0, Math.PI * 2);
      ctx.fill();
    }

    // Waterline highlight over the stones.
    ctx.strokeStyle = 'rgba(236, 253, 255, 0.4)';
    ctx.lineWidth = 2;
    for (let y = -20; y < H + 20; y += 26) {
      ctx.beginPath();
      ctx.moveTo(this.edgeLeft(y) - 10, y);
      ctx.lineTo(this.edgeLeft(y) + 4, y + 8);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(this.edgeRight(y) + 10, y);
      ctx.lineTo(this.edgeRight(y) - 4, y + 8);
      ctx.stroke();
    }
  }

  drawSpray(ctx) {
    for (const p of this.spray) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = C.foam;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

const TUNE_CENTER = 0.24;
