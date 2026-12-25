// Lancé automatiquement après `npm install`.
// 1. Génère la musique et les bruitages (public/*.wav, public/sfx/*).
// 2. Dans GitHub Actions uniquement : rend les vidéos absentes de assets/video
//    (pubs verticales, Shorts YouTube, version anglaise de la pub 16:9).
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
  console.log('[video] Prêt. `npm run studio` pour prévisualiser, `npm run render:vertical`, `render:vertical-en`, `render:fr` ou `render:en` pour exporter.');
  process.exit(0);
}

const run = (cmd) => {
  console.log(`[video] $ ${cmd}`);
  execSync(cmd, {stdio: 'inherit'});
};

run('npx remotion browser ensure');
fs.mkdirSync('../assets/video', {recursive: true});

// Supprime un MP4 de assets/video pour forcer un nouveau rendu.
const VERTICAL = [1.5, 3.2, 5.2, 7.4, 9.2, 11.4, 13.2, 14.4, 18.9, 24];
const SHORT = [0, 1, 3.2, 5.5, 7.2, 9, 11, 13, 16];
const short = (t) => [`LapidShort-${t}`, `short-${t}`, `npx remotion render src/index.ts LapidShort-${t} out/lapid-short-${t}.mp4 --codec h264 --crf 18 --concurrency=100%`, SHORT];
const JOBS = [
  ['LapidVertical', 'vertical', 'npm run render:vertical', VERTICAL],
  ['LapidVerticalEN', 'vertical-en', 'npm run render:vertical-en', VERTICAL],
  ...['secret', 'orbes', 'serveur', 'cinq', 'quiz', 'prix', 'inconnus', 'soundboard', 'roles', 'vocal', 'markdown', 'oubli', 'commandes', 'partout'].map(short),
];
for (const [id, name, cmd, times] of JOBS) {
  const mp4 = `lapid-${name}.mp4`;
  if (fs.existsSync(`../assets/video/${mp4}`)) continue;
  try {
    const {look} = await import('./look.mjs');
    await look(times, id, `${name}.txt`);
    run(`git add check/${name}.txt`);
  } catch (e) {
    console.log(`::warning::Contrôle des images échoué : ${e.message}`);
  }
  // Un échec ici doit se voir : il arrête le workflow.
  run(cmd);
  fs.copyFileSync(`out/${mp4}`, `../assets/video/${mp4}`);
  run(`git add ../assets/video/${mp4}`);
}

// Images de la fiche Google Play. Supprime play-store/images/icone-512.png pour les refaire.
if (!fs.existsSync('../play-store/images/icone-512.png')) {
  const {store} = await import('./store.mjs');
  await store();
  run('git add ../play-store/images');
  try {
    const {look} = await import('./look.mjs');
    for (const l of ['fr', 'en']) {
      await look([0, 1, 2, 3, 4], `LapidStoreShot-${l}`, `store-${l}.txt`);
      await look([0], `LapidStoreFeature-${l}`, `store-banniere-${l}.txt`);
    }
    await look([0], 'LapidStoreIcon', 'store-icone.txt');
    run('git add check');
  } catch (e) {
    console.log(`::warning::Contrôle des images de la fiche échoué : ${e.message}`);
  }
}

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
