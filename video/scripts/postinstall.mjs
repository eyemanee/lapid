// Lancé automatiquement après `npm install`.
// 1. Génère la musique et les bruitages (public/*.wav, public/sfx/*).
// 2. Dans GitHub Actions uniquement : rend la pub verticale 9:16 (assets/video/lapid-vertical.mp4),
//    et la version anglaise de la pub 16:9 si elle n'est pas déjà dans le dépôt.
//    La version française 16:9 est rendue ensuite par le workflow (LapidIntro -> lapid-intro.mp4).
import {execSync} from 'node:child_process';
import fs from 'node:fs';
import {makeAudio} from './make-audio.mjs';
import {makeAdAudio} from './make-ad-audio.mjs';
import {makeVerticalAudio} from './make-vertical-audio.mjs';

makeAudio();
makeAdAudio();
makeVerticalAudio();
fs.mkdirSync('public/sfx', {recursive: true});
fs.copyFileSync('../assets/sounds/lapid-ring.mp3', 'public/sfx/lapid-ring.mp3');

if (!process.env.GITHUB_ACTIONS) {
  console.log('[video] Prêt. `npm run studio` pour prévisualiser, `npm run render:vertical`, `render:fr` ou `render:en` pour exporter.');
  process.exit(0);
}

const run = (cmd) => {
  console.log(`[video] $ ${cmd}`);
  execSync(cmd, {stdio: 'inherit'});
};

run('npx remotion browser ensure');
fs.mkdirSync('../assets/video', {recursive: true});

try {
  const {look} = await import('./look.mjs');
  await look([0.3, 1.5, 3.2, 5.2, 6.2, 7.6, 9.2, 11.6, 13.2, 14.4, 16.2, 18.9, 20.7, 24]);
  run('git add check/vertical.txt');
} catch (e) {
  console.log(`::warning::Contrôle des images échoué : ${e.message}`);
}

// Un échec ici doit se voir : il arrête le workflow.
run('npm run render:vertical');
fs.copyFileSync('out/lapid-vertical.mp4', '../assets/video/lapid-vertical.mp4');
run('git add ../assets/video/lapid-vertical.mp4');

// Supprime assets/video/lapid-intro-en.mp4 pour forcer un nouveau rendu anglais.
if (!fs.existsSync('../assets/video/lapid-intro-en.mp4')) {
  try {
    run('npm run render:en');
    fs.copyFileSync('out/lapid-intro-en.mp4', '../assets/video/lapid-intro-en.mp4');
    run('git add ../assets/video/lapid-intro-en.mp4');
  } catch (e) {
    console.log(`::warning::Rendu de la version anglaise échoué : ${e.message}`);
  }
}
