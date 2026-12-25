import React from 'react';
import {AbsoluteFill, Audio, Easing, Sequence, interpolate, spring, staticFile, useCurrentFrame} from 'remotion';
import {loadFont} from '@remotion/google-fonts/BricolageGrotesque';

// Pub verticale de l'app Android : un seul plan autour du téléphone, 25 s à 60 i/s.
// Les écrans reprennent les tailles et couleurs de android/app/src/main/java/tc/gt/lapid/*.kt
// (1 dp = 1 unité dans un écran de 390 x 844). Les prénoms et messages sont des exemples.
export const {fontFamily} = loadFont('normal', {weights: ['400', '500', '600', '700', '800'], subsets: ['latin']});

// Version anglaise : mêmes mots que l'app (i18n/en.js). Un texte absent reste en français.
const EN: Record<string, string> = {
  'Discussions': 'Chats', 'Amis': 'Friends', 'Boutique': 'Shop', 'Toi': 'You',
  'Écrit…': 'Typing…', 'En ligne': 'Online', 'Inactif': 'Idle', 'Hors ligne': 'Offline', 'En pleine partie': 'In a game', 'Révise ses partiels': 'Studying for finals',
  'nom#1234': 'name#1234', 'Ajouter': 'Add', 'Demandes reçues': 'Incoming requests', 'Tous tes amis': 'All your friends',
  "T'es là ce soir ?": 'You around tonight?', 'Toujours.': 'Always.', 'Soirée jeux avec la bande ?': 'Game night with the crew?',
  'On joue à quoi ?': 'What are we playing?', 'Course': 'Racing', 'Survie': 'Survival',
  'Les messages sont chiffrés de bout en bout.': 'Messages are end-to-end encrypted.', 'Écris un message': 'Write a message', 'Nexi écrit…': 'Nexi is typing…',
  'Appel Lapid entrant': 'Incoming Lapid call', 'Refuser': 'Decline', 'Accepter': 'Accept', 'Connexion…': 'Connecting…', 'Écran de Nexi': "Nexi's screen",
  'Ta bande': 'Your crew', 'dans ta poche.': 'in your pocket.', 'Tout glisse': 'Everything flows', 'sous le pouce.': 'under your thumb.',
  'Tes messages': 'Private messages,', 'privés, chiffrés.': 'encrypted.', 'Ça sonne ?': 'Ringing?', 'Décroche.': 'Pick up.',
  "Partage d'écran": 'Share your screen', 'en direct.': 'live.', 'Discute, appelle, partage.': 'Chat, call, share.',
};
let en = false; // fixé par LapidVertical à chaque image
export const setEnglish = (v: boolean) => { en = v; };
const tl = (s: any): any => (en && typeof s === 'string' ? EN[s.replace(/[\u00a0\u202f]/g, ' ').replace(/’/g, "'")] ?? s : s);

const C = {base: '#0B0A0C', panel: '#141216', raised: '#1E1A20', high: '#2A252D', line: 'rgba(255,255,255,.08)', text: '#F3EFF1', mut: '#A39BA6', flame: '#FF7900', ok: '#3BA55D', warn: '#F0B232', bad: '#ED4245'};
const BRAND = 'linear-gradient(135deg,#FF3131,#FF6A2B,#FF914D)';
const CALL = `linear-gradient(180deg,#4A1710,#1C0D0F 50%,${C.base})`;
const clamp = {extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const};
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const ease = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], {...clamp, easing: Easing.bezier(0.22, 1, 0.36, 1)});
const inOut = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], {...clamp, easing: Easing.inOut(Easing.cubic)});
const sp = (t: number, at: number, k = 260, z = 0.85) =>
  t <= at ? 0 : spring({frame: (t - at) * 60, fps: 60, config: {stiffness: k, damping: 2 * z * Math.sqrt(k), mass: 1}});

// Courbe continue par tous les points : la caméra ne s'arrête jamais entre deux poses.
const curve = (t: number, xs: number[], ys: number[]) => {
  const n = xs.length;
  if (t <= xs[0]) return ys[0];
  if (t >= xs[n - 1]) return ys[n - 1];
  const d = xs.slice(1).map((x, i) => (ys[i + 1] - ys[i]) / (x - xs[i]));
  const slope = (i: number) => (i === 0 || i === n - 1 || d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
  let i = 0;
  while (t > xs[i + 1]) i++;
  const h = xs[i + 1] - xs[i];
  const u = (t - xs[i]) / h;
  const u2 = u * u;
  const u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * ys[i] + (u3 - 2 * u2 + u) * h * slope(i) + (3 * u2 - 2 * u3) * ys[i + 1] + (u3 - u2) * h * slope(i + 1);
};

// ---------- icônes ----------
const I = {
  chat: 'M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zM6 9h12v2H6V9zm8 5H6v-2h8v2zm4-6H6V6h12v2z',
  group: 'M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z',
  store: 'M20 4H4v2h16V4zm1 10v-2l-1-5H4l-1 5v2h1v6h10v-6h4v6h2v-6h1zm-9 4H6v-4h6v4z',
  person: 'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z',
  search: 'M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
  call: 'M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z',
  end: 'M12 9c-1.6 0-3.15.25-4.6.72v3.1c0 .39-.23.74-.56.9-.98.49-1.87 1.12-2.66 1.85-.18.18-.43.28-.7.28-.28 0-.53-.11-.71-.29L.29 13.08c-.18-.17-.29-.42-.29-.7 0-.28.11-.53.29-.71C3.34 8.78 7.46 7 12 7s8.66 1.78 11.71 4.67c.18.18.29.43.29.71 0 .28-.11.53-.29.71l-2.48 2.48c-.18.18-.43.29-.71.29-.27 0-.52-.11-.7-.28-.79-.74-1.69-1.36-2.67-1.85-.33-.16-.56-.5-.56-.9v-3.1C15.15 9.25 13.6 9 12 9z',
  mic: 'M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V21h2v-3.1A7 7 0 0 0 19 11h-2z',
  headset: 'M12 1a9 9 0 0 0-9 9v7c0 1.66 1.34 3 3 3h3v-8H5v-2c0-3.87 3.13-7 7-7s7 3.13 7 7v2h-4v8h3c1.66 0 3-1.34 3-3v-7a9 9 0 0 0-9-9z',
  volume: 'M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z',
  cam: 'M17 10.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-3.5l4 4v-11l-4 4z',
  share: 'M20 18c1.1 0 1.99-.9 1.99-2L22 6c0-1.11-.9-2-2-2H4c-1.11 0-2 .89-2 2v10c0 1.1.89 2 2 2H0v2h24v-2h-4zm-7-3.53v-2.19c-2.78 0-4.61.85-6 2.72.56-2.67 2.11-5.33 6-5.87V7l4 3.73-4 3.74z',
  back: 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z',
  plus: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
  check: 'M9 16.2L4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z',
  close: 'M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
  down: 'M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6z',
  play: 'M8 5v14l11-7z',
  lock: 'M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zM9 8V6c0-1.66 1.34-3 3-3s3 1.34 3 3v2H9z',
  pin: 'M16 9V4h1V2H7v2h1v5c0 1.66-1.34 3-3 3v2h5.97v7l1 1 1-1v-7H19v-2c-1.66 0-3-1.34-3-3z',
  note: 'M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z',
};
const Ic: React.FC<{d: string; s?: number; c?: string}> = ({d, s = 24, c = C.mut}) => (
  <svg width={s} height={s} viewBox="0 0 24 24" style={{flexShrink: 0, display: 'block'}}><path d={d} fill={c} /></svg>
);

export const Logo: React.FC<{s: number}> = ({s}) => (
  <svg width={s} height={s} viewBox="0 0 64 64" style={{display: 'block'}}>
    <defs>
      <linearGradient id="vla" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#ff2d2d" /><stop offset="1" stopColor="#ff9a4d" /></linearGradient>
      <linearGradient id="vlb" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stopColor="#ff9a4d" /><stop offset="1" stopColor="#ff2d2d" /></linearGradient>
    </defs>
    <path fill="url(#vla)" d="M5 14 17 9C27 5 38 9 46 18L52 26 60 47 48 52C38 56 27 52 19 43L13 35Z" />
    <path fill="url(#vlb)" d="M51 10 56 23C59 32 55 43 44 51 37 56 28 59 20 62L15 62 9 48C6 39 10 28 21 20 28 15 37 12 45 9Z" />
  </svg>
);

// ---------- briques de l'app ----------
const abs = (left: number, top: number, width: number | string, height: number | string): React.CSSProperties => ({position: 'absolute', left, top, width, height});
const row: React.CSSProperties = {display: 'flex', alignItems: 'center'};
const mid: React.CSSProperties = {...row, justifyContent: 'center'};
const H1: React.FC<{s: number; children: React.ReactNode; style?: React.CSSProperties}> = ({s, children, style}) => (
  <div style={{fontSize: s, lineHeight: 1.12, fontWeight: 800, letterSpacing: -0.02 * s, whiteSpace: 'nowrap', ...style}}>{tl(children)}</div>
);
const Sub: React.FC<{children: React.ReactNode; c?: string}> = ({children, c = C.mut}) => <div style={{fontSize: 13, lineHeight: '18px', color: c, whiteSpace: 'nowrap'}}>{tl(children)}</div>;

const HUE: Record<string, number> = {Aymane: 14, Nexi: 212, Ssem: 268, Lina: 330, Yanis: 150, Sofia: 42, Karim: 190, Maya: 290, Tom: 96, Nour: 356, 'Les Nocturnes': 248, 'Bande du 93': 176, 'Révisions': 48, Foot: 128};
const Pic: React.FC<{n: string; s: number; r?: number}> = ({n, s, r = s / 2}) => (
  <div style={{...mid, width: s, height: s, borderRadius: r, background: `linear-gradient(145deg,hsl(${HUE[n]} 62% 56%),hsl(${HUE[n] + 14} 58% 36%))`, color: '#fff', fontWeight: 700, fontSize: s * 0.42, flexShrink: 0}}>{n[0]}</div>
);
const Dots: React.FC<{t: number; s: number; c?: string}> = ({t, s, c = '#fff'}) => (
  <div style={{...row, gap: s * 0.6}}>
    {[0, 1, 2].map((i) => <div key={i} style={{width: s, height: s, borderRadius: s, background: c, transform: `translateY(${-s * 0.7 * (0.5 + 0.5 * Math.sin(t * 7.5 - i * 1.05))}px)`}} />)}
  </div>
);
const Avatar: React.FC<{n: string; s: number; st?: string; typing?: boolean; t?: number}> = ({n, s, st, typing, t = 0}) => (
  <div style={{position: 'relative', width: s, height: s, flexShrink: 0}}>
    <Pic n={n} s={s} />
    {st && !typing ? <div style={{position: 'absolute', right: -2, bottom: -2, width: s * 0.36, height: s * 0.36, borderRadius: s, background: st, border: `${s * 0.06}px solid ${C.panel}`, boxSizing: 'border-box'}} /> : null}
    {typing ? <div style={{position: 'absolute', right: -8, bottom: -3, padding: '5px 5px', borderRadius: 20, background: C.ok, border: `2px solid ${C.panel}`}}><Dots t={t} s={3} /></div> : null}
  </div>
);
const Count: React.FC<{n: number}> = ({n}) => (n > 0 ? <div style={{...mid, minWidth: 18, height: 18, padding: '0 5px', boxSizing: 'border-box', borderRadius: 9, background: C.bad, color: '#fff', fontSize: 11, fontWeight: 700}}>{n}</div> : null);
const Section: React.FC<{children: React.ReactNode; n?: number}> = ({children, n = 0}) => (
  <div style={{...row, gap: 8, height: 38, paddingLeft: 8, paddingTop: 6, boxSizing: 'border-box', color: C.mut, fontSize: 13, fontWeight: 700}}>{tl(children)}<Count n={n} /></div>
);
const StatusBar: React.FC<{t: number}> = ({t}) => (
  <>
    <div style={{position: 'absolute', left: 26, top: 13, fontSize: 15, fontWeight: 700}}>{t < 11 ? '21:04' : '21:05'}</div>
    <div style={{...abs(189, 14, 12, 12), borderRadius: 6, background: '#000', boxShadow: 'inset 0 0 3px #334'}} />
    <div style={{position: 'absolute', right: 24, top: 15, ...row, gap: 6}}>
      <svg width="17" height="13" viewBox="0 0 17 13">{[0, 1, 2, 3].map((i) => <rect key={i} x={i * 4.4} y={9 - i * 3} width="3" height={4 + i * 3} rx="1" fill="#fff" />)}</svg>
      <div style={{width: 24, height: 12, borderRadius: 4, border: '1.4px solid rgba(255,255,255,.6)', padding: 1.4, boxSizing: 'border-box'}}><div style={{width: '78%', height: '100%', background: '#fff', borderRadius: 2}} /></div>
    </div>
  </>
);

// ---------- accueil ----------
const DMS: [string, string, string, number][] = [
  ['Nexi', 'Écrit…', C.ok, 2], ['Lina', 'En ligne', C.ok, 0], ['Yanis', 'En pleine partie', C.bad, 1], ['Sofia', 'En ligne', C.ok, 0], ['Ssem', 'Inactif', C.warn, 0],
  ['Karim', 'En ligne', C.ok, 0], ['Maya', 'Révise ses partiels', C.bad, 0], ['Tom', 'Hors ligne', '#80808A', 0], ['Nour', 'En ligne', C.ok, 0], ['Foot', 'En ligne', C.ok, 0],
];
const Home: React.FC<{t: number}> = ({t}) => {
  const scroll = 150 * inOut(t, 1.9, 3.1) - 150 * inOut(t, 3.3, 4.3);
  return (
    <div style={{...abs(0, 0, 390, 844), background: C.base}}>
      <div style={{...abs(0, 50, 72, 794), display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8}}>
        <div style={{...mid, position: 'relative', width: 72, height: 50}}>
   <div style={{...abs(0, 7, 4, 36), borderRadius: '0 4px 4px 0', background: BRAND}} />
   <div style={{...mid, width: 50, height: 50, borderRadius: 16, background: C.high}}><Logo s={32} /></div>
        </div>
 <div style={{width: 30, height: 2, borderRadius: 1, background: C.high}} />
        {['Les Nocturnes', 'Bande du 93', 'Révisions', 'Foot'].map((n) => <Pic key={n} n={n} s={50} />)}
        <div style={{...mid, width: 50, height: 50, borderRadius: 25, background: C.raised}}><Ic d={I.plus} c={C.flame} /></div>
      </div>
      <div style={{...abs(72, 0, 318, 844), background: C.panel, overflow: 'hidden'}}>
 <div style={{position: 'absolute', left: 10, right: 10, top: 54 - scroll}}>
          <H1 s={30} style={{padding: '0 0 14px 6px'}}>Messages</H1>
          {DMS.slice(0, 9).map(([n, s, c, u], i) => {
     const p = ease(t, 0.5 + i * 0.07, 1.4 + i * 0.07);
     const tap = n === 'Nexi' ? interpolate(t, [7.55, 7.68, 8], [0, 1, 0], clamp) : 0;
     return (
       <div key={n} style={{...row, height: 64, padding: '0 8px', borderRadius: 16, background: `rgba(255,255,255,${tap * 0.09})`, opacity: p, transform: `translateY(${(1 - p) * 26}px)`}}>
  <Avatar n={n} s={46} st={c} typing={n === 'Nexi'} t={t} />
  <div style={{flex: 1, paddingLeft: 14}}>
    <div style={{fontSize: 17, lineHeight: '23px', fontWeight: u ? 800 : 600}}>{n}</div>
    <Sub>{s}</Sub>
         </div>
  <Count n={u} />
       </div>
            );
   })}
 </div>
      </div>
    </div>
  );
};

const Friends: React.FC<{t: number}> = ({t}) => {
  const scroll = 190 * inOut(t, 5.55, 6.15) - 150 * inOut(t, 6.35, 6.85);
  return (
    <div style={{...abs(0, 0, 390, 844), background: C.panel, overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: 16, right: 16, top: 54 - scroll}}>
 <H1 s={32}>Amis</H1>
        <div style={{...row, gap: 10, padding: '14px 0'}}>
   <div style={{flex: 1, height: 47, borderRadius: 14, background: C.raised, border: `1px solid ${C.line}`, boxSizing: 'border-box', padding: '12px 14px', color: C.mut, fontSize: 16}}>{tl('nom#1234')}</div>
   <div style={{...mid, height: 46, padding: '0 18px', borderRadius: 14, background: BRAND, fontWeight: 700}}>{tl('Ajouter')}</div>
        </div>
        <Section n={1}>Demandes reçues</Section>
        <div style={{...row, height: 62, padding: '0 6px'}}>
          <Avatar n="Nour" s={46} st={C.ok} />
          <div style={{flex: 1, paddingLeft: 14}}><div style={{fontSize: 17, lineHeight: '23px', fontWeight: 600}}>Nour</div><Sub>En ligne</Sub></div>
          <div style={{...row, gap: 20, paddingRight: 10}}><Ic d={I.check} c={C.ok} /><Ic d={I.close} c={C.bad} /></div>
        </div>
        <Section>Tous tes amis</Section>
        {['Nexi', 'Lina', 'Sofia', 'Karim', 'Yanis', 'Ssem', 'Maya', 'Tom'].map((n, i) => (
   <div key={n} style={{...row, height: 62, padding: '0 6px'}}>
            <Avatar n={n} s={46} st={i < 4 ? C.ok : i < 7 ? C.warn : '#80808A'} />
     <div style={{flex: 1, paddingLeft: 14}}><div style={{fontSize: 17, lineHeight: '23px', fontWeight: 600}}>{n}</div><Sub>{i < 4 ? 'En ligne' : i < 7 ? 'Inactif' : 'Hors ligne'}</Sub></div>
     <div style={{...row, gap: 20, paddingRight: 10}}><Ic d={I.chat} /><Ic d={I.call} c={C.flame} /></div>
   </div>
        ))}
      </div>
    </div>
  );
};

// ---------- barre en verre ----------
const glass: React.CSSProperties = {
  background: 'linear-gradient(180deg,rgba(84,74,90,.5),rgba(50,44,54,.5))',
  backdropFilter: 'blur(14px) saturate(1.5)',
  WebkitBackdropFilter: 'blur(14px) saturate(1.5)',
  boxShadow: 'inset 0 1px 0 rgba(255,255,255,.42), inset 0 -1px 0 rgba(255,255,255,.12), inset 7px 0 10px -8px rgba(120,190,255,.7), inset -7px 0 10px -8px rgba(255,150,80,.8), 0 10px 24px rgba(0,0,0,.35)',
};
const TABS: [string, string][] = [['Discussions', I.chat], ['Amis', I.group], ['Boutique', I.store], ['Toi', I.person]];
const T_FRIENDS = 4.9;
const T_HOME = 7;
const Bar: React.FC<{t: number}> = ({t}) => {
  const tab = t >= T_FRIENDS && t < T_HOME ? 1 : 0;
  const pos = (k1: number, k2: number) => sp(t, T_FRIENDS, k1, 0.82) - sp(t, T_HOME, k2, 0.82);
  const a = pos(170, 700);
  const b = 1 + pos(700, 170);
  const open = 1 - sp(t, 5.72, 360, 0.8) + sp(t, 6.45, 360, 0.8);
  const o = Math.max(0, Math.min(1, open));
  const w = Math.max(60, Math.min(294, lerp(60, 288, open)));
  const fade = Math.max(0, (o - 0.35) / 0.65);
  return (
    <>
      <div style={{...abs(0, 700, 390, 144), background: `linear-gradient(180deg,transparent,${C.base}cc)`}} />
      <div style={{...glass, ...abs(16, 750, w, 60), borderRadius: 30, overflow: 'hidden'}}>
        <div style={{...abs(lerp(4, 4 + 70 * a, o), 4, Math.max(20, lerp(52, 70 * (b - a), o)), 52), borderRadius: 26, background: `rgba(255,255,255,${0.13 * o})`, boxShadow: `inset 0 1px 0 rgba(255,255,255,${0.3 * o})`}} />
        {TABS.map(([l, d], i) => {
   const on = i === tab;
   const at = i === 1 ? T_FRIENDS : T_HOME;
          const pop = (i === 1 && t >= T_FRIENDS) || (i === 0 && t >= T_HOME) ? lerp(0.72, 1, sp(t, at, 520, 0.38)) : 1;
   const col = on ? C.flame : C.text;
   return (
     <div key={l} style={{...abs(lerp(-5 + 70 * (i - tab) * 0.5, 4 + 70 * i, o), 0, 70, 60), opacity: on ? 1 : fade}}>
<div style={{position: 'absolute', left: 22.5, top: lerp(17.5, 8.5, o), transform: `scale(${pop})`}}>
  <Ic d={d} s={25} c={col} />
         {i === 0 && fade > 0.3 ? <div style={{position: 'absolute', right: -9, top: -5}}><Count n={3} /></div> : null}
       </div>
       <div style={{position: 'absolute', left: 0, right: 0, top: 38, textAlign: 'center', fontSize: 11, lineHeight: '14px', fontWeight: on ? 700 : 500, color: col, opacity: fade}}>{tl(l)}</div>
     </div>
   );
 })}
      </div>
      <div style={{...glass, ...mid, ...abs(314, 750, 60, 60), borderRadius: 30}}><Ic d={I.search} s={26} c={C.text} /></div>
    </>
  );
};

// ---------- conversation ----------
const WAVE = [5, 9, 14, 8, 18, 22, 12, 16, 24, 19, 11, 15, 21, 26, 17, 10, 14, 20, 13, 8, 12, 17, 9, 6];
const Msg: React.FC<{n: string; h: string; children: React.ReactNode}> = ({n, h, children}) => (
  <div style={{display: 'flex', padding: '10px 14px 2px'}}>
    <div style={{width: 52}}><Pic n={n} s={40} /></div>
    <div style={{flex: 1}}>
      <div style={{...row, gap: 8, height: 21}}><b style={{fontSize: 16, fontWeight: 700}}>{n}</b><span style={{color: C.mut, fontSize: 12}}>{h}</span></div>
      {children}
    </div>
  </div>
);
const Line: React.FC<{children: React.ReactNode}> = ({children}) => <div style={{fontSize: 16, lineHeight: '23px'}}>{tl(children)}</div>;
const Chat: React.FC<{t: number}> = ({t}) => {
  const vote = inOut(t, 11, 11.7);
  const heart = sp(t, 11.5, 420, 0.5);
  const play = interpolate(t, [9.9, 12], [0, 1], clamp);
  const items: [number, number, React.ReactNode][] = [
    [0, 58, <Msg key="a" n="Nexi" h="21:02"><Line>T'es là ce soir ?</Line></Msg>],
    [0, 58, <Msg key="b" n="Aymane" h="21:03"><Line>Toujours.</Line></Msg>],
    [8.75, 58, <Msg key="c" n="Nexi" h="21:04"><Line>Soirée jeux avec la bande ?</Line></Msg>],
    [9.55, 64, (
      <div key="d" style={{padding: '4px 14px 2px 66px'}}>
        <div style={{...row, gap: 12, width: 272, height: 58, padding: '0 16px 0 8px', boxSizing: 'border-box', borderRadius: 29, background: C.raised}}>
   <div style={{...mid, width: 43, height: 43, borderRadius: 22, background: BRAND, flexShrink: 0}}><Ic d={I.play} s={26} c="#fff" /></div>
          <div style={{...row, gap: 3, flex: 1}}>{WAVE.map((h, i) => <div key={i} style={{width: 3.4, height: h, borderRadius: 2, background: i / WAVE.length < play ? C.flame : '#4a434e'}} />)}</div>
   <Sub>0:04</Sub>
 </div>
      </div>
    )],
    [10.35, 218, (
      <Msg key="e" n="Aymane" h="21:05">
        <div style={{width: 308, boxSizing: 'border-box', padding: 14, borderRadius: 18, background: C.raised, marginTop: 4}}>
          <div style={{fontWeight: 700, fontSize: 16, marginBottom: 10}}>{tl('On joue à quoi ?')}</div>
          {([['Course', 75, 3], ['Survie', 25, 1]] as [string, number, number][]).map(([l, p, v], i) => (
     <div key={l} style={{...row, position: 'relative', height: 40, borderRadius: 12, background: C.high, marginBottom: 8, overflow: 'hidden', boxSizing: 'border-box', border: `2px solid ${i === 0 && vote > 0 ? C.flame : 'transparent'}`}}>
       <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: `${p * vote}%`, background: 'linear-gradient(90deg,rgba(255,90,43,.42),rgba(255,145,77,.16))'}} />
       <span style={{position: 'relative', flex: 1, paddingLeft: 11, fontWeight: 600, fontSize: 15}}>{tl(l)}</span>
       <span style={{position: 'relative', paddingRight: 11, color: C.mut, fontSize: 13, opacity: vote}}>{v} · {p}{en ? '%' : ' %'}</span>
     </div>
   ))}
          <Sub>4 votes</Sub>
        </div>
      </Msg>
    )],
    [11.45, 40, (
      <div key="f" style={{padding: '4px 0 0 66px'}}>
        <div style={{...row, gap: 6, width: 52, height: 28, padding: '0 9px', boxSizing: 'border-box', borderRadius: 14, background: 'rgba(255,121,0,.18)', border: `1px solid ${C.flame}`, transform: `scale(${heart})`}}>
   <svg width="16" height="16" viewBox="0 0 24 24"><path d="M12 21S3 14.6 3 8.6C3 5.5 5.3 3.5 7.8 3.5c1.8 0 3.3 1 4.2 2.5.9-1.5 2.4-2.5 4.2-2.5C18.7 3.5 21 5.5 21 8.6 21 14.6 12 21 12 21z" fill="#ff3b45" /></svg>
   <b style={{fontSize: 13}}>3</b>
        </div>
      </div>
    )],
  ];
  const typing = (t > 8.1 && t < 8.75) || (t > 9 && t < 9.5);
  return (
    <div style={{...abs(0, 0, 390, 844), background: C.base, overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: 0, right: 0, top: 101, bottom: 100, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', overflow: 'hidden'}}>
        <div style={{padding: '0 20px 14px', flexShrink: 0}}>
   <Pic n="Nexi" s={72} />
   <H1 s={28} style={{marginTop: 14}}>Nexi</H1>
   <div style={{...row, gap: 6, marginTop: 6}}><Ic d={I.lock} s={14} /><Sub>Les messages sont chiffrés de bout en bout.</Sub></div>
        </div>
        {items.map(([at, h, n], i) => {
   const p = at === 0 ? 1 : ease(t, at, at + 0.6);
          return <div key={i} style={{height: h * p, flexShrink: 0, opacity: p, transform: `translateY(${(1 - p) * 18}px)`}}>{n}</div>;
 })}
      </div>
      <div style={{...abs(0, 0, 390, 100), background: C.panel, borderBottom: `1px solid ${C.line}`}}>
 <div style={{...row, ...abs(0, 40, 390, 60), padding: '0 16px 0 12px', boxSizing: 'border-box'}}>
          <Ic d={I.back} c={C.text} />
          <div style={{marginLeft: 14}}><Avatar n="Nexi" s={36} st={C.ok} typing={typing} t={t} /></div>
          <div style={{flex: 1, marginLeft: 14}}><H1 s={18}>Nexi</H1><Sub>En ligne</Sub></div>
          <Ic d={I.pin} /><div style={{width: 20}} /><Ic d={I.call} c={C.flame} />
        </div>
      </div>
      <div style={{...abs(0, 744, 390, 100), background: C.panel}}>
 <div style={{...row, gap: 8, padding: '9px 10px', height: 46}}>
   <div style={{...mid, width: 40}}><Ic d={I.plus} c={C.text} /></div>
   <div style={{flex: 1, height: 46, borderRadius: 23, background: C.raised, boxSizing: 'border-box', padding: '11px 16px', color: C.mut, fontSize: 16}}>{tl('Écris un message')}</div>
          <div style={{...mid, width: 46, height: 46, borderRadius: 23, background: C.raised}}><Ic d={I.mic} c={C.text} /></div>
        </div>
      </div>
      {typing ? <div style={{...row, gap: 8, position: 'absolute', left: 16, top: 722, height: 20}}><Dots t={t} s={5} c={C.flame} /><Sub>Nexi écrit…</Sub></div> : null}
    </div>
  );
};

// ---------- appel ----------
const T_RING = 12;
const T_ACCEPT = 14.5;
const T_SCREEN = 17;
const Round: React.FC<{d: string; s?: number; bg?: string; c?: string}> = ({d, s = 58, bg = 'rgba(255,255,255,.16)', c = '#fff'}) => (
  <div style={{...mid, width: s, height: s, borderRadius: s, background: bg, flexShrink: 0}}><Ic d={d} s={s * 0.45} c={c} /></div>
);
const Incoming: React.FC<{t: number}> = ({t}) => {
  const press = interpolate(t, [T_ACCEPT - 0.18, T_ACCEPT - 0.06, T_ACCEPT + 0.14], [1, 0.86, 1.05], clamp);
  return (
    <div style={{...abs(0, 0, 390, 844), background: CALL}}>
      <div style={{...mid, gap: 8, ...abs(0, 84, 390, 24), color: '#FFC7A1', fontWeight: 600, fontSize: 15}}><Logo s={22} />{tl('Appel Lapid entrant')}</div>
      {[0, 1, 2].map((i) => {
        const v = ((t - T_RING) / 2.7 + i / 3) % 1;
        return <div key={i} style={{...abs(125, 230, 140, 140), boxSizing: 'border-box', borderRadius: 70, border: `2px solid ${C.flame}`, transform: `scale(${1 + Math.max(0, v) * 1.1})`, opacity: (1 - v) * 0.6}} />;
      })}
      <div style={abs(125, 230, 140, 140)}><Pic n="Nexi" s={140} /></div>
      <H1 s={38} style={{...abs(0, 420, 390, 44), textAlign: 'center'}}>Nexi</H1>
      {([['Refuser', I.end, C.bad, 73], ['Accepter', I.call, C.ok, 241]] as [string, string, string, number][]).map(([l, d, bg, x]) => (
 <div key={l} style={{...abs(x, 650, 76, 110), display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, fontWeight: 600, fontSize: 15, transform: l === 'Accepter' ? `scale(${press})` : undefined, transformOrigin: '50% 38px'}}>
   <Round d={d} s={76} bg={bg} />{tl(l)}
        </div>
      ))}
    </div>
  );
};

// Contenu d'exemple partagé par Nexi : un petit jeu dessiné ici.
const Game: React.FC<{t: number}> = ({t}) => {
  const run = t * 95;
  const jump = Math.max(0, Math.sin(t * 4.2)) * 44;
  return (
    <svg width="366" height="206" viewBox="0 0 366 206" style={{display: 'block', flexShrink: 0}}>
      <defs><linearGradient id="gsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#171c4b" /><stop offset="1" stopColor="#e0675a" /></linearGradient></defs>
      <rect width="366" height="206" fill="url(#gsky)" />
      <circle cx="262" cy="92" r="34" fill="#ffd9a0" />
      {[0, 1].map((k) => <path key={k} transform={`translate(${k * 366 - ((t * 18) % 366)} 0)`} d="M0 150 L60 88 L118 146 L176 100 L250 152 L310 96 L366 150 V206 H0Z" fill="#3a2a5c" />)}
      {[0, 1].map((k) => <path key={k} transform={`translate(${k * 366 - ((t * 42) % 366)} 0)`} d="M0 164 L46 132 L104 168 L170 128 L236 166 L300 134 L366 164 V206 H0Z" fill="#241a40" />)}
      <rect y="172" width="366" height="34" fill="#120d24" />
      <rect y="172" width="366" height="3" fill="#ff914d" />
      {[0, 1, 2, 3].map((k) => {
 const px = 428 - ((run + k * 122) % 488);
        return <g key={k}><rect x={px} y="150" width="20" height="22" rx="4" fill="#7a5cff" /><circle cx={px + 10} cy="112" r="7" fill="#ffc94d" /></g>;
      })}
      <g transform={`translate(96 ${148 - jump}) rotate(${jump * 1.2} 12 12)`}><rect width="24" height="24" rx="6" fill="#fff" /><rect x="13" y="7" width="4" height="6" fill="#120d24" /></g>
      <text x="350" y="26" textAnchor="end" fill="#fff" fontFamily={fontFamily} fontWeight="800" fontSize="17">{Math.floor(t * 120)}</text>
    </svg>
  );
};
const Tile: React.FC<{n: string; h: number; on: boolean}> = ({n, h, on}) => (
  <div style={{...mid, position: 'relative', height: h, flexShrink: 0, borderRadius: 24, background: `hsl(${HUE[n]} 60% 50% / .24)`, boxSizing: 'border-box', border: `3px solid ${on ? C.ok : 'transparent'}`}}>
    <Pic n={n} s={84} />
    <div style={{position: 'absolute', left: 12, bottom: 9, padding: '4px 10px', borderRadius: 14, background: 'rgba(0,0,0,.6)', fontSize: 13, fontWeight: 600}}>{n}</div>
  </div>
);
const Call: React.FC<{t: number}> = ({t}) => {
  const s = inOut(t, T_SCREEN, T_SCREEN + 0.75);
  const area = 520;
  const gap = 10 * Math.min(1, s * 4);
  const sh = 260 * s;
  const th = (area - 10 - sh - gap) / 2;
  const talk = Math.sin(t * 2.3) > -0.2;
  const sec = Math.max(0, Math.floor(t - 15));
  return (
    <div style={{...abs(0, 0, 390, 844), background: CALL}}>
      <div style={{...row, ...abs(14, 42, 362, 60)}}>
 <Ic d={I.down} s={30} c="#fff" />
 <div style={{marginLeft: 12}}><H1 s={20}>Nexi</H1><Sub c="#FFC7A1">{t < 15 ? 'Connexion…' : `0:${String(sec).padStart(2, '0')}`}</Sub></div>
      </div>
      <div style={abs(12, 108, 366, area)}>
        <div style={{...mid, position: 'relative', height: sh, marginBottom: gap, borderRadius: 24, background: '#000', overflow: 'hidden', opacity: Math.min(1, s * 2)}}>
   <Game t={t} />
   <div style={{position: 'absolute', left: 12, top: 12, padding: '4px 10px', borderRadius: 14, background: 'rgba(0,0,0,.6)', fontSize: 13, fontWeight: 600}}>{tl('Écran de Nexi')}</div>
        </div>
 <Tile n="Nexi" h={th} on={talk} />
        <div style={{height: 10}} />
        <Tile n="Aymane" h={th} on={!talk} />
      </div>
      <div style={{...abs(14, 642, 362, 58), display: 'flex', justifyContent: 'space-evenly'}}>
        <Round d={I.mic} /><Round d={I.headset} /><Round d={I.volume} bg="#fff" c="#16100F" /><Round d={I.cam} /><Round d={I.share} />
      </div>
      <div style={{...mid, ...abs(0, 718, 390, 70), gap: 28}}><Round d={I.note} /><Round d={I.end} s={70} bg={C.bad} /><div style={{width: 58}} /></div>
    </div>
  );
};

// ---------- écran complet du téléphone ----------
const Tap: React.FC<{t: number; at: number; x: number; y: number; dy?: number; hold?: number}> = ({t, at, x, y, dy = 0, hold = 0}) => {
  if (t < at - 0.25 || t > at + hold + 0.35) return null;
  const o = interpolate(t, [at - 0.25, at - 0.05, at + hold + 0.05, at + hold + 0.35], [0, 1, 1, 0], clamp);
  const s = interpolate(t, [at - 0.25, at, at + hold + 0.35], [1.5, 0.9, 1.35], clamp);
  const yy = y + dy * inOut(t, at, at + hold + 0.001);
  return <div style={{...abs(x - 20, yy - 20, 40, 40), borderRadius: 20, background: 'rgba(255,255,255,.28)', boxShadow: 'inset 0 0 0 1.5px rgba(255,255,255,.75)', opacity: o, transform: `scale(${s})`}} />;
};
export const Screen: React.FC<{t: number}> = ({t}) => {
  const fr = Math.min(ease(t, T_FRIENDS, T_FRIENDS + 0.25), 1 - ease(t, T_HOME, T_HOME + 0.25));
  const chat = inOut(t, 7.75, 8.2);
  const ring = ease(t, T_RING, T_RING + 0.45);
  const call = inOut(t, T_ACCEPT + 0.02, T_ACCEPT + 0.4);
  return (
    <div style={{...abs(0, 0, 390, 844), transform: 'scale(2)', transformOrigin: '0 0', color: C.text, fontFamily, fontSize: 15, background: C.base, overflow: 'hidden'}}>
      {t < 8.3 ? (
        <div style={{...abs(0, 0, 390, 844), transform: `translateX(${-90 * chat}px)`}}>
   <Home t={t} />
          {fr > 0 ? <div style={{...abs(0, 0, 390, 844), opacity: fr}}><Friends t={t} /></div> : null}
          <Bar t={t} />
        </div>
      ) : null}
      {t > 7.7 && t < 12.6 ? <div style={{...abs(0, 0, 390, 844), transform: `translateX(${390 * (1 - chat)}px)`}}><Chat t={t} /></div> : null}
      {t >= T_RING && t < 15 ? <div style={{...abs(0, 0, 390, 844), opacity: ring}}><Incoming t={t} /></div> : null}
      {t > T_ACCEPT ? <div style={{...abs(0, 0, 390, 844), opacity: call}}><Call t={t} /></div> : null}
      <StatusBar t={t} />
      <div style={{...abs(131, 832, 128, 4), borderRadius: 2, background: 'rgba(255,255,255,.75)'}} />
      <Tap t={t} at={4.85} x={125} y={780} />
      <Tap t={t} at={5.5} x={250} y={690} dy={-110} hold={0.45} />
      <Tap t={t} at={6.35} x={250} y={600} dy={90} hold={0.35} />
      <Tap t={t} at={6.95} x={55} y={780} />
      <Tap t={t} at={7.65} x={250} y={134} />
      <Tap t={t} at={T_ACCEPT - 0.06} x={279} y={688} />
    </div>
  );
};

// ---------- téléphone 3D ----------
const W = 824;
const H = 1732;
const D = 84;
const B = 22;
const R = 122;
// t, point de l'écran visé (x, y), où il tombe dans l'image (x, y), échelle, rotations X Y Z
const POSES = [
  [0, 195, 422, 560, 900, 0.78, 6, -78, 5],
  [1.1, 195, 422, 550, 870, 0.78, 7, -52, 5],
  [2.6, 195, 422, 540, 830, 0.8, 5, -16, 2],
  [3.9, 195, 430, 540, 830, 0.82, 5, -6, 0],
  [5, 195, 730, 540, 830, 1.2, 24, 12, -5],
  [6.8, 195, 735, 540, 830, 1.24, 20, -8, 3],
  [7.8, 195, 330, 540, 800, 0.98, 8, -10, 2],
  [8.9, 195, 560, 540, 800, 1.08, 8, 14, -2],
  [11.5, 195, 590, 540, 810, 1.1, 10, -10, 2],
  [12.5, 195, 422, 540, 800, 0.84, 2, -14, 1],
  [13.3, 195, 440, 540, 800, 0.86, 4, -6, 0],
  [14.3, 195, 640, 540, 880, 1.1, 14, 10, -2],
  [15.4, 195, 440, 540, 800, 0.88, 6, 18, -2],
  [17, 195, 380, 540, 800, 0.9, 5, 8, -1],
  [18.2, 195, 290, 540, 720, 1.18, 10, -16, 3],
  [19.7, 195, 300, 540, 720, 1.2, 7, -24, 3],
  [21.6, 195, 422, 540, 640, 0.55, 3, -172, 0],
  [25, 195, 422, 540, 640, 0.56, 2, -190, 0],
];
const PT = POSES.map((p) => p[0]);
const PV = [1, 2, 3, 4, 5, 6, 7, 8].map((k) => POSES.map((p) => p[k]));
const METAL = 'linear-gradient(100deg,#d9dce4,#6d6f78 9%,#26272b 30%,#17181b 55%,#53555d 86%,#c9ccd6)';
const KEY = 'linear-gradient(90deg,#c6c9d1,#4b4d54 30%,#2a2b2f 70%,#a7aab3)';

const Phone: React.FC<{t: number}> = ({t}) => {
  const [px, py, tx, ty, s, rx, ry, rz] = PV.map((v) => curve(t, PT, v));
  const ringing = t > T_RING + 0.1 && t < T_ACCEPT && (t - T_RING) % 1 < 0.55 ? 1 : 0;
  const shake = ringing * Math.sin(t * 150) * 0.45;
  const face = Math.cos((ry * Math.PI) / 180);
  const layers = 14;
  const plane: React.CSSProperties = {position: 'absolute', left: 0, top: 0, width: W, height: H, borderRadius: R, boxSizing: 'border-box'};
  const side: React.CSSProperties = {position: 'absolute', top: R, width: D, height: H - 2 * R, background: 'linear-gradient(90deg,#e8ebf2,#7a7d86 7%,#34363b 22%,#1d1e21 50%,#34363b 78%,#7a7d86 93%,#e8ebf2)'};
  const sheen = 50 + ry * 1.6;
  return (
    <AbsoluteFill style={{perspective: 2600, perspectiveOrigin: '540px 860px'}}>
      <div style={{position: 'absolute', left: 0, top: 0, width: W, height: H, transformStyle: 'preserve-3d', transformOrigin: '0 0', transform: `translate3d(${tx}px,${ty}px,0) rotateX(${rx}deg) rotateY(${ry + Math.sin(t * 0.9) * 0.8}deg) rotateZ(${rz + shake}deg) scale3d(${s},${s},${s}) translate3d(${-(px * 2 + B)}px,${-(py * 2 + B)}px,${D / 2}px)`}}>
        {Array.from({length: layers}, (_, i) => (
   <div key={i} style={{...plane, background: METAL, transform: `translateZ(${-2 - (i * (D - 4)) / (layers - 1)}px)`}} />
        ))}
        <div style={{...side, left: -D / 2, transform: `translateZ(${-D / 2}px) rotateY(-90deg)`}} />
        <div style={{...side, left: W - D / 2, transform: `translateZ(${-D / 2}px) rotateY(90deg)`}}>
          <div style={{...abs(D / 2 - 11, 210, 22, 250), borderRadius: 11, background: KEY, boxShadow: '0 0 6px #000'}} />
   <div style={{...abs(D / 2 - 11, 520, 22, 140), borderRadius: 11, background: KEY, boxShadow: '0 0 6px #000'}} />
 </div>
        <div style={{...plane, backfaceVisibility: 'hidden', background: '#050506', border: '4px solid #8c8f98'}}>
   <div style={{position: 'absolute', left: B - 4, top: B - 4, width: 780, height: 1688, borderRadius: 100, overflow: 'hidden', background: C.base}}>
     <Screen t={t} />
            <div style={{position: 'absolute', inset: 0, background: `linear-gradient(115deg,transparent ${sheen - 26}%,rgba(255,255,255,.085) ${sheen - 6}%,rgba(255,255,255,.03) ${sheen + 5}%,transparent ${sheen + 6}%)`}} />
     <div style={{position: 'absolute', inset: 0, background: '#000', opacity: Math.min(1, Math.max(0, 0.75 * (1 - Math.abs(face) * 1.12)) + interpolate(t, [0, 1.3], [0.55, 0], clamp))}} />
          </div>
 </div>
        <div style={{...plane, backfaceVisibility: 'hidden', transform: `translateZ(${-D}px) rotateY(180deg)`, background: 'linear-gradient(130deg,#3a3035,#19151a 42%,#0d0b0e 70%,#2a1c1a)', border: '4px solid #8c8f98'}}>
          <div style={{...abs(70, 78, 220, 420), borderRadius: 110, background: 'linear-gradient(150deg,#2f2a30,#121014)', boxShadow: '0 0 0 3px #57525b, 0 18px 40px rgba(0,0,0,.6)'}}>
     {[34, 234].map((y) => <div key={y} style={{...abs(34, y, 152, 152), borderRadius: 76, background: 'radial-gradient(circle at 38% 34%,#46506e,#11131d 38%,#030305 70%)', boxShadow: '0 0 0 6px #0a090b, 0 0 0 9px #66616b'}} />)}
   </div>
   <div style={{position: 'absolute', left: W / 2 - 154, top: 740}}><Logo s={300} /></div>
 </div>
      </div>
    </AbsoluteFill>
  );
};

// ---------- lumière, flou, textes ----------
const Glow: React.FC<{t: number}> = ({t}) => {
  const a = curve(t, [0, 1.4, 4, 5, 8, 12, 12.5, 14.4, 16, 20, 21.6, 25], [0.1, 0.55, 0.5, 0.32, 0.32, 0.3, 0.85, 0.7, 0.45, 0.4, 0.8, 0.7]);
  const beat = t > T_RING && t < T_ACCEPT ? 0.15 * Math.max(0, Math.sin((t - T_RING) * Math.PI * 2)) : 0;
  const y = curve(t, [0, 20, 21.6, 25], [820, 780, 640, 640]);
  const x = 540 + Math.sin(t * 0.7) * 90;
  return <AbsoluteFill style={{opacity: a + beat, background: `radial-gradient(620px 820px at ${x}px ${y}px,rgba(255,74,38,.95),rgba(176,24,28,.55) 42%,rgba(60,8,16,.25) 68%,transparent 100%)`}} />;
};
const Dof: React.FC<{t: number}> = ({t}) => {
  const v = curve(t, [3.9, 5, 6.8, 7.8, 8.9, 11.5, 12.5, 13.3, 14.3, 15.4, 17, 18.2, 19.7, 20.6], [0, 1, 1, 0.2, 0.7, 0.7, 0, 0, 0.8, 0, 0, 0.8, 0.8, 0]);
  if (v < 0.03) return null;
  const blur = `blur(${(9 * v).toFixed(2)}px)`;
  const band = (height: number, mask: string): React.CSSProperties => ({position: 'absolute', left: 0, width: 1080, height, backdropFilter: blur, WebkitBackdropFilter: blur, maskImage: mask, WebkitMaskImage: mask});
  return (
    <>
      <div style={{...band(480, 'linear-gradient(180deg,#000 35%,transparent)'), top: 0}} />
      <div style={{...band(760, 'linear-gradient(0deg,#000 45%,transparent)'), bottom: 0}} />
    </>
  );
};
const Caption: React.FC<{t: number; from: number; to: number; lines: string[]}> = ({t, from, to, lines}) => {
  if (t < from || t > to + 0.45) return null;
  const out = interpolate(t, [to, to + 0.45], [0, 1], {...clamp, easing: Easing.in(Easing.cubic)});
  let k = 0;
  return (
    <div style={{position: 'absolute', left: 80, top: 1338, opacity: 1 - out, transform: `translateY(${-34 * out}px)`, fontSize: 98, lineHeight: 1.04, fontWeight: 700, letterSpacing: -3.4, color: '#fff'}}>
      {lines.map(tl).map((l: string) => (
        <div key={l} style={{whiteSpace: 'nowrap'}}>
          {l.split(' ').map((w: string) => {
     const p = ease(t, from + k * 0.12, from + k * 0.12 + 0.85);
     k++;
     return <span key={w} style={{display: 'inline-block', marginRight: 24, opacity: p, transform: `translateY(${(1 - p) * 46}px)`}}>{w}</span>;
          })}
        </div>
      ))}
    </div>
  );
};
const EndCard: React.FC<{t: number}> = ({t}) => {
  if (t < 20.9) return null;
  const up = (at: number): React.CSSProperties => {
    const p = ease(t, at, at + 0.9);
    return {opacity: p, transform: `translateY(${(1 - p) * 44}px)`};
  };
  return (
    <div style={{position: 'absolute', left: 0, right: 0, top: 1130, textAlign: 'center', color: '#fff'}}>
      <div style={{fontSize: 176, lineHeight: 1.05, fontWeight: 800, letterSpacing: -8, ...up(21)}}>Lapid</div>
      <div style={{fontSize: 42, fontWeight: 500, color: '#d8cfd2', marginTop: 8, ...up(21.35)}}>{tl('Discute, appelle, partage.')}</div>
      <div style={{display: 'inline-block', marginTop: 34, padding: '20px 46px', borderRadius: 60, background: BRAND, fontSize: 46, fontWeight: 700, letterSpacing: -0.5, ...up(21.7)}}>lapid.gt.tc</div>
    </div>
  );
};

export const LapidVertical: React.FC<{lang?: 'fr' | 'en'}> = ({lang = 'fr'}) => {
  en = lang === 'en';
  const t = useCurrentFrame() / 60;
  const shade = interpolate(t, [0, 0.6, 19.7, 20.5], [0, 1, 1, 0], clamp);
  return (
    <AbsoluteFill style={{background: '#050405', fontFamily, overflow: 'hidden'}}>
      <Glow t={t} />
      <Phone t={t} />
      <Dof t={t} />
      <AbsoluteFill style={{opacity: shade, background: 'linear-gradient(180deg,transparent 56%,rgba(5,4,5,.72) 68%,rgba(5,4,5,.94) 78%,#050405 88%)'}} />
      <AbsoluteFill style={{background: 'radial-gradient(900px 1300px at 50% 45%,transparent 55%,rgba(0,0,0,.55))'}} />
      <Caption t={t} from={0.9} to={3.7} lines={['Ta bande', 'dans ta poche.']} />
      <Caption t={t} from={4.7} to={7.5} lines={['Tout glisse', 'sous le pouce.']} />
      <Caption t={t} from={8.5} to={11.6} lines={['Tes messages', 'privés, chiffrés.']} />
      <Caption t={t} from={12.5} to={14.9} lines={['Ça sonne ?', 'Décroche.']} />
      <Caption t={t} from={16.7} to={19.6} lines={["Partage d'écran", 'en direct.']} />
      <EndCard t={t} />
      <Audio src={staticFile('vertical.wav')} volume={0.9} />
      <Sequence from={T_RING * 60 + 4} durationInFrames={Math.round((T_ACCEPT - T_RING) * 60) - 6}><Audio src={staticFile('sfx/lapid-ring.mp3')} volume={0.45} /></Sequence>
    </AbsoluteFill>
  );
};
