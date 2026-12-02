// Scene composition: water, hazards, supplies, raft, spray, banks, then HUD.
import { W, H, C } from './config.js';

export class Renderer {
  constructor(game) {
    this.game = game;
  }

  draw(ctx, time) {
    const g = this.game;
    const r = g.river;

    r.drawWater(ctx, g.rapid.n, g.distance);
    g.hazards.draw(ctx, time);
    g.pickups.draw(ctx, time);
    g.raft.draw(ctx, time);
    r.drawSpray(ctx);
    r.drawBanks(ctx);

    // A soft dark frame keeps the eye on the raft.
    const vig = ctx.createRadialGradient(W / 2, H * 0.52, H * 0.34, W / 2, H * 0.52, H * 0.92);
    vig.addColorStop(0, 'rgba(2, 16, 22, 0)');
    vig.addColorStop(1, 'rgba(2, 12, 18, 0.55)');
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
