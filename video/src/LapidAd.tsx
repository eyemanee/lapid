import React from 'react';
import {AbsoluteFill, Audio, Easing, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont} from '@remotion/google-fonts/BricolageGrotesque';

const {fontFamily} = loadFont('normal', {weights: ['400', '600', '800'], subsets: ['latin']});

// ---------- Palette Lapid ----------
const BG = '#0b0908';
const PANEL = '#171412';
const PANEL2 = '#211c19';
const LINE = '#2c2623';
const TEXT = '#f6f1eb';
const MUTED = '#9d938b';
const RED = '#ff2e2e';
const ORANGE = '#ff8c4a';
const GOLD = '#ffc15a';
const GREEN = '#3cdc78';
const BLUE = '#5b8cff';
const GRAD = `linear-gradient(120deg, ${RED}, ${ORANGE} 55%, ${GOLD})`;
const MONO = "'DejaVu Sans Mono', 'Liberation Mono', monospace";
const clamp = {extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const};

// ---------- Textes FR / EN ----------
export type Lang = 'fr' | 'en';

const FR = {
  hook: ['Tes potes.', 'Ta voix.', 'Tes règles.', 'Une seule app.'],
  others: 'Les autres apps ?',
  bad: ['Abonnements.', 'Pubs partout.', 'Messages en clair.'],
  tagline: 'Le QG de ta bande.',
  chatLabel: 'Discute',
  chatWord: 'Écris.',
  chatSub: 'Salons, réactions, Markdown,\nGIF et embeds.',
  channel: 'soirée-gaming',
  online: '3 en ligne',
  composer: 'Envoyer un message dans #soirée-gaming',
  chat: ['On lance une partie ce soir ?', 'Grave. Vocal dans 5 min.', "J'arrive !", 'Je ramène les snacks.', "GG d'avance."],
  typing: "Nexi est en train d'écrire…",
  secret: 'On se retrouve à 21h ?',
  cryptoWord: 'Chiffré.',
  cryptoWord2: 'Pour de vrai.',
  cryptoSub: 'Même nous, on ne peut pas lire tes messages.',
  callLabel: 'Vocal & vidéo',
  callWord: 'Appelle.',
  callSub: "Vocal, vidéo et partage d'écran.\nEn un clic.",
  incoming: 'Appel entrant',
  live: 'EN DIRECT',
  sharing: 'Écran de Aymane',
  styleLabel: 'Profil',
  styleWord: 'Ton style.',
  styleSub: 'Thèmes, bannières, rôles\net 33 permissions.',
  themeLabel: 'Thème',
  themes: ['Braise', 'Minuit', 'Forêt', 'Sakura'],
  roles: ['Empereur', 'Roi', 'Noble', 'Paysans'],
  about: 'À propos de moi',
  bio: 'Full-stack dev · couche-tard',
  price: '0 €',
  priceLines: ["Pas d'abonnement.", 'Pas de pub.', 'Tout se débloque avec les quêtes.'],
  cta: 'Rejoins ta bande',
  url: 'lapid.gt.tc',
  free: 'Gratuit',
  platforms: 'Web · Windows · macOS · Linux · Android',
};
type Copy = typeof FR;

const EN: Copy = {
  hook: ['Your friends.', 'Your voice.', 'Your rules.', 'One app.'],
  others: 'Other apps?',
  bad: ['Subscriptions.', 'Ads everywhere.', 'Plain-text chats.'],
  tagline: 'Home base for your crew.',
  chatLabel: 'Chat',
  chatWord: 'Talk.',
  chatSub: 'Channels, reactions, Markdown,\nGIFs and embeds.',
  channel: 'game-night',
  online: '3 online',
  composer: 'Message #game-night',
  chat: ['Game tonight?', "I'm in. Voice in 5.", 'On my way!', "I'll bring snacks.", 'GG already.'],
  typing: 'Nexi is typing…',
  secret: 'Meet up at 9pm?',
  cryptoWord: 'Encrypted.',
  cryptoWord2: 'For real.',
  cryptoSub: 'Not even we can read your messages.',
  callLabel: 'Voice & video',
  callWord: 'Call.',
  callSub: 'Voice, video and screen share.\nOne click.',
  incoming: 'Incoming call',
  live: 'LIVE',
  sharing: "Aymane's screen",
  styleLabel: 'Profile',
  styleWord: 'Your style.',
  styleSub: 'Themes, banners, roles\nand 33 permissions.',
  themeLabel: 'Theme',
  themes: ['Ember', 'Midnight', 'Forest', 'Sakura'],
  roles: ['Emperor', 'King', 'Noble', 'Peasants'],
  about: 'About me',
  bio: 'Full-stack dev · night owl',
  price: '$0',
  priceLines: ['No subscription.', 'No ads.', 'Everything unlocks with quests.'],
  cta: 'Join your crew',
  url: 'lapid.gt.tc',
  free: 'Free',
  platforms: 'Web · Windows · macOS · Linux · Android',
};

const LangCtx = React.createContext<Lang>('fr');
const useT = (): Copy => (React.useContext(LangCtx) === 'en' ? EN : FR);

// ---------- Utilitaires ----------
const sp = (f: number, fps: number, delay = 0, cfg: {damping?: number; mass?: number; stiffness?: number} = {}) =>
  spring({frame: Math.max(0, f - delay), fps, config: {damping: 14, mass: 0.7, stiffness: 160, ...cfg}});

const gradText: React.CSSProperties = {color: 'transparent', backgroundImage: GRAD, WebkitBackgroundClip: 'text', backgroundClip: 'text'};

const Center: React.FC<{children: React.ReactNode; style?: React.CSSProperties}> = ({children, style}) => (
  <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', ...style}}>{children}</AbsoluteFill>
);

const rnd = (i: number, k: number) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

// ---------- Icônes ----------
const MIC = 'M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V21h2v-3.1A7 7 0 0 0 19 11h-2z';
const CAM = 'M3 7a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v2.5l5-3v11l-5-3V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z';
const SCREEN = 'M3 4h18a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm5 15h8v2H8z';
const PHONE = 'M12 9c-3.2 0-6.2.8-8.7 2.3-.6.4-.9 1.1-.7 1.8l.7 2.3c.2.7 1 1.1 1.7.9l2.6-.8c.6-.2 1-.8.9-1.4l-.2-1.6c1.1-.3 2.4-.5 3.7-.5s2.6.2 3.7.5l-.2 1.6c-.1.6.3 1.2.9 1.4l2.6.8c.7.2 1.5-.2 1.7-.9l.7-2.3c.2-.7-.1-1.4-.7-1.8C18.2 9.8 15.2 9 12 9z';
const CHECK = 'M9 16.2L4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z';
const CURSOR = 'M4 2l16 9-7 2-3 7z';

const Icon: React.FC<{d: string; size: number; color: string; rotate?: number}> = ({d, size, color, rotate = 0}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={{transform: `rotate(${rotate}deg)`}}>
    <path d={d} fill={color} />
  </svg>
);

const Logo: React.FC<{size: number}> = ({size}) => (
  <svg width={size} height={size} viewBox="0 0 200 200">
    <defs>
      <linearGradient id="adlg1" x1="0" y1="1" x2="1" y2="0">
        <stop offset="0" stopColor={RED} />
        <stop offset="1" stopColor={ORANGE} />
      </linearGradient>
      <linearGradient id="adlg2" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor={ORANGE} />
        <stop offset="1" stopColor={RED} />
      </linearGradient>
    </defs>
    <path d="M100 14 C158 54 158 146 100 186 C42 146 42 54 100 14Z" fill="url(#adlg1)" transform="rotate(-38 100 100)" />
    <path d="M100 14 C158 54 158 146 100 186 C42 146 42 54 100 14Z" fill="url(#adlg2)" opacity="0.95" transform="rotate(52 100 100)" />
  </svg>
);

const Heart: React.FC<{size: number}> = ({size}) => (
  <svg width={size} height={size} viewBox="0 0 24 24">
    <path d="M12 21s-7.5-4.6-10-9.3C.4 8.4 2.3 4.5 6 4.5c2.2 0 3.6 1.3 4.4 2.5h3.2c.8-1.2 2.2-2.5 4.4-2.5 3.7 0 5.6 3.9 4 7.2C19.5 16.4 12 21 12 21z" fill={RED} />
  </svg>
);

const Lock: React.FC<{size: number; shackle: number; color: string}> = ({size, shackle, color}) => (
  <svg width={size} height={size * 1.4} viewBox="0 -25 100 140">
    <path d="M28 52 V34 a22 22 0 0 1 44 0 V52" fill="none" stroke={color} strokeWidth={10} strokeLinecap="round" transform={`translate(0 ${shackle})`} />
    <rect x="14" y="50" width="72" height="60" rx="14" fill={color} />
    <circle cx="50" cy="76" r="8" fill={BG} />
    <rect x="46" y="78" width="8" height="16" rx="4" fill={BG} />
  </svg>
);

const PEOPLE = {
  Aymane: {c1: RED, c2: ORANGE, color: ORANGE},
  Nexi: {c1: '#3a7bff', c2: '#7ab8ff', color: '#7ab8ff'},
  Ssem: {c1: '#8a4dff', c2: '#c48bff', color: '#c48bff'},
};
type Who = keyof typeof PEOPLE;

const Avatar: React.FC<{who: Who; size?: number}> = ({who, size = 64}) => {
  const p = PEOPLE[who];
  return (
    <div style={{width: size, height: size, borderRadius: size / 2, background: `linear-gradient(135deg, ${p.c1}, ${p.c2})`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: size * 0.42, color: '#fff', flexShrink: 0}}>
      {who[0]}
    </div>
  );
};

const Dots: React.FC<{size?: number}> = ({size = 12}) => {
  const f = useCurrentFrame();
  return (
    <div style={{display: 'flex', gap: size * 0.6}}>
      {[0, 1, 2].map((i) => (
        <div key={i} style={{width: size, height: size, borderRadius: size / 2, background: ORANGE, transform: `translateY(${Math.sin((f - i * 5) / 4) * -size * 0.45}px)`, opacity: 0.6 + 0.4 * Math.sin((f - i * 5) / 4)}} />
      ))}
    </div>
  );
};

// ---------- Habillage global ----------
const Background: React.FC = () => {
  const f = useCurrentFrame();
  const drums = (f >= 240 && f < 540) || (f >= 660 && f < 1080);
  const pulse = drums ? Math.exp(-((f % 15) / 15) * 4) : 0;
  const x = 50 + Math.sin(f / 55) * 14;
  const y = 42 + Math.cos(f / 70) * 10;
  const a = 0.12 + pulse * 0.1;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{background: `radial-gradient(1000px 700px at ${x}% ${y}%, rgba(255,80,45,${a}), transparent 70%), radial-gradient(800px 600px at ${100 - x}% ${100 - y}%, rgba(150,80,255,0.09), transparent 70%)`}} />
      <AbsoluteFill
        style={{
          backgroundImage: 'linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)',
          backgroundSize: '80px 80px',
          backgroundPosition: `0 ${(f * 0.6) % 80}px`,
          maskImage: 'radial-gradient(ellipse at center, black 25%, transparent 72%)',
          WebkitMaskImage: 'radial-gradient(ellipse at center, black 25%, transparent 72%)',
        }}
      />
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at center, transparent 50%, rgba(0,0,0,0.65))'}} />
    </AbsoluteFill>
  );
};

const Grain: React.FC = () => {
  const f = useCurrentFrame();
  const seed = Math.floor(f / 2);
  return (
    <AbsoluteFill style={{opacity: 0.07, mixBlendMode: 'overlay', pointerEvents: 'none'}}>
      <svg width="1920" height="1080">
        <filter id={`adgrain${seed}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={seed} stitchTiles="stitch" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#adgrain${seed})`} />
      </svg>
    </AbsoluteFill>
  );
};

const Flash: React.FC<{at: number; strength?: number}> = ({at, strength = 0.8}) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [at - 1, at, at + 8], [0, strength, 0], clamp);
  return <AbsoluteFill style={{background: '#fff', opacity: o, pointerEvents: 'none'}} />;
};

// Coupe franche + léger « punch » de caméra à chaque nouvelle scène.
const Punch: React.FC<{dur: number; children: React.ReactNode}> = ({dur, children}) => {
  const f = useCurrentFrame();
  const s = interpolate(f, [0, 8], [1.06, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  const o = interpolate(f, [0, 2, dur - 3, dur], [0, 1, 1, 0], clamp);
  return <AbsoluteFill style={{transform: `scale(${s})`, opacity: o}}>{children}</AbsoluteFill>;
};

const Cut: React.FC<{from: number; dur: number; children: React.ReactNode}> = ({from, dur, children}) => (
  <Sequence from={from} durationInFrames={dur}>
    <Punch dur={dur}>{children}</Punch>
  </Sequence>
);

const Watermark: React.FC = () => {
  const f = useCurrentFrame();
  const o = interpolate(f, [330, 350, 1060, 1080], [0, 0.55, 0.55, 0], clamp);
  return (
    <div style={{position: 'absolute', right: 56, bottom: 44, display: 'flex', alignItems: 'center', gap: 12, opacity: o}}>
      <Logo size={40} />
      <span style={{fontSize: 30, fontWeight: 800, letterSpacing: -1}}>lapid</span>
    </div>
  );
};

// Bloc de texte des scènes de fonctionnalités (à gauche).
const Feature: React.FC<{num: string; label: string; word: string; sub: string}> = ({num, label, word, sub}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const a = sp(f, fps, 0);
  const b = sp(f, fps, 4, {damping: 16, stiffness: 180});
  const c = sp(f, fps, 14);
  const size = word.length <= 8 ? 190 : 150;
  return (
    <div style={{position: 'absolute', left: 140, top: 0, bottom: 0, width: 820, display: 'flex', flexDirection: 'column', justifyContent: 'center'}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 16, opacity: a, transform: `translateY(${(1 - a) * 20}px)`}}>
        <div style={{fontSize: 26, fontWeight: 800, color: BG, background: GRAD, padding: '6px 16px', borderRadius: 999}}>{num}</div>
        <div style={{fontSize: 30, fontWeight: 600, color: MUTED}}>{label}</div>
      </div>
      <div style={{overflow: 'hidden', marginTop: 10, paddingBottom: 8}}>
        <div style={{fontSize: size, fontWeight: 800, letterSpacing: -size * 0.04, lineHeight: 1.18, whiteSpace: 'nowrap', transform: `translateY(${(1 - b) * 105}%)`, ...gradText}}>{word}</div>
      </div>
      <div style={{fontSize: 40, color: MUTED, marginTop: 14, lineHeight: 1.3, whiteSpace: 'pre-line', opacity: c, transform: `translateY(${(1 - c) * 24}px)`}}>{sub}</div>
    </div>
  );
};

// ---------- 1. Accroche (0-4 s) : quatre mots qui claquent sur le temps ----------
const SceneHook: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = useT();
  const idx = Math.min(3, Math.floor(f / 30));
  const local = f - idx * 30;
  const s = sp(f, fps, idx * 30, {damping: 13, mass: 0.6, stiffness: 210});
  const scale = interpolate(s, [0, 1], [1.9, 1]);
  const blur = interpolate(local, [0, 7], [24, 0], clamp);
  const shake = Math.exp(-local / 4) * 16;
  const word = t.hook[idx];
  const last = idx === 3;
  const size = word.length > 11 ? 200 : 250;
  return (
    <Center>
      <div
        style={{
          fontSize: size,
          fontWeight: 800,
          letterSpacing: -size * 0.035,
          lineHeight: 1.15,
          whiteSpace: 'nowrap',
          transform: `translate(${Math.sin(local * 2.3) * shake}px, ${Math.cos(local * 1.7) * shake}px) scale(${scale})`,
          filter: `blur(${blur}px)`,
          ...(last ? gradText : {color: TEXT}),
        }}
      >
        {word}
      </div>
      <div style={{position: 'absolute', bottom: 120, display: 'flex', gap: 14}}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} style={{width: i === idx ? 56 : 14, height: 8, borderRadius: 4, background: i <= idx ? ORANGE : LINE}} />
        ))}
      </div>
    </Center>
  );
};

// ---------- 2. Les autres apps (4-8 s) : trois défauts barrés ----------
const SceneProblem: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = useT();
  const h = sp(f, fps, 0);
  const hits = [15, 45, 75];
  const shake = hits.reduce((acc, at) => acc + (f >= at ? Math.exp(-(f - at) / 4) * 10 : 0), 0);
  const zoomOut = interpolate(f, [96, 120], [1, 0.82], {...clamp, easing: Easing.in(Easing.cubic)});
  const fade = interpolate(f, [104, 118], [1, 0], clamp);
  return (
    <AbsoluteFill style={{transform: `translate(${Math.sin(f * 2.1) * shake}px, ${Math.cos(f * 1.9) * shake}px) scale(${zoomOut})`, opacity: fade}}>
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at center, transparent 35%, rgba(255,30,30,0.2))', opacity: interpolate(f, [15, 80], [0, 1], clamp)}} />
      <div style={{position: 'absolute', top: 150, width: '100%', textAlign: 'center', fontSize: 66, fontWeight: 600, color: MUTED, opacity: h, transform: `translateY(${(1 - h) * 24}px)`}}>{t.others}</div>
      <div style={{position: 'absolute', top: 290, width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 28}}>
        {t.bad.map((w, i) => {
          const at = hits[i];
          const s = sp(f, fps, at, {damping: 12, stiffness: 230});
          const strike = interpolate(f, [at + 10, at + 17], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
          const dim = interpolate(f, [at + 12, at + 22], [1, 0.4], clamp);
          return (
            <div key={i} style={{position: 'relative', opacity: f >= at ? 1 : 0, transform: `scale(${interpolate(s, [0, 1], [1.7, 1])}) rotate(${(i % 2 ? 1 : -1) * interpolate(s, [0, 1], [7, 0])}deg)`}}>
              <div style={{fontSize: 128, fontWeight: 800, letterSpacing: -5, lineHeight: 1.12, whiteSpace: 'nowrap', color: TEXT, opacity: dim}}>{w}</div>
              <div
                style={{
                  position: 'absolute',
                  left: -28,
                  right: -28,
                  top: '50%',
                  height: 16,
                  borderRadius: 8,
                  background: RED,
                  boxShadow: `0 0 34px ${RED}`,
                  transform: `translateY(-50%) rotate(${i % 2 ? 2 : -3}deg) scaleX(${strike})`,
                  transformOrigin: 'left center',
                }}
              />
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// ---------- 3. Révélation (8-12 s) : le drop ----------
const SceneReveal: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = useT();
  const logoS = sp(f, fps, 0, {damping: 11, mass: 0.8, stiffness: 140});
  const ring = interpolate(f, [0, 36], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  const ring2 = interpolate(f, [6, 50], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  const word = interpolate(f, [12, 32], [0, 100], {...clamp, easing: Easing.out(Easing.cubic)});
  const tag = sp(f, fps, 38);
  const rays = interpolate(f, [0, 20], [0, 1], clamp);
  const breathe = 1 + Math.sin(f / 9) * 0.012;
  const rot = f * 0.7;
  const mask = 'radial-gradient(circle at 50% 45%, black 8%, transparent 62%)';
  return (
    <AbsoluteFill>
      <AbsoluteFill
        style={{
          background: `conic-gradient(from ${rot}deg at 50% 45%, transparent 0deg, rgba(255,120,60,0.2) 18deg, transparent 38deg, transparent 90deg, rgba(255,60,40,0.16) 108deg, transparent 128deg, transparent 180deg, rgba(255,170,80,0.18) 198deg, transparent 218deg, transparent 270deg, rgba(255,80,50,0.16) 288deg, transparent 308deg)`,
          opacity: rays,
          maskImage: mask,
          WebkitMaskImage: mask,
        }}
      />
      {[ring, ring2].map((r, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: 960 - 1300 * r,
            top: 486 - 1300 * r,
            width: 2600 * r,
            height: 2600 * r,
            borderRadius: '50%',
            border: `${interpolate(r, [0, 1], [34, 2])}px solid rgba(255,140,74,${(1 - r) * (i ? 0.5 : 0.9)})`,
          }}
        />
      ))}
      <Center style={{flexDirection: 'column'}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 36, transform: `scale(${breathe})`}}>
          <div style={{transform: `scale(${logoS}) rotate(${interpolate(logoS, [0, 1], [-140, 0])}deg)`, filter: 'drop-shadow(0 0 70px rgba(255,90,50,0.6))'}}>
            <Logo size={250} />
          </div>
          <div style={{clipPath: `inset(-10% ${100 - word}% -10% 0)`, fontSize: 240, fontWeight: 800, letterSpacing: -11, lineHeight: 1.15, paddingRight: 12, ...gradText}}>Lapid</div>
        </div>
        <div style={{marginTop: 18, fontSize: 64, fontWeight: 600, letterSpacing: -1, opacity: tag, transform: `translateY(${(1 - tag) * 30}px)`}}>{t.tagline}</div>
      </Center>
    </AbsoluteFill>
  );
};

// ---------- 4. Chat (12-18 s) ----------
const Msg: React.FC<{who: Who; text: string; reaction?: number}> = ({who, text, reaction}) => {
  const p = PEOPLE[who];
  return (
    <div style={{display: 'flex', gap: 18, alignItems: 'flex-start'}}>
      <Avatar who={who} size={58} />
      <div style={{display: 'flex', flexDirection: 'column', gap: 4}}>
        <span style={{fontSize: 24, fontWeight: 600, color: p.color}}>{who}</span>
        <div style={{fontSize: 29, color: TEXT}}>{text}</div>
        {reaction !== undefined ? (
          <div style={{marginTop: 6, alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: 8, padding: '4px 14px', borderRadius: 999, background: 'rgba(255,90,60,0.14)', border: '1px solid rgba(255,120,80,0.55)', transform: `scale(${reaction})`, transformOrigin: 'left center'}}>
            <Heart size={22} />
            <span style={{fontSize: 20, fontWeight: 600, color: ORANGE}}>3</span>
          </div>
        ) : null}
      </div>
    </div>
  );
};

const SceneChat: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = useT();
  const win = sp(f, fps, 0, {damping: 16});
  const push = interpolate(f, [0, 180], [1, 1.05]);
  const msgs: {who: Who; at: number}[] = [
    {who: 'Aymane', at: 12},
    {who: 'Nexi', at: 34},
    {who: 'Ssem', at: 56},
    {who: 'Aymane', at: 78},
  ];
  const heart = sp(f, fps, 118, {damping: 8, stiffness: 240});
  const last = sp(f, fps, 132);
  const burst = interpolate(f, [118, 136], [0, 1], clamp);
  return (
    <AbsoluteFill style={{transform: `scale(${push})`}}>
      <Feature num="01" label={t.chatLabel} word={t.chatWord} sub={t.chatSub} />
      <div style={{position: 'absolute', left: 1000, top: 160, width: 790, height: 760, perspective: 1600}}>
        <div
          style={{
            width: '100%',
            height: '100%',
            transform: `rotateY(${interpolate(win, [0, 1], [-38, -12])}deg) rotateX(4deg) translateY(${(1 - win) * 90}px)`,
            opacity: win,
            background: PANEL,
            borderRadius: 30,
            border: `1px solid ${LINE}`,
            boxShadow: '0 60px 120px rgba(0,0,0,0.6), 0 0 80px rgba(255,90,50,0.12)',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div style={{height: 84, borderBottom: `1px solid ${LINE}`, display: 'flex', alignItems: 'center', padding: '0 30px', gap: 12, fontSize: 30, fontWeight: 600}}>
            <span style={{color: MUTED, fontSize: 36}}>#</span>
            {t.channel}
            <div style={{marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10, fontSize: 22, color: MUTED, fontWeight: 400}}>
              <div style={{width: 12, height: 12, borderRadius: 6, background: GREEN}} />
              {t.online}
            </div>
          </div>
          <div style={{flex: 1, padding: '26px 30px', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: 22}}>
            {msgs.map((m, i) => {
              const s = sp(f, fps, m.at, {damping: 13});
              return (
                <div key={i} style={{opacity: f >= m.at ? 1 : 0, transform: `translateY(${(1 - s) * 40}px) scale(${0.92 + 0.08 * s})`, transformOrigin: 'left bottom', position: 'relative'}}>
                  <Msg who={m.who} text={t.chat[i]} reaction={i === 1 ? heart : undefined} />
                  {i === 1 && burst > 0 && burst < 1
                    ? [0, 1, 2, 3, 4, 5].map((k) => {
                        const ang = (k / 6) * Math.PI * 2;
                        return (
                          <div key={k} style={{position: 'absolute', left: 100 + Math.cos(ang) * 60 * burst, top: 120 + Math.sin(ang) * 40 * burst, opacity: 1 - burst, transform: `scale(${1 - burst * 0.5})`}}>
                            <Heart size={18} />
                          </div>
                        );
                      })
                    : null}
                </div>
              );
            })}
            <div style={{minHeight: 92, display: 'flex', alignItems: 'flex-end'}}>
              {f >= 132 ? (
                <div style={{opacity: last, transform: `translateY(${(1 - last) * 40}px)`}}>
                  <Msg who="Nexi" text={t.chat[4]} />
                </div>
              ) : f >= 96 ? (
                <div style={{display: 'flex', alignItems: 'center', gap: 18}}>
                  <Avatar who="Nexi" size={58} />
                  <div style={{padding: '16px 20px', background: PANEL2, borderRadius: 20, border: `1px solid ${LINE}`}}>
                    <Dots />
                  </div>
                  <span style={{fontSize: 22, color: MUTED}}>{t.typing}</span>
                </div>
              ) : null}
            </div>
          </div>
          <div style={{margin: '0 30px 26px', height: 64, borderRadius: 16, background: PANEL2, border: `1px solid ${LINE}`, display: 'flex', alignItems: 'center', padding: '0 22px', fontSize: 24, color: MUTED}}>{t.composer}</div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ---------- 5. Chiffrement (18-22 s) ----------
const CIPHER = 'A9f$kQ2#x7Lm@Zp4!sV8&wR1%tY6*bN3';

const SceneCrypto: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = useT();
  const text = t.secret;
  const prog = interpolate(f, [20, 58], [0, 1], clamp);
  const chars = text
    .split('')
    .map((c, i) => {
      if (c === ' ') return ' ';
      const th = i / text.length;
      if (prog >= 1 || prog > th + 0.15) return CIPHER[Math.floor(rnd(i, 7) * CIPHER.length)];
      if (prog > th) return CIPHER[Math.floor(rnd(i, Math.floor(f / 2)) * CIPHER.length)];
      return c;
    })
    .join('');
  const locked = f >= 60;
  const shackle = interpolate(f, [50, 60], [-22, 0], {...clamp, easing: Easing.in(Easing.cubic)});
  const lockIn = sp(f, fps, 0);
  const pulse = locked ? Math.exp(-(f - 60) / 8) : 0;
  const w1 = sp(f, fps, 66, {damping: 12, stiffness: 220});
  const w2 = sp(f, fps, 78, {damping: 12, stiffness: 220});
  const sub = sp(f, fps, 92);
  const bubble = sp(f, fps, 4);
  return (
    <Center style={{flexDirection: 'column'}}>
      <div style={{transform: `scale(${lockIn * (1 + pulse * 0.25)})`, marginBottom: 26, filter: locked ? `drop-shadow(0 0 ${10 + 40 * pulse}px rgba(255,140,74,0.8))` : 'none'}}>
        <Lock size={110} shackle={shackle} color={locked ? ORANGE : MUTED} />
      </div>
      <div
        style={{
          padding: '26px 44px',
          borderRadius: 28,
          background: PANEL,
          border: `2px solid ${prog > 0 ? ORANGE : LINE}`,
          boxShadow: prog > 0 ? `0 0 ${50 * prog}px rgba(255,120,60,0.35)` : 'none',
          fontSize: 54,
          fontFamily: MONO,
          color: prog >= 1 ? ORANGE : TEXT,
          whiteSpace: 'pre',
          minWidth: 900,
          textAlign: 'center',
          opacity: bubble,
          transform: `translateY(${(1 - bubble) * 30}px)`,
        }}
      >
        {chars}
      </div>
      <div style={{display: 'flex', gap: 30, marginTop: 56, fontSize: 124, fontWeight: 800, letterSpacing: -5, lineHeight: 1.15, whiteSpace: 'nowrap'}}>
        <span style={{display: 'inline-block', color: TEXT, opacity: f >= 66 ? 1 : 0, transform: `scale(${interpolate(w1, [0, 1], [1.6, 1])})`}}>{t.cryptoWord}</span>
        <span style={{display: 'inline-block', opacity: f >= 78 ? 1 : 0, transform: `scale(${interpolate(w2, [0, 1], [1.6, 1])})`, ...gradText}}>{t.cryptoWord2}</span>
      </div>
      <div style={{marginTop: 10, fontSize: 40, color: MUTED, opacity: sub, transform: `translateY(${(1 - sub) * 20}px)`}}>{t.cryptoSub}</div>
    </Center>
  );
};

// ---------- 6. Appel (22-28 s) ----------
const RoundBtn: React.FC<{d: string; bg: string; size?: number; rotate?: number; scale?: number}> = ({d, bg, size = 72, rotate = 0, scale = 1}) => (
  <div style={{width: size, height: size, borderRadius: size / 2, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${scale})`}}>
    <Icon d={d} size={size * 0.48} color="#fff" rotate={rotate} />
  </div>
);

const Tile: React.FC<{who: Who; s: number; speaking: boolean}> = ({who, s, speaking}) => {
  const p = PEOPLE[who];
  return (
    <div
      style={{
        width: 390,
        height: 250,
        borderRadius: 24,
        background: `linear-gradient(135deg, ${p.c1}40, ${p.c2}1f), ${PANEL}`,
        border: `3px solid ${speaking ? GREEN : LINE}`,
        boxShadow: speaking ? '0 0 0 6px rgba(60,220,120,0.18), 0 0 44px rgba(60,220,120,0.35)' : '0 20px 50px rgba(0,0,0,0.4)',
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        transform: `scale(${s})`,
        opacity: s > 0.01 ? 1 : 0,
      }}
    >
      <Avatar who={who} size={112} />
      <div style={{position: 'absolute', left: 16, bottom: 14, fontSize: 22, fontWeight: 600, padding: '4px 12px', borderRadius: 10, background: 'rgba(0,0,0,0.5)'}}>{who}</div>
    </div>
  );
};

const ScreenTile: React.FC<{s: number; live: string; label: string}> = ({s, live, label}) => {
  const f = useCurrentFrame();
  const bars = [0.8, 0.55, 0.7, 0.4, 0.65, 0.5];
  return (
    <div style={{width: 390, height: 250, borderRadius: 24, background: '#0f1218', border: `3px solid ${ORANGE}`, boxShadow: '0 0 40px rgba(255,140,74,0.3)', position: 'relative', overflow: 'hidden', transform: `scale(${s})`, opacity: s > 0.01 ? 1 : 0}}>
      <div style={{position: 'absolute', left: 22, top: 54, right: 22, display: 'flex', flexDirection: 'column', gap: 12}}>
        {bars.map((w, i) => (
          <div key={i} style={{height: 12, borderRadius: 6, width: `${w * Math.min(1, Math.max(0, (f - 100 - i * 4) / 12)) * 100}%`, background: i % 3 === 0 ? ORANGE : i % 3 === 1 ? BLUE : '#3b4250'}} />
        ))}
      </div>
      <div style={{position: 'absolute', left: 14, top: 12, display: 'flex', alignItems: 'center', gap: 8, padding: '4px 12px', borderRadius: 8, background: RED, fontSize: 18, fontWeight: 800, letterSpacing: 1}}>
        <div style={{width: 9, height: 9, borderRadius: 5, background: '#fff', opacity: 0.5 + 0.5 * Math.sin(f / 4)}} />
        {live}
      </div>
      <div style={{position: 'absolute', left: 16, bottom: 14, fontSize: 20, fontWeight: 600, padding: '4px 12px', borderRadius: 10, background: 'rgba(0,0,0,0.55)'}}>{label}</div>
    </div>
  );
};

const SceneCall: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = useT();
  // Phase A : appel entrant
  const card = sp(f, fps, 0, {damping: 14});
  const cardOut = interpolate(f, [40, 52], [1, 0], clamp);
  const cardScale = interpolate(f, [40, 52], [1, 1.25], clamp);
  const move = interpolate(f, [12, 34], [0, 1], {...clamp, easing: Easing.inOut(Easing.cubic)});
  const cx = interpolate(move, [0, 1], [1420, 1070]);
  const cy = interpolate(move, [0, 1], [1000, 742]);
  const press = f >= 38 && f < 44 ? 0.86 : 1;
  // Phase B : appel en cours
  const tiles = [50, 62, 74].map((at) => sp(f, fps, at, {damping: 13, stiffness: 200}));
  const screen = sp(f, fps, 100, {damping: 13, stiffness: 200});
  const speaker = f >= 50 ? Math.floor((f - 50) / 30) % 3 : -1;
  const bar = sp(f, fps, 84);
  const order: Who[] = ['Aymane', 'Nexi', 'Ssem'];
  return (
    <AbsoluteFill>
      {f < 52 ? (
        <AbsoluteFill style={{opacity: cardOut, transform: `scale(${cardScale})`}}>
          <div style={{position: 'absolute', left: 680, top: 230, width: 560, height: 620, borderRadius: 40, background: PANEL, border: `1px solid ${LINE}`, boxShadow: '0 60px 140px rgba(0,0,0,0.6)', display: 'flex', flexDirection: 'column', alignItems: 'center', transform: `scale(${card})`}}>
            <div style={{position: 'relative', marginTop: 90, width: 160, height: 160}}>
              {[0, 1, 2].map((k) => {
                const r = ((f + k * 10) % 30) / 30;
                return <div key={k} style={{position: 'absolute', left: 80 - 80 * (1 + r), top: 80 - 80 * (1 + r), width: 160 * (1 + r), height: 160 * (1 + r), borderRadius: '50%', border: `3px solid rgba(255,140,74,${1 - r})`}} />;
              })}
              <Avatar who="Ssem" size={160} />
            </div>
            <div style={{marginTop: 40, fontSize: 56, fontWeight: 800}}>Ssem</div>
            <div style={{marginTop: 6, fontSize: 30, color: MUTED}}>{t.incoming}</div>
            <div style={{marginTop: 'auto', marginBottom: 60, display: 'flex', gap: 120}}>
              <RoundBtn d={PHONE} bg={RED} size={110} rotate={135} />
              <RoundBtn d={PHONE} bg={GREEN} size={110} scale={press} />
            </div>
          </div>
          <div style={{position: 'absolute', left: cx, top: cy, transform: `scale(${press})`}}>
            <svg width={56} height={56} viewBox="0 0 24 24">
              <path d={CURSOR} fill="#fff" stroke="#000" strokeWidth={1.2} strokeLinejoin="round" />
            </svg>
          </div>
        </AbsoluteFill>
      ) : null}
      <Sequence from={45} layout="absolute-fill">
        <Feature num="02" label={t.callLabel} word={t.callWord} sub={t.callSub} />
      </Sequence>
      {f >= 45 ? (
        <div style={{position: 'absolute', left: 1000, top: 200, width: 800}}>
          <div style={{display: 'flex', flexWrap: 'wrap', gap: 20}}>
            {order.map((w, i) => (
              <Tile key={w} who={w} s={tiles[i]} speaking={speaker === i} />
            ))}
            <ScreenTile s={screen} live={t.live} label={t.sharing} />
          </div>
          <div style={{marginTop: 36, display: 'flex', justifyContent: 'center', opacity: bar, transform: `translateY(${(1 - bar) * 30}px)`}}>
            <div style={{display: 'flex', gap: 18, padding: 16, borderRadius: 999, background: PANEL, border: `1px solid ${LINE}`}}>
              <RoundBtn d={MIC} bg={PANEL2} />
              <RoundBtn d={CAM} bg={PANEL2} />
              <RoundBtn d={SCREEN} bg={f >= 100 ? ORANGE : PANEL2} />
              <RoundBtn d={PHONE} bg={RED} rotate={135} />
            </div>
          </div>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

// ---------- 7. Profil (28-32 s) ----------
const THEMES = [
  [RED, GOLD],
  ['#1e3a8a', '#7c3aed'],
  ['#065f46', '#84cc16'],
  ['#db2777', '#f9a8d4'],
];
const ROLE_COLORS = [ORANGE, GOLD, BLUE, GREEN];

const SceneStyle: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = useT();
  const card = sp(f, fps, 0, {damping: 15});
  const ti = Math.min(3, Math.floor(f / 30));
  const chips = [
    {x: -170, y: 50},
    {x: 470, y: 150},
    {x: -140, y: 390},
    {x: 480, y: 470},
  ];
  return (
    <AbsoluteFill>
      <Feature num="03" label={t.styleLabel} word={t.styleWord} sub={t.styleSub} />
      <div style={{position: 'absolute', left: 1110, top: 200, width: 540, height: 600, transform: `scale(${card}) rotate(${interpolate(card, [0, 1], [-6, 0])}deg)`}}>
        <div style={{width: '100%', height: '100%', borderRadius: 32, overflow: 'hidden', background: PANEL, border: `1px solid ${LINE}`, boxShadow: '0 60px 140px rgba(0,0,0,0.6)', position: 'relative'}}>
          {THEMES.map(([c1, c2], i) => {
            const o = i === 0 ? 1 : interpolate(f, [i * 30, i * 30 + 8], [0, 1], clamp);
            return (
              <AbsoluteFill key={i} style={{opacity: o}}>
                <div style={{height: 190, background: `linear-gradient(120deg, ${c1}, ${c2})`}} />
                <AbsoluteFill style={{top: 190, background: `linear-gradient(180deg, ${c1}33, ${PANEL} 70%)`}} />
              </AbsoluteFill>
            );
          })}
          <div style={{position: 'absolute', right: 18, top: 18, padding: '6px 14px', borderRadius: 999, background: 'rgba(0,0,0,0.45)', fontSize: 20, fontWeight: 600}}>
            {t.themeLabel} · {t.themes[ti]}
          </div>
          <div style={{position: 'absolute', left: 30, top: 120, width: 136, height: 136, borderRadius: 68, border: `8px solid ${PANEL}`, overflow: 'hidden'}}>
            <Avatar who="Aymane" size={120} />
          </div>
          <div style={{position: 'absolute', left: 34, top: 280, right: 34}}>
            <div style={{display: 'flex', alignItems: 'baseline', gap: 12}}>
              <span style={{fontSize: 48, fontWeight: 800, letterSpacing: -1.5, color: 'transparent', backgroundImage: `linear-gradient(120deg, ${THEMES[ti][0]}, ${THEMES[ti][1]})`, WebkitBackgroundClip: 'text', backgroundClip: 'text'}}>Aymane</span>
              <span style={{fontSize: 24, color: MUTED}}>#0420</span>
            </div>
            <div style={{display: 'flex', gap: 10, marginTop: 12}}>
              {[ORANGE, GREEN, BLUE].map((c, i) => (
                <div key={i} style={{width: 30, height: 30, borderRadius: 8, background: c, opacity: 0.9}} />
              ))}
            </div>
            <div style={{height: 1, background: LINE, margin: '24px 0 18px'}} />
            <div style={{fontSize: 20, fontWeight: 600, color: MUTED}}>{t.about}</div>
            <div style={{fontSize: 28, marginTop: 8}}>{t.bio}</div>
          </div>
        </div>
        {chips.map((c, i) => {
          const s = sp(f, fps, 10 + i * 8, {damping: 11, stiffness: 220});
          const fy = Math.sin((f + i * 20) / 12) * 8;
          return (
            <div key={i} style={{position: 'absolute', left: c.x, top: c.y + fy, transform: `scale(${s})`, display: 'flex', alignItems: 'center', gap: 10, padding: '10px 20px', borderRadius: 999, background: 'rgba(23,20,18,0.92)', border: `1px solid ${LINE}`, boxShadow: '0 20px 40px rgba(0,0,0,0.5)', fontSize: 26, fontWeight: 600, whiteSpace: 'nowrap'}}>
              <div style={{width: 16, height: 16, borderRadius: 8, background: ROLE_COLORS[i], boxShadow: `0 0 14px ${ROLE_COLORS[i]}`}} />
              {t.roles[i]}
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// ---------- 8. Prix (32-36 s) ----------
const ScenePrice: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = useT();
  const s = sp(f, fps, 0, {damping: 10, mass: 0.9, stiffness: 180});
  const shake = Math.exp(-f / 5) * 20;
  const glow = 0.25 + 0.15 * Math.sin(f / 6);
  return (
    <Center style={{flexDirection: 'column'}}>
      <AbsoluteFill style={{background: `radial-gradient(700px 500px at 50% 38%, rgba(255,120,60,${glow}), transparent 70%)`}} />
      <div style={{fontSize: 360, fontWeight: 800, letterSpacing: -16, lineHeight: 1.05, transform: `translate(${Math.sin(f * 2.4) * shake}px, ${Math.cos(f * 1.8) * shake}px) scale(${interpolate(s, [0, 1], [2.4, 1])})`, ...gradText}}>{t.price}</div>
      <div style={{display: 'flex', flexDirection: 'column', gap: 18, marginTop: 20}}>
        {t.priceLines.map((line, i) => {
          const ls = sp(f, fps, 36 + i * 16, {damping: 14, stiffness: 200});
          return (
            <div key={i} style={{display: 'flex', alignItems: 'center', gap: 20, opacity: ls, transform: `translateX(${(1 - ls) * -60}px)`}}>
              <div style={{width: 52, height: 52, borderRadius: 26, background: 'rgba(60,220,120,0.15)', border: `2px solid ${GREEN}`, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
                <Icon d={CHECK} size={30} color={GREEN} />
              </div>
              <span style={{fontSize: 52, fontWeight: 600, letterSpacing: -1}}>{line}</span>
            </div>
          );
        })}
      </div>
    </Center>
  );
};

// ---------- 9. Fin (36-40 s) ----------
const SceneEnd: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = useT();
  const logo = sp(f, fps, 0, {damping: 12});
  const word = sp(f, fps, 6);
  const tag = sp(f, fps, 16);
  const cta = sp(f, fps, 26, {damping: 11, stiffness: 200});
  const plat = sp(f, fps, 38);
  const shine = interpolate(f, [48, 78], [-40, 140], clamp);
  const beat = f > 60 ? 1 + 0.025 * Math.max(0, Math.cos(((f - 60) / 15) * Math.PI * 2)) : 1;
  return (
    <Center style={{flexDirection: 'column'}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 30}}>
        <div style={{transform: `scale(${logo}) rotate(${interpolate(logo, [0, 1], [-90, 0])}deg)`, filter: 'drop-shadow(0 0 50px rgba(255,90,50,0.5))'}}>
          <Logo size={190} />
        </div>
        <div style={{fontSize: 190, fontWeight: 800, letterSpacing: -9, lineHeight: 1.15, opacity: word, transform: `translateX(${(1 - word) * 40}px)`, paddingRight: 10, ...gradText}}>Lapid</div>
      </div>
      <div style={{marginTop: 8, fontSize: 56, fontWeight: 600, letterSpacing: -1, opacity: tag, transform: `translateY(${(1 - tag) * 24}px)`}}>{t.tagline}</div>
      <div style={{marginTop: 50, position: 'relative', overflow: 'hidden', borderRadius: 999, transform: `scale(${cta * beat})`, boxShadow: '0 20px 60px rgba(255,90,50,0.45)'}}>
        <div style={{padding: '26px 56px', background: GRAD, color: '#1a0d08', fontSize: 46, fontWeight: 800, letterSpacing: -1, display: 'flex', alignItems: 'center', gap: 22, whiteSpace: 'nowrap'}}>
          {t.cta}
          <span style={{opacity: 0.6}}>→</span>
          {t.url}
        </div>
        <div style={{position: 'absolute', top: 0, bottom: 0, left: `${shine}%`, width: '25%', background: 'linear-gradient(100deg, transparent, rgba(255,255,255,0.55), transparent)', transform: 'skewX(-20deg)'}} />
      </div>
      <div style={{marginTop: 34, display: 'flex', alignItems: 'center', gap: 16, opacity: plat}}>
        <span style={{fontSize: 26, fontWeight: 800, color: GREEN, padding: '6px 16px', borderRadius: 999, background: 'rgba(60,220,120,0.12)', border: '1px solid rgba(60,220,120,0.5)'}}>{t.free}</span>
        <span style={{fontSize: 30, color: MUTED}}>{t.platforms}</span>
      </div>
    </Center>
  );
};

// ---------- Bruitages, en images absolues (60 images = 1 mesure de la musique) ----------
type Cue = [number, string, number, number?];
const CUES: Cue[] = [
  [0, 'ad-slam', 0.8],
  [30, 'ad-slam', 0.8],
  [60, 'ad-slam', 0.8],
  [90, 'impact', 0.7],
  [120, 'tick', 0.4],
  [135, 'ad-stamp', 0.7],
  [145, 'ad-strike', 0.6],
  [165, 'ad-stamp', 0.7],
  [175, 'ad-strike', 0.6],
  [195, 'ad-stamp', 0.7],
  [205, 'ad-strike', 0.6],
  [211, 'ad-reverse', 0.6],
  [240, 'ad-drop', 0.9],
  [252, 'whoosh', 0.45],
  [262, 'sparkle', 0.5],
  [360, 'swish', 0.4],
  [372, 'pop', 0.5],
  [394, 'pop', 0.5],
  [416, 'pop', 0.5],
  [438, 'pop', 0.5],
  [456, 'type', 0.35, 36],
  [478, 'ding', 0.45],
  [492, 'pop', 0.5],
  [540, 'swish', 0.4],
  [560, 'glitch', 0.45],
  [600, 'lock', 0.7],
  [606, 'ad-stamp', 0.6],
  [618, 'ad-stamp', 0.6],
  [631, 'ad-reverse', 0.6],
  [660, 'ring', 0.55, 42],
  [700, 'click', 0.7],
  [705, 'impact', 0.45],
  [710, 'join', 0.5],
  [722, 'join', 0.5],
  [734, 'join', 0.5],
  [760, 'swish', 0.45],
  [840, 'swish', 0.4],
  [850, 'pop', 0.45],
  [858, 'pop', 0.45],
  [866, 'pop', 0.45],
  [874, 'pop', 0.45],
  [870, 'swish', 0.35],
  [900, 'swish', 0.35],
  [930, 'swish', 0.35],
  [960, 'ad-slam', 0.8],
  [962, 'ad-coin', 0.6],
  [996, 'tick', 0.5],
  [1012, 'tick', 0.5],
  [1028, 'tick', 0.5],
  [1080, 'ad-drop', 0.8],
  [1098, 'sparkle', 0.5],
];

const SoundFx: React.FC = () => (
  <>
    {CUES.map(([at, name, volume, dur], i) => (
      <Sequence key={i} from={at} durationInFrames={dur ?? 150} layout="none">
        <Audio src={staticFile(`sfx/${name}.wav`)} volume={volume} />
      </Sequence>
    ))}
  </>
);

const FadeOut: React.FC = () => {
  const f = useCurrentFrame();
  return <AbsoluteFill style={{background: '#000', opacity: interpolate(f, [1172, 1200], [0, 1], clamp), pointerEvents: 'none'}} />;
};

// ---------- Montage : 40 s, 9 scènes calées sur la musique (120 BPM) ----------
export const LapidAd: React.FC<{lang?: Lang}> = ({lang = 'fr'}) => (
  <LangCtx.Provider value={lang}>
    <AbsoluteFill style={{background: BG, fontFamily, color: TEXT}}>
      <Background />
      <Audio src={staticFile('ad-music.wav')} volume={(fr) => interpolate(fr, [0, 1160, 1200], [0.7, 0.7, 0], clamp)} />
      <Cut from={0} dur={120}><SceneHook /></Cut>
      <Cut from={120} dur={120}><SceneProblem /></Cut>
      <Cut from={240} dur={120}><SceneReveal /></Cut>
      <Cut from={360} dur={180}><SceneChat /></Cut>
      <Cut from={540} dur={120}><SceneCrypto /></Cut>
      <Cut from={660} dur={180}><SceneCall /></Cut>
      <Cut from={840} dur={120}><SceneStyle /></Cut>
      <Cut from={960} dur={120}><ScenePrice /></Cut>
      <Cut from={1080} dur={120}><SceneEnd /></Cut>
      <Watermark />
      {[0, 30, 60, 90].map((at) => <Flash key={at} at={at} strength={0.3} />)}
      <Flash at={240} strength={0.9} />
      <Flash at={660} strength={0.45} />
      <Flash at={960} strength={0.7} />
      <Flash at={1080} strength={0.6} />
      <Grain />
      <FadeOut />
      <SoundFx />
    </AbsoluteFill>
  </LangCtx.Provider>
);
