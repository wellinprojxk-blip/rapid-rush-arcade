// Keyboard and mouse in, steering and one-frame action edges out.
import { W } from './config.js';

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.left = false;
    this.right = false;
    this.pointerX = null;
    this.pointerOn = false;
    this.startPressed = false;
    this.pushPressed = false;
    this.restartPressed = false;
    this.mutePressed = false;
    this.onFirstGesture = null;

    window.addEventListener('keydown', (e) => {
      if (e.repeat) {
        if (e.code === 'Space' || e.code === 'ArrowLeft' || e.code === 'ArrowRight') e.preventDefault();
        return;
      }
      this.touch();
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.left = true;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') this.right = true;
      if (e.code === 'Space') {
        this.startPressed = true;
        this.pushPressed = true;
        e.preventDefault();
      } else if (e.code === 'Enter') {
        this.startPressed = true;
        e.preventDefault();
      }
      if (e.code === 'KeyR') this.restartPressed = true;
      if (e.code === 'KeyM') this.mutePressed = true;
    });

    window.addEventListener('keyup', (e) => {
      this.touch();
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') this.right = false;
    });

    window.addEventListener('blur', () => {
      this.left = false;
      this.right = false;
    });

    const move = (e) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0) return;
      this.pointerX = ((e.clientX - rect.left) / rect.width) * W;
      this.pointerOn = true;
    };
    canvas.addEventListener('mousemove', move);
    window.addEventListener('mousemove', move);
    canvas.addEventListener('mousedown', (e) => {
      this.touch();
      move(e);
      this.startPressed = true;
    });
    canvas.addEventListener('mouseleave', () => {
      this.pointerOn = false;
    });
    canvas.addEventListener('touchstart', (e) => {
      this.touch();
      const t = e.touches[0];
      if (t) move(t);
      this.startPressed = true;
    }, { passive: true });
    canvas.addEventListener('touchmove', (e) => {
      const t = e.touches[0];
      if (t) move(t);
    }, { passive: true });
  }

  touch() {
    if (this.onFirstGesture) {
      const fn = this.onFirstGesture;
      this.onFirstGesture = null;
      fn();
    }
  }

  // -1 / 0 / +1. Keys win while held; otherwise the pointer steers toward itself.
  steer(raftX) {
    if (this.left && !this.right) return -1;
    if (this.right && !this.left) return 1;
    if (this.pointerOn && this.pointerX !== null) {
      const dx = this.pointerX - raftX;
      if (dx < -22) return -1;
      if (dx > 22) return 1;
    }
    return 0;
  }

  endFrame() {
    this.startPressed = false;
    this.pushPressed = false;
    this.restartPressed = false;
    this.mutePressed = false;
  }
}
