/**
 * Música por época (archivos en bucle exacto) y efectos: muestras grabadas con
 * respaldo sintetizado mientras cargan.
 */
import { SFX } from './game/assetlist';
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

/** Pistas grabadas (public/assets/music): segundos que dura una vuelta exacta. */
const LOOPS: Record<string, number> = {
  menu_piedra: 62.6087,
  menu_castillos: 76.24,
  menu_actualidad: 31.87,
  menu_futuro: 64.05,
  piedra: 94.27,
  castillos: 91.36,
  actualidad: 119.5,
  futuro: 87.54,
  supervivencia: 96.0,
  jefe: 102.0,
};
const LOOP_FROM = 0.05;
const MUSIC_VOL = 0.5;

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

const SETTINGS_KEY = 'tcubefight-audio-v1';

class AudioEngine {
  private ctx?: AudioContext;
  private master!: GainNode;
  private musicGain!: GainNode;
  private sfxGain!: GainNode;
  private noiseBuf?: AudioBuffer;
  private themeName = '';
  private track?: { src: AudioBufferSourceNode; gain: GainNode };
  private samples: Record<string, AudioBuffer> = {};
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
      this.musicGain.gain.value = this.musicOn ? MUSIC_VOL : 0;
      this.musicGain.connect(this.master);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxOn ? 0.9 : 0;
      this.sfxGain.connect(this.master);
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      for (const n of SFX) this.fetchBuffer(`assets/sfx/${n}.mp3`).then((b) => b && (this.samples[n] = b));
      if (this.themeName) this.startTrack(this.themeName);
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
    if (this.ctx) this.musicGain.gain.setTargetAtTime(this.musicOn ? MUSIC_VOL : 0, this.ctx.currentTime, 0.05);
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
    this.musicGain.gain.setTargetAtTime(on ? 0.14 : MUSIC_VOL, this.ctx.currentTime, 0.1);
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
    if (this.sample('confirm', 0.55)) return;
    this.tone(900, 0.06, { type: 'square', vol: 0.09, slideTo: 1300 });
  }
  pick() {
    if (!this.gate('pick', 40)) return;
    this.tone(500, 0.08, { type: 'triangle', vol: 0.18, slideTo: 800 });
  }
  place() {
    if (!this.gate('place', 30)) return;
    this.sample('land', 0.5, 1.3);
    this.tone(220, 0.1, { type: 'triangle', vol: 0.3, slideTo: 110 });
    this.noise(0.06, { vol: 0.12, freq: 900 });
  }
  invalid() {
    if (!this.gate('invalid', 80)) return;
    this.tone(260, 0.14, { type: 'square', vol: 0.08, slideTo: 180, filter: 1200 });
  }
  clear(lines: number) {
    if (!this.gate('clear', 60)) return;
    this.sample('gem', 0.6, 1 + lines * 0.08);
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
    if (this.sample(heavy ? 'impact' : 'hit', heavy ? 0.6 : 0.4)) return;
    this.noise(0.07, { vol: 0.13, freq: heavy ? 600 : 1400, type: 'bandpass' });
    this.tone(heavy ? 140 : 220, 0.07, { type: 'triangle', vol: 0.12, slideTo: heavy ? 70 : 120 });
  }
  shoot(enemy: boolean) {
    if (!this.gate(enemy ? 'shootE' : 'shoot', 55)) return;
    if (this.sample('shoot', 0.28, enemy ? 0.75 : 1.1)) return;
    this.tone(enemy ? 900 : 1400, 0.09, { type: 'square', vol: 0.05, slideTo: enemy ? 300 : 500, filter: 3500 });
  }
  enemyDie() {
    if (!this.gate('edie', 50)) return;
    this.sample('kill', 0.5);
    this.tone(500, 0.1, { type: 'sine', vol: 0.16, slideTo: 1100 });
    this.noise(0.08, { vol: 0.08, freq: 3000, type: 'highpass' });
  }
  allyDie() {
    if (!this.gate('adie', 70)) return;
    this.tone(520, 0.2, { type: 'triangle', vol: 0.12, slideTo: 200 });
  }
  coin() {
    if (!this.gate('coin', 70)) return;
    if (this.sample('coin', 0.35)) return;
    this.notes([88, 93], 0.06, 0.12, { type: 'square', vol: 0.06 });
  }
  baseHit() {
    if (!this.gate('base', 120)) return;
    this.sample('impact', 0.7, 0.7);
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
    this.sample('big_kill', 0.9);
    this.noise(1.0, { vol: 0.5, freq: 3000, sweepTo: 80 });
    this.tone(90, 0.7, { type: 'sine', vol: 0.45, slideTo: 30 });
    this.notes([72, 76, 79, 84], 0.09, 0.3, { type: 'square', vol: 0.09, filter: 3000 });
  }
  waveStart() {
    if (!this.ctx || !this.sfxOn) return;
    this.sample('boss', 0.45);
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
    this.sample('level_up', 0.6);
    this.notes([67, 71, 74, 79, 83], 0.05, 0.18, { type: 'square', vol: 0.08, filter: 4000 });
  }

  paint() {
    if (!this.gate('paint', 60)) return;
    this.sample('gem', 0.5);
    this.notes([79, 83, 86], 0.035, 0.12, { type: 'triangle', vol: 0.12 });
  }

  private async fetchBuffer(url: string): Promise<AudioBuffer | null> {
    try {
      const r = await fetch(url);
      if (!r.ok) return null;
      return await this.ctx!.decodeAudioData(await r.arrayBuffer());
    } catch {
      return null;
    }
  }

  /** Reproduce una muestra; devuelve false si aún no ha cargado. */
  private sample(name: string, vol = 0.5, rate = 1): boolean {
    const buf = this.samples[name];
    if (!buf || !this.ctx) return false;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate * (0.94 + Math.random() * 0.12);
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(g).connect(this.sfxGain);
    src.start();
    return true;
  }

  // ------------------------------------------------------------ música
  playMusic(name: string) {
    if (this.themeName === name) return;
    this.themeName = name;
    if (this.ctx) this.startTrack(name);
  }

  stopMusic() {
    this.themeName = '';
    this.fadeOut(0.4);
  }

  private fadeOut(secs: number) {
    if (!this.track || !this.ctx) return;
    const { src, gain } = this.track;
    this.track = undefined;
    gain.gain.setTargetAtTime(0, this.ctx.currentTime, secs / 3);
    src.stop(this.ctx.currentTime + secs * 2);
  }

  private async startTrack(name: string) {
    this.fadeOut(0.6);
    const buf = await this.fetchBuffer(`assets/music/${name}.mp3`);
    // si mientras cargaba se cambió de pantalla, esta pista ya no toca
    if (!buf || !this.ctx || this.themeName !== name || this.track) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.loopStart = LOOP_FROM;
    src.loopEnd = Math.min(buf.duration, LOOP_FROM + (LOOPS[name] ?? buf.duration));
    const gain = this.ctx.createGain();
    src.connect(gain).connect(this.musicGain);
    src.start();
    this.track = { src, gain };
  }
}

export const audio = new AudioEngine();
