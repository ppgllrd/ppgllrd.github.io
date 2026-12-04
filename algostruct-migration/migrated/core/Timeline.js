export class Timeline {
  constructor(onFrame, onStatus = () => {}, interpolate = SceneInterpolation) {
    this.onFrame = onFrame;
    this.onStatus = onStatus;
    this.interpolate = interpolate;
    this.steps = [];
    this.index = 0;
    this.from = null;
    this.to = null;
    this.progress = 1;
    this.duration = 580;
    this.speed = 1;
    this.playing = false;
    this.stepMode = false;
    this.waiting = false;
    this.lastTime = null;
  }

  setSpeed(multiplier) {
    if (!Number.isFinite(multiplier) || multiplier <= 0) throw new RangeError('Speed must be positive');
    this.speed = multiplier;
  }

  setStepMode(enabled) {
    this.stepMode = Boolean(enabled);
    if (!this.stepMode && this.waiting) {
      this.waiting = false;
      this.playing = true;
      this.startNext(performance.now());
    }
  }

  setSteps(steps, startingScene) {
    this.pause();
    this.steps = steps;
    this.index = 0;
    this.from = startingScene;
    this.to = startingScene;
    this.progress = 1;
    this.waiting = false;
    this.onFrame(startingScene, null);
    this.onStatus({ index: 0, count: steps.length, playing: false, waiting: false });
  }

  play() {
    if (this.steps.length === 0 || this.index >= this.steps.length) return;
    this.playing = true;
    this.lastTime = null;
    const now = performance.now();
    if (this.waiting || this.progress >= 1) {
      this.startNext(now);
    } else if (Number.isFinite(this.pausedAt)) {
      this.startedAt += now - this.pausedAt;
      this.pausedAt = null;
    }
    this.onStatus({ index: this.index, count: this.steps.length, playing: true, waiting: false });
  }

  pause() {
    if (this.progress < 1) this.pausedAt = performance.now();
    this.playing = false;
    this.waiting = false;
    this.lastTime = null;
    this.onStatus({ index: this.index, count: this.steps.length, playing: false, waiting: false });
  }

  stepForward() {
    if (this.index >= this.steps.length) return;
    if (this.progress < 1) {
      this.from = this.to;
      this.progress = 1;
      this.onFrame(this.to, this.steps[this.index - 1] ?? null);
    }
    this.playing = false;
    this.waiting = false;
    this.startNext(performance.now(), true);
  }

  stepBackward() {
    this.pause();
    if (this.index <= 0) return;
    this.index--;
    const step = this.steps[this.index - 1] ?? null;
    this.to = this.index === 0 ? this.from : this.steps[this.index - 1].scene;
    this.from = this.to;
    this.progress = 1;
    this.onFrame(this.to, step);
    this.onStatus({ index: this.index, count: this.steps.length, playing: false, waiting: false });
  }

  jumpToEnd() {
    this.pause();
    if (this.steps.length === 0) return;
    this.index = this.steps.length;
    const final = this.steps.at(-1);
    this.from = final.scene;
    this.to = final.scene;
    this.progress = 1;
    this.onFrame(final.scene, final);
    this.onStatus({ index: this.index, count: this.steps.length, playing: false, waiting: false });
  }

  startNext(now, single = false) {
    if (this.index >= this.steps.length) {
      this.pause();
      return;
    }
    const next = this.steps[this.index];
    this.from = this.to;
    this.to = next.scene;
    this.progress = 0;
    this.transition = next.transition ?? null;
    this.discreteAt = next.discreteAt ?? 0.5;
    this.index++;
    this.startedAt = now;
    this.pausedAt = null;
    this.lastTime = now;
    this.singleStep = single;
    this.onStatus({ index: this.index, count: this.steps.length, playing: this.playing || single, waiting: false });
  }

  tick(now) {
    if (!this.playing && !this.singleStep) return;
    if (this.waiting) {
      if (this.stepMode) return;
      if (now - this.waitStarted < 420 / this.speed) {
        this.lastTime = now;
        return;
      }
      this.waiting = false;
      this.startNext(now);
    }
    if (this.progress < 1) {
      this.progress = Math.max(0, Math.min(1, (now - this.startedAt) * this.speed / this.duration));
      this.onFrame(this.interpolate(this.from, this.to, this.progress, {
        transition: this.transition,
        discreteAt: this.discreteAt
      }), this.steps[this.index - 1] ?? null);
      if (this.progress >= 1) {
        const step = this.steps[this.index - 1];
        this.to = step.scene;
        this.onFrame(this.to, step);
        if (this.singleStep) {
          this.singleStep = false;
          this.onStatus({ index: this.index, count: this.steps.length, playing: false, waiting: false });
        } else if (this.index >= this.steps.length) {
          this.pause();
        } else if (step.pause) {
          this.waiting = true;
          this.waitStarted = now;
          if (this.stepMode) {
            this.playing = false;
            this.onStatus({ index: this.index, count: this.steps.length, playing: false, waiting: true });
          }
        } else {
          this.startNext(now);
        }
      }
    }
  }
}

import { Scene as SceneType } from './Scene.js';
function SceneInterpolation(from, to, progress, options) {
  return SceneType.interpolate(from, to, progress, options);
}
