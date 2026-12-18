// Lancé automatiquement après `npm install`.
// 1. Génère la musique et les bruitages (public/music.wav, public/ad-music.wav, public/sfx/*.wav).
// 2. Dans GitHub Actions uniquement : rend aussi la version anglaise de la pub
//    et la place dans assets/video/lapid-intro-en.mp4 (ajoutée au commit du workflow).
//    La version française est rendue ensuite par le workflow (LapidIntro -> lapid-intro.mp4).
import {execSync} from 'node:child_process';
import fs from 'node:fs';
import {makeAudio} from './make-audio.mjs';
import {makeAdAudio} from './make-ad-audio.mjs';

makeAudio();
makeAdAudio();

if (!process.env.GITHUB_ACTIONS) {
  console.log('[video] Prêt. Lance `npm run studio` pour prévisualiser, `npm run render:fr` ou `npm run render:en` pour exporter.');
  process.exit(0);
}

const run = (cmd) => {
  console.log(`[video] $ ${cmd}`);
  execSync(cmd, {stdio: 'inherit'});
};

try {
  run('npx remotion browser ensure');
  run('npx remotion render src/index.ts LapidIntroEN out/lapid-intro-en.mp4 --codec h264');
  fs.mkdirSync('../assets/video', {recursive: true});
  fs.copyFileSync('out/lapid-intro-en.mp4', '../assets/video/lapid-intro-en.mp4');
  run('git add ../assets/video/lapid-intro-en.mp4');
  console.log('[video] Version anglaise prête : assets/video/lapid-intro-en.mp4');
} catch (e) {
  // On ne bloque pas la version française si l'anglaise échoue.
  console.log(`::warning::Rendu de la version anglaise échoué : ${e.message}`);
}
