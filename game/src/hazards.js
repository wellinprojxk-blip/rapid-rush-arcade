// Everything in the water that can hurt, slow or launch the raft.
// Spawning, motion, drawing, collisions and near misses all live here.
import { C, RIVER_LEFT, RIVER_RIGHT, RAFT_Y, TUNING } from './config.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export class HazardField {
  constructor(rng) {
    this.rng = rng;
    this.rocks = [];
    this.logs = [];
    this.whirls = [];
    this.falls = [];
    this.spawnTimer = 0.7;
    this.idSeed = 1;
  }

  reset() {
    this.rocks.length = 0;
    this.logs.length = 0;
    this.whirls.length = 0;
    this.falls.length = 0;
    this.spawnTimer = 0.8;
  }

  spawn(rapid, difficulty, flow, at = null) {
    const weights = rapid.spawn;
    let total = 0;
    for (const k in weights) total += weights[k];
    let pick = this.rng.next() * total;
    let kind = 'rock';
    for (const k in weights) {
      pick -= weights[k];
      if (pick <= 0) {
        kind = k;
        break;
      }
    }
    const margin = 54;
    let x = at ? at.x : this.rng.range(RIVER_LEFT + margin, RIVER_RIGHT - margin);
    if (at) kind = at.kind;
    // Fairness: never let a new hazard and a fresh one beside it close the
    // river like a wall. Try a handful of lanes, then skip the spawn.
    if (!at && (kind === 'rock' || kind === 'log')) {
      for (let tries = 0; tries < 7; tries++) {
        const crowded = [...this.rocks, ...this.logs].some(
          (o) => o.y < 170 && Math.abs(o.x - x) < 205,
        );
        if (!crowded) break;
        x = this.rng.range(RIVER_LEFT + margin, RIVER_RIGHT - margin);
        if (tries === 6) return;
      }
    }
    const id = this.idSeed++;
    const y0 = at ? at.y : -70;
    if (kind === 'rock') {
      const r = this.rng.range(21, 40) * (0.92 + Math.min(0.5, difficulty * 0.22));
      const shape = [];
      const n = 7 + ((this.rng.next() * 3) | 0);
      for (let i = 0; i < n; i++) {
        shape.push({
          a: (i / n) * TAU,
          r: r * this.rng.range(0.74, 1.08),
        });
      }
      this.rocks.push({ id, kind: 'rock', x, y: y0, r, shape, drift: this.rng.range(-10, 10), rot: this.rng.range(0, TAU), spin: this.rng.range(-0.5, 0.5) });
      // Boulder twins: two rocks shove through together. More variety to read,
      // still two ordinary collision circles with a lane between them.
      if (!at && difficulty > 1.1 && this.rng.next() < 0.18) {
        const sr = r * this.rng.range(0.48, 0.64);
        const side = this.rng.next() < 0.5 ? -1 : 1;
        const sx = clamp(x + side * (r + sr + this.rng.range(20, 52)), RIVER_LEFT + sr, RIVER_RIGHT - sr);
        const sshape = [];
        const sn = 7;
        for (let i = 0; i < sn; i++) {
          sshape.push({ a: (i / sn) * TAU, r: sr * this.rng.range(0.76, 1.06) });
        }
        this.rocks.push({
          id: this.idSeed++,
          kind: 'rock',
          x: sx,
          y: y0 - this.rng.range(10, 34),
          r: sr,
          shape: sshape,
          drift: -side * this.rng.range(4, 12),
          rot: this.rng.range(0, TAU),
          spin: this.rng.range(-0.5, 0.5),
        });
      }
    } else if (kind === 'log') {
      this.logs.push({
        id,
        kind: 'log',
        x,
        y: y0,
        w: this.rng.range(88, 132),
        h: this.rng.range(24, 32),
        rot: this.rng.range(-0.5, 0.5),
        spin: this.rng.range(-0.55, 0.55),
        drift: this.rng.range(-34, 34),
      });
    } else if (kind === 'whirl') {
      this.whirls.push({
        id,
        kind: 'whirl',
        x: clamp(x, RIVER_LEFT + 150, RIVER_RIGHT - 150),
        y: at ? y0 : -80,
        r: this.rng.range(58, 78),
        phase: this.rng.range(0, TAU),
        spin: 2.4 + this.rng.range(0, 1.4),
      });
    } else if (kind === 'fall') {
      const width = this.rng.range(212, 330);
      let cx = clamp(x, RIVER_LEFT + width / 2 + 16, RIVER_RIGHT - width / 2 - 16);
      this.falls.push({ id, kind: 'fall', x: cx, y: at ? y0 : -90, w: width, h: 46, life: 0 });
    }
  }

  update(dt, river, flow, raft, rapidSpeed) {
    const events = [];

    // Rocks roll downstream a little slower than open water (the bed holds them).
    for (let i = this.rocks.length - 1; i >= 0; i--) {
      const r = this.rocks[i];
      r.y += flow * 0.83 * dt;
      r.x += r.drift * dt;
      r.rot += r.spin * dt;
      if (r.x < RIVER_LEFT + r.r) {
        r.x = RIVER_LEFT + r.r;
        r.drift = Math.abs(r.drift);
      } else if (r.x > RIVER_RIGHT - r.r) {
        r.x = RIVER_RIGHT - r.r;
        r.drift = -Math.abs(r.drift);
      }
      if (r.y > 760) this.rocks.splice(i, 1);
    }

    for (let i = this.logs.length - 1; i >= 0; i--) {
      const l = this.logs[i];
      l.y += flow * 1.06 * dt;
      l.x += l.drift * dt;
      l.rot += l.spin * dt;
      if (l.x < RIVER_LEFT + 60) {
        l.x = RIVER_LEFT + 60;
        l.drift = Math.abs(l.drift);
      } else if (l.x > RIVER_RIGHT - 60) {
        l.x = RIVER_RIGHT - 60;
        l.drift = -Math.abs(l.drift);
      }
      if (l.y > 760) this.logs.splice(i, 1);
    }

    // Whirlpools hang back and pull the raft toward their eye.
    for (let i = this.whirls.length - 1; i >= 0; i--) {
      const w = this.whirls[i];
      w.y += flow * 0.38 * dt;
      w.phase += w.spin * dt;
      if (w.y > 780) {
        this.whirls.splice(i, 1);
        continue;
      }
      const dx = w.x - raft.x;
      const dy = w.y - raft.y;
      const d = Math.hypot(dx, dy);
      const pullR = w.r * 2.5;
      if (d < pullR && d > 1) {
        const falloff = 1 - d / pullR;
        raft.vx += (dx / d) * 620 * falloff * dt;
      }
    }

    // Small waterfalls: the raft launches when it crosses the lip.
    for (let i = this.falls.length - 1; i >= 0; i--) {
      const f = this.falls[i];
      const before = f.y;
      f.y += flow * 1.3 * dt;
      f.life += dt;
      if (f.y > 780) {
        this.falls.splice(i, 1);
        continue;
      }
      const band = f.h * 0.5;
      if (
        before + band < raft.y &&
        f.y + band >= raft.y - raft.jump * 0.35 &&
        Math.abs(raft.x - f.x) < f.w / 2
      ) {
        raft.launch();
        river.splash(raft.x, raft.y + 6, 1.5);
        events.push({ type: 'air', hazard: f });
      }
    }

    // Collision and near misses, per hazard.
    const box = raft.box();
    for (const r of this.rocks) {
      if (r.y < raft.y - 90 || r.y > raft.y + 90) continue;
      const dx = r.x - box.x;
      const dy = r.y - box.y;
      const close = Math.hypot(dx, dy) - r.r;
      if (Math.abs(dx) < r.r + box.hw && Math.abs(dy) < r.r + box.hh) {
        box.hit = r;
      }
    }
    if (box.hit === undefined) {
      for (const l of this.logs) {
        if (Math.abs(l.y - raft.y) > 90) continue;
        const c = Math.cos(-l.rot);
        const s = Math.sin(-l.rot);
        const dx = box.x - l.x;
        const dy = box.y - l.y;
        const lx = dx * c - dy * s;
        const ly = dx * s + dy * c;
        if (Math.abs(lx) < l.w / 2 + box.hw * 0.9 && Math.abs(ly) < l.h / 2 + box.hh * 0.9) {
          box.hit = l;
        }
      }
    }
    if (box.hit) events.push({ type: 'hit', hazard: box.hit });

    // Near misses are counted once, when the rock is level with the raft.
    for (const r of this.rocks) {
      if (r.nearDone) continue;
      if (r.y > raft.y - 34 && r.y < raft.y + 34) {
        const dx = Math.abs(r.x - box.x);
        const gap = dx - r.r - box.hw;
        if (gap > 0 && gap < 62) {
          r.nearDone = true;
          events.push({ type: 'near', hazard: r });
        } else if (dx < r.r + box.hw) {
          r.nearDone = true;
        }
      }
    }
    for (const l of this.logs) {
      if (l.nearDone) continue;
      if (l.y > raft.y - 40 && l.y < raft.y + 40) {
        const dx = Math.abs(l.x - box.x);
        const gap = dx - l.w / 2 - box.hw;
        if (gap > 0 && gap < 70) {
          l.nearDone = true;
          events.push({ type: 'near', hazard: l });
        } else if (dx < l.w / 2 + box.hw) {
          l.nearDone = true;
        }
      }
    }

    return events;
  }

  // ---------------------------------------------------------------- drawing

  drawRock(ctx, r) {
    ctx.save();
    ctx.translate(r.x, r.y);
    // Shadow in the water, then a cold up-current halo.
    ctx.fillStyle = 'rgba(2, 24, 30, 0.45)';
    ctx.beginPath();
    ctx.ellipse(5, 8, r.r * 1.05, r.r * 0.74, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(210, 252, 255, 0.2)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 3, r.r * 1.28, r.r * 0.9, 0, 0, TAU);
    ctx.stroke();

    ctx.rotate(r.rot);
    ctx.beginPath();
    for (let i = 0; i < r.shape.length; i++) {
      const p = r.shape[i];
      const x = Math.cos(p.a) * p.r;
      const y = Math.sin(p.a) * p.r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = C.rock;
    ctx.fill();
    ctx.strokeStyle = C.rockDark;
    ctx.lineWidth = 4;
    ctx.stroke();

    // Lit top-left face.
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const p = r.shape[i];
      const x = Math.cos(p.a) * p.r * 0.55;
      const y = Math.sin(p.a) * p.r * 0.55;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = C.rockLight;
    ctx.fill();
    // Sunlit top edge: the same warm/cool split as the river.
    ctx.strokeStyle = 'rgba(255, 214, 150, 0.5)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const p = r.shape[i];
      const x = Math.cos(p.a) * p.r * 0.94;
      const y = Math.sin(p.a) * p.r * 0.94;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Wet moss on the shoulders of the boulder.
    ctx.fillStyle = C.rockMoss;
    for (let i = 0; i < 3; i++) {
      const a = -0.9 + i * 0.62 + ((r.id * 17) % 10) * 0.03;
      const rad = r.r * (0.52 + (i % 2) * 0.13);
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * rad, Math.sin(a) * rad, r.r * 0.22, r.r * 0.12, a, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    // Foam collar and spray where the rock breaks the current.
    ctx.strokeStyle = 'rgba(240, 253, 255, 0.6)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y + r.r * 0.78, r.r * 0.92, r.r * 0.32, 0, 0.1, Math.PI - 0.1);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 200, 120, 0.3)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y + r.r * 0.86, r.r * 0.7, r.r * 0.22, 0, 0.15, Math.PI - 0.15);
    ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const t = ((r.id * 37 + i * 11) % 10) / 10;
      ctx.fillStyle = `rgba(240, 255, 255, ${0.35 + t * 0.3})`;
      ctx.beginPath();
      ctx.arc(r.x - r.r * 0.5 + t * r.r, r.y - r.r * 0.9 - t * 8, 1.4 + t * 1.6, 0, TAU);
      ctx.fill();
    }
  }

  drawLog(ctx, l) {
    ctx.save();
    ctx.translate(l.x, l.y);
    ctx.rotate(l.rot);
    ctx.fillStyle = 'rgba(2, 24, 30, 0.35)';
    ctx.beginPath();
    ctx.roundRect(-l.w / 2 + 6, -l.h / 2 + 7, l.w, l.h, l.h / 2);
    ctx.fill();
    ctx.fillStyle = C.log;
    ctx.beginPath();
    ctx.roundRect(-l.w / 2, -l.h / 2, l.w, l.h, l.h / 2);
    ctx.fill();
    ctx.strokeStyle = C.rockDark;
    ctx.lineWidth = 3;
    ctx.stroke();
    // Wet top light and grain.
    ctx.strokeStyle = 'rgba(255, 214, 150, 0.4)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-l.w / 2 + 10, -l.h / 2 + 4);
    ctx.lineTo(l.w / 2 - 12, -l.h / 2 + 3);
    ctx.stroke();
    ctx.strokeStyle = C.logLight;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-l.w / 2 + 4, -3);
    ctx.lineTo(l.w / 2 - 4, -5);
    ctx.stroke();
    ctx.fillStyle = C.logLight;
    ctx.beginPath();
    ctx.ellipse(0, 2, l.w * 0.34, 3, 0.2, 0, TAU);
    ctx.fill();
    // Moss along the upstream face.
    ctx.fillStyle = 'rgba(76, 107, 61, 0.9)';
    ctx.beginPath();
    ctx.ellipse(-l.w * 0.18, -l.h * 0.28, l.w * 0.2, l.h * 0.2, 0.1, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 206, 140, 0.3)';
    ctx.beginPath();
    ctx.ellipse(l.w * 0.3, -l.h * 0.34, l.w * 0.16, 2, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = C.log;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(8, -l.h / 2 + 2);
    ctx.lineTo(22, -l.h / 2 - 12);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = 'rgba(240, 253, 255, 0.45)';
    ctx.beginPath();
    ctx.ellipse(l.x, l.y + l.h * 0.5 + 4, l.w * 0.36, 4, 0, 0, TAU);
    ctx.fill();
  }

  drawWhirl(ctx, w, time) {
    // A dark eye, then repeated spiral arms turning the same way.
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = C.waterEdge;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.r * 1.25, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;

    for (let arm = 0; arm < 3; arm++) {
      ctx.strokeStyle = arm === 0 ? C.foam : 'rgba(220, 250, 255, 0.55)';
      ctx.lineWidth = arm === 0 ? 4 : 3;
      ctx.beginPath();
      const offset = w.phase + (arm * TAU) / 3;
      for (let i = 0; i <= 30; i++) {
        const t = i / 30;
        const ang = offset + t * 2.3;
        const rad = w.r * (0.15 + t * 1.05);
        const x = w.x + Math.cos(ang) * rad;
        const y = w.y + Math.sin(ang) * rad * 0.8;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.fillStyle = C.waterEdge;
    ctx.beginPath();
    ctx.ellipse(w.x, w.y, w.r * 0.28, w.r * 0.2, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = C.foam;
    ctx.beginPath();
    ctx.arc(w.x - w.r * 0.08, w.y - w.r * 0.04, 3, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  drawFall(ctx, f, time) {
    // Bright crest across the river with falling white water behind it.
    const half = f.w / 2;
    const g = ctx.createLinearGradient(0, f.y - f.h, 0, f.y + f.h);
    g.addColorStop(0, 'rgba(230, 252, 255, 0.2)');
    g.addColorStop(0.45, '#e8fdff');
    g.addColorStop(1, 'rgba(160, 230, 240, 0.35)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(f.x - half, f.y - 6);
    for (let x = -half; x <= half; x += 18) {
      ctx.lineTo(f.x + x, f.y - 6 + Math.sin(x * 0.06 + time * 5) * 6);
    }
    for (let x = half; x >= -half; x -= 18) {
      ctx.lineTo(f.x + x, f.y + f.h - 4 + Math.sin(x * 0.05 - time * 6) * 7);
    }
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = C.white;
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const x = f.x - half + (f.w * (i + 0.5)) / 8;
      ctx.beginPath();
      ctx.moveTo(x, f.y - 8);
      ctx.lineTo(x + Math.sin(time * 4 + i) * 8, f.y + f.h + 8);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 10; i++) {
      const x = f.x - half + ((i * 37 + time * 90) % f.w);
      const y = f.y + ((i * 23 + time * 130) % f.h);
      ctx.fillRect(x, y, 3, 7);
    }
  }

  draw(ctx, time) {
    for (const w of this.whirls) this.drawWhirl(ctx, w, time);
    for (const f of this.falls) this.drawFall(ctx, f, time);
    for (const l of this.logs) this.drawLog(ctx, l);
    for (const r of this.rocks) this.drawRock(ctx, r);
  }
}
