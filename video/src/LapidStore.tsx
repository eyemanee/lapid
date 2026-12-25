import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {fontFamily, Logo, Screen, setEnglish} from './LapidVertical';

// Images de la fiche Google Play, rendues par scripts/store.mjs dans play-store/images.
// Les écrans sont ceux de LapidVertical, qui reprend les tailles et couleurs de l'app.
export type StoreLang = 'fr' | 'en';

// Instant de la pub où l'écran est complet et sans doigt affiché, puis légende.
const SHOTS: [number, Record<StoreLang, [string, string]>][] = [
  [4.5, {fr: ['Ta bande', 'dans ta poche.'], en: ['Your crew', 'in your pocket.']}],
  [11.95, {fr: ['Messages privés,', 'chiffrés.'], en: ['Private messages,', 'encrypted.']}],
  [18.6, {fr: ['Partage ton écran', 'en direct.'], en: ['Share your screen', 'live.']}],
  [13.2, {fr: ['Ça sonne ?', 'Décroche.'], en: ['Ringing?', 'Pick up.']}],
  [5.23, {fr: ['Retrouve', 'tous tes potes.'], en: ['Find all', 'your friends.']}],
];

const Device: React.FC<{t: number; s: number; style?: React.CSSProperties}> = ({t, s, style}) => (
  <div style={{position: 'absolute', width: 824 * s, height: 1732 * s, ...style}}>
    <div style={{position: 'absolute', left: 0, top: 0, width: 824, height: 1732, borderRadius: 122, boxSizing: 'border-box', background: '#050506', border: '4px solid #45464c', transform: `scale(${s})`, transformOrigin: '0 0'}}>
      <div style={{position: 'absolute', left: 18, top: 18, width: 780, height: 1688, borderRadius: 100, overflow: 'hidden'}}>
        <Screen t={t} />
      </div>
    </div>
  </div>
);

export const StoreShot: React.FC<{lang: StoreLang}> = ({lang}) => {
  setEnglish(lang === 'en');
  const [t, text] = SHOTS[Math.min(useCurrentFrame(), SHOTS.length - 1)];
  return (
    <AbsoluteFill style={{background: 'linear-gradient(170deg,#ff5533,#ff9a4d)', fontFamily, overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: 0, right: 0, top: 84, textAlign: 'center', fontSize: 96, lineHeight: 1.04, fontWeight: 700, letterSpacing: -3.2, color: '#1d0905'}}>
        {text[lang].map((l) => <div key={l} style={{whiteSpace: 'nowrap'}}>{l}</div>)}
      </div>
      <Device t={t} s={0.855} style={{left: (1080 - 824 * 0.855) / 2, top: 352}} />
    </AbsoluteFill>
  );
};

export const StoreFeature: React.FC<{lang: StoreLang}> = ({lang}) => {
  setEnglish(lang === 'en');
  return (
    <AbsoluteFill style={{background: '#0e0c0b', fontFamily, overflow: 'hidden'}}>
      <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(170deg,#ff4a30,#ff9a4d)', clipPath: 'polygon(66% 0,100% 0,100% 100%,56% 100%)'}} />
      <div style={{position: 'absolute', left: 72, top: 152, display: 'flex', alignItems: 'center', gap: 22}}>
        <Logo s={104} />
        <div style={{fontSize: 124, lineHeight: 1, fontWeight: 800, letterSpacing: -5.5, color: '#fff'}}>Lapid</div>
      </div>
      <div style={{position: 'absolute', left: 76, top: 286, fontSize: 37, fontWeight: 500, letterSpacing: -0.6, color: '#d8cfd2', whiteSpace: 'nowrap'}}>{lang === 'en' ? 'Chat, call, share.' : 'Discute, appelle, partage.'}</div>
      <Device t={11.95} s={0.4} style={{left: 652, top: -150, transform: 'rotate(9deg)'}} />
    </AbsoluteFill>
  );
};

// Carré plein : Google Play arrondit les coins lui-même.
export const StoreIcon: React.FC = () => (
  <AbsoluteFill style={{background: '#0e0c0b', alignItems: 'center', justifyContent: 'center'}}>
    <Logo s={316} />
  </AbsoluteFill>
);
