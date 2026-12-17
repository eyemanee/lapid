import React from 'react';
import {AbsoluteFill, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig, Easing} from 'remotion';
import {loadFont} from '@remotion/google-fonts/BricolageGrotesque';

const {fontFamily} = loadFont('normal', {weights: ['400', '600', '800'], subsets: ['latin']});

const BG = '#0f0d0c';
const PANEL = '#1a1715';
const LINE = '#2a2522';
const TEXT = '#f4efe9';
const MUTED = '#9b918a';
const RED = '#ff2e2e';
const ORANGE = '#ff8c4a';
const GRAD = `linear-gradient(120deg, ${RED}, ${ORANGE} 60%, #ffc15a)`;

const clamp = {extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const};

const useSceneFade = (dur: number) => {
  const f = useCurrentFrame();
  return interpolate(f, [0, 10, dur - 10, dur], [0, 1, 1, 0], clamp);
};

const Logo: React.FC<{size: number}> = ({size}) => (
  <svg width={size} height={size} viewBox="0 0 200 200">
    <defs>
      <linearGradient id="lg1" x1="0" y1="1" x2="1" y2="0">
        <stop offset="0" stopColor={RED} />
        <stop offset="1" stopColor={ORANGE} />
      </linearGradient>
      <linearGradient id="lg2" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor={ORANGE} />
        <stop offset="1" stopColor={RED} />
      </linearGradient>
    </defs>
    <path d="M100 14 C158 54 158 146 100 186 C42 146 42 54 100 14Z" fill="url(#lg1)" transform="rotate(-38 100 100)" />
    <path d="M100 14 C158 54 158 146 100 186 C42 146 42 54 100 14Z" fill="url(#lg2)" opacity="0.95" transform="rotate(52 100 100)" />
  </svg>
);

const Glow: React.FC = () => {
  const f = useCurrentFrame();
  const x = 50 + Math.sin(f / 60) * 12;
  const y = 40 + Math.cos(f / 75) * 10;
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(900px 600px at ${x}% ${y}%, rgba(255,90,50,0.16), transparent 70%), radial-gradient(700px 500px at ${100 - x}% ${100 - y}%, rgba(140,80,255,0.10), transparent 70%)`,
      }}
    />
  );
};

const SceneLogo: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: f, fps, config: {damping: 12, mass: 0.8}});
  const rot = interpolate(s, [0, 1], [-90, 0]);
  const word = spring({frame: f - 18, fps, config: {damping: 16}});
  const op = useSceneFade(90);
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', opacity: op}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 40}}>
        <div style={{transform: `scale(${s}) rotate(${rot}deg)`}}>
          <Logo size={220} />
        </div>
        <div style={{fontSize: 190, fontWeight: 800, letterSpacing: -8, color: TEXT, opacity: word, transform: `translateX(${interpolate(word, [0, 1], [-40, 0])}px)`}}>
          lapid
        </div>
      </div>
    </AbsoluteFill>
  );
};

const SceneTagline: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const words = ['Le', 'QG', 'de', 'ta', 'bande.'];
  const op = useSceneFade(90);
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', opacity: op}}>
      <div style={{display: 'flex', gap: 34, fontSize: 150, fontWeight: 800, letterSpacing: -6}}>
        {words.map((w, i) => {
          const s = spring({frame: f - i * 5, fps, config: {damping: 14}});
          const last = i === words.length - 1;
          return (
            <span
              key={i}
              style={{
                display: 'inline-block',
                opacity: s,
                transform: `translateY(${interpolate(s, [0, 1], [80, 0])}px)`,
                color: last ? 'transparent' : TEXT,
                backgroundImage: last ? GRAD : undefined,
                WebkitBackgroundClip: last ? 'text' : undefined,
                backgroundClip: last ? 'text' : undefined,
              }}
            >
              {w}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const Avatar: React.FC<{c1: string; c2: string; letter: string; size?: number}> = ({c1, c2, letter, size = 64}) => (
  <div style={{width: size, height: size, borderRadius: size / 2, background: `linear-gradient(135deg, ${c1}, ${c2})`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: size * 0.42, color: '#fff', flexShrink: 0}}>
    {letter}
  </div>
);

const Dots: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <div style={{display: 'flex', gap: 8, padding: '18px 22px', background: PANEL, borderRadius: 22, border: `1px solid ${LINE}`}}>
      {[0, 1, 2].map((i) => (
        <div key={i} style={{width: 14, height: 14, borderRadius: 7, background: ORANGE, transform: `translateY(${Math.sin((f - i * 5) / 4) * -6}px)`, opacity: 0.6 + 0.4 * Math.sin((f - i * 5) / 4)}} />
      ))}
    </div>
  );
};

const Heart: React.FC<{size: number}> = ({size}) => (
  <svg width={size} height={size} viewBox="0 0 24 24">
    <path d="M12 21s-7.5-4.6-10-9.3C.4 8.4 2.3 4.5 6 4.5c2.2 0 3.6 1.3 4.4 2.5h3.2c.8-1.2 2.2-2.5 4.4-2.5 3.7 0 5.6 3.9 4 7.2C19.5 16.4 12 21 12 21z" fill={RED} transform="translate(0 -1)" />
  </svg>
);

const Msg: React.FC<{start: number; name: string; color: string; c1: string; c2: string; text: string; children?: React.ReactNode}> = ({start, name, color, c1, c2, text, children}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: f - start, fps, config: {damping: 15}});
  return (
    <div style={{display: 'flex', gap: 22, opacity: s, transform: `translateY(${interpolate(s, [0, 1], [40, 0])}px)`}}>
      <Avatar c1={c1} c2={c2} letter={name[0]} />
      <div>
        <div style={{fontSize: 30, fontWeight: 600, color}}>
          {name} <span style={{fontSize: 22, color: MUTED, fontWeight: 400, marginLeft: 10}}>22:47</span>
        </div>
        <div style={{fontSize: 36, color: TEXT, marginTop: 4}}>{text}</div>
        {children}
      </div>
    </div>
  );
};

const SceneChat: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const op = useSceneFade(150);
  const win = spring({frame: f, fps, config: {damping: 18}});
  const react = spring({frame: f - 95, fps, config: {damping: 8, mass: 0.6}});
  const typingOp = interpolate(f, [60, 66, 84, 88], [0, 1, 1, 0], clamp);
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', opacity: op}}>
      <div style={{width: 1300, height: 760, background: 'rgba(26,23,21,0.92)', border: `1px solid ${LINE}`, borderRadius: 36, boxShadow: '0 40px 120px rgba(0,0,0,0.6)', transform: `scale(${interpolate(win, [0, 1], [0.92, 1])})`, overflow: 'hidden', display: 'flex', flexDirection: 'column'}}>
        <div style={{padding: '28px 40px', borderBottom: `1px solid ${LINE}`, fontSize: 32, fontWeight: 600, color: TEXT}}>
          <span style={{color: MUTED}}># </span>soirée-gaming
        </div>
        <div style={{flex: 1, padding: 44, display: 'flex', flexDirection: 'column', gap: 38}}>
          <Msg start={8} name="Nexi" color="#7ab8ff" c1="#3a7bff" c2="#7ab8ff" text="On lance une partie ce soir ?" />
          <Msg start={30} name="Aymane" color={ORANGE} c1={RED} c2={ORANGE} text="Grave, je suis chaud. Vocal dans 5 min.">
            <div style={{display: 'inline-flex', alignItems: 'center', gap: 10, marginTop: 14, padding: '8px 16px', borderRadius: 999, background: 'rgba(255,120,60,0.16)', border: `1px solid ${ORANGE}`, fontSize: 26, color: TEXT, transform: `scale(${react})`, transformOrigin: 'left center'}}>
              <Heart size={28} /> 3
            </div>
          </Msg>
          <div style={{display: 'flex', alignItems: 'center', gap: 22, opacity: typingOp}}>
            <Avatar c1="#8a4dff" c2="#c48bff" letter="S" />
            <Dots />
            <span style={{fontSize: 26, color: MUTED}}>Ssem est en train d'écrire…</span>
          </div>
          <div style={{opacity: interpolate(f, [88, 96], [0, 1], clamp)}}>
            <Msg start={88} name="Ssem" color="#c48bff" c1="#8a4dff" c2="#c48bff" text="J'arrive !" />
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const scramble = (text: string, progress: number, seed: number) => {
  const chars = 'a3f9c1e7b0d24k8x6q5m';
  return text
    .split('')
    .map((ch, i) => {
      if (ch === ' ') return ' ';
      if (progress < i / text.length) return ch;
      return chars[(i * 7 + seed) % chars.length];
    })
    .join('');
};

const Lock: React.FC<{size: number; open: number}> = ({size, open}) => (
  <svg width={size} height={size} viewBox="0 0 64 64">
    <path d="M20 30 V20 a12 12 0 0 1 24 0 V30" stroke={ORANGE} strokeWidth="6" fill="none" strokeLinecap="round" transform={`translate(0 ${open * -8})`} />
    <rect x="12" y="28" width="40" height="30" rx="8" fill={ORANGE} />
    <circle cx="32" cy="42" r="4" fill={BG} />
  </svg>
);

const SceneCrypto: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const op = useSceneFade(120);
  const p = interpolate(f, [25, 70], [0, 1], {...clamp, easing: Easing.inOut(Easing.cubic)});
  const seed = Math.floor(f / 2);
  const lock = spring({frame: f - 70, fps, config: {damping: 10}});
  const title = spring({frame: f - 78, fps, config: {damping: 16}});
  const msg = 'On se retrouve à 21h ?';
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', opacity: op, flexDirection: 'column', gap: 60}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 60}}>
        <div style={{padding: '34px 48px', borderRadius: 28, background: PANEL, border: `1px solid ${LINE}`, fontSize: 54, color: TEXT, minWidth: 760, textAlign: 'center', fontFamily: p > 0.02 ? 'monospace' : fontFamily}}>
          <span style={{color: p > 0.5 ? ORANGE : TEXT}}>{scramble(msg, p, seed)}</span>
        </div>
        <div style={{transform: `scale(${0.6 + lock * 0.4})`, opacity: lock}}>
          <Lock size={150} open={1 - lock} />
        </div>
      </div>
      <div style={{textAlign: 'center', opacity: title, transform: `translateY(${interpolate(title, [0, 1], [30, 0])}px)`}}>
        <div style={{fontSize: 104, fontWeight: 800, letterSpacing: -4, color: TEXT}}>Chiffré de bout en bout.</div>
        <div style={{fontSize: 40, color: MUTED, marginTop: 12}}>Même nous, on ne peut pas lire tes messages.</div>
      </div>
    </AbsoluteFill>
  );
};

const Tile: React.FC<{name: string; c1: string; c2: string; speaking: boolean; delay: number}> = ({name, c1, c2, speaking, delay}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: f - delay, fps, config: {damping: 14}});
  const pulse = speaking ? 0.5 + 0.5 * Math.sin(f / 5) : 0;
  return (
    <div style={{width: 470, height: 360, borderRadius: 32, background: PANEL, border: `3px solid ${speaking ? `rgba(60,220,120,${0.5 + pulse * 0.5})` : LINE}`, boxShadow: speaking ? `0 0 ${30 + pulse * 40}px rgba(60,220,120,0.35)` : 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 24, opacity: s, transform: `translateY(${interpolate(s, [0, 1], [60, 0])}px)`}}>
      <Avatar c1={c1} c2={c2} letter={name[0]} size={140} />
      <div style={{fontSize: 36, fontWeight: 600, color: TEXT}}>{name}</div>
    </div>
  );
};

const SceneCall: React.FC = () => {
  const f = useCurrentFrame();
  const op = useSceneFade(120);
  const secs = 7 + Math.floor(f / 30);
  const speaker = Math.floor(f / 30) % 3;
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', opacity: op, flexDirection: 'column', gap: 56}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 24, fontSize: 40, color: TEXT, fontWeight: 600}}>
        <div style={{width: 18, height: 18, borderRadius: 9, background: '#3cdc78'}} />
        Owner lounge
        <span style={{color: '#3cdc78', fontVariantNumeric: 'tabular-nums'}}>0:{String(secs).padStart(2, '0')}</span>
      </div>
      <div style={{display: 'flex', gap: 40}}>
        <Tile name="Aymane" c1={RED} c2={ORANGE} speaking={speaker === 0} delay={0} />
        <Tile name="Nexi" c1="#3a7bff" c2="#7ab8ff" speaking={speaker === 1} delay={6} />
        <Tile name="Ssem" c1="#8a4dff" c2="#c48bff" speaking={speaker === 2} delay={12} />
      </div>
      <div style={{fontSize: 56, fontWeight: 800, letterSpacing: -2, color: TEXT}}>Vocal, vidéo et partage d'écran.</div>
    </AbsoluteFill>
  );
};

const SceneFeatures: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const op = useSceneFade(90);
  const items = ['Serveurs', 'Rôles', 'Soundboard', 'Quêtes', 'Boutique', 'Thèmes'];
  const free = spring({frame: f - 40, fps, config: {damping: 10}});
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', opacity: op, flexDirection: 'column', gap: 70}}>
      <div style={{display: 'flex', flexWrap: 'wrap', gap: 24, width: 1400, justifyContent: 'center'}}>
        {items.map((t, i) => {
          const s = spring({frame: f - i * 4, fps, config: {damping: 13}});
          return (
            <div key={t} style={{padding: '22px 44px', borderRadius: 999, background: PANEL, border: `1px solid ${LINE}`, fontSize: 50, fontWeight: 600, color: TEXT, opacity: s, transform: `scale(${s})`}}>
              {t}
            </div>
          );
        })}
      </div>
      <div style={{fontSize: 140, fontWeight: 800, letterSpacing: -6, color: 'transparent', backgroundImage: GRAD, WebkitBackgroundClip: 'text', backgroundClip: 'text', transform: `scale(${free})`}}>
        Tout est gratuit.
      </div>
    </AbsoluteFill>
  );
};

const SceneEnd: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: f, fps, config: {damping: 14}});
  const url = spring({frame: f - 12, fps, config: {damping: 16}});
  const op = interpolate(f, [0, 8], [0, 1], clamp);
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 40, opacity: op}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 30, transform: `scale(${s})`}}>
        <Logo size={150} />
        <div style={{fontSize: 140, fontWeight: 800, letterSpacing: -6, color: TEXT}}>lapid</div>
      </div>
      <div style={{padding: '20px 48px', borderRadius: 999, backgroundImage: GRAD, color: '#1a0d08', fontSize: 46, fontWeight: 800, opacity: url, transform: `translateY(${interpolate(url, [0, 1], [30, 0])}px)`}}>
        lapid.gt.tc
      </div>
    </AbsoluteFill>
  );
};

export const LapidIntro: React.FC = () => (
  <AbsoluteFill style={{background: BG, fontFamily, color: TEXT}}>
    <Glow />
    <Sequence from={0} durationInFrames={90}><SceneLogo /></Sequence>
    <Sequence from={90} durationInFrames={90}><SceneTagline /></Sequence>
    <Sequence from={180} durationInFrames={150}><SceneChat /></Sequence>
    <Sequence from={330} durationInFrames={120}><SceneCrypto /></Sequence>
    <Sequence from={450} durationInFrames={120}><SceneCall /></Sequence>
    <Sequence from={570} durationInFrames={90}><SceneFeatures /></Sequence>
    <Sequence from={660} durationInFrames={60}><SceneEnd /></Sequence>
  </AbsoluteFill>
);
