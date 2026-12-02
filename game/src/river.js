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
    this.crests = [];
    this.glints = [];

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
    // Short breaking crests: the whitewater signature that reads at a glance.
    for (let i = 0; i < 34; i++) {
      this.crests.push({
        x: this.rng.range(RIVER_LEFT + 14, RIVER_RIGHT - 14),
        y: this.rng.range(-100, H),
        w: this.rng.range(26, 88),
        h: this.rng.range(4, 11),
        alpha: this.rng.range(0.25, 0.7),
        speed: this.rng.range(0.9, 1.5),
      });
    }
    // Sun glitter, the warm half of the palette, sprinkled over the cool water.
    for (let i = 0; i < 38; i++) {
      this.glints.push({
        x: this.rng.range(RIVER_LEFT + 20, RIVER_RIGHT - 20),
        y: this.rng.range(-40, H),
        r: this.rng.range(1, 2.8),
        phase: this.rng.range(0, Math.PI * 2),
        speed: this.rng.range(0.8, 1.4),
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
    for (const c of this.crests) {
      c.y += speed * c.speed * dt;
      if (c.y > H + 30) {
        c.y = -30;
        c.x = this.rng.range(RIVER_LEFT + 14, RIVER_RIGHT - 14);
        c.w = this.rng.range(26, 88);
        c.h = this.rng.range(4, 11);
        c.alpha = this.rng.range(0.25, 0.7);
      }
    }
    for (const g of this.glints) {
      g.y += speed * g.speed * 0.55 * dt;
      if (g.y > H + 10) {
        g.y = -10;
        g.x = this.rng.range(RIVER_LEFT + 20, RIVER_RIGHT - 20);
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

    // The river shape, clipped once so every light effect stays on the water.
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(this.edgeLeft(-20), -20);
    for (let y = -20; y <= H + 20; y += 22) ctx.lineTo(this.edgeLeft(y), y);
    ctx.lineTo(this.edgeRight(H + 20), H + 20);
    for (let y = H + 20; y >= -20; y -= 22) ctx.lineTo(this.edgeRight(y), y);
    ctx.closePath();
    ctx.clip();

    // Deep, cold glacial water with a brighter throat down the middle.
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, C.waterDeep);
    grad.addColorStop(0.3, C.waterMid);
    grad.addColorStop(0.58, '#12788a');
    grad.addColorStop(0.82, '#0c5d71');
    grad.addColorStop(1, C.waterEdge);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Warm low sun upstream: the gold half of the signature palette.
    const sun = ctx.createLinearGradient(0, -60, 0, 560);
    sun.addColorStop(0, 'rgba(255, 174, 84, 0.30)');
    sun.addColorStop(0.28, 'rgba(255, 174, 84, 0.12)');
    sun.addColorStop(0.72, 'rgba(255, 154, 70, 0.03)');
    sun.addColorStop(1, 'rgba(255, 154, 70, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, W, H);

    // One broad shaft of sunlight raking across the water from the left bank.
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(RIVER_LEFT - 40, -20);
    ctx.lineTo(RIVER_MID + 120, -20);
    ctx.lineTo(RIVER_MID + 430, H + 20);
    ctx.lineTo(RIVER_LEFT + 250, H + 20);
    ctx.closePath();
    const shaft = ctx.createLinearGradient(RIVER_LEFT, 0, RIVER_MID + 420, H);
    shaft.addColorStop(0, 'rgba(255, 208, 140, 0.13)');
    shaft.addColorStop(0.55, 'rgba(255, 190, 120, 0.05)');
    shaft.addColorStop(1, 'rgba(255, 190, 120, 0)');
    ctx.fillStyle = shaft;
    ctx.fill();
    ctx.restore();

    // Dark water piled against each bank gives the channel depth.
    for (const side of [-1, 1]) {
      const edge = side < 0 ? RIVER_LEFT : RIVER_RIGHT;
      const g = ctx.createLinearGradient(edge, 0, edge - side * 110, 0);
      g.addColorStop(0, 'rgba(1, 16, 24, 0.82)');
      g.addColorStop(0.5, 'rgba(1, 20, 28, 0.3)');
      g.addColorStop(1, 'rgba(1, 20, 28, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(Math.min(edge, edge - side * 110), 0, 110, H);
    }

    // A dark head of the rapid behind the HUD, so the numbers always read.
    const shade = ctx.createLinearGradient(0, 0, 0, 170);
    shade.addColorStop(0, 'rgba(2, 14, 21, 0.62)');
    shade.addColorStop(0.6, 'rgba(2, 14, 21, 0.18)');
    shade.addColorStop(1, 'rgba(2, 14, 21, 0)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, W, 170);

    // The fast centre lane: brighter water, a warm core, chevrons racing down it.
    const laneW = CENTER_HALF * 1.15;
    const lane = ctx.createLinearGradient(RIVER_MID - laneW, 0, RIVER_MID + laneW, 0);
    lane.addColorStop(0, 'rgba(38, 150, 160, 0)');
    lane.addColorStop(0.42, 'rgba(77, 205, 208, 0.26)');
    lane.addColorStop(0.5, 'rgba(226, 190, 120, 0.16)');
    lane.addColorStop(0.58, 'rgba(77, 205, 208, 0.26)');
    lane.addColorStop(1, 'rgba(38, 150, 160, 0)');
    ctx.fillStyle = lane;
    ctx.fillRect(RIVER_MID - laneW, 0, laneW * 2, H);

    // Caustics: two slow sine ribbons of light crawling with the current.
    ctx.lineCap = 'round';
    for (const [spacing, drift, alpha, warm] of [[58, 0.55, 0.1, false], [92, 0.9, 0.07, true]]) {
      ctx.strokeStyle = warm ? `rgba(255, 205, 130, ${alpha})` : `rgba(170, 246, 248, ${alpha})`;
      ctx.lineWidth = warm ? 2 : 3;
      const off = (this.scroll * drift) % spacing;
      for (let y = -spacing + off; y < H + spacing; y += spacing) {
        ctx.beginPath();
        for (let x = RIVER_LEFT + 16, i = 0; x <= RIVER_RIGHT - 16; x += 26, i++) {
          const yy = y + Math.sin(x * 0.016 + y * 0.05 + this.time * 1.1) * 6 + Math.sin(x * 0.007 - this.time * 0.6) * 4;
          if (i === 0) ctx.moveTo(x, yy);
          else ctx.lineTo(x, yy);
        }
        ctx.stroke();
      }
    }

    ctx.save();
    ctx.globalAlpha = 0.4;
    ctx.lineCap = 'round';
    ctx.lineWidth = 3;
    const step = 90;
    const off = (this.scroll * 1.45) % step;
    for (let y = -step + off; y < H + step; y += step) {
      const wobble = Math.sin(y * 0.02 + rapidIndex) * 14;
      ctx.strokeStyle = 'rgba(255, 216, 150, 0.5)';
      ctx.beginPath();
      ctx.moveTo(RIVER_MID - 70 + wobble, y + 4);
      ctx.lineTo(RIVER_MID + wobble, y + 20);
      ctx.lineTo(RIVER_MID + 70 + wobble, y + 4);
      ctx.stroke();
      ctx.strokeStyle = C.foam;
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

    // Breaking crests: a dark trough under a white lip, with a hot gold rim
    // where the low sun catches the foam. This is the river's signature texture.
    ctx.lineCap = 'round';
    for (const c of this.crests) {
      const lift = Math.sin(this.time * 2.2 + c.x * 0.021) * 2;
      const y = c.y + lift;
      ctx.strokeStyle = 'rgba(2, 24, 32, 0.34)';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(c.x - c.w / 2, y + 3);
      ctx.quadraticCurveTo(c.x, y - c.h + 3, c.x + c.w / 2, y + 3);
      ctx.stroke();
      ctx.strokeStyle = `rgba(245, 255, 255, ${c.alpha})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(c.x - c.w / 2, y);
      ctx.quadraticCurveTo(c.x, y - c.h, c.x + c.w / 2, y);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255, 198, 112, ${c.alpha * 0.55})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(c.x - c.w * 0.34, y + 2.4);
      ctx.quadraticCurveTo(c.x, y - c.h * 0.55 + 2.4, c.x + c.w * 0.34, y + 2.4);
      ctx.stroke();
    }

    // Sun glitter: warm four-point sparks that wink with the current.
    for (const g of this.glints) {
      const tw = 0.35 + Math.max(0, Math.sin(this.time * 3.1 + g.phase)) * 0.65;
      ctx.fillStyle = `rgba(255, 214, 150, ${tw * 0.7})`;
      ctx.fillRect(g.x - g.r * 2.6, g.y - 0.8, g.r * 5.2, 1.6);
      ctx.fillRect(g.x - 0.8, g.y - g.r * 2.2, 1.6, g.r * 4.4);
      ctx.fillStyle = `rgba(255, 248, 225, ${tw * 0.8})`;
      ctx.beginPath();
      ctx.arc(g.x, g.y, g.r * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Foam where the water meets the rocks on each side: a gold-lit lip and a
    // white churn with spray spikes, so the channel edge is never a flat line.
    for (const side of [-1, 1]) {
      const edge = side < 0 ? RIVER_LEFT : RIVER_RIGHT;
      const line = (offset, wobble) => {
        ctx.beginPath();
        for (let y = -10; y <= H + 10; y += 18) {
          const wob = Math.sin(y * 0.05 + this.time * 3 + side) * 4 + Math.sin(y * 0.017 + side) * 3;
          const x = edge + side * offset + wob * wobble;
          if (y === -10) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      };
      ctx.strokeStyle = 'rgba(255, 190, 105, 0.35)';
      ctx.lineWidth = 9;
      line(-10, 1.4);
      ctx.strokeStyle = C.foamSoft;
      ctx.lineWidth = 4;
      line(-6, 1);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 1.6;
      line(-3, 0.6);
      // Spray spikes kicked off the rocks.
      ctx.fillStyle = 'rgba(240, 255, 255, 0.55)';
      for (let i = 0; i < 10; i++) {
        const sy = ((i * 83 + this.scroll * 0.5) % (H + 40)) - 20;
        const sx = edge + side * -(8 + ((i * 37) % 12));
        ctx.beginPath();
        ctx.arc(sx, sy, 1.4 + (i % 3) * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Long ripple lines tie the surface together and carry the eye downstream.
    for (const [gap, alpha, width] of [[60, 0.06, 1.5], [34, 0.035, 1]]) {
      ctx.strokeStyle = `rgba(220, 252, 255, ${alpha})`;
      ctx.lineWidth = width;
      for (let y = (this.scroll * 0.6) % gap; y < H; y += gap) {
        ctx.beginPath();
        ctx.moveTo(RIVER_LEFT + 20, y);
        ctx.lineTo(RIVER_RIGHT - 20, y + 2);
        ctx.stroke();
      }
    }
    ctx.restore();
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

      const edgePath = (offset) => {
        ctx.beginPath();
        for (let y = 0; y <= H + 20; y += 18) {
          const x = (side < 0 ? this.edgeLeft(y) : this.edgeRight(y)) + side * offset;
          if (y === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      };

      // The low sun catches the river-facing lip of the cliff in warm gold.
      ctx.strokeStyle = 'rgba(255, 190, 110, 0.42)';
      ctx.lineWidth = 4;
      edgePath(-2);

      // Deep moss, then a lit moss edge: two greens instead of a flat band.
      ctx.strokeStyle = C.moss;
      ctx.lineWidth = 11;
      edgePath(-6);
      ctx.strokeStyle = C.mossLight;
      ctx.lineWidth = 2.5;
      edgePath(-1);

      // Broken strata and grass tufts break up the rock face.
      ctx.strokeStyle = 'rgba(12, 18, 14, 0.4)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 7; i++) {
        const y = ((i * 131 + this.scroll * 0.12) % (H + 60)) - 30;
        const x = side < 0 ? 8 + (i % 3) * 34 : W - 8 - (i % 3) * 34;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + side * (22 + (i % 2) * 18), y + 10);
        ctx.stroke();
      }
      ctx.strokeStyle = C.mossLight;
      ctx.lineWidth = 2;
      for (let i = 0; i < 12; i++) {
        const y = ((i * 97 + this.scroll * 0.18) % (H + 40)) - 20;
        const x = side < 0 ? 18 + (i % 4) * 26 : W - 18 - (i % 4) * 26;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + side * 4, y - 7);
        ctx.moveTo(x + side * 2, y);
        ctx.lineTo(x + side * 8, y - 5);
        ctx.stroke();
      }
    }

    // Bank boulders, warm-lit on the river side and mossy on top.
    for (const r of this.cliffRocks) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath();
      ctx.arc(r.x + 3, r.y + 3, r.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = C.cliffDark;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = C.cliffLight;
      ctx.beginPath();
      ctx.arc(r.x - r.r * 0.2, r.y - r.r * 0.25, r.r * 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 186, 100, 0.28)';
      ctx.beginPath();
      ctx.arc(r.x + r.r * 0.35, r.y - r.r * 0.3, r.r * 0.42, 0, Math.PI * 2);
      ctx.fill();
      if (r.r > 9) {
        ctx.fillStyle = C.moss;
        ctx.beginPath();
        ctx.ellipse(r.x - r.r * 0.15, r.y - r.r * 0.55, r.r * 0.5, r.r * 0.22, -0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Trees: shadow, trunk, three canopies, warm rim from the sun side.
    for (const t of this.trees) {
      const s = t.s;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
      ctx.beginPath();
      ctx.ellipse(t.x + 7 * s, t.y + 9 * s, 24 * s, 15 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = C.treeDark;
      ctx.fillRect(t.x - 3 * s, t.y - 2 * s, 6 * s, 22 * s);
      ctx.fillStyle = t.hue > 0.5 ? C.tree : C.treeDark;
      ctx.beginPath();
      ctx.arc(t.x - 10 * s, t.y - 10 * s, 16 * s, 0, Math.PI * 2);
      ctx.arc(t.x + 10 * s, t.y - 13 * s, 18 * s, 0, Math.PI * 2);
      ctx.arc(t.x, t.y - 25 * s, 14 * s, 0, Math.PI * 2);
      ctx.arc(t.x - 2 * s, t.y - 4 * s, 15 * s, 0, Math.PI * 2);
      ctx.fill();
      // Sunlit top-left leaves on every canopy.
      ctx.fillStyle = t.hue > 0.5 ? C.treeLight : C.moss;
      ctx.beginPath();
      ctx.arc(t.x - 8 * s, t.y - 20 * s, 8 * s, 0, Math.PI * 2);
      ctx.arc(t.x + 6 * s, t.y - 24 * s, 7 * s, 0, Math.PI * 2);
      ctx.arc(t.x - 13 * s, t.y - 13 * s, 5 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 214, 140, 0.22)';
      ctx.beginPath();
      ctx.arc(t.x - 13 * s, t.y - 25 * s, 4 * s, 0, Math.PI * 2);
      ctx.fill();
    }

    // Waterline highlight over the stones, with a gold sparkle on the lip.
    for (let y = -20; y < H + 20; y += 26) {
      ctx.strokeStyle = 'rgba(255, 206, 140, 0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(this.edgeLeft(y) - 7, y);
      ctx.lineTo(this.edgeLeft(y) + 5, y + 8);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(this.edgeRight(y) + 7, y);
      ctx.lineTo(this.edgeRight(y) - 5, y + 8);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(240, 255, 255, 0.5)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(this.edgeLeft(y) - 10, y);
      ctx.lineTo(this.edgeLeft(y) + 2, y + 6);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(this.edgeRight(y) + 10, y);
      ctx.lineTo(this.edgeRight(y) - 2, y + 6);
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
