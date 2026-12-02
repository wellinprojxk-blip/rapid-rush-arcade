// Scene composition: water, hazards, supplies, raft, spray, banks, then HUD.
import { W, H, C } from './config.js';

export class Renderer {
  constructor(game) {
    this.game = game;
  }

  // The low sun upstream: a warm bloom and three raking shafts over the water.
  drawSun(ctx, time) {
    const bloom = ctx.createRadialGradient(W * 0.38, -30, 20, W * 0.38, -30, 500);
    bloom.addColorStop(0, 'rgba(255, 206, 134, 0.34)');
    bloom.addColorStop(0.45, 'rgba(255, 170, 86, 0.1)');
    bloom.addColorStop(1, 'rgba(255, 170, 86, 0)');
    ctx.fillStyle = bloom;
    ctx.fillRect(0, 0, W, 460);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const drift = Math.sin(time * 0.25 + i * 2) * 40;
      const x = W * 0.22 + i * 150 + drift;
      const g = ctx.createLinearGradient(x, 0, x + 190, H);
      g.addColorStop(0, 'rgba(255, 196, 120, 0.075)');
      g.addColorStop(0.6, 'rgba(255, 186, 110, 0.025)');
      g.addColorStop(1, 'rgba(255, 186, 110, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x - 70, 0);
      ctx.lineTo(x + 46, 0);
      ctx.lineTo(x + 250, H);
      ctx.lineTo(x + 120, H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Incoming-hazard telegraph: a gold-edged chevron at the head of the rapid,
  // at the exact lane the threat will enter. The one read the player needs.
  drawTelegraph(ctx, time) {
    const g = this.game;
    if (g.state !== 'playing') return;
    const marks = [];
    for (const r of g.hazards.rocks) if (r.y > -50 && r.y < 190) marks.push({ x: r.x, c: '#ff6b5a', s: r.r * 0.7 });
    for (const l of g.hazards.logs) if (l.y > -50 && l.y < 190) marks.push({ x: l.x, c: '#ffb066', s: l.w * 0.32 });
    for (const w of g.hazards.whirls) if (w.y > -50 && w.y < 190) marks.push({ x: w.x, c: '#8fe7f2', s: w.r * 0.8 });
    for (const f of g.hazards.falls) if (f.y > -50 && f.y < 190) marks.push({ x: f.x, c: '#ffe08a', s: f.w * 0.42 });
    marks.sort((a, b) => a.x - b.x);
    const shown = marks.slice(0, 7);
    for (let i = 0; i < shown.length; i++) {
      const m = shown[i];
      const pulse = 0.45 + Math.abs(Math.sin(time * 4 + i)) * 0.5;
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.strokeStyle = m.c;
      ctx.fillStyle = m.c;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(m.x - 9, 142);
      ctx.lineTo(m.x + 9, 142);
      ctx.lineTo(m.x, 156);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = pulse * 0.5;
      ctx.setLineDash([3, 7]);
      ctx.beginPath();
      ctx.moveTo(m.x, 158);
      ctx.lineTo(m.x, 158 + 26);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  // Foreground droplets thrown up by the current, denser as the rapid speeds up.
  drawSpindrift(ctx, time, speed) {
    const count = 26;
    const drift = Math.min(1, (speed - 140) / 280);
    ctx.fillStyle = 'rgba(232, 253, 255, 0.5)';
    for (let i = 0; i < count; i++) {
      const seed = i * 137.5;
      const y = ((seed * 3.1 + time * (240 + (i % 5) * 90)) % (H + 60)) - 30;
      const x = (seed * 7.3 + Math.sin(time * 0.8 + i) * 20) % W;
      if (x < 120 || x > W - 120) continue;
      const r = 1 + (i % 4) * 0.7;
      ctx.globalAlpha = (0.2 + 0.4 * drift) * (0.4 + 0.6 * ((i * 7) % 5) / 5);
      ctx.beginPath();
      ctx.ellipse(x, y, r * 0.7, r * 2.1, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  draw(ctx, time) {
    const g = this.game;
    const r = g.river;

    r.drawWater(ctx, g.rapid.n, g.distance);
    this.drawSun(ctx, time);
    g.hazards.draw(ctx, time);
    g.pickups.draw(ctx, time);
    g.raft.draw(ctx, time);
    r.drawSpray(ctx);
    r.drawBanks(ctx);
    this.drawTelegraph(ctx, time);
    this.drawSpindrift(ctx, time, g.speed);

    // Warm sun above, cold depth below: a light colour grade instead of a filter.
    const grade = ctx.createLinearGradient(0, 0, 0, H);
    grade.addColorStop(0, 'rgba(255, 164, 74, 0.075)');
    grade.addColorStop(0.42, 'rgba(255, 164, 74, 0)');
    grade.addColorStop(1, 'rgba(2, 28, 48, 0.2)');
    ctx.fillStyle = grade;
    ctx.fillRect(0, 0, W, H);

    // A soft dark frame keeps the eye on the raft.
    const vig = ctx.createRadialGradient(W / 2, H * 0.52, H * 0.3, W / 2, H * 0.52, H * 0.92);
    vig.addColorStop(0, 'rgba(2, 16, 22, 0)');
    vig.addColorStop(1, 'rgba(2, 12, 18, 0.62)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    // Speed streaks in the corners once the river is really moving.
    const speedFrac = Math.min(1, (g.speed - 150) / 260);
    if (speedFrac > 0.05) {
      ctx.strokeStyle = `rgba(230, 253, 255, ${0.1 + speedFrac * 0.12})`;
      ctx.lineWidth = 2;
      for (let i = 0; i < 14; i++) {
        const x = (i * 97 + time * 40) % W;
        const y = (i * 61 + time * 700 * speedFrac) % H;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 9, y + 34 + speedFrac * 34);
        ctx.stroke();
      }
    }

    if (g.state === 'title') {
      g.hud.draw(ctx, g);
      g.hud.drawTitle(ctx, g, time);
    } else {
      g.hud.draw(ctx, g);
      if (g.state === 'over') g.hud.drawGameOver(ctx, g, time);
    }
  }
}
