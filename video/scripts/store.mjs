// Images de la fiche Google Play dans ../play-store/images.
// Captures et bannière en JPEG (Google refuse la transparence), icône en PNG.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition} from '@remotion/renderer';

const NAMES = ['1-accueil', '2-messages', '3-partage-ecran', '4-appel', '5-amis'];

export async function store(dir = '../play-store/images') {
  const serveUrl = await bundle({entryPoint: path.resolve('src/index.ts')});
  const chromiumOptions = {gl: 'swangle'};
  const still = async (id, frame, file) => {
    const composition = await selectComposition({serveUrl, id, chromiumOptions});
    const output = path.join(dir, file);
    fs.mkdirSync(path.dirname(output), {recursive: true});
    const jpeg = file.endsWith('.jpg');
    await renderStill({serveUrl, composition, frame, output, chromiumOptions, imageFormat: jpeg ? 'jpeg' : 'png', ...(jpeg ? {jpegQuality: 95} : {})});
    console.log(`[store] ${file}`);
  };
  for (const lang of ['fr', 'en']) {
    for (const [i, n] of NAMES.entries()) await still(`LapidStoreShot-${lang}`, i, `${lang}/${n}.jpg`);
    await still(`LapidStoreFeature-${lang}`, 0, `${lang}/banniere-1024x500.jpg`);
  }
  await still('LapidStoreIcon', 0, 'icone-512.png');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await store();
