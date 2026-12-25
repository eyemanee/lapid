// Lancé automatiquement après `npm install`.
// 1. Génère la musique et les bruitages (public/*.wav, public/sfx/*).
// 2. Dans GitHub Actions uniquement : rend la pub verticale 9:16 en français et en anglais (lapid-vertical.mp4, lapid-vertical-en.mp4),
//    et la version anglaise de la pub 16:9 seulement si elles ne sont pas déjà dans assets/video.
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

// Supprime le MP4 de assets/video pour forcer un nouveau rendu de cette langue.
for (const [id, name, script] of [['LapidVertical', 'vertical', 'render:vertical'], ['LapidVerticalEN', 'vertical-en', 'render:vertical-en']]) {
  const mp4 = `lapid-${name}.mp4`;
  if (fs.existsSync(`../assets/video/${mp4}`)) continue;
  try {
    const {look} = await import('./look.mjs');
    await look([1.5, 3.2, 5.2, 7.4, 9.2, 11.4, 13.2, 14.4, 18.9, 24], id, `${name}.txt`);
    run(`git add check/${name}.txt`);
  } catch (e) {
    console.log(`::warning::Contrôle des images échoué : ${e.message}`);
  }
  // Un échec ici doit se voir : il arrête le workflow.
  run(`npm run ${script}`);
  fs.copyFileSync(`out/${mp4}`, `../assets/video/${mp4}`);
  run(`git add ../assets/video/${mp4}`);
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
