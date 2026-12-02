// The raft the player steers: physics, steering, jump, shield and its riders.
import { C, TUNING, RIVER_LEFT, RIVER_RIGHT, RAFT_Y } from './config.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export class Raft {
  constructor(x = (RIVER_LEFT + RIVER_RIGHT) / 2) {
    this.x = x;
    this.y = RAFT_Y;
    this.vx = 0;
    this.tilt = 0;
    this.jump = 0;
    this.jumpT = 0;
    this.invuln = 0;
    this.hitFlash = 0;
    this.shield = false;
    this.shieldPop = 0;
    this.wake = [];
    this.wakeTimer = 0;
    this.bob = 0;
    this.paddlePhase = 0;
    this.pushT = 0;
  }

  reset(x) {
    this.x = x;
    this.vx = 0;
    this.tilt = 0;
    this.jump = 0;
    this.jumpT = 0;
    this.invuln = 0;
    this.hitFlash = 0;
    this.shield = false;
    this.shieldPop = 0;
    this.wake.length = 0;
    this.pushT = 0;
  }

  // PUSH OFF: the crew digs in and kicks the raft sideways. A short burst of
  // steering speed, so it is a dodge you can feel, not a teleport.
  pushOff(dir) {
    this.vx = clamp(this.vx + dir * 470, -820, 820);
    this.pushT = 0.34;
    this.wakeTimer = 0;
    for (let i = 0; i < 7; i++) {
      this.wake.push({
        x: this.x - dir * 18 + (Math.random() - 0.5) * 18,
        y: this.y + 12,
        r: 6 + Math.random() * 9,
        life: 0.65,
        vx: dir * (40 + Math.random() * 90),
      });
    }
  }

  launch() {
    if (this.jumpT <= 0) this.jumpT = TUNING.jumpTime;
  }

  // steering: -1 left, 1 right, 0 none. Paddle boost lifts top speed.
  update(dt, steer, speedBoost, river, time) {
    const accel = TUNING.steerAccel * (1 + speedBoost * 0.18) * (this.pushT > 0 ? 1.5 : 1);
    const max = TUNING.steerMax * (1 + speedBoost * 0.22) * (this.pushT > 0 ? 1.36 : 1);
    if (steer !== 0) {
      this.vx += steer * accel * dt;
    } else {
      const drag = Math.min(1, TUNING.steerDrag * dt);
      this.vx -= this.vx * drag;
    }
    this.vx = clamp(this.vx, -max, max);
    this.x += this.vx * dt;

    const half = TUNING.raftHalfW - 6;
    const left = river.leftAt(this.y) + half;
    const right = river.rightAt(this.y) - half;
    if (this.x < left) {
      this.x = left;
      this.vx = Math.max(0, this.vx * -0.25);
    } else if (this.x > right) {
      this.x = right;
      this.vx = Math.min(0, this.vx * -0.25);
    }

    const targetTilt = clamp(this.vx / TUNING.steerMax, -1, 1) * 0.16;
    this.tilt += (targetTilt - this.tilt) * Math.min(1, dt * 8);
    this.bob += dt;
    this.paddlePhase += dt * (3.2 + Math.abs(steer) * 2);

    if (this.jumpT > 0) {
      this.jumpT -= dt;
      const t = 1 - Math.max(0, this.jumpT) / TUNING.jumpTime;
      this.jump = Math.sin(t * Math.PI) * 26;
    } else {
      this.jump = 0;
    }

    if (this.pushT > 0) this.pushT -= dt;
    if (this.invuln > 0) this.invuln -= dt;
    if (this.hitFlash > 0) this.hitFlash -= dt;
    if (this.shieldPop > 0) this.shieldPop -= dt;

    // Wake: foam puffs left behind above the raft.
    this.wakeTimer -= dt;
    if (this.wakeTimer <= 0 && time > 0) {
      this.wakeTimer = 0.055;
      this.wake.push({
        x: this.x + (Math.random() - 0.5) * 20,
        y: this.y + 18,
        r: 5 + Math.random() * 7,
        life: 0.7,
        vx: (Math.random() - 0.5) * 30,
      });
    }
    for (let i = this.wake.length - 1; i >= 0; i--) {
      const w = this.wake[i];
      w.life -= dt;
      w.r += dt * 10;
      w.y -= 90 * dt;
      w.x += w.vx * dt;
      if (w.life <= 0) this.wake.splice(i, 1);
    }
  }

  // Circle-rectangle style check against a hazard's box, in raft body space.
  box() {
    return {
      x: this.x,
      y: this.y - this.jump * 0.35,
      hw: TUNING.raftHalfW - 8,
      hh: TUNING.raftHalfH - 5,
    };
  }

  takeHit() {
    if (this.invuln > 0) return 'none';
    if (this.shield) {
      this.shield = false;
      this.shieldPop = 0.5;
      this.invuln = 0.75;
      this.hitFlash = 0.35;
      return 'shield';
    }
    this.invuln = TUNING.hitGrace;
    this.hitFlash = 0.5;
    return 'life';
  }

  draw(ctx, time) {
    const lift = this.jump;
    const x = this.x;
    const y = this.y - lift;

    // Wake foam.
    for (const w of this.wake) {
      ctx.globalAlpha = Math.max(0, w.life / 0.7) * 0.55;
      ctx.fillStyle = C.foam;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // The raft carries its own warm light: the orange that anchors the palette.
    const glow = ctx.createRadialGradient(x, this.y + 14, 8, x, this.y + 14, 118);
    glow.addColorStop(0, 'rgba(255, 150, 60, 0.26)');
    glow.addColorStop(0.5, 'rgba(255, 130, 50, 0.1)');
    glow.addColorStop(1, 'rgba(255, 130, 50, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 120, this.y - 100, 240, 240);

    // Rooster tail: two arcs of white water thrown clear behind the hull.
    ctx.strokeStyle = 'rgba(240, 255, 255, 0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 34, this.y + 16);
    ctx.quadraticCurveTo(x - 64, this.y + 40, x - 40, this.y + 74);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 34, this.y + 16);
    ctx.quadraticCurveTo(x + 64, this.y + 40, x + 40, this.y + 74);
    ctx.stroke();
    ctx.fillStyle = 'rgba(240, 255, 255, 0.4)';
    for (let i = 0; i < 6; i++) {
      const t = i / 6;
      const side = i % 2 === 0 ? -1 : 1;
      ctx.beginPath();
      ctx.arc(x + side * (34 + t * 30), this.y + 24 + t * 54, 1.4 + t * 2.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Shadow on the water, smaller while airborne.
    ctx.fillStyle = `rgba(2, 22, 28, ${0.34 - lift * 0.006})`;
    ctx.beginPath();
    ctx.ellipse(x + 4, this.y + 22, 48 - lift * 0.3, 15 - lift * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();

    // Water splash ring around the hull.
    ctx.strokeStyle = 'rgba(240, 253, 255, 0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, this.y + 20, 52, 17, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this.tilt);

    const blink = this.invuln > 0 && Math.floor(this.invuln * 18) % 2 === 0;
    if (blink) ctx.globalAlpha = 0.45;

    // Two orange pontoons and the deck between them.
    ctx.fillStyle = C.raftDark;
    ctx.beginPath();
    ctx.roundRect(-46, -13, 92, 30, 15);
    ctx.fill();

    ctx.fillStyle = C.raft;
    ctx.beginPath();
    ctx.roundRect(-44, -17, 88, 28, 14);
    ctx.fill();

    ctx.fillStyle = C.raftLight;
    ctx.beginPath();
    ctx.roundRect(-38, -15, 76, 8, 4);
    ctx.fill();

    // Deck planks across the tubes.
    ctx.strokeStyle = C.raftDark;
    ctx.lineWidth = 2.5;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 13, -14);
      ctx.lineTo(i * 13, 10);
      ctx.stroke();
    }

    // Lashings at the tubes.
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 3;
    for (const px of [-34, 0, 34]) {
      ctx.beginPath();
      ctx.moveTo(px, -17);
      ctx.lineTo(px + this.tilt * 10, 11);
      ctx.stroke();
    }

    // A saffron pennant snaps off the stern: the raft's silhouette at a glance.
    ctx.strokeStyle = C.raftDark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-30, -14);
    ctx.lineTo(-33, -52);
    ctx.stroke();
    ctx.fillStyle = C.accent;
    ctx.beginPath();
    ctx.moveTo(-32, -52);
    const flap = Math.sin(time * 7) * 3;
    ctx.quadraticCurveTo(-16, -48 + flap, -6, -42 + flap * 0.5);
    ctx.quadraticCurveTo(-20, -38, -32, -36);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 140, 50, 0.85)';
    ctx.beginPath();
    ctx.moveTo(-31, -50);
    ctx.quadraticCurveTo(-19, -47 + flap, -11, -43 + flap * 0.6);
    ctx.quadraticCurveTo(-21, -41, -31, -40);
    ctx.closePath();
    ctx.fill();

    // Two riders in orange life vests, paddles dipping with the stroke.
    for (let i = 0; i < 2; i++) {
      const rx = i === 0 ? -20 : 20;
      const bob = Math.sin(this.paddlePhase + i * 1.6) * 2;
      const swing = Math.sin(this.paddlePhase + i * 1.6) * 0.7;
      ctx.save();
      ctx.translate(rx, -20 + bob);
      ctx.fillStyle = '#1d3a3f';
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = C.accent;
      ctx.beginPath();
      ctx.arc(0, -6, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = C.raft;
      ctx.beginPath();
      ctx.roundRect(-6, 4, 12, 12, 4);
      ctx.fill();
      // Paddle shaft and blade.
      ctx.strokeStyle = C.logLight;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.lineTo(14 + swing * 10, 16);
      ctx.stroke();
      ctx.fillStyle = C.crate;
      ctx.beginPath();
      ctx.ellipse(16 + swing * 10, 18, 6, 4, swing * 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Shield bubble.
    if (this.shield) {
      ctx.strokeStyle = `rgba(89, 200, 255, ${0.75 + Math.sin(time * 8) * 0.2})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, -6, 62, 44, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(89, 200, 255, 0.1)';
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    if (this.shieldPop > 0) {
      ctx.strokeStyle = `rgba(89, 200, 255, ${this.shieldPop * 1.4})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(x, y - 6, 60 + (0.5 - this.shieldPop) * 200, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}
