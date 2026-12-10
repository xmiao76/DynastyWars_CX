import type { CombatEvent } from '../core/combat';
import type { Cue } from '../core/run';

const THEMES = [
  { pitches: [57, 64, 62, 69, 67, 64, 62, 55, 57, 60, 62, 67, 64, 62, 57, 55], beat: 0.34 },
  { pitches: [50, 57, 60, 62, 50, 57, 65, 64, 50, 53, 55, 60, 50, 62, 53, 48], beat: 0.238 },
] as const;

const frequency = (note: number) => 440 * Math.pow(2, (note - 69) / 12);

export class FleetAudio {
  private context?: AudioContext;
  private master?: GainNode;
  private music?: GainNode;
  private noise?: AudioBuffer;
  private muted = false;
  private theme: number | null = null;
  private next = 0;
  private index = 0;

  unlock() {
    if (!this.context) {
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = this.muted ? 0 : 0.67;
      this.master.connect(this.context.destination);
      this.music = this.context.createGain();
      this.music.gain.value = 0;
      this.music.connect(this.master);
      this.noise = this.context.createBuffer(1, Math.ceil(this.context.sampleRate * 0.5), this.context.sampleRate);
      const channel = this.noise.getChannelData(0);
      let state = 16331;
      for (let i = 0; i < channel.length; i++) {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        channel[i] = state / 0x80000000 - 1;
      }
    }
    if (this.context.state === 'suspended') void this.context.resume().catch(() => undefined);
  }

  mute(value: boolean) {
    this.muted = value;
    if (this.context && this.master) this.master.gain.setTargetAtTime(value ? 0 : 0.67, this.context.currentTime, 0.035);
  }

  play(theme: number | null) {
    if (this.theme === theme) return;
    this.theme = theme;
    this.index = 0;
    this.next = 0;
    if (this.music && this.context) this.music.gain.setTargetAtTime(theme === null ? 0 : 0.32, this.context.currentTime, 0.14);
  }

  update() {
    if (!this.context || !this.music || this.theme === null || this.context.state !== 'running') return;
    const now = this.context.currentTime;
    const theme = THEMES[this.theme];
    if (this.next < now) this.next = now + 0.03;
    if (this.next > now + 0.09) return;
    const i = this.index++;
    const note = theme.pitches[i % theme.pitches.length];
    this.tone(this.next, frequency(note), 0.22, i % 4 === 2 ? 0.08 : 0.12, 'triangle', this.music);
    if (i % 4 === 0) {
      this.tone(this.next, frequency(note - 24), 0.34, 0.16, 'sine', this.music, -12);
      this.rustle(this.next, 130, 0.16, 0.12, this.music);
    }
    if (this.theme === 1 && i % 4 === 2) this.rustle(this.next, 540, 0.12, 0.13, this.music);
    this.next += theme.beat;
  }

  combat(event: CombatEvent) {
    if (!this.context || !this.master || this.muted) return;
    const t = this.context.currentTime;
    if (event.type === 'hit') {
      this.rustle(t, event.source === 'hero' ? 950 : 550, 0.16, 0.23, this.master);
      this.tone(t, (event.damage ?? 0) > 19 ? 86 : 142, 0.13, 0.16, 'triangle', this.master, -39);
    } else if (event.type === 'blocked') {
      this.tone(t, 411, 0.16, 0.11, 'triangle', this.master, -96);
    } else if (event.type === 'swing' && !event.cause.endsWith(':windup')) {
      if (event.cause === 'aim') {
        this.tone(t, 325, 0.10, 0.14, 'triangle', this.master, -15);
        this.rustle(t, 1750, 0.10, 0.08, this.master);
      } else if (event.cause === 'signal') {
        this.tone(t, 196, 0.19, 0.13, 'triangle', this.master);
        this.tone(t + 0.16, 262, 0.26, 0.13, 'triangle', this.master);
      } else if (event.cause === 'guard' || event.cause === 'leap') {
        this.tone(t, event.cause === 'guard' ? 177 : 96, 0.16, 0.12, 'triangle', this.master, -46);
        this.rustle(t, 670, 0.18, 0.19, this.master);
      } else if (event.cause === 'smash') {
        this.tone(t, 108, 0.16, 0.14, 'triangle', this.master, -34);
        this.rustle(t, 540, 0.18, 0.15, this.master);
      } else {
        this.rustle(t, event.source === 'hero' ? 1550 : 840, 0.14, 0.101, this.master);
      }
    } else if (event.type === 'swing' && event.source === 'enemy') {
      this.tone(t, 234, 0.09, 0.07, 'sine', this.master, 40);
    } else if (event.type === 'land' && event.cause === 'thrown') {
      this.rustle(t, 280, 0.19, 0.18, this.master);
    }
  }

  cue(cue: Cue) {
    if (!this.context || !this.master || this.muted) return;
    const t = this.context.currentTime;
    if (cue.kind === 'volley') {
      for (let i = 0; i < 4; i++) this.rustle(t + i * 0.027, 1350 - i * 210, 0.11, 0.11, this.master);
    } else if (cue.kind === 'blast' || cue.kind === 'mast' || cue.kind === 'break') {
      this.rustle(t, cue.kind === 'break' ? 780 : 390, cue.kind === 'break' ? 0.2 : 0.42, 0.28, this.master);
    } else if (cue.kind === 'warning' || cue.kind === 'phase') {
      this.tone(t, 76, 0.37, 0.2, 'triangle', this.master, -24);
      this.tone(t + 0.17, 116, 0.24, 0.15, 'sine', this.master, -28);
    } else {
      const pitches = cue.kind === 'heal' ? [64, 67, 72] : cue.kind === 'victory' ? [55, 60, 62, 67, 72] : [60, 64, 67];
      pitches.forEach((note, index) => this.tone(t + index * 0.093, frequency(note), 0.24, 0.13, 'triangle', this.master!));
    }
  }

  private tone(t: number, hz: number, duration: number, volume: number, shape: OscillatorType, bus: GainNode, bend = 0) {
    const context = this.context!;
    const gain = context.createGain();
    const oscillator = context.createOscillator();
    oscillator.type = shape;
    oscillator.frequency.setValueAtTime(hz, t);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(24, hz + bend), t + duration);
    oscillator.connect(gain).connect(bus);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.009);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    oscillator.start(t);
    oscillator.stop(t + duration);
  }

  private rustle(t: number, hz: number, duration: number, volume: number, bus: GainNode) {
    const context = this.context!;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const amp = context.createGain();
    source.buffer = this.noise!;
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(hz, t);
    filter.Q.value = 0.65;
    source.connect(filter).connect(amp).connect(bus);
    amp.gain.setValueAtTime(volume, t);
    amp.gain.exponentialRampToValueAtTime(0.001, t + duration);
    source.start(t);
    source.stop(t + duration);
  }
}
