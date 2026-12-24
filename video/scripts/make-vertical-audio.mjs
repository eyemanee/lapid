// Musique et bruitages de la vidéo verticale (25 s, 120 BPM), calés sur src/LapidVertical.tsx.
// Tout est synthétisé ici : aucun problème de droits.
import {SR, kick, clap, hat, bass, sawPad, pluck, riser, boom, stab, bell, writeWav} from './make-ad-audio.mjs';

const LEN = 25;
const CHORDS = [[53, 56, 60], [49, 53, 56], [48, 51, 56], [46, 51, 55]]; // Fm, Db, Ab, Eb
const ROOTS = [29, 37, 32, 39];

export function makeVerticalAudio() {
  const n = LEN * SR;
  const track = () => new Float32Array(n);
  const [padL, padR, arpL, arpR, fxL, fxR, drums, low] = Array.from({length: 8}, track);
  const kicks = [];
  for (let b = 0; b < 12.5; b++) {
    const t = b * 2;
    const c = CHORDS[b % 4];
    const ring = b >= 6 && b < 7; // la sonnerie prend toute la place
    const intro = b < 2;
    const outro = b >= 10;
    sawPad(padL, padR, t, 2.3, [...c, c[0] + 12], ring ? 0.02 : 0.05, intro || outro ? 750 : 1500);
    if (ring || outro) continue;
    for (let q = 0; q < 4; q++) {
      const bt = t + q * 0.5;
      if (!intro) {
        kicks.push(bt);
        kick(drums, bt, 0.75);
        hat(drums, bt + 0.25, 0.14, 0.09);
        if (q % 2) clap(drums, bt, 0.32);
        bass(low, bt + 0.25, ROOTS[b % 4] + 12, 0.22, 0.4);
      } else if (b === 1) hat(drums, bt, 0.07);
      for (let s = 0; s < 2; s++) pluck(arpL, arpR, bt + s * 0.25, [...c, c[0] + 12][(q * 2 + s) % 4] + 12, intro ? 0.08 : 0.13, s ? 0.28 : 0.72, intro);
    }
  }
  // Entrées de scène : une montée courte puis un impact sur la coupe.
  for (const [at, len, g] of [[4, 1.4, 0.24], [8, 0.9, 0.16], [16, 1.2, 0.22], [20.9, 1.3, 0.34]]) {
    riser(fxL, fxR, at - len, len, g);
    boom(fxL, at, g * 2);
    boom(fxR, at, g * 2);
  }
  boom(fxL, 0.1, 0.45, 3);
  boom(fxR, 0.1, 0.45, 3);
  for (const o of [fxL, fxR]) stab(o, 20.9, [41, 53, 56, 60, 65], 0.05, 0.9, 3.8);
  // Appuis du doigt, messages qui arrivent, vote, décroché, partage d'écran.
  for (const at of [4.85, 6.95, 7.65, 14.44]) for (const o of [fxL, fxR]) bell(o, at, 84, 0.16, 22, 0.2);
  for (const [at, m] of [[8.75, 77], [9.55, 80], [10.35, 84], [11.5, 89]]) for (const o of [fxL, fxR]) bell(o, at, m, 0.14, 9, 0.6);
  for (const [k, m] of [[0, 72], [0.09, 77], [0.18, 84]]) for (const o of [fxL, fxR]) bell(o, 14.6 + k, m, 0.2, 6, 0.9);
  for (const [k, m] of [[0, 77], [0.12, 84]]) for (const o of [fxL, fxR]) bell(o, 17 + k, m, 0.14, 7, 0.8);

  const d = Math.floor(0.375 * SR);
  for (let i = d; i < n; i++) {
    arpL[i] += arpR[i - d] * 0.36;
    arpR[i] += arpL[i - d] * 0.36;
  }
  const duck = new Float32Array(n).fill(1);
  for (const k of kicks) for (let i = 0, s = Math.floor(k * SR); i < 0.3 * SR && s + i < n; i++) duck[s + i] = Math.min(duck[s + i], 1 - 0.55 * Math.exp(-i / SR / 0.1));
  const L = track();
  const R = track();
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const f = Math.min(1, t / 0.05) * Math.min(1, (LEN - t) / 1.8);
    const m = drums[i] + low[i] * duck[i];
    L[i] = Math.tanh((m + (padL[i] + arpL[i]) * duck[i] + fxL[i]) * 1.1) * f;
    R[i] = Math.tanh((m + (padR[i] + arpR[i]) * duck[i] + fxR[i]) * 1.1) * f;
  }
  writeWav('vertical.wav', L, R, 0.82);
  console.log('[audio] vidéo verticale prête');
}
