// Contrôle des images clés d'une vidéo verticale : chaque image est réduite en caractères
// (clair = plein) dans check/<nom>.txt, pour vérifier cadrage et textes sans ouvrir la vidéo.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition} from '@remotion/renderer';

function pixels(file) {
  const b = fs.readFileSync(file);
  const w = b.readUInt32BE(16);
  const h = b.readUInt32BE(20);
  const bpp = b[25] === 6 ? 4 : 3;
  const parts = [];
  for (let p = 8; p < b.length; ) {
    const len = b.readUInt32BE(p);
    if (b.toString('latin1', p + 4, p + 8) === 'IDAT') parts.push(b.subarray(p + 8, p + 8 + len));
    p += len + 12;
  }
  const raw = zlib.inflateSync(Buffer.concat(parts));
  const st = w * bpp;
  const out = Buffer.alloc(st * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (st + 1)];
    for (let x = 0; x < st; x++) {
      const a = x >= bpp ? out[y * st + x - bpp] : 0;
      const u = y ? out[(y - 1) * st + x] : 0;
      const c = y && x >= bpp ? out[(y - 1) * st + x - bpp] : 0;
      const q = a + u - c;
      const [pa, pb, pc] = [Math.abs(q - a), Math.abs(q - u), Math.abs(q - c)];
      const add = [0, a, u, (a + u) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? u : c][f];
      out[y * st + x] = raw[y * (st + 1) + 1 + x] + add;
    }
  }
  return {w, h, at: (x, y) => { const i = y * st + x * bpp; return (out[i] * 3 + out[i + 1] * 6 + out[i + 2]) / 10; }};
}

export async function look(times, id = 'LapidVertical', report = 'vertical.txt') {
  const serveUrl = await bundle({entryPoint: path.resolve('src/index.ts')});
  const chromiumOptions = {gl: 'swangle'};
  const composition = await selectComposition({serveUrl, id, chromiumOptions});
  fs.mkdirSync('out', {recursive: true});
  fs.mkdirSync('check', {recursive: true});
  const ramp = ' .:-=+*#%@';
  let txt = '';
  for (const t of times) {
    const output = `out/look-${id}-${t}.png`;
    const t0 = Date.now();
    await renderStill({serveUrl, composition, frame: Math.round(t * composition.fps), output, scale: 0.0833, chromiumOptions});
    const p = pixels(output);
    txt += `\n=== ${t} s (${p.w}x${p.h}, ${Date.now() - t0} ms)\n`;
    for (let y = 0; y + 1 < p.h; y += 2) {
      let l = '';
      for (let x = 0; x < p.w; x++) l += ramp[Math.min(9, Math.floor(Math.pow((p.at(x, y) + p.at(x, y + 1)) / 510, 0.6) * 10))];
      txt += l.trimEnd() + '\n';
    }
  }
  fs.writeFileSync(`check/${report}`, txt);
}
