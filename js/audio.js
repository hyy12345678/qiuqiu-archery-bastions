/**
 * js/audio.js
 * Pure Web Audio API procedural sound effects synthesizer for
 * 《qiuqiu Archery Bastions: Castle War》
 * Zero external audio files — instant playback & zero CORS issues.
 */
(function (global) {
  'use strict';

  class SoundManager {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.noiseBuffer = null;
      this.lastStretchTime = 0;
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this._buildNoiseBuffer();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    setMuted(muted) {
      this.muted = !!muted;
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    _ready() {
      if (this.muted) return false;
      if (!this.ctx) this.unlock();
      return !!(this.ctx && this.ctx.state === 'running');
    }

    _buildNoiseBuffer() {
      if (!this.ctx) return;
      const sampleRate = this.ctx.sampleRate;
      const length = sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }

    playDrawStretch(powerRatio) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      if (now - this.lastStretchTime < 0.085) return;
      this.lastStretchTime = now;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.type = 'triangle';
      const baseFreq = 135 + powerRatio * 210;
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.18, now + 0.055);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(600 + powerRatio * 900, now);
      filter.Q.setValueAtTime(3.0, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.075, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.07);
    }

    playVolleyRelease(count, projectileType) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;

      if (projectileType === 'thor') {
        this._playWhoosh(now, 0.34, 480, 140, 0.28);
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(520, now + 0.18);
        osc.frequency.exponentialRampToValueAtTime(160, now + 0.38);

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1400, now);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.16, now + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.42);
        return;
      }

      if (projectileType === 'frost') {
        this.playFrostCast();
        return;
      }

      if (projectileType === 'firework') {
        this.playFireworkLaunch();
        return;
      }

      const n = Math.min(Math.max(count || 1, 1), 6);
      for (let i = 0; i < n; i++) {
        const t = now + i * 0.036 + Math.random() * 0.012;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        const f0 = 240 + Math.random() * 70;
        osc.frequency.setValueAtTime(f0, t);
        osc.frequency.exponentialRampToValueAtTime(95, t + 0.09);

        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.11 / Math.sqrt(n), t + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.12);

        this._playWhoosh(t, 0.16, 1500 + Math.random() * 400, 420, 0.13 / Math.sqrt(n));
      }

      if (projectileType === 'fire') {
        this._playWhoosh(now, 0.32, 950, 260, 0.2);
      }
    }

    _playWhoosh(startTime, duration, freqStart, freqEnd, volume) {
      if (!this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.setValueAtTime(1.8, startTime);
      filter.frequency.setValueAtTime(freqStart, startTime);
      filter.frequency.exponentialRampToValueAtTime(Math.max(80, freqEnd), startTime + duration);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.linearRampToValueAtTime(volume, startTime + duration * 0.22);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(startTime);
      src.stop(startTime + duration + 0.02);
    }

    playHitWood() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const pitch = 210 + Math.random() * 65;
      osc.frequency.setValueAtTime(pitch, now);
      osc.frequency.exponentialRampToValueAtTime(85, now + 0.065);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.08);
    }

    playHitStone() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      const pitch = 460 + Math.random() * 140;
      osc.frequency.setValueAtTime(pitch, now);
      osc.frequency.exponentialRampToValueAtTime(170, now + 0.05);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(900, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.065);
    }

    /** Metallic clang when arrow deflects off a Shield Bearer's shield */
    playShieldClang() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      [680, 1040, 1520].forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = idx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.88, now + 0.18);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.12 / (idx + 1), now + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.24);
      });
    }

    /** Playful cartoon pop when hot-air balloon bursts */
    playBalloonPop() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.055);
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.09);
      this._playWhoosh(now, 0.14, 1800, 400, 0.22);
    }

    playHitEnemy(isHeadshot) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(isHeadshot ? 520 : 340, now);
      osc.frequency.exponentialRampToValueAtTime(isHeadshot ? 880 : 190, now + 0.09);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);

      if (isHeadshot) {
        [880, 1318.5, 1760].forEach((freq, idx) => {
          const t = now + idx * 0.045;
          const chime = this.ctx.createOscillator();
          const cGain = this.ctx.createGain();
          chime.type = 'triangle';
          chime.frequency.setValueAtTime(freq, t);
          cGain.gain.setValueAtTime(0.001, t);
          cGain.gain.linearRampToValueAtTime(0.16, t + 0.01);
          cGain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
          chime.connect(cGain);
          cGain.connect(this.ctx.destination);
          chime.start(t);
          chime.stop(t + 0.24);
        });
      }
    }

    playBlockBreak() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      this._playWhoosh(now, 0.22, 950, 180, 0.24);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.18);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.22);
    }

    playFireExplosion() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      this._playWhoosh(now, 0.42, 680, 110, 0.3);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(120, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.3);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(320, now);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);
    }

    /** Big chunky TNT barrel boom */
    playTntExplosion() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      this._playWhoosh(now, 0.65, 520, 80, 0.42);
      const sub = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(135, now);
      sub.frequency.exponentialRampToValueAtTime(28, now + 0.55);
      gain.gain.setValueAtTime(0.42, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
      sub.connect(gain);
      gain.connect(this.ctx.destination);
      sub.start(now);
      sub.stop(now + 0.65);
    }

    /** Ice Wizard crystalline cast sound */
    playFrostCast() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      this._playWhoosh(now, 0.28, 2200, 900, 0.16);
      [1046.5, 1318.5, 1568, 2093].forEach((f, i) => {
        const t = now + i * 0.04;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.11, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.28);
      });
    }

    /** Crisp crystalline freeze shatter on impact */
    playFrostFreeze() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      this._playWhoosh(now, 0.36, 3600, 1100, 0.22);
      [1760, 2349, 2637, 1397].forEach((f, i) => {
        const t = now + i * 0.032;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.14, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.35);
      });
    }

    /** Firework whistle launch */
    playFireworkLaunch() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(1680, now + 0.42);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.48);
      this._playWhoosh(now, 0.38, 1400, 600, 0.16);
    }

    /** Festive firework burst + crackles! */
    playFireworkBurst() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      this.playTntExplosion();
      for (let i = 0; i < 6; i++) {
        const t = now + 0.08 + i * 0.055 + Math.random() * 0.03;
        this._playWhoosh(t, 0.09, 2600 + Math.random() * 1400, 800, 0.16);
      }
    }

    playThorThunder() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;

      if (this.noiseBuffer) {
        const zap = this.ctx.createBufferSource();
        zap.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.setValueAtTime(3400, now);
        hp.frequency.exponentialRampToValueAtTime(900, now + 0.45);
        hp.Q.setValueAtTime(2.5, now);

        const zGain = this.ctx.createGain();
        zGain.gain.setValueAtTime(0.001, now);
        zGain.gain.linearRampToValueAtTime(0.32, now + 0.015);
        zGain.gain.setValueAtTime(0.18, now + 0.08);
        zGain.gain.linearRampToValueAtTime(0.28, now + 0.12);
        zGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

        zap.connect(hp);
        hp.connect(zGain);
        zGain.connect(this.ctx.destination);
        zap.start(now);
        zap.stop(now + 0.52);

        const rumble = this.ctx.createBufferSource();
        rumble.buffer = this.noiseBuffer;
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(260, now);
        lp.frequency.exponentialRampToValueAtTime(75, now + 1.25);

        const rGain = this.ctx.createGain();
        rGain.gain.setValueAtTime(0.001, now);
        rGain.gain.linearRampToValueAtTime(0.45, now + 0.04);
        rGain.gain.exponentialRampToValueAtTime(0.22, now + 0.45);
        rGain.gain.exponentialRampToValueAtTime(0.001, now + 1.35);

        rumble.connect(lp);
        lp.connect(rGain);
        rGain.connect(this.ctx.destination);
        rumble.start(now);
        rumble.stop(now + 1.4);
      }

      const sub = this.ctx.createOscillator();
      const sGain = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(115, now);
      sub.frequency.exponentialRampToValueAtTime(32, now + 0.65);
      sGain.gain.setValueAtTime(0.38, now);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
      sub.connect(sGain);
      sGain.connect(this.ctx.destination);
      sub.start(now);
      sub.stop(now + 0.72);
    }

    /** Joyful rising combo chime */
    playCombo(kills) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const scale = [587.33, 739.99, 880, 1174.66];
      const n = Math.min(4, Math.max(2, kills));
      for (let i = 0; i < n; i++) {
        const t = now + i * 0.055;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(scale[i], t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.14, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.25);
      }
    }

    playCoin() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      [987.77, 1318.51].forEach((freq, i) => {
        const t = now + i * 0.06;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.14, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.24);
      });
    }

    playVictory() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const melody = [
        { f: 523.25, t: 0.0, d: 0.14 },
        { f: 659.25, t: 0.13, d: 0.14 },
        { f: 783.99, t: 0.26, d: 0.14 },
        { f: 1046.5, t: 0.4, d: 0.48 },
        { f: 783.99, t: 0.4, d: 0.48 },
        { f: 659.25, t: 0.4, d: 0.48 }
      ];
      melody.forEach((n) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(n.f, now + n.t);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2400, now + n.t);
        gain.gain.setValueAtTime(0.001, now + n.t);
        gain.gain.linearRampToValueAtTime(0.16, now + n.t + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now + n.t);
        osc.stop(now + n.t + n.d + 0.03);
      });
    }

    playDefeat() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const notes = [
        { f: 392.0, t: 0.0, d: 0.2 },
        { f: 349.23, t: 0.2, d: 0.2 },
        { f: 329.63, t: 0.4, d: 0.2 },
        { f: 261.63, t: 0.62, d: 0.45 }
      ];
      notes.forEach((n) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(n.f, now + n.t);
        gain.gain.setValueAtTime(0.001, now + n.t);
        gain.gain.linearRampToValueAtTime(0.14, now + n.t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now + n.t);
        osc.stop(now + n.t + n.d + 0.02);
      });
    }

    playUiClick() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(920, now + 0.045);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.12, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.06);
    }

    /** Magical ascending chime when merging archers! */
    playMerge(tier) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const base = 440 * Math.pow(1.12, (tier || 2) - 1);
      [1, 1.25, 1.5, 2.0].forEach((m, i) => {
        const t = now + i * 0.055;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(base * m, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.16, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.3);
      });
    }

    /** Cheerful sparkle chime for answering a math question right! */
    playMathCorrect(streak) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const boost = Math.min(4, Math.max(0, (streak || 1) - 1));
      const notes = [523.25, 659.25, 783.99, 1046.5].slice(0, Math.min(4, 2 + boost));
      notes.forEach((f, i) => {
        const t = now + i * 0.06;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.16, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.26);
      });
    }

    /** Gentle encouraging boop on wrong math answer */
    playMathWrong() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(195, now + 0.18);
      g.gain.setValueAtTime(0.12, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.22);
    }
  }

  global.QiuqiuAudio = new SoundManager();
})(window);
