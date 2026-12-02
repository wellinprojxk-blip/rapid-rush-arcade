// RAPID RUSH — the run itself: states, progression, score and consequences.
// One rule: steer the raft, dodge what the river throws, take the supplies.
import { W, H, C, TUNING, RAPIDS, RAPID_LENGTH, RIVER_MID, RAFT_Y } from './config.js';
import { River, Rng } from './river.js';
import { Raft } from './raft.js';
import { HazardField } from './hazards.js';
import { PickupField } from './pickups.js';
import { Hud, comboMult, fmt } from './hud.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { Sfx } from './audio.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(location.search);
const shotMode = params.has('shot');

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    canvas.width = W;
    canvas.height = H;

    this.seed = shotMode ? 20261201 : (Date.now() % 100000) + 7;
    this.rng = new Rng(this.seed);
    this.river = new River(shotMode ? 41 : (Date.now() / 97) | 0);
    this.raft = new Raft();
    this.hazards = new HazardField(this.rng);
    this.pickups = new PickupField(this.rng);
    this.hud = new Hud();
    this.input = new Input(canvas);
    this.sfx = new Sfx();
    this.renderer = new Renderer(this);

    this.best = this.hud.best;
    this.shot = params.get('shot');
    this.frozen = false;
    this.state = 'title';
    this.time = 0;
    this.score = 0;
    this.lives = TUNING.startLives;
    this.combo = 0;
    this.supplies = 0;
    this.distance = 0;
    this.rapidIndex = 0;
    this.rapidProgress = 0;
    this.rapidHit = false;
    this.speed = 152;
    this.magnetTime = 0;
    this.paddleTime = 0;
    this.shield = false;
    this.scoreBump = 0;
    this.centerBonus = false;
    this.pushCooldown = 0;
    this.deathReason = '';
    this.maxRapid = RAPIDS[0];
    this.spawnTimer = 1;
    this.pickupTimer = 1.4;
    this.demoTimer = 0;

    this.input.onFirstGesture = () => this.sfx.start();
    this.resetWorld(true);

    if (shotMode) {
      this.frozen = applyShot(this);
      this.draw();
      return;
    }

    this.last = performance.now();
    this.frame = (now) => {
      const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
      this.last = now;
      this.update(dt);
      this.draw();
      requestAnimationFrame(this.frame);
    };
    requestAnimationFrame(this.frame);
  }

  rapidFor(index) {
    const length = RAPID_LENGTH;
    if (index < RAPIDS.length) return { ...RAPIDS[index], length };
    const base = RAPIDS[RAPIDS.length - 1];
    const extra = index - RAPIDS.length + 1;
    return {
      ...base,
      length,
      n: index + 1,
      name: base.name,
      speed: base.speed + extra * 24,
      interval: Math.max(0.4, base.interval - extra * 0.025),
    };
  }

  get rapid() {
    return this.rapidFor(this.rapidIndex);
  }

  resetWorld(title) {
    this.state = title ? 'title' : 'playing';
    this.time = 0;
    this.score = 0;
    this.lives = TUNING.startLives;
    this.combo = 0;
    this.supplies = 0;
    this.distance = 0;
    this.rapidIndex = 0;
    this.rapidProgress = 0;
    this.rapidHit = false;
    this.speed = 152;
    this.magnetTime = 0;
    this.paddleTime = 0;
    this.shield = false;
    this.scoreBump = 0;
    this.centerBonus = false;
    this.pushCooldown = 0;
    this.deathReason = '';
    this.maxRapid = this.rapid;
    this.spawnTimer = 0.9;
    this.pickupTimer = 1.2;
    this.demoTimer = 0;
    this.raft.reset(RIVER_MID);
    this.raft.y = title ? 690 : RAFT_Y;
    this.hazards.reset();
    this.pickups.reset();
    this.hud.reset();
  }

  begin() {
    this.resetWorld(false);
    this.hud.announce(this.rapidFor(0));
    this.sfx.start();
    this.sfx.river(160, true);
  }

  gameOver(hazard) {
    this.state = 'over';
    this.lives = 0;
    this.deathReason = hazard && hazard.kind === 'log' ? 'HIT A DRIFTING LOG!' : 'HIT A ROCK!';
    this.hud.saveBest(this.score);
    this.best = this.hud.best;
    this.sfx.hit();
    this.sfx.gameOver();
    this.sfx.river(0, false);
  }

  addScore(points, x, y, text, colour) {
    const zone = this.centerBonus ? 2 : 1;
    const gained = Math.round(points * zone);
    this.score += gained;
    this.scoreBump = Math.min(0.4, this.scoreBump + 0.08);
    if (text) this.hud.addFloat(`${text} +${fmt(gained)}`, x ?? this.raft.x, y ?? this.raft.y - 46, colour);
    return gained;
  }

  // One fixed step: everything that moves, spawns, scores or dies.
  update(dt) {
    if (dt <= 0) return;
    this.time += dt;
    this.scoreBump = Math.max(0, this.scoreBump - dt * 2.6);

    if (this.input.mutePressed) {
      this.sfx.start();
      this.sfx.toggleMute();
    }

    if (this.input.restartPressed) {
      this.begin();
    } else if (this.input.startPressed) {
      if (this.state === 'title') this.begin();
      else if (this.state === 'over') this.begin();
    }
    this.input.endFrame();

    if (this.state === 'title' || this.state === 'over') {
      if (this.state === 'title') {
        this.river.update(dt, 130);
        this.demoTimer -= dt;
        if (this.demoTimer <= 0) {
          this.demoTimer = this.rng.range(0.9, 1.8);
          this.hazards.spawn(this.rapidFor(0), 1.2, 140);
        }
        this.updateDemoHazards(dt);
      }
      this.hud.update(dt);
      this.sfx.river(130, false);
      return;
    }

    const rapid = this.rapid;
    this.maxRapid = rapid;

    // The river quickens a little with every metre travelled.
    const creep = 1 + Math.min(0.3, this.distance / 32000);
    const flow = this.river.flowAt(this.raft.x, rapid.speed, this.distance) * creep;
    this.speed = flow;

    const steer = this.input.steer(this.raft.x);
    if (this.pushCooldown > 0) this.pushCooldown -= dt;
    if (this.input.pushPressed && this.pushCooldown <= 0) {
      // PUSH OFF: burst toward the way you are steering. With no steering held,
      // the crew pushes back toward the middle of the river.
      const dir = steer !== 0 ? steer : this.raft.x < RIVER_MID ? 1 : -1;
      this.raft.pushOff(dir);
      this.pushCooldown = TUNING.pushCooldown;
      this.river.splash(this.raft.x + dir * 26, this.raft.y + 8, 1.1);
      this.sfx.push();
    }
    this.raft.update(dt, steer, this.paddleTime > 0 ? 1 : 0, this.river, this.time);
    this.river.update(dt, flow);

    this.distance += flow * dt;
    this.rapidProgress += (flow * dt) / rapid.length;

    if (this.paddleTime > 0) this.paddleTime -= dt;
    if (this.magnetTime > 0) this.magnetTime -= dt;
    this.centerBonus = this.river.centerAt(this.raft.x);

    // Distance pay, doubled down the middle lane.
    const mult = comboMult(this.combo);
    this.score += TUNING.scoreRate * dt * (1 + this.distance / 9000) * mult * (this.centerBonus ? 2 : 1) * (this.paddleTime > 0 ? 1.4 : 1);

    // Spawns. The rapid sets the mix, the run sets the pressure.
    const pressure = 1 + Math.min(0.9, this.distance / 26000);
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = (rapid.interval * this.rng.range(0.8, 1.25)) / pressure;
      this.hazards.spawn(rapid, 1 + this.rapidIndex * 0.32, flow);
    }
    this.pickupTimer -= dt;
    if (this.pickupTimer <= 0) {
      this.pickupTimer = this.rng.range(1.1, 1.9);
      this.pickups.spawn(this.rapidIndex, 1);
    }

    for (const e of this.hazards.update(dt, this.river, flow, this.raft, rapid.speed)) {
      this.resolveHazardEvent(e, mult);
      if (this.state !== 'playing') return;
    }
    for (const e of this.pickups.update(dt, this.river, flow, this.raft, this)) {
      this.collect(e);
    }

    if (this.rapidProgress >= 1) {
      if (!this.rapidHit) {
        this.addScore(TUNING.rapidClearPoints * mult, W / 2, 300, 'RAPID CLEAR!', C.accent);
        this.sfx.rapidClear();
      }
      this.rapidIndex++;
      this.rapidProgress -= 1;
      this.rapidHit = false;
      this.maxRapid = this.rapid;
      this.hud.announce(this.rapid);
      this.river.splash(this.raft.x, this.raft.y + 10, 1.2);
    }

    this.hud.update(dt);
    this.sfx.river(flow, true);
  }

  resolveHazardEvent(e, mult) {
    if (e.type === 'hit') {
      const result = this.raft.takeHit();
      if (result === 'shield') {
        this.shield = false;
        this.sfx.shieldPop();
        this.hud.addFloat('SHIELD HELD!', this.raft.x, this.raft.y - 50, C.vest, 26);
        return;
      }
      if (result === 'none') return;
      this.rapidHit = true;
      this.combo = 0;
      this.lives--;
      this.sfx.hit();
      this.river.splash(this.raft.x, this.raft.y, 2);
      const what = e.hazard.kind === 'log' ? 'LOG!' : 'ROCK!';
      this.hud.addFloat(`HIT A ${what}`, this.raft.x, this.raft.y - 54, C.danger, 30);
      if (this.lives <= 0) this.gameOver(e.hazard);
    } else if (e.type === 'near') {
      this.combo++;
      this.sfx.near();
      this.addScore(TUNING.nearMissPoints * mult, e.hazard.x, e.hazard.y - 34, 'CLOSE!', C.accent);
    } else if (e.type === 'air') {
      this.combo++;
      this.sfx.air();
      this.addScore(TUNING.bigAirPoints * mult, this.raft.x, this.raft.y - 60, 'BIG AIR!', C.foam);
      this.river.splash(this.raft.x, this.raft.y + 18, 1.4);
    }
  }

  collect(e) {
    const kind = e.kind;
    const mult = comboMult(this.combo);
    const x = e.x;
    const y = e.y;
    if (kind === 'crate') {
      this.supplies++;
      this.combo++;
      this.sfx.pickup();
      this.addScore(TUNING.cratePoints * mult, x, y - 22, 'SUPPLY', C.crate);
    } else if (kind === 'fish') {
      this.supplies++;
      this.combo++;
      this.sfx.fish();
      this.addScore(TUNING.fishPoints * mult, x, y - 22, 'GOLDFISH', C.fish);
    } else if (kind === 'buoy') {
      this.combo++;
      this.lives = Math.min(TUNING.maxLives, this.lives + 1);
      this.sfx.power();
      this.hud.addFloat('LIFE +1', x, y - 22, C.buoy, 26);
    } else if (kind === 'magnet') {
      this.magnetTime = TUNING.magnetTime;
      this.sfx.power();
      this.hud.addFloat('MAGNET!', x, y - 22, C.magnet, 26);
    } else if (kind === 'paddle') {
      this.paddleTime = TUNING.paddleTime;
      this.sfx.power();
      this.hud.addFloat('PADDLE POWER!', x, y - 22, C.paddle, 24);
    } else if (kind === 'vest') {
      this.raft.shield = true;
      this.shield = true;
      this.sfx.power();
      this.hud.addFloat('LIFE VEST!', x, y - 22, C.vest, 26);
    } else if (kind === 'star') {
      this.combo += 3;
      this.sfx.power();
      this.addScore(TUNING.cratePoints * mult, x, y - 22, 'COMBO STAR', C.accent);
      this.hud.addFloat('COMBO +3', x, y - 50, C.accent, 22);
    }
  }

  updateDemoHazards(dt) {
    const demoRaft = {
      x: -400,
      y: H + 400,
      jump: 0,
      box: () => ({ x: -400, y: H + 400, hw: 40, hh: 24 }),
      launch: () => {},
    };
    this.hazards.update(dt, this.river, 130, demoRaft, 130);
  }

  draw() {
    this.renderer.draw(this.ctx, this.time);
  }
}

// Boot.
const canvas = document.getElementById('game');
if (canvas) {
  const game = new Game(canvas);
  window.__game = game;
}
