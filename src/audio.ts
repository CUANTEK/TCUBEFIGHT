/**
 * Audio 100% sintetizado con Web Audio (sin archivos): música por época y efectos.
 * Ventajas: pesa 0 KB, funciona sin conexión y no tiene problemas de licencias.
 */
import type { UnitKind } from './data';

type Wave = OscillatorType;

interface ToneOpts {
  type?: Wave;
  vol?: number;
  attack?: number;
  slideTo?: number;
  when?: number;
  dest?: AudioNode;
  filter?: number;
}

interface Theme {
  bpm: number;
  root: number; // nota MIDI de la tónica
  scale: number[]; // semitonos de la escala
  prog: number[]; // grado de la escala por compás (8 compases)
  lead: Wave;
  leadVol: number;
  leadLen: number; // duración relativa de cada nota de la melodía
  bass: Wave;
  bassPattern: string; // 16 pasos: x = nota, o = quinta, . = silencio
  kick: string;
  snare: string;
  hat: string;
  tom?: string;
  arp?: Wave;
  pad?: Wave;
  seed: number;
}

const MAJ = [0, 2, 4, 5, 7, 9, 11];
const MIN = [0, 2, 3, 5, 7, 8, 10];
const DOR = [0, 2, 3, 5, 7, 9, 10];
const PENTA = [0, 2, 4, 7, 9];

const THEMES: Record<string, Theme> = {
  menu: {
    bpm: 112, root: 60, scale: MAJ, prog: [0, 4, 5, 3, 0, 4, 3, 4],
    lead: 'square', leadVol: 0.07, leadLen: 0.7, bass: 'triangle', bassPattern: 'x...x.o.x...x.o.',
    kick: 'x.......x.......', snare: '....x.......x...', hat: '..x...x...x...x.', arp: 'triangle', seed: 7,
  },
  piedra: {
    bpm: 104, root: 57, scale: PENTA, prog: [0, 0, 3, 2, 0, 0, 3, 4],
    lead: 'sine', leadVol: 0.12, leadLen: 0.35, bass: 'triangle', bassPattern: 'x..x..x.x..x..o.',
    kick: 'x..x..x.x..x....', snare: '', hat: '', tom: '....x..x....x.xx', seed: 3,
  },
  castillos: {
    bpm: 116, root: 50, scale: DOR, prog: [0, 6, 5, 4, 0, 6, 3, 4],
    lead: 'sawtooth', leadVol: 0.045, leadLen: 0.45, bass: 'triangle', bassPattern: 'x...o...x...o...',
    kick: 'x.......x.......', snare: '....x.......x..x', hat: 'x.x.x.x.x.x.x.x.', arp: 'square', seed: 11,
  },
  actualidad: {
    bpm: 128, root: 52, scale: MIN, prog: [0, 5, 2, 6, 0, 5, 3, 4],
    lead: 'square', leadVol: 0.06, leadLen: 0.6, bass: 'square', bassPattern: 'x.x.x.x.x.x.o.o.',
    kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'xxxxxxxxxxxxxxxx', seed: 19,
  },
  futuro: {
    bpm: 120, root: 53, scale: MIN, prog: [0, 5, 3, 6, 0, 5, 3, 4],
    lead: 'sawtooth', leadVol: 0.05, leadLen: 0.8, bass: 'sawtooth', bassPattern: 'xxo.xxo.xxo.xxo.',
    kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.', arp: 'sawtooth', pad: 'sawtooth', seed: 29,
  },
};

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

function rng(seed: number) {
  let s = seed * 9301 + 49297;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

const SETTINGS_KEY = 'tcubefight-audio-v1';

class AudioEngine {
  private ctx?: AudioContext;
  private master!: GainNode;
  private musicGain!: GainNode;
  private sfxGain!: GainNode;
  private noiseBuf?: AudioBuffer;
  private timer?: number;
  private theme?: Theme;
  private themeName = '';
  private melody: (number | null)[] = [];
  private step = 0;
  private nextTime = 0;
  private last: Record<string, number> = {};
  musicOn = true;
  sfxOn = true;

  constructor() {
    try {
      const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}');
      if (typeof s.music === 'boolean') this.musicOn = s.music;
      if (typeof s.sfx === 'boolean') this.sfxOn = s.sfx;
    } catch {
      /* sin almacenamiento */
    }
  }

  /** Los navegadores solo permiten sonido después de un toque del usuario. */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.8;
      const comp = this.ctx.createDynamicsCompressor();
      this.master.connect(comp).connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicOn ? 0.55 : 0;
      this.musicGain.connect(this.master);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxOn ? 0.9 : 0;
      this.sfxGain.connect(this.master);
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      if (this.themeName) this.startScheduler();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  private save() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({ music: this.musicOn, sfx: this.sfxOn }));
    } catch {
      /* sin almacenamiento */
    }
  }

  toggleMusic() {
    this.musicOn = !this.musicOn;
    if (this.ctx) this.musicGain.gain.setTargetAtTime(this.musicOn ? 0.55 : 0, this.ctx.currentTime, 0.05);
    this.save();
    return this.musicOn;
  }

  toggleSfx() {
    this.sfxOn = !this.sfxOn;
    if (this.ctx) this.sfxGain.gain.setTargetAtTime(this.sfxOn ? 0.9 : 0, this.ctx.currentTime, 0.05);
    this.save();
    return this.sfxOn;
  }

  /** Silencia todo cuando la app pasa a segundo plano. */
  setHidden(hidden: boolean) {
    if (!this.ctx) return;
    if (hidden) this.ctx.suspend();
    else this.ctx.resume();
  }

  /** Baja la música (pausa) o la regresa. */
  duck(on: boolean) {
    if (!this.ctx || !this.musicOn) return;
    this.musicGain.gain.setTargetAtTime(on ? 0.15 : 0.55, this.ctx.currentTime, 0.1);
  }

  // ------------------------------------------------------------ primitivas
  private tone(freq: number, dur: number, o: ToneOpts = {}) {
    if (!this.ctx) return;
    const t = o.when ?? this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = o.type ?? 'square';
    osc.frequency.setValueAtTime(freq, t);
    if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.slideTo), t + dur);
    const vol = o.vol ?? 0.2;
    const a = o.attack ?? 0.005;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node: AudioNode = osc;
    if (o.filter) {
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = o.filter;
      osc.connect(f);
      node = f;
    }
    node.connect(g).connect(o.dest ?? this.sfxGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noise(dur: number, o: { vol?: number; freq?: number; type?: BiquadFilterType; when?: number; dest?: AudioNode; sweepTo?: number } = {}) {
    if (!this.ctx || !this.noiseBuf) return;
    const t = o.when ?? this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = o.type ?? 'lowpass';
    f.frequency.setValueAtTime(o.freq ?? 2000, t);
    if (o.sweepTo) f.frequency.exponentialRampToValueAtTime(o.sweepTo, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(o.vol ?? 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(o.dest ?? this.sfxGain);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }

  /** Evita saturar con el mismo efecto muchas veces seguidas. */
  private gate(name: string, ms: number): boolean {
    if (!this.ctx || !this.sfxOn) return false;
    const now = performance.now();
    if (now - (this.last[name] ?? 0) < ms) return false;
    this.last[name] = now;
    return true;
  }

  private notes(midis: number[], gap: number, dur: number, o: ToneOpts = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    midis.forEach((m, i) => this.tone(mtof(m), dur, { ...o, when: t0 + i * gap }));
  }

  // ------------------------------------------------------------ efectos
  click() {
    if (!this.gate('click', 40)) return;
    this.tone(900, 0.06, { type: 'square', vol: 0.09, slideTo: 1300 });
  }
  pick() {
    if (!this.gate('pick', 40)) return;
    this.tone(500, 0.08, { type: 'triangle', vol: 0.18, slideTo: 800 });
  }
  place() {
    if (!this.gate('place', 30)) return;
    this.tone(220, 0.1, { type: 'triangle', vol: 0.3, slideTo: 110 });
    this.noise(0.06, { vol: 0.12, freq: 900 });
  }
  invalid() {
    if (!this.gate('invalid', 80)) return;
    this.tone(260, 0.14, { type: 'square', vol: 0.08, slideTo: 180, filter: 1200 });
  }
  clear(lines: number) {
    if (!this.gate('clear', 60)) return;
    const base = 72 + Math.min(lines - 1, 4) * 2;
    this.notes([base, base + 4, base + 7, base + 12], 0.05, 0.18, { type: 'square', vol: 0.1, filter: 4000 });
    this.noise(0.35, { vol: 0.08, freq: 5000, type: 'highpass' });
    if (lines >= 2 && this.ctx) {
      const t0 = this.ctx.currentTime + 0.22;
      [base + 12, base + 16, base + 19, base + 24].forEach((m, i) => this.tone(mtof(m), 0.25, { type: 'triangle', vol: 0.16, when: t0 + i * 0.06 }));
    }
  }
  spawn(kind: UnitKind, elite: boolean) {
    if (!this.gate('spawn', 50)) return;
    const f = { infantry: 420, archer: 620, flyer: 880, heavy: 160 }[kind];
    const type: Wave = kind === 'heavy' ? 'sawtooth' : kind === 'flyer' ? 'sine' : 'square';
    this.tone(f, 0.16, { type, vol: kind === 'heavy' ? 0.14 : 0.1, slideTo: f * (kind === 'flyer' ? 1.6 : 1.4), filter: 3000 });
    this.tone(f * 2, 0.06, { type: 'sine', vol: 0.06, when: (this.ctx?.currentTime ?? 0) + 0.06 });
    if (elite) this.notes([84, 88, 91, 96], 0.05, 0.2, { type: 'triangle', vol: 0.12 });
  }
  hit(heavy = false) {
    if (!this.gate('hit', 45)) return;
    this.noise(0.07, { vol: 0.13, freq: heavy ? 600 : 1400, type: 'bandpass' });
    this.tone(heavy ? 140 : 220, 0.07, { type: 'triangle', vol: 0.12, slideTo: heavy ? 70 : 120 });
  }
  shoot(enemy: boolean) {
    if (!this.gate(enemy ? 'shootE' : 'shoot', 55)) return;
    this.tone(enemy ? 900 : 1400, 0.09, { type: 'square', vol: 0.05, slideTo: enemy ? 300 : 500, filter: 3500 });
  }
  enemyDie() {
    if (!this.gate('edie', 50)) return;
    this.tone(500, 0.1, { type: 'sine', vol: 0.16, slideTo: 1100 });
    this.noise(0.08, { vol: 0.08, freq: 3000, type: 'highpass' });
  }
  allyDie() {
    if (!this.gate('adie', 70)) return;
    this.tone(520, 0.2, { type: 'triangle', vol: 0.12, slideTo: 200 });
  }
  coin() {
    if (!this.gate('coin', 70)) return;
    this.notes([88, 93], 0.06, 0.12, { type: 'square', vol: 0.06 });
  }
  baseHit() {
    if (!this.gate('base', 120)) return;
    this.tone(110, 0.25, { type: 'sine', vol: 0.35, slideTo: 50 });
    this.noise(0.18, { vol: 0.12, freq: 500 });
  }
  portalHit() {
    if (!this.gate('portal', 90)) return;
    this.tone(330, 0.08, { type: 'sawtooth', vol: 0.05, slideTo: 260, filter: 1500 });
    this.noise(0.05, { vol: 0.06, freq: 1800, type: 'bandpass' });
  }
  boom() {
    if (!this.ctx || !this.sfxOn) return;
    this.noise(1.0, { vol: 0.5, freq: 3000, sweepTo: 80 });
    this.tone(90, 0.7, { type: 'sine', vol: 0.45, slideTo: 30 });
    this.notes([72, 76, 79, 84], 0.09, 0.3, { type: 'square', vol: 0.09, filter: 3000 });
  }
  waveStart() {
    if (!this.ctx || !this.sfxOn) return;
    const t = this.ctx.currentTime;
    this.tone(mtof(57), 0.25, { type: 'sawtooth', vol: 0.12, filter: 1400, when: t });
    this.tone(mtof(64), 0.5, { type: 'sawtooth', vol: 0.12, filter: 1400, when: t + 0.22 });
    this.noise(0.3, { vol: 0.12, freq: 400, when: t });
  }
  tick(n: number) {
    if (!this.gate('tick', 300)) return;
    this.tone(n <= 3 ? 1320 : 880, 0.07, { type: 'sine', vol: n <= 3 ? 0.18 : 0.1 });
  }
  blocked() {
    if (!this.ctx || !this.sfxOn) return;
    this.tone(140, 0.4, { type: 'sawtooth', vol: 0.12, slideTo: 90, filter: 900 });
  }
  victory() {
    if (!this.ctx || !this.sfxOn) return;
    this.notes([72, 76, 79, 84], 0.12, 0.3, { type: 'square', vol: 0.1, filter: 4000 });
    const t = this.ctx.currentTime + 0.5;
    for (const m of [72, 76, 79, 84]) this.tone(mtof(m), 1.1, { type: 'triangle', vol: 0.1, when: t });
  }
  defeat() {
    if (!this.ctx || !this.sfxOn) return;
    this.notes([67, 66, 65], 0.28, 0.3, { type: 'sawtooth', vol: 0.1, filter: 1200 });
    this.tone(mtof(64), 1.0, { type: 'sawtooth', vol: 0.1, filter: 1000, slideTo: mtof(62), when: this.ctx.currentTime + 0.84 });
  }
  star(i: number) {
    if (!this.ctx || !this.sfxOn) return;
    this.tone(mtof(84 + i * 4), 0.25, { type: 'triangle', vol: 0.15 });
  }
  upgrade() {
    if (!this.ctx || !this.sfxOn) return;
    this.notes([67, 71, 74, 79, 83], 0.05, 0.18, { type: 'square', vol: 0.08, filter: 4000 });
  }

  // ------------------------------------------------------------ música
  playMusic(name: string) {
    if (this.themeName === name) return;
    this.themeName = name;
    this.theme = THEMES[name] ?? THEMES.menu;
    this.melody = this.composeMelody(this.theme);
    this.step = 0;
    if (this.ctx) this.startScheduler();
  }

  stopMusic() {
    this.themeName = '';
    if (this.timer) window.clearInterval(this.timer);
    this.timer = undefined;
  }

  /** Melodía generada a partir de la progresión (determinista por tema). */
  private composeMelody(th: Theme): (number | null)[] {
    const r = rng(th.seed);
    const rhythms = ['x.x.x..xx.x.x...', 'x..x..x.x.x.xx..', 'x.xxx.x.x...x.x.', 'x...x.x.xx.xx...'];
    const phrase = (bars: number[]) => {
      const out: (number | null)[] = [];
      let deg = 2;
      for (const chord of bars) {
        const rh = rhythms[Math.floor(r() * rhythms.length)];
        for (let i = 0; i < 16; i++) {
          if (rh[i] !== 'x') {
            out.push(null);
            continue;
          }
          const chordTones = [chord, chord + 2, chord + 4];
          if (i % 4 === 0) deg = chordTones[Math.floor(r() * 3)] + (r() < 0.3 ? 7 : 0);
          else deg += Math.floor(r() * 5) - 2;
          deg = Math.max(-2, Math.min(9, deg));
          const n = th.scale.length;
          const oct = Math.floor(deg / n);
          const idx = ((deg % n) + n) % n;
          out.push(th.root + 12 + oct * 12 + th.scale[idx]);
        }
      }
      return out;
    };
    const p = th.prog;
    const a = phrase([p[0], p[1]]);
    const b = phrase([p[2], p[3]]);
    const c = phrase([p[6], p[7]]);
    return [...a, ...b, ...a, ...c];
  }

  private startScheduler() {
    if (!this.ctx) return;
    if (this.timer) window.clearInterval(this.timer);
    this.nextTime = this.ctx.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), 25);
  }

  private chordRoot(th: Theme, bar: number, extra = 0) {
    const deg = th.prog[bar % th.prog.length] + extra;
    const n = th.scale.length;
    return th.root + Math.floor(deg / n) * 12 + th.scale[deg % n];
  }

  private schedule() {
    if (!this.ctx || !this.theme) return;
    const th = this.theme;
    const sixteenth = 60 / th.bpm / 4;
    while (this.nextTime < this.ctx.currentTime + 0.15) {
      const t = this.nextTime;
      const s = this.step % 16;
      const bar = Math.floor(this.step / 16) % 8;
      const d = this.musicGain;
      const root = this.chordRoot(th, bar);
      // batería
      if (th.kick[s] === 'x') {
        this.tone(150, 0.18, { type: 'sine', vol: 0.5, slideTo: 45, when: t, dest: d });
      }
      if (th.snare[s] === 'x') this.noise(0.14, { vol: 0.22, freq: 1800, type: 'bandpass', when: t, dest: d });
      if (th.hat[s] === 'x') this.noise(0.04, { vol: 0.07, freq: 8000, type: 'highpass', when: t, dest: d });
      if (th.tom && th.tom[s] === 'x') this.tone(s % 2 ? 180 : 130, 0.2, { type: 'sine', vol: 0.3, slideTo: 80, when: t, dest: d });
      // bajo
      const bp = th.bassPattern[s];
      if (bp === 'x' || bp === 'o') {
        const m = (bp === 'o' ? root + 7 : root) - 12;
        this.tone(mtof(m), sixteenth * 1.8, { type: th.bass, vol: 0.22, filter: 900, when: t, dest: d });
      }
      // arpegio
      if (th.arp && s % 2 === 0) {
        const tones = [0, 2, 4, 7];
        const deg = th.prog[bar] + tones[(s / 2) % 4];
        const n = th.scale.length;
        const m = th.root + 12 + Math.floor(deg / n) * 12 + th.scale[deg % n];
        this.tone(mtof(m), sixteenth * 0.9, { type: th.arp, vol: 0.03, filter: 2500, when: t, dest: d });
      }
      // colchón de acordes
      if (th.pad && s === 0) {
        for (const e of [0, 2, 4]) this.tone(mtof(this.chordRoot(th, bar, e)), sixteenth * 15, { type: th.pad, vol: 0.025, attack: 0.3, filter: 1200, when: t, dest: d });
      }
      // melodía
      const note = this.melody[this.step % this.melody.length];
      if (note) this.tone(mtof(note), sixteenth * 2 * th.leadLen + 0.05, { type: th.lead, vol: th.leadVol, filter: 3500, when: t, dest: d });
      this.nextTime += sixteenth;
      this.step++;
    }
  }
}

export const audio = new AudioEngine();
