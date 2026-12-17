// Génère la musique (120 BPM, 60 s) et les bruitages de la vidéo en WAV.
// Aucune dépendance, aucun fichier externe : tout est synthétisé ici.
// Usage : node scripts/make-audio.mjs  (lancé aussi automatiquement par npm install)
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const SR = 44100;
const TAU = Math.PI * 2;
const HERE = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(HERE, '..', 'public');

// Bruit déterministe : le rendu est identique à chaque fois.
let seed = 1337;
const rand = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const noise = () => rand() * 2 - 1;
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const buf = (sec) => new Float32Array(Math.ceil(sec * SR));

function writeWav(name, left, right = left, peakTarget = 0.89) {
  const n = left.length;
  let peak = 1e-9;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
  const g = peakTarget / peak;
  const out = Buffer.alloc(44 + n * 4);
  out.write('RIFF', 0);
  out.writeUInt32LE(36 + n * 4, 4);
  out.write('WAVE', 8);
  out.write('fmt ', 12);
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20);
  out.writeUInt16LE(2, 22);
  out.writeUInt32LE(SR, 24);
  out.writeUInt32LE(SR * 4, 28);
  out.writeUInt16LE(4, 32);
  out.writeUInt16LE(16, 34);
  out.write('data', 36);
  out.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    const l = Math.max(-1, Math.min(1, left[i] * g));
    const r = Math.max(-1, Math.min(1, right[i] * g));
    out.writeInt16LE(Math.round(l * 32767), 44 + i * 4);
    out.writeInt16LE(Math.round(r * 32767), 46 + i * 4);
  }
  const file = path.join(PUBLIC, name);
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.writeFileSync(file, out);
}

// ---------- Instruments ----------
function kick(out, t0, g) {
  const s0 = Math.floor(t0 * SR);
  const n = Math.floor(0.42 * SR);
  let ph = 0;
  for (let i = 0; i < n && s0 + i < out.length; i++) {
    const t = i / SR;
    const f = 44 + 120 * Math.exp(-t * 28);
    ph += (TAU * f) / SR;
    const click = i < 90 ? noise() * 0.25 * (1 - i / 90) : 0;
    out[s0 + i] += (Math.sin(ph) * Math.exp(-t * 6.5) + click) * 0.9 * g;
  }
}

function clap(out, t0, g) {
  const s0 = Math.floor(t0 * SR);
  const n = Math.floor(0.25 * SR);
  let prev = 0;
  let lp = 0;
  for (let i = 0; i < n && s0 + i < out.length; i++) {
    const t = i / SR;
    const env = t < 0.03 ? Math.exp(-(t % 0.01) * 300) : Math.exp(-(t - 0.03) * 22);
    const x = noise();
    const hp = x - prev;
    prev = x;
    lp += (hp - lp) * 0.5;
    out[s0 + i] += lp * env * g;
  }
}

function hat(out, t0, g) {
  const s0 = Math.floor(t0 * SR);
  const n = Math.floor(0.06 * SR);
  let prev = 0;
  for (let i = 0; i < n && s0 + i < out.length; i++) {
    const t = i / SR;
    const x = noise();
    out[s0 + i] += (x - prev) * Math.exp(-t * 70) * g;
    prev = x;
  }
}

function bassNote(out, t0, m, g) {
  const s0 = Math.floor(t0 * SR);
  const d = 0.24;
  const n = Math.floor(d * SR);
  const f = mtof(m);
  let ph = 0;
  for (let i = 0; i < n && s0 + i < out.length; i++) {
    const t = i / SR;
    ph += (TAU * f) / SR;
    const env = Math.min(1, t / 0.005) * Math.exp(-t * 5) * Math.min(1, (d - t) / 0.02);
    out[s0 + i] += Math.tanh((Math.sin(ph) + 0.35 * Math.sin(2 * ph)) * 1.6) * env * g;
  }
}

function pluck(L, R, t0, m, g, pan, dark) {
  const s0 = Math.floor(t0 * SR);
  const n = Math.floor(0.3 * SR);
  const f = mtof(m);
  for (let i = 0; i < n && s0 + i < L.length; i++) {
    const t = i / SR;
    const w = TAU * f * t;
    const v = (Math.sin(w) + (dark ? 0.1 : 0.4) * Math.sin(2 * w) + (dark ? 0 : 0.2) * Math.sin(3 * w)) * Math.exp(-t * 14) * Math.min(1, t / 0.002);
    L[s0 + i] += v * g * (1 - pan) * 1.4;
    R[s0 + i] += v * g * pan * 1.4;
  }
}

function lead(L, R, t0, m, g) {
  const s0 = Math.floor(t0 * SR);
  const d = 0.95;
  const n = Math.floor(d * SR);
  const f = mtof(m);
  let ph = 0;
  for (let i = 0; i < n && s0 + i < L.length; i++) {
    const t = i / SR;
    ph += (TAU * f * (1 + 0.004 * Math.sin(TAU * 5.5 * t))) / SR;
    let v = 0;
    for (let k = 1; k <= 6; k++) v += Math.sin(k * ph) / k;
    const env = Math.min(1, t / 0.02) * (0.6 + 0.4 * Math.exp(-t * 4)) * Math.min(1, (d - t) / 0.1);
    L[s0 + i] += v * env * g;
    R[s0 + i] += v * env * g;
  }
}

function riser(out, t0, dur, g) {
  const s0 = Math.floor(t0 * SR);
  const n = Math.floor(dur * SR);
  let lp = 0;
  let ph = 0;
  for (let i = 0; i < n && s0 + i < out.length; i++) {
    const t = i / SR;
    const p = t / dur;
    lp += (noise() - lp) * (0.01 + 0.6 * p * p);
    ph += (TAU * (200 + 1000 * p * p)) / SR;
    out[s0 + i] += (lp * p * p + Math.sin(ph) * 0.12 * p) * g;
  }
}

function boom(out, t0, g) {
  const s0 = Math.floor(t0 * SR);
  const n = Math.floor(2 * SR);
  let ph = 0;
  let lp = 0;
  for (let i = 0; i < n && s0 + i < out.length; i++) {
    const t = i / SR;
    ph += (TAU * (30 + 70 * Math.exp(-t * 4))) / SR;
    lp += (noise() - lp) * 0.08;
    out[s0 + i] += (Math.sin(ph) * Math.exp(-t * 2.2) + lp * Math.exp(-t * 6) * 0.8) * g;
  }
}

function stab(out, t0, notes, g) {
  const s0 = Math.floor(t0 * SR);
  const n = Math.floor(1.8 * SR);
  for (const m of notes) {
    const f = mtof(m);
    for (let i = 0; i < n && s0 + i < out.length; i++) {
      const t = i / SR;
      let v = 0;
      for (let k = 1; k <= 6; k++) v += Math.sin(TAU * f * k * t) / k;
      out[s0 + i] += v * Math.exp(-t * 2.5) * Math.min(1, t / 0.004) * g;
    }
  }
}

// ---------- Musique ----------
function makeMusic() {
  const BPM = 120;
  const BEAT = 60 / BPM;
  const BAR = BEAT * 4;
  const BARS = 30; // 30 mesures de 2 s = 60 s, calées sur les scènes de la vidéo
  const N = Math.round(BARS * BAR * SR);
  const padL = new Float32Array(N);
  const padR = new Float32Array(N);
  const bass = new Float32Array(N);
  const drums = new Float32Array(N);
  const arpL = new Float32Array(N);
  const arpR = new Float32Array(N);
  const fx = new Float32Array(N);
  const CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]; // Am F C G
  const ROOTS = [33, 29, 36, 31];
  const LEAD = [[76, 72], [77, 72], [79, 76], [74, 71]];
  // Arrangement, mesure par mesure (voir les scènes dans src/LapidIntro.tsx).
  const arr = (b) => {
    if (b < 2) return {pad: 1}; // logo
    if (b < 4) return {pad: 1, kick: 1, hat: 0.6, bass: 1}; // slogan
    if (b < 8) return {pad: 1, kick: 1, hat: 1, bass: 1, arp: 1, clap: 1}; // chat
    if (b < 11) return {pad: 1, arp: 0.7, dark: true}; // chiffrement (break)
    if (b < 14) return {pad: 0.8, hat: 0.5, bass: 1}; // appel entrant
    if (b < 24) return {pad: 1, kick: 1, hat: 1, bass: 1, arp: 1, clap: 1}; // appel, serveurs, profil
    if (b < 27) return {pad: 1, kick: 1, hat: 1, bass: 1, arp: 1, clap: 1, lead: 1}; // tout est gratuit
    return {pad: 1, arp: 0.5, dark: true}; // fin
  };
  const kicks = [];

  for (let b = 0; b < BARS; b++) {
    const a = arr(b);
    const ci = b % 4;
    const chord = CHORDS[ci];
    const barT = b * BAR;

    if (a.pad) {
      const dur = BAR + 0.4;
      const s0 = Math.floor(barT * SR);
      const ns = Math.floor(dur * SR);
      const notes = [...chord, chord[0] + 12, ROOTS[ci] + 24];
      const bright = a.dark ? 0.35 : 0.8;
      for (const m of notes) {
        const f = mtof(m);
        for (const [det, side] of [[1.004, 0], [0.996, 1]]) {
          const fr = f * det;
          const target = side ? padR : padL;
          for (let i = 0; i < ns && s0 + i < N; i++) {
            const t = i / SR;
            const env = Math.min(1, t / 0.35) * Math.min(1, (dur - t) / 0.4);
            let v = 0;
            let amp = 1;
            for (let k = 1; k <= 5; k++) {
              v += (Math.sin(TAU * fr * k * t) * amp) / k;
              amp *= bright;
            }
            target[s0 + i] += v * env * 0.05 * a.pad;
          }
        }
      }
    }

    for (let q = 0; q < 4; q++) {
      const bt = barT + q * BEAT;
      if (a.kick) {
        kicks.push(bt);
        kick(drums, bt, a.kick);
      }
      if (a.clap && (q === 1 || q === 3)) clap(drums, bt, 0.55 * a.clap);
      if (a.hat) {
        hat(drums, bt + BEAT / 2, 0.22 * a.hat);
        hat(drums, bt + BEAT / 4, 0.07 * a.hat);
        hat(drums, bt + (3 * BEAT) / 4, 0.07 * a.hat);
      }
      if (a.bass) {
        for (let e = 0; e < 2; e++) bassNote(bass, bt + (e * BEAT) / 2, ROOTS[ci] + (e === 1 && q === 3 ? 12 : 0), 0.5 * a.bass);
      }
      if (a.arp) {
        const pat = [0, 1, 2, 1, 2, 0, 1, 2];
        for (let s = 0; s < 4; s++) {
          const step = q * 4 + s;
          const m = chord[pat[step % 8]] + 12 + (step % 8 === 7 ? 12 : 0);
          pluck(arpL, arpR, bt + (s * BEAT) / 4, m, 0.16 * a.arp, step % 2 ? 0.28 : 0.72, a.dark);
        }
      }
      if (a.lead && q % 2 === 0) lead(arpL, arpR, bt, LEAD[ci][q / 2], 0.09);
    }
  }

  // Montées avant les gros passages, impacts sur les moments forts.
  riser(fx, 3 * BAR, BAR, 0.35);
  riser(fx, 13 * BAR, BAR, 0.4);
  riser(fx, 26 * BAR, BAR, 0.35);
  boom(fx, 4 * BAR, 0.5);
  boom(fx, 14 * BAR, 0.6);
  boom(fx, 27 * BAR, 0.8);
  stab(fx, 27 * BAR, [45, 57, 60, 64, 69], 0.05);

  // Écho ping-pong sur l'arpège et le lead.
  const d = Math.floor(BEAT * 0.75 * SR);
  for (let i = d; i < N; i++) {
    arpL[i] += arpR[i - d] * 0.35;
    arpR[i] += arpL[i - d] * 0.35;
  }

  // Sidechain : le pad et la basse s'effacent légèrement à chaque kick.
  const duck = new Float32Array(N).fill(1);
  for (const kt of kicks) {
    const s = Math.floor(kt * SR);
    for (let i = 0; i < 0.3 * SR && s + i < N; i++) {
      const v = 1 - 0.55 * Math.exp(-i / SR / 0.09);
      if (v < duck[s + i]) duck[s + i] = v;
    }
  }

  const L = new Float32Array(N);
  const R = new Float32Array(N);
  const total = N / SR;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const fade = Math.min(1, t / 0.5) * Math.min(1, Math.max(0, (total - t) / 2.5));
    const dk = duck[i];
    const mono = drums[i] + bass[i] * dk + fx[i];
    L[i] = Math.tanh((mono + padL[i] * dk + arpL[i]) * 1.2) * fade;
    R[i] = Math.tanh((mono + padR[i] * dk + arpR[i]) * 1.2) * fade;
  }
  writeWav('music.wav', L, R, 0.9);
}

// ---------- Bruitages ----------
function bell(out, t0, m, g, decay = 3.5, dur = 1.2) {
  const s0 = Math.floor(t0 * SR);
  const n = Math.floor(dur * SR);
  const f = mtof(m);
  const parts = [[1, 1], [2, 0.35], [3.01, 0.15], [5.4, 0.06]];
  for (let i = 0; i < n && s0 + i < out.length; i++) {
    const t = i / SR;
    let v = 0;
    for (const [r, a] of parts) v += Math.sin(TAU * f * r * t) * a * Math.exp(-t * decay * r);
    out[s0 + i] += v * Math.min(1, t / 0.002) * g;
  }
}

function makeSfx() {
  // pop : apparition d'un message ou d'un élément
  {
    const o = buf(0.16);
    let ph = 0;
    for (let i = 0; i < o.length; i++) {
      const t = i / SR;
      ph += (TAU * (280 + 760 * Math.exp(-t * 38))) / SR;
      o[i] = Math.sin(ph) * Math.exp(-t * 26) * Math.min(1, t / 0.002);
    }
    writeWav('sfx/pop.wav', o);
  }
  // tick : petit clic aigu
  {
    const o = buf(0.08);
    let ph = 0;
    for (let i = 0; i < o.length; i++) {
      const t = i / SR;
      ph += (TAU * (1400 + 1200 * Math.exp(-t * 60))) / SR;
      o[i] = Math.sin(ph) * Math.exp(-t * 60);
    }
    writeWav('sfx/tick.wav', o);
  }
  // click : bouton
  {
    const o = buf(0.06);
    for (let i = 0; i < o.length; i++) {
      const t = i / SR;
      o[i] = noise() * 0.5 * Math.exp(-t * 160) + Math.sin(TAU * 2400 * t) * 0.5 * Math.exp(-t * 110);
    }
    writeWav('sfx/click.wav', o);
  }
  // type : frappe au clavier
  {
    const o = buf(1.0);
    for (const at of [0, 0.11, 0.25, 0.33, 0.47, 0.6, 0.71, 0.85]) {
      const s0 = Math.floor(at * SR);
      let lp = 0;
      const amp = 0.6 + rand() * 0.4;
      for (let i = 0; i < 0.04 * SR && s0 + i < o.length; i++) {
        const t = i / SR;
        lp += (noise() - lp) * 0.35;
        o[s0 + i] += (lp * 0.8 + Math.sin(TAU * 1800 * t) * 0.2) * Math.exp(-t * 180) * amp;
      }
    }
    writeWav('sfx/type.wav', o);
  }
  // ding : réaction
  {
    const o = buf(1.4);
    bell(o, 0, 88, 1, 3, 1.4);
    writeWav('sfx/ding.wav', o);
  }
  // whoosh et swish : transitions (balayage gauche -> droite)
  for (const [name, d] of [['whoosh', 0.75], ['swish', 0.35]]) {
    const L = buf(d);
    const R = buf(d);
    let lp = 0;
    for (let i = 0; i < L.length; i++) {
      const t = i / SR;
      const p = t / d;
      lp += (noise() - lp) * (0.02 + 0.25 * Math.sin(Math.PI * p));
      const v = lp * Math.pow(Math.sin(Math.PI * p), 2);
      L[i] = v * (1 - p * 0.7);
      R[i] = v * (0.3 + p * 0.7);
    }
    writeWav(`sfx/${name}.wav`, L, R);
  }
  // glitch : texte qui se chiffre
  {
    const o = buf(1.5);
    const seg = Math.floor(0.035 * SR);
    let f = 800;
    let on = true;
    for (let i = 0; i < o.length; i++) {
      if (i % seg === 0) {
        f = 300 + rand() * 2100;
        on = rand() > 0.25;
      }
      const t = i / SR;
      const sq = Math.sin(TAU * f * t) > 0 ? 1 : -1;
      const crushed = Math.round((sq * 0.6 + noise() * 0.4) * 4) / 4;
      o[i] = on ? crushed * 0.3 * Math.min(1, (1.5 - t) / 0.2) : 0;
    }
    writeWav('sfx/glitch.wav', o, o, 0.6);
  }
  // lock : cadenas qui se ferme
  {
    const o = buf(0.5);
    for (const at of [0, 0.1]) {
      const s0 = Math.floor(at * SR);
      let prev = 0;
      for (let i = 0; i < 0.12 * SR && s0 + i < o.length; i++) {
        const t = i / SR;
        const x = noise();
        o[s0 + i] += (x - prev) * Math.exp(-t * 250) + Math.sin(TAU * 3100 * t) * 0.6 * Math.exp(-t * 90);
        prev = x;
      }
    }
    const s1 = Math.floor(0.1 * SR);
    for (let i = 0; i < 0.3 * SR && s1 + i < o.length; i++) {
      const t = i / SR;
      o[s1 + i] += Math.sin(TAU * 140 * t) * Math.exp(-t * 25) * 0.8;
    }
    writeWav('sfx/lock.wav', o);
  }
  // impact : gros coup sur les titres
  {
    const o = buf(2.2);
    boom(o, 0, 1);
    for (let i = 0; i < 0.02 * SR; i++) o[i] += noise() * (1 - i / (0.02 * SR)) * 0.6;
    writeWav('sfx/impact.wav', o);
  }
  // join : quelqu'un rejoint le vocal
  {
    const o = buf(0.6);
    for (const [at, m] of [[0, 76], [0.13, 81]]) {
      const s0 = Math.floor(at * SR);
      const f = mtof(m);
      for (let i = 0; i < 0.45 * SR && s0 + i < o.length; i++) {
        const t = i / SR;
        o[s0 + i] += (Math.sin(TAU * f * t) + 0.3 * Math.sin(TAU * 2 * f * t)) * Math.exp(-t * 9) * Math.min(1, t / 0.003);
      }
    }
    writeWav('sfx/join.wav', o);
  }
  // ring : sonnerie d'appel (deux phrases de cloches)
  {
    const o = buf(3.0);
    for (const base of [0, 1.4]) {
      [[0, 76], [0.16, 81], [0.32, 84], [0.48, 88]].forEach(([at, m]) => bell(o, base + at, m, 0.5));
    }
    writeWav('sfx/ring.wav', o);
  }
  // sparkle : scintillement
  {
    const L = buf(1.4);
    const R = buf(1.4);
    [84, 88, 91, 96, 100].forEach((m, i) => bell(i % 2 ? R : L, i * 0.06, m, 0.5, 6, 1.0));
    writeWav('sfx/sparkle.wav', L, R);
  }
}

export function makeAudio() {
  const t = Date.now();
  makeMusic();
  makeSfx();
  console.log(`[audio] musique et bruitages générés dans public/ en ${((Date.now() - t) / 1000).toFixed(1)} s`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) makeAudio();
