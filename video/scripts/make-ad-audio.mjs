// Musique (120 BPM, 40 s, Fa mineur) et bruitages de la pub Lapid, en WAV.
// Aucune dépendance : tout est synthétisé ici, donc aucun problème de droits.
// Usage : node scripts/make-ad-audio.mjs  (lancé aussi par npm install)
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const SR = 44100;
const TAU = Math.PI * 2;
const HERE = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(HERE, '..', 'public');

let seed = 4242;
const rand = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const noise = () => rand() * 2 - 1;
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const buf = (sec) => new Float32Array(Math.ceil(sec * SR));
const coef = (hz) => 1 - Math.exp((-TAU * hz) / SR);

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
  const n = Math.floor(0.45 * SR);
  let ph = 0;
  for (let i = 0; i < n && s0 + i < out.length; i++) {
    const t = i / SR;
    const f = 42 + 150 * Math.exp(-t * 32);
    ph += (TAU * f) / SR;
    const click = i < 80 ? noise() * 0.3 * (1 - i / 80) : 0;
    out[s0 + i] += Math.tanh((Math.sin(ph) * Math.exp(-t * 6) + click) * 1.4) * g;
  }
}

function clap(out, t0, g) {
  const s0 = Math.floor(t0 * SR);
  const n = Math.floor(0.28 * SR);
  let prev = 0;
  let lp = 0;
  for (let i = 0; i < n && s0 + i < out.length; i++) {
    const t = i / SR;
    const env = t < 0.03 ? Math.exp(-(t % 0.01) * 300) : Math.exp(-(t - 0.03) * 18);
    const x = noise();
    const hp = x - prev;
    prev = x;
    lp += (hp - lp) * 0.55;
    out[s0 + i] += (lp + Math.sin(TAU * 190 * t) * 0.25 * Math.exp(-t * 30)) * env * g;
  }
}

function hat(out, t0, g, len = 0.05) {
  const s0 = Math.floor(t0 * SR);
  const n = Math.floor(len * SR);
  let prev = 0;
  const dec = 3.5 / len;
  for (let i = 0; i < n && s0 + i < out.length; i++) {
    const t = i / SR;
    const x = noise();
    out[s0 + i] += (x - prev) * Math.exp(-t * dec) * g;
    prev = x;
  }
}

function bass(out, t0, m, dur, g) {
  const s0 = Math.floor(t0 * SR);
  const n = Math.floor(dur * SR);
  const f = mtof(m);
  let ph = 0;
  let lp = 0;
  for (let i = 0; i < n && s0 + i < out.length; i++) {
    const t = i / SR;
    ph += f / SR;
    if (ph >= 1) ph -= 1;
    lp += (2 * ph - 1 - lp) * coef(140 + 1500 * Math.exp(-t * 16));
    const env = Math.min(1, t / 0.004) * Math.min(1, (dur - t) / 0.02);
    out[s0 + i] += (lp * 0.7 + Math.sin(TAU * ph) * 0.8) * env * g;
  }
}

function sawPad(L, R, t0, dur, notes, g, cutoff) {
  const s0 = Math.floor(t0 * SR);
  const n = Math.floor(dur * SR);
  const a = coef(cutoff);
  for (const m of notes) {
    const f = mtof(m);
    for (const [det, pan] of [[0.993, 0.12], [1, 0.5], [1.007, 0.88]]) {
      let ph = rand();
      let lp = 0;
      const inc = (f * det) / SR;
      for (let i = 0; i < n && s0 + i < L.length; i++) {
        ph += inc;
        if (ph >= 1) ph -= 1;
        lp += (2 * ph - 1 - lp) * a;
        const t = i / SR;
        const env = Math.min(1, t / 0.2) * Math.min(1, (dur - t) / 0.3);
        const v = lp * env * g;
        L[s0 + i] += v * (1 - pan);
        R[s0 + i] += v * pan;
      }
    }
  }
}

function pluck(L, R, t0, m, g, pan, dark) {
  const s0 = Math.floor(t0 * SR);
  const n = Math.floor(0.28 * SR);
  const f = mtof(m);
  for (let i = 0; i < n && s0 + i < L.length; i++) {
    const t = i / SR;
    const w = TAU * f * t;
    const v = (Math.sin(w) + (dark ? 0.1 : 0.45) * Math.sin(2 * w) + (dark ? 0 : 0.22) * Math.sin(3 * w)) * Math.exp(-t * 15) * Math.min(1, t / 0.002);
    L[s0 + i] += v * g * (1 - pan) * 1.4;
    R[s0 + i] += v * g * pan * 1.4;
  }
}

function lead(L, R, t0, m, g, d = 0.95) {
  const s0 = Math.floor(t0 * SR);
  const n = Math.floor(d * SR);
  const f = mtof(m);
  let ph = 0;
  for (let i = 0; i < n && s0 + i < L.length; i++) {
    const t = i / SR;
    ph += (TAU * f * (1 + 0.005 * Math.sin(TAU * 5.5 * t) * Math.min(1, t / 0.3))) / SR;
    let v = 0;
    for (let k = 1; k <= 7; k++) v += Math.sin(k * ph) / k;
    const env = Math.min(1, t / 0.015) * (0.6 + 0.4 * Math.exp(-t * 4)) * Math.min(1, (d - t) / 0.1);
    L[s0 + i] += v * env * g;
    R[s0 + i] += v * env * g;
  }
}

function riser(L, R, t0, dur, g) {
  const s0 = Math.floor(t0 * SR);
  const n = Math.floor(dur * SR);
  let lp = 0;
  let ph = 0;
  for (let i = 0; i < n && s0 + i < L.length; i++) {
    const t = i / SR;
    const p = t / dur;
    lp += (noise() - lp) * (0.01 + 0.6 * p * p);
    ph += (TAU * (180 + 1400 * p * p)) / SR;
    const v = (lp * p * p + Math.sin(ph) * 0.14 * p) * g;
    const pan = 0.5 + 0.4 * Math.sin(TAU * (2 + 10 * p) * t);
    L[s0 + i] += v * (1 - pan) * 1.4;
    R[s0 + i] += v * pan * 1.4;
  }
}

function boom(out, t0, g, len = 2) {
  const s0 = Math.floor(t0 * SR);
  const n = Math.floor(len * SR);
  let ph = 0;
  let lp = 0;
  for (let i = 0; i < n && s0 + i < out.length; i++) {
    const t = i / SR;
    ph += (TAU * (28 + 90 * Math.exp(-t * 5))) / SR;
    lp += (noise() - lp) * 0.07;
    out[s0 + i] += (Math.sin(ph) * Math.exp(-t * 1.8) + lp * Math.exp(-t * 5) * 0.9) * g;
  }
}

function crack(out, t0, g, len = 0.03) {
  const s0 = Math.floor(t0 * SR);
  const n = Math.floor(len * SR);
  for (let i = 0; i < n && s0 + i < out.length; i++) out[s0 + i] += noise() * (1 - i / n) * g;
}

function stab(out, t0, notes, g, decay = 2.5, dur = 1.8) {
  const s0 = Math.floor(t0 * SR);
  const n = Math.floor(dur * SR);
  for (const m of notes) {
    const f = mtof(m);
    for (let i = 0; i < n && s0 + i < out.length; i++) {
      const t = i / SR;
      let v = 0;
      for (let k = 1; k <= 7; k++) v += Math.sin(TAU * f * k * t * (k === 1 ? 1 : 1.001)) / k;
      out[s0 + i] += v * Math.exp(-t * decay) * Math.min(1, t / 0.004) * g;
    }
  }
}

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

// ---------- Musique ----------
// 20 mesures de 2 s, calées sur les scènes de src/LapidAd.tsx (60 images = 1 mesure).
function makeAdMusic() {
  const BPM = 120;
  const BEAT = 60 / BPM;
  const BAR = BEAT * 4;
  const BARS = 20;
  const N = Math.round(BARS * BAR * SR) + SR;
  const padL = new Float32Array(N);
  const padR = new Float32Array(N);
  const bassT = new Float32Array(N);
  const drums = new Float32Array(N);
  const arpL = new Float32Array(N);
  const arpR = new Float32Array(N);
  const fxL = new Float32Array(N);
  const fxR = new Float32Array(N);
  // Fm, Db, Ab, Eb
  const CHORDS = [[53, 56, 60], [49, 53, 56], [48, 51, 56], [46, 51, 55]];
  const ROOTS = [41, 37, 44, 39];
  const LEAD = [[72, 75], [73, 72], [72, 68], [70, 67]];
  const arr = (b) => {
    if (b < 2) return {pad: 0.5, dark: true, tick: 1}; // accroche
    if (b < 4) return {pad: 0.7, dark: true, kick: 0.8, hat: 0.6, bass: 0.8, roll: b === 3}; // les autres apps
    if (b < 9) return {pad: 1, kick: 1, clap: 1, hat: 1, ohat: 1, bass: 1, arp: 1, lead: b < 6}; // révélation + chat
    if (b < 11) return {pad: 0.8, dark: true, arp: 0.6, roll: b === 10}; // chiffrement (break)
    if (b < 16) return {pad: 1, kick: 1, clap: 1, hat: 1, ohat: 1, bass: 1, arp: 1}; // appel + profil
    if (b < 18) return {pad: 1, kick: 1, clap: 1, hat: 1, ohat: 1, bass: 1, arp: 1, lead: true}; // gratuit
    if (b < 19) return {pad: 1, stab: true}; // fin
    return {pad: 0.6, dark: true};
  };
  const kicks = [];

  for (let b = 0; b < BARS; b++) {
    const a = arr(b);
    const ci = b % 4;
    const chord = CHORDS[ci];
    const barT = b * BAR;

    if (a.pad) sawPad(padL, padR, barT, BAR + 0.3, [...chord, chord[0] + 12], 0.05 * a.pad, a.dark ? 650 : 2400);

    if (a.roll) {
      // roulement de caisse claire qui accélère vers le drop
      for (let k = 0; k < 8; k++) clap(drums, barT + k * (BEAT / 2), 0.15 + k * 0.03);
      for (let k = 0; k < 16; k++) clap(drums, barT + BEAT * 2 + k * (BEAT / 8), 0.25 + k * 0.03);
    }

    for (let q = 0; q < 4; q++) {
      const bt = barT + q * BEAT;
      if (a.tick) for (let s = 0; s < 4; s++) hat(drums, bt + (s * BEAT) / 4, s === 0 ? 0.12 : 0.05);
      if (a.kick) {
        kicks.push(bt);
        kick(drums, bt, a.kick);
      }
      if (a.clap && (q === 1 || q === 3)) clap(drums, bt, 0.55);
      if (a.hat) {
        hat(drums, bt + BEAT / 2, (a.ohat ? 0.18 : 0.22) * a.hat, a.ohat ? 0.16 : 0.05);
        hat(drums, bt + BEAT / 4, 0.07 * a.hat);
        hat(drums, bt + (3 * BEAT) / 4, 0.07 * a.hat);
      }
      if (a.bass) {
        for (let e = 0; e < 4; e++) {
          if (e === 0 && a.kick) continue; // laisse la place au kick
          bass(bassT, bt + (e * BEAT) / 4, ROOTS[ci] + (e === 3 && q === 3 ? 12 : 0), BEAT / 4 - 0.01, 0.42 * a.bass);
        }
      }
      if (a.arp) {
        const pat = [0, 1, 2, 3, 2, 1, 2, 3];
        const notes = [...chord, chord[0] + 12];
        for (let s = 0; s < 4; s++) {
          const step = q * 4 + s;
          pluck(arpL, arpR, bt + (s * BEAT) / 4, notes[pat[step % 8]] + 12, 0.15 * a.arp, step % 2 ? 0.25 : 0.75, a.dark);
        }
      }
      if (a.lead && q % 2 === 0) lead(arpL, arpR, bt, LEAD[ci][q / 2], 0.085);
    }

    if (a.stab) {
      stab(fxL, barT, [41, 53, 56, 60, 65], 0.05, 1.2, 4);
      stab(fxR, barT, [41, 53, 56, 60, 65], 0.05, 1.2, 4);
    }
  }

  // Montées avant chaque gros passage, impacts sur les drops.
  for (const b of [3, 10, 15, 17]) riser(fxL, fxR, b * BAR, BAR, 0.4);
  for (const b of [4, 11, 16, 18]) {
    boom(fxL, b * BAR, 0.75);
    boom(fxR, b * BAR, 0.75);
    crack(fxL, b * BAR, 0.5);
    crack(fxR, b * BAR, 0.5);
  }

  // Écho ping-pong sur l'arpège et le lead.
  const d = Math.floor(BEAT * 0.75 * SR);
  for (let i = d; i < N; i++) {
    arpL[i] += arpR[i - d] * 0.33;
    arpR[i] += arpL[i - d] * 0.33;
  }

  // Sidechain : pad, basse et arpège se creusent à chaque kick.
  const duck = new Float32Array(N).fill(1);
  for (const kt of kicks) {
    const s = Math.floor(kt * SR);
    for (let i = 0; i < 0.32 * SR && s + i < N; i++) {
      const v = 1 - 0.6 * Math.exp(-i / SR / 0.1);
      if (v < duck[s + i]) duck[s + i] = v;
    }
  }

  const L = new Float32Array(N);
  const R = new Float32Array(N);
  const end = BARS * BAR;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const fade = Math.min(1, t / 0.05) * Math.min(1, Math.max(0, (end + 0.5 - t) / 2.5));
    const dk = duck[i];
    const mono = drums[i] + bassT[i] * dk;
    L[i] = Math.tanh((mono + padL[i] * dk + arpL[i] * (0.4 + 0.6 * dk) + fxL[i]) * 1.15) * fade;
    R[i] = Math.tanh((mono + padR[i] * dk + arpR[i] * (0.4 + 0.6 * dk) + fxR[i]) * 1.15) * fade;
  }
  writeWav('ad-music.wav', L, R, 0.9);
}

// ---------- Bruitages de la pub ----------
function makeAdSfx() {
  // ad-slam : mot qui claque à l'écran
  {
    const o = buf(1.5);
    boom(o, 0, 1, 1.5);
    crack(o, 0, 0.8, 0.025);
    stab(o, 0, [41, 53, 60], 0.05, 6, 1.0);
    writeWav('sfx/ad-slam.wav', o);
  }
  // ad-stamp : tampon
  {
    const o = buf(0.5);
    let lp = 0;
    for (let i = 0; i < o.length; i++) {
      const t = i / SR;
      lp += (noise() - lp) * 0.25;
      o[i] = Math.sin(TAU * (70 + 60 * Math.exp(-t * 40)) * t) * Math.exp(-t * 14) + lp * Math.exp(-t * 45) * 0.8;
    }
    writeWav('sfx/ad-stamp.wav', o);
  }
  // ad-strike : coup de feutre qui barre le mot (gauche -> droite)
  {
    const d = 0.32;
    const L = buf(d);
    const R = buf(d);
    let prev = 0;
    let lp = 0;
    for (let i = 0; i < L.length; i++) {
      const t = i / SR;
      const p = t / d;
      const x = noise();
      lp += (x - prev - lp) * (0.3 + 0.5 * p);
      prev = x;
      const v = lp * Math.sin(Math.PI * Math.min(1, p * 1.3)) * Math.exp(-p * 2);
      L[i] = v * (1 - p);
      R[i] = v * p;
    }
    writeWav('sfx/ad-strike.wav', L, R, 0.7);
  }
  // ad-reverse : souffle inversé qui aspire vers le drop (coupe net à la fin)
  {
    const d = 0.95;
    const L = buf(d);
    const R = buf(d);
    let lp = 0;
    let ph = 0;
    for (let i = 0; i < L.length; i++) {
      const t = i / SR;
      const p = t / d;
      lp += (noise() - lp) * (0.02 + 0.7 * p * p * p);
      ph += (TAU * (120 + 900 * p * p)) / SR;
      const v = (lp + Math.sin(ph) * 0.2) * Math.pow(p, 3);
      L[i] = v;
      R[i] = v * (0.7 + 0.3 * Math.sin(TAU * 7 * t));
    }
    writeWav('sfx/ad-reverse.wav', L, R, 0.75);
  }
  // ad-drop : énorme impact grave
  {
    const L = buf(3);
    const R = buf(3);
    boom(L, 0, 1, 3);
    boom(R, 0, 1, 3);
    crack(L, 0, 0.9, 0.04);
    crack(R, 0.004, 0.9, 0.04);
    let lp = 0;
    for (let i = 0; i < L.length; i++) {
      const t = i / SR;
      lp += (noise() - lp) * 0.3;
      const tail = lp * Math.exp(-t * 2.5) * 0.25;
      L[i] += tail;
      R[i] -= tail;
    }
    stab(L, 0, [29, 41, 53, 56, 60], 0.04, 1.5, 3);
    stab(R, 0, [29, 41, 53, 56, 60], 0.04, 1.5, 3);
    writeWav('sfx/ad-drop.wav', L, R);
  }
  // ad-coin : « ka-ching » du prix
  {
    const L = buf(1.2);
    const R = buf(1.2);
    bell(L, 0, 88, 0.6, 5, 0.6);
    bell(R, 0.07, 95, 0.7, 3.5, 1.1);
    bell(L, 0.07, 100, 0.3, 4, 1.0);
    let prev = 0;
    for (let i = 0; i < 0.5 * SR; i++) {
      const t = i / SR;
      const x = noise();
      const v = (x - prev) * 0.12 * Math.exp(-t * 6) * (0.5 + 0.5 * Math.sin(TAU * 30 * t));
      prev = x;
      L[i] += v;
      R[i] += v;
    }
    writeWav('sfx/ad-coin.wav', L, R);
  }
}

export {SR, kick, clap, hat, bass, sawPad, pluck, riser, boom, stab, bell, writeWav};

export function makeAdAudio() {
  const t = Date.now();
  makeAdMusic();
  makeAdSfx();
  console.log(`[audio] musique et bruitages de la pub générés en ${((Date.now() - t) / 1000).toFixed(1)} s`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) makeAdAudio();
