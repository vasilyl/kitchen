/**
 * Lightweight 8-bit Web Audio synthesizer for arcade sound effects.
 * Runs 100% client-side with no external audio files needed.
 */

class RetroAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  tone(freq, duration = 0.08, type = 'square', gainVal = 0.08, slideTo = null, delay = 0) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }

    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  pickup() {
    this.tone(440, 0.06, 'square', 0.07, 660);
  }

  drop() {
    this.tone(330, 0.06, 'triangle', 0.07, 220);
  }

  chop() {
    this.tone(240, 0.04, 'square', 0.05, 120);
  }

  cookReady() {
    this.tone(523, 0.08, 'triangle', 0.08);
    this.tone(659, 0.08, 'triangle', 0.08, null, 0.07);
    this.tone(784, 0.12, 'triangle', 0.09, null, 0.14);
  }

  serve() {
    this.tone(523, 0.07, 'square', 0.06);
    this.tone(659, 0.07, 'square', 0.06, null, 0.06);
    this.tone(784, 0.07, 'square', 0.06, null, 0.12);
    this.tone(1046, 0.16, 'square', 0.08, null, 0.18);
  }

  fail() {
    this.tone(240, 0.12, 'sawtooth', 0.07, 130);
    this.tone(160, 0.18, 'sawtooth', 0.07, 90, 0.1);
  }

  beer() {
    this.tone(320, 0.05, 'triangle', 0.08, 640);
    this.tone(640, 0.1, 'sine', 0.08, 880, 0.06);
  }

  detective() {
    this.tone(620, 0.1, 'sawtooth', 0.06, 480);
    this.tone(620, 0.1, 'sawtooth', 0.06, 480, 0.14);
  }

  bark() {
    this.tone(380, 0.05, 'triangle', 0.09, 540);
    this.tone(420, 0.06, 'triangle', 0.09, 580, 0.09);
  }

  ability() {
    this.tone(350, 0.06, 'square', 0.07, 700);
    this.tone(700, 0.12, 'square', 0.07, 1050, 0.06);
  }

  chimes() {
    const notes = [523, 659, 784, 1046, 784, 1046];
    notes.forEach((n, idx) => {
      this.tone(n, 0.22, 'triangle', 0.09, null, idx * 0.14);
    });
  }
}

export const audio = new RetroAudio();
