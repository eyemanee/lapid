import React from 'react';
import {AbsoluteFill, Audio, Easing, Sequence, interpolate, interpolateColors, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont} from '@remotion/google-fonts/BricolageGrotesque';

const {fontFamily} = loadFont('normal', {weights: ['400', '600', '800'], subsets: ['latin']});

// ---------- Palette Lapid ----------
const BG = '#0f0d0c';
const PANEL = '#1a1715';
const PANEL2 = '#221e1b';
const LINE = '#2a2522';
const TEXT = '#f4efe9';
const MUTED = '#9b918a';
const RED = '#ff2e2e';
const ORANGE = '#ff8c4a';
const GOLD = '#ffc15a';
const GREEN = '#3cdc78';
const GRAD = `linear-gradient(120deg, ${RED}, ${ORANGE} 60%, ${GOLD})`;
const clamp = {extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const};

// ---------- Textes FR / EN ----------
export type Lang = 'fr' | 'en';

const FR = {
  tagline: ['Le', 'QG', 'de', 'ta', 'bande.'],
  channel: 'soirée-gaming',
  composer: 'Envoyer un message dans #soirée-gaming',
  online: '3 en ligne',
  chat: ['On lance une partie ce soir ?', 'Grave, je suis chaud. Vocal dans 5 min.', "J'arrive !", 'Je ramène les snacks.'],
  typing: "Ssem est en train d'écrire…",
  secret: 'On se retrouve à 21h ?',
  e2e: 'Chiffré de bout en bout.',
  e2eSub: 'Même nous, on ne peut pas lire tes messages.',
  incoming: 'Appel entrant',
  calling: "t'appelle…",
  connected: 'Connecté',
  decline: 'Refuser',
  accept: 'Accepter',
  callTitle: "Vocal, vidéo et partage d'écran.",
  sharing: 'Aymane partage son écran',
  live: 'EN DIRECT',
  serversTitle: 'Tes serveurs. Tes règles.',
  serversSub: 'Salons, catégories, rôles et 33 permissions.',
  server: "L'Empire",
  catText: 'Salons textuels',
  catVoice: 'Salons vocaux',
  channels: ['général', 'annonces', 'memes'],
  voice: ['Owner lounge', 'Gaming'],
  rolesHead: 'Rôles — 5',
  roles: ['Empereur', 'Roi', 'Noble', 'Bourge', 'Paysans'],
  permsHead: 'Permissions',
  perms: ['Voir les salons', 'Gérer les salons', 'Gérer les rôles'],
  profileTitle: 'Un profil qui te ressemble.',
  profileSub: 'Bannières, thèmes de profil et couleurs de pseudo.',
  status: 'Ajouter un statut',
  about: 'À propos de moi',
  bio: 'Full-stack dev · couche-tard',
  themes: ['Braise', 'Minuit', 'Forêt', 'Sakura'],
  features: ['Serveurs', 'Rôles', 'Soundboard', 'Quêtes', 'Boutique', 'Thèmes', 'Réactions', 'Markdown', 'Embeds', 'Android'],
  free: 'Tout est gratuit.',
  freeSub: 'Aucun abonnement. Tout se débloque avec les quêtes.',
  cta: 'Rejoins ta bande sur',
  platforms: 'Web · Windows · macOS · Linux · Android',
};
type Copy = typeof FR;

const EN: Copy = {
  tagline: ['Home', 'base', 'for', 'your', 'crew.'],
  channel: 'game-night',
  composer: 'Message #game-night',
  online: '3 online',
  chat: ['Game tonight?', "I'm in. Voice in 5.", 'On my way!', "I'll bring snacks."],
  typing: 'Ssem is typing…',
  secret: 'Meet up at 9pm?',
  e2e: 'End-to-end encrypted.',
  e2eSub: 'Not even we can read your messages.',
  incoming: 'Incoming call',
  calling: 'is calling…',
  connected: 'Connected',
  decline: 'Decline',
  accept: 'Accept',
  callTitle: 'Voice, video and screen share.',
  sharing: 'Aymane is sharing their screen',
  live: 'LIVE',
  serversTitle: 'Your servers. Your rules.',
  serversSub: 'Channels, categories, roles and 33 permissions.',
  server: 'The Empire',
  catText: 'Text channels',
  catVoice: 'Voice channels',
  channels: ['general', 'announcements', 'memes'],
  voice: ['Owner lounge', 'Gaming'],
  rolesHead: 'Roles — 5',
  roles: ['Emperor', 'King', 'Noble', 'Bourgeois', 'Peasants'],
  permsHead: 'Permissions',
  perms: ['View channels', 'Manage channels', 'Manage roles'],
  profileTitle: 'A profile that feels like you.',
  profileSub: 'Banners, profile themes and name colors.',
  status: 'Add a status',
  about: 'About me',
  bio: 'Full-stack dev · night owl',
  themes: ['Ember', 'Midnight', 'Forest', 'Sakura'],
  features: ['Servers', 'Roles', 'Soundboard', 'Quests', 'Shop', 'Themes', 'Reactions', 'Markdown', 'Embeds', 'Android'],
  free: 'Everything is free.',
  freeSub: 'No subscription. Unlock it all with quests.',
  cta: 'Join your crew at',
  platforms: 'Web · Windows · macOS · Linux · Android',
};

const LangCtx = React.createContext<Lang>('fr');
const useT = (): Copy => (React.useContext(LangCtx) === 'en' ? EN : FR);

// ---------- Utilitaires ----------
const useSceneFade = (dur: number) => {
  const f = useCurrentFrame();
  return interpolate(f, [0, 10, dur - 10, dur], [0, 1, 1, 0], clamp);
};

const Sfx: React.FC<{at: number; name: string; volume?: number}> = ({at, name, volume = 0.6}) => (
  <Sequence from={at} layout="none">
    <Audio src={staticFile(`sfx/${name}.wav`)} volume={volume} />
  </Sequence>
);

const Center: React.FC<{children: React.ReactNode; style?: React.CSSProperties}> = ({children, style}) => (
  <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', ...style}}>{children}</AbsoluteFill>
);

const gradText: React.CSSProperties = {color: 'transparent', backgroundImage: GRAD, WebkitBackgroundClip: 'text', backgroundClip: 'text'};

const Icon: React.FC<{d: string; size: number; color: string; style?: React.CSSProperties}> = ({d, size, color, style}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={style}>
    <path d={d} fill={color} />
  </svg>
);
const PHONE = 'M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1L6.6 10.8z';
const SPEAKER = 'M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.8-1-3.3-2.5-4v8c1.5-.7 2.5-2.2 2.5-4z';
const MIC = 'M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V21h2v-3.1A7 7 0 0 0 19 11h-2z';
const SHIELD = 'M12 2l8 3v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5l8-3z';
const CURSOR = 'M4 2l16 9-7 2-3 7z';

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

const Avatar: React.FC<{c1: string; c2: string; letter: string; size?: number}> = ({c1, c2, letter, size = 64}) => (
  <div style={{width: size, height: size, borderRadius: size / 2, background: `linear-gradient(135deg, ${c1}, ${c2})`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: size * 0.42, color: '#fff', flexShrink: 0}}>
    {letter}
  </div>
);

const PEOPLE = {
  Aymane: {c1: RED, c2: ORANGE, color: ORANGE},
  Nexi: {c1: '#3a7bff', c2: '#7ab8ff', color: '#7ab8ff'},
  Ssem: {c1: '#8a4dff', c2: '#c48bff', color: '#c48bff'},
};
type Who = keyof typeof PEOPLE;

const Dots: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <div style={{display: 'flex', gap: 8, padding: '18px 22px', background: PANEL2, borderRadius: 22, border: `1px solid ${LINE}`}}>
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

// ---------- Fond animé, calé sur le tempo (120 BPM = un temps toutes les 15 images) ----------
const Background: React.FC = () => {
  const f = useCurrentFrame();
  const x = 50 + Math.sin(f / 60) * 12;
  const y = 40 + Math.cos(f / 75) * 10;
  const drums = (f >= 120 && f < 480) || (f >= 840 && f < 1620);
  const pulse = drums ? Math.exp(-((f % 15) / 15) * 4) : 0;
  const a = 0.14 + pulse * 0.08;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{background: `radial-gradient(900px 600px at ${x}% ${y}%, rgba(255,90,50,${a}), transparent 70%), radial-gradient(700px 500px at ${100 - x}% ${100 - y}%, rgba(140,80,255,0.10), transparent 70%)`}} />
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.55))'}} />
    </AbsoluteFill>
  );
};

// ---------- 1. Logo (0-4 s) ----------
const SceneLogo: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: f, fps, config: {damping: 12, mass: 0.8}});
  const rot = interpolate(s, [0, 1], [-90, 0]);
  const word = spring({frame: f - 18, fps, config: {damping: 16}});
  const wave = interpolate(f, [0, 36], [0, 1], clamp);
  const op = useSceneFade(120);
  return (
    <AbsoluteFill style={{opacity: op}}>
      <Center>
        <div style={{width: 600, height: 600, borderRadius: 300, border: `4px solid ${ORANGE}`, opacity: (1 - wave) * 0.7, transform: `scale(${0.3 + wave * 1.8})`}} />
      </Center>
      <Center>
        <div style={{display: 'flex', alignItems: 'center', gap: 40}}>
          <div style={{transform: `scale(${s}) rotate(${rot}deg)`}}>
            <Logo size={220} />
          </div>
          <div style={{fontSize: 190, fontWeight: 800, letterSpacing: -8, color: TEXT, opacity: word, transform: `translateX(${interpolate(word, [0, 1], [-40, 0])}px)`}}>lapid</div>
        </div>
      </Center>
      <Sfx at={0} name="impact" volume={0.75} />
      <Sfx at={14} name="whoosh" volume={0.5} />
    </AbsoluteFill>
  );
};

// ---------- 2. Slogan (4-8 s) ----------
const SceneTagline: React.FC = () => {
  const t = useT();
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const op = useSceneFade(120);
  return (
    <Center style={{opacity: op}}>
      <div style={{display: 'flex', gap: 34, fontSize: 150, fontWeight: 800, letterSpacing: -6}}>
        {t.tagline.map((w, i) => {
          const s = spring({frame: f - i * 6, fps, config: {damping: 14}});
          const last = i === t.tagline.length - 1;
          return (
            <span key={i} style={{display: 'inline-block', opacity: s, transform: `translateY(${interpolate(s, [0, 1], [80, 0])}px)`, ...(last ? gradText : {color: TEXT})}}>
              {w}
            </span>
          );
        })}
      </div>
      {t.tagline.map((_, i) => (
        <Sfx key={i} at={i * 6} name="pop" volume={0.35} />
      ))}
    </Center>
  );
};

// ---------- 3. Discussion (8-16 s) ----------
const Msg: React.FC<{start: number; who: Who; text: string; children?: React.ReactNode}> = ({start, who, text, children}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = PEOPLE[who];
  const s = spring({frame: f - start, fps, config: {damping: 15}});
  return (
    <div style={{display: 'flex', gap: 22, opacity: s, transform: `translateY(${interpolate(s, [0, 1], [40, 0])}px)`}}>
      <Avatar c1={p.c1} c2={p.c2} letter={who[0]} />
      <div>
        <div style={{fontSize: 30, fontWeight: 600, color: p.color}}>
          {who} <span style={{fontSize: 22, color: MUTED, fontWeight: 400, marginLeft: 10}}>22:47</span>
        </div>
        <div style={{fontSize: 36, color: TEXT, marginTop: 4}}>{text}</div>
        {children}
      </div>
    </div>
  );
};

const SceneChat: React.FC = () => {
  const t = useT();
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const op = useSceneFade(240);
  const win = spring({frame: f, fps, config: {damping: 18}});
  const react = spring({frame: f - 110, fps, config: {damping: 8, mass: 0.6}});
  const count = f < 138 ? 1 : f < 158 ? 2 : 3;
  const typing = f >= 128 && f < 178;
  return (
    <Center style={{opacity: op}}>
      <div style={{width: 1320, height: 840, background: 'rgba(26,23,21,0.94)', border: `1px solid ${LINE}`, borderRadius: 36, boxShadow: '0 40px 120px rgba(0,0,0,0.6)', transform: `scale(${interpolate(win, [0, 1], [0.9, 1])}) translateY(${interpolate(win, [0, 1], [40, 0])}px)`, overflow: 'hidden', display: 'flex', flexDirection: 'column'}}>
        <div style={{padding: '26px 40px', borderBottom: `1px solid ${LINE}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
          <div style={{fontSize: 32, fontWeight: 600, color: TEXT}}>
            <span style={{color: MUTED}}># </span>
            {t.channel}
          </div>
          <div style={{display: 'flex', alignItems: 'center', gap: 12, fontSize: 24, color: MUTED}}>
            <div style={{width: 12, height: 12, borderRadius: 6, background: GREEN}} />
            {t.online}
          </div>
        </div>
        <div style={{flex: 1, padding: '40px 44px', display: 'flex', flexDirection: 'column', gap: 34}}>
          <Msg start={14} who="Nexi" text={t.chat[0]} />
          <Msg start={50} who="Aymane" text={t.chat[1]}>
            <div style={{display: 'inline-flex', alignItems: 'center', gap: 10, marginTop: 14, padding: '8px 16px', borderRadius: 999, background: 'rgba(255,120,60,0.16)', border: `1px solid ${ORANGE}`, fontSize: 26, color: TEXT, transform: `scale(${react})`, transformOrigin: 'left center'}}>
              <Heart size={28} /> {count}
            </div>
          </Msg>
          <div style={{height: 104, position: 'relative'}}>
            {typing ? (
              <div style={{display: 'flex', alignItems: 'center', gap: 22, opacity: interpolate(f, [128, 134], [0, 1], clamp)}}>
                <Avatar c1={PEOPLE.Ssem.c1} c2={PEOPLE.Ssem.c2} letter="S" />
                <Dots />
                <span style={{fontSize: 26, color: MUTED}}>{t.typing}</span>
              </div>
            ) : null}
            {f >= 178 ? <Msg start={178} who="Ssem" text={t.chat[2]} /> : null}
          </div>
          <Msg start={205} who="Nexi" text={t.chat[3]} />
        </div>
        <div style={{margin: '0 40px 32px', padding: '22px 28px', borderRadius: 20, background: PANEL2, border: `1px solid ${LINE}`, fontSize: 26, color: MUTED}}>{t.composer}</div>
      </div>
      <Sfx at={0} name="whoosh" volume={0.45} />
      <Sfx at={14} name="pop" volume={0.5} />
      <Sfx at={50} name="pop" volume={0.5} />
      <Sfx at={110} name="ding" volume={0.5} />
      <Sfx at={138} name="tick" volume={0.3} />
      <Sfx at={158} name="tick" volume={0.3} />
      <Sfx at={130} name="type" volume={0.45} />
      <Sfx at={156} name="type" volume={0.35} />
      <Sfx at={178} name="pop" volume={0.5} />
      <Sfx at={205} name="pop" volume={0.5} />
    </Center>
  );
};

// ---------- 4. Chiffrement (16-22 s) ----------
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
  const t = useT();
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const op = useSceneFade(180);
  const p = interpolate(f, [30, 80], [0, 1], {...clamp, easing: Easing.inOut(Easing.cubic)});
  const seed = Math.floor(f / 2);
  const lock = spring({frame: f - 80, fps, config: {damping: 10}});
  const title = spring({frame: f - 92, fps, config: {damping: 16}});
  const box = spring({frame: f, fps, config: {damping: 16}});
  return (
    <Center style={{opacity: op, flexDirection: 'column', gap: 70}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 60, transform: `translateY(${interpolate(box, [0, 1], [40, 0])}px)`, opacity: box}}>
        <div style={{padding: '34px 48px', borderRadius: 28, background: PANEL, border: `1px solid ${p > 0.5 ? ORANGE : LINE}`, fontSize: 54, color: TEXT, minWidth: 780, textAlign: 'center', fontFamily: p > 0.02 ? 'monospace' : fontFamily}}>
          <span style={{color: p > 0.5 ? ORANGE : TEXT}}>{scramble(t.secret, p, seed)}</span>
        </div>
        <div style={{transform: `scale(${0.6 + lock * 0.4})`, opacity: lock}}>
          <Lock size={150} open={1 - lock} />
        </div>
      </div>
      <div style={{textAlign: 'center', opacity: title, transform: `translateY(${interpolate(title, [0, 1], [30, 0])}px)`}}>
        <div style={{fontSize: 110, fontWeight: 800, letterSpacing: -4, color: TEXT}}>{t.e2e}</div>
        <div style={{fontSize: 42, color: MUTED, marginTop: 14}}>{t.e2eSub}</div>
      </div>
      <Sfx at={0} name="swish" volume={0.4} />
      <Sfx at={30} name="glitch" volume={0.35} />
      <Sfx at={80} name="lock" volume={0.7} />
      <Sfx at={92} name="impact" volume={0.5} />
    </Center>
  );
};

// ---------- 5. Appel entrant (22-28 s) ----------
const SceneIncoming: React.FC = () => {
  const t = useT();
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const op = useSceneFade(180);
  const enter = spring({frame: f, fps, config: {damping: 16}});
  const accepted = f >= 116;
  const press = interpolate(f, [108, 114, 122], [1, 0.84, 1], clamp);
  const cp = interpolate(f, [60, 104], [0, 1], {...clamp, easing: Easing.inOut(Easing.cubic)});
  const cx = interpolate(cp, [0, 1], [1560, 1150]);
  const cy = interpolate(cp, [0, 1], [1060, 880]);
  const ringColor = accepted ? GREEN : ORANGE;
  const fadeRings = interpolate(f, [116, 140], [1, 0], clamp);
  return (
    <AbsoluteFill style={{opacity: op}}>
      <div style={{position: 'absolute', top: 170, width: '100%', textAlign: 'center', fontSize: 34, fontWeight: 600, letterSpacing: 6, textTransform: 'uppercase', color: accepted ? GREEN : MUTED}}>
        {accepted ? t.connected : t.incoming}
      </div>
      {[0, 1, 2].map((i) => {
        const k = ((f + i * 20) % 60) / 60;
        return (
          <div key={i} style={{position: 'absolute', left: 960 - 120, top: 420 - 120, width: 240, height: 240, borderRadius: 120, border: `4px solid ${ringColor}`, opacity: (1 - k) * 0.6 * fadeRings, transform: `scale(${1 + k * 1.3})`}} />
        );
      })}
      <div style={{position: 'absolute', left: 960 - 120, top: 420 - 120, transform: `scale(${enter})`, borderRadius: 130, boxShadow: `0 0 0 6px ${ringColor}`}}>
        <Avatar c1={PEOPLE.Nexi.c1} c2={PEOPLE.Nexi.c2} letter="N" size={240} />
      </div>
      <div style={{position: 'absolute', top: 580, width: '100%', textAlign: 'center', fontSize: 96, fontWeight: 800, letterSpacing: -3, color: TEXT, opacity: enter}}>Nexi</div>
      <div style={{position: 'absolute', top: 700, width: '100%', textAlign: 'center', fontSize: 40, color: MUTED, opacity: enter}}>{accepted ? '0:01' : t.calling}</div>
      <div style={{position: 'absolute', left: 790 - 70, top: 880 - 70, width: 140, height: 140, borderRadius: 70, background: '#e5383b', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: accepted ? 0.35 : enter}}>
        <Icon d={PHONE} size={64} color="#fff" style={{transform: 'rotate(135deg)'}} />
      </div>
      <div style={{position: 'absolute', left: 1130 - 70, top: 880 - 70, width: 140, height: 140, borderRadius: 70, background: GREEN, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: enter, transform: `scale(${press})`, boxShadow: accepted ? `0 0 60px ${GREEN}` : 'none'}}>
        <Icon d={PHONE} size={64} color="#0c2416" />
      </div>
      <div style={{position: 'absolute', left: 790 - 100, top: 970, width: 200, textAlign: 'center', fontSize: 28, color: MUTED, opacity: enter}}>{t.decline}</div>
      <div style={{position: 'absolute', left: 1130 - 100, top: 970, width: 200, textAlign: 'center', fontSize: 28, color: MUTED, opacity: enter}}>{t.accept}</div>
      <div style={{position: 'absolute', left: cx, top: cy, opacity: interpolate(f, [56, 64, 140, 150], [0, 1, 1, 0], clamp), transform: `scale(${press})`}}>
        <Icon d={CURSOR} size={70} color="#fff" style={{filter: 'drop-shadow(0 6px 12px rgba(0,0,0,0.6))'}} />
      </div>
      <Sfx at={4} name="ring" volume={0.6} />
      <Sfx at={110} name="click" volume={0.6} />
      <Sfx at={118} name="join" volume={0.55} />
    </AbsoluteFill>
  );
};

// ---------- 6. Appel avec partage d'écran (28-36 s) ----------
const Tile: React.FC<{who: Who; speaking: boolean; delay: number}> = ({who, speaking, delay}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = PEOPLE[who];
  const s = spring({frame: f - delay, fps, config: {damping: 14}});
  const pulse = speaking ? 0.5 + 0.5 * Math.sin(f / 5) : 0;
  return (
    <div style={{position: 'relative', width: 470, height: 360, borderRadius: 32, background: PANEL, border: `3px solid ${speaking ? `rgba(60,220,120,${0.5 + pulse * 0.5})` : LINE}`, boxShadow: speaking ? `0 0 ${30 + pulse * 40}px rgba(60,220,120,0.35)` : 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 24, opacity: s, transform: `translateY(${interpolate(s, [0, 1], [60, 0])}px)`}}>
      <Avatar c1={p.c1} c2={p.c2} letter={who[0]} size={140} />
      <div style={{display: 'flex', alignItems: 'center', gap: 10, fontSize: 36, fontWeight: 600, color: TEXT}}>
        <Icon d={MIC} size={30} color={speaking ? GREEN : MUTED} />
        {who}
      </div>
    </div>
  );
};

const GameScreen: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <svg width="100%" height="100%" viewBox="0 0 1240 620" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2b1a4a" />
          <stop offset="1" stopColor={ORANGE} />
        </linearGradient>
      </defs>
      <rect width="1240" height="620" fill="url(#sky)" />
      <circle cx={920 - f * 0.6} cy="250" r="90" fill={GOLD} opacity="0.9" />
      <path d={`M${-f * 1.2} 470 Q ${200 - f * 1.2} 380 ${420 - f * 1.2} 450 T ${860 - f * 1.2} 430 T ${1300 - f * 1.2} 460 T ${1740 - f * 1.2} 440 V620 H${-f * 1.2}Z`} fill="#3a1f2e" />
      <path d={`M${-f * 2.4} 530 Q ${260 - f * 2.4} 460 ${520 - f * 2.4} 520 T ${1040 - f * 2.4} 510 T ${1560 - f * 2.4} 520 T ${2080 - f * 2.4} 505 V620 H${-f * 2.4}Z`} fill="#1a1013" />
      <rect x="40" y="40" width="260" height="22" rx="11" fill="rgba(0,0,0,0.45)" />
      <rect x="44" y="44" width="190" height="14" rx="7" fill={GREEN} />
      <rect x="40" y="74" width="200" height="16" rx="8" fill="rgba(0,0,0,0.45)" />
      <rect x="44" y="77" width="120" height="10" rx="5" fill="#7ab8ff" />
      <circle cx="620" cy={440 + Math.sin(f / 6) * 10} r="26" fill={TEXT} />
    </svg>
  );
};

const SceneCall: React.FC = () => {
  const t = useT();
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const op = useSceneFade(240);
  const secs = 2 + Math.floor(f / 30);
  const speaker = Math.floor(f / 30) % 3;
  const share = spring({frame: f - 120, fps, config: {damping: 18}});
  return (
    <AbsoluteFill style={{opacity: op}}>
      <div style={{position: 'absolute', top: 60, width: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 24, fontSize: 40, color: TEXT, fontWeight: 600}}>
        <Icon d={SPEAKER} size={40} color={GREEN} />
        Owner lounge
        <span style={{color: GREEN, fontVariantNumeric: 'tabular-nums'}}>0:{String(secs).padStart(2, '0')}</span>
      </div>
      <div style={{position: 'absolute', left: 340, top: 150, width: 1240, height: 620, borderRadius: 32, overflow: 'hidden', border: `3px solid ${ORANGE}`, boxShadow: '0 30px 100px rgba(0,0,0,0.6)', opacity: share, transform: `scale(${interpolate(share, [0, 1], [0.85, 1])})`}}>
        <GameScreen />
        <div style={{position: 'absolute', top: 24, right: 24, padding: '8px 18px', borderRadius: 10, background: '#e5383b', color: '#fff', fontSize: 24, fontWeight: 800, letterSpacing: 2}}>{t.live}</div>
        <div style={{position: 'absolute', bottom: 24, left: 24, padding: '10px 20px', borderRadius: 14, background: 'rgba(0,0,0,0.6)', color: TEXT, fontSize: 26, fontWeight: 600}}>{t.sharing}</div>
      </div>
      <Center style={{transform: `translateY(${interpolate(share, [0, 1], [0, 340])}px) scale(${interpolate(share, [0, 1], [1, 0.5])})`}}>
        <div style={{display: 'flex', gap: 40}}>
          <Tile who="Aymane" speaking={speaker === 0} delay={0} />
          <Tile who="Nexi" speaking={speaker === 1} delay={8} />
          <Tile who="Ssem" speaking={speaker === 2} delay={16} />
        </div>
      </Center>
      <div style={{position: 'absolute', bottom: 110, width: '100%', textAlign: 'center', fontSize: 64, fontWeight: 800, letterSpacing: -2, color: TEXT, opacity: 1 - share}}>{t.callTitle}</div>
      <Sfx at={0} name="join" volume={0.4} />
      <Sfx at={8} name="join" volume={0.35} />
      <Sfx at={16} name="join" volume={0.35} />
      <Sfx at={116} name="whoosh" volume={0.5} />
      <Sfx at={126} name="tick" volume={0.35} />
    </AbsoluteFill>
  );
};

// ---------- 7. Serveurs et rôles (36-42 s) ----------
const ROLE_COLORS = ['#f08a24', '#f5c400', '#1e88ff', '#7dd8a0', '#f2f23a'];
const ROLE_COUNTS = [6, 1, 0, 0, 3];

const Toggle: React.FC<{on: number}> = ({on}) => (
  <div style={{width: 72, height: 40, borderRadius: 20, background: interpolateColors(on, [0, 1], ['#3a3431', ORANGE]), position: 'relative', flexShrink: 0}}>
    <div style={{position: 'absolute', top: 5, left: 5 + on * 32, width: 30, height: 30, borderRadius: 15, background: '#fff'}} />
  </div>
);

const SceneServers: React.FC = () => {
  const t = useT();
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const op = useSceneFade(180);
  const win = spring({frame: f, fps, config: {damping: 18}});
  const title = spring({frame: f - 6, fps, config: {damping: 16}});
  return (
    <AbsoluteFill style={{opacity: op}}>
      <div style={{position: 'absolute', top: 60, width: '100%', textAlign: 'center', opacity: title, transform: `translateY(${interpolate(title, [0, 1], [30, 0])}px)`}}>
        <div style={{fontSize: 84, fontWeight: 800, letterSpacing: -3, color: TEXT}}>{t.serversTitle}</div>
        <div style={{fontSize: 34, color: MUTED, marginTop: 6}}>{t.serversSub}</div>
      </div>
      <div style={{position: 'absolute', left: 210, top: 250, width: 1500, height: 760, borderRadius: 32, background: 'rgba(26,23,21,0.95)', border: `1px solid ${LINE}`, overflow: 'hidden', display: 'flex', boxShadow: '0 40px 120px rgba(0,0,0,0.6)', opacity: win, transform: `translateY(${interpolate(win, [0, 1], [60, 0])}px)`}}>
        <div style={{width: 110, background: '#141110', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18, paddingTop: 26}}>
          {[GRAD, 'linear-gradient(135deg,#3a7bff,#8a4dff)', 'linear-gradient(135deg,#0fbf7a,#b8f36b)', 'linear-gradient(135deg,#ff5fa2,#ffc15a)'].map((g, i) => (
            <div key={i} style={{width: 66, height: 66, borderRadius: i === 0 ? 20 : 33, backgroundImage: g, boxShadow: i === 0 ? `0 0 0 3px ${BG}, 0 0 0 6px ${ORANGE}` : 'none'}} />
          ))}
        </div>
        <div style={{width: 340, background: PANEL, padding: '26px 22px', display: 'flex', flexDirection: 'column', gap: 10}}>
          <div style={{fontSize: 32, fontWeight: 800, color: TEXT, marginBottom: 14}}>{t.server}</div>
          <div style={{fontSize: 20, color: MUTED, textTransform: 'uppercase', letterSpacing: 2, margin: '6px 0'}}>{t.catText}</div>
          {t.channels.map((c, i) => (
            <div key={c} style={{padding: '10px 14px', borderRadius: 12, fontSize: 28, color: i === 0 ? TEXT : MUTED, background: i === 0 ? 'rgba(255,140,74,0.16)' : 'transparent'}}>
              <span style={{color: MUTED}}># </span>
              {c}
            </div>
          ))}
          <div style={{fontSize: 20, color: MUTED, textTransform: 'uppercase', letterSpacing: 2, margin: '16px 0 6px'}}>{t.catVoice}</div>
          {t.voice.map((c) => (
            <div key={c} style={{padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 10, fontSize: 28, color: MUTED}}>
              <Icon d={SPEAKER} size={26} color={MUTED} />
              {c}
            </div>
          ))}
        </div>
        <div style={{flex: 1, display: 'flex', padding: 36, gap: 36}}>
          <div style={{flex: 1}}>
            <div style={{fontSize: 30, fontWeight: 600, color: TEXT, marginBottom: 18}}>{t.rolesHead}</div>
            {t.roles.map((r, i) => {
              const s = spring({frame: f - 30 - i * 10, fps, config: {damping: 14}});
              return (
                <div key={r} style={{display: 'flex', alignItems: 'center', gap: 18, padding: '16px 6px', borderBottom: `1px solid ${LINE}`, opacity: s, transform: `translateX(${interpolate(s, [0, 1], [-40, 0])}px)`}}>
                  <Icon d={SHIELD} size={40} color={ROLE_COLORS[i]} />
                  <div style={{flex: 1, fontSize: 32, fontWeight: 600, color: ROLE_COLORS[i]}}>{r}</div>
                  <div style={{fontSize: 28, color: MUTED, fontVariantNumeric: 'tabular-nums'}}>{ROLE_COUNTS[i]}</div>
                </div>
              );
            })}
          </div>
          <div style={{width: 420, background: PANEL2, borderRadius: 24, padding: 28, border: `1px solid ${LINE}`}}>
            <div style={{fontSize: 30, fontWeight: 600, color: TEXT, marginBottom: 20}}>{t.permsHead}</div>
            {t.perms.map((p, j) => {
              const on = spring({frame: f - 110 - j * 15, fps, config: {damping: 14}});
              return (
                <div key={p} style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, padding: '20px 0', borderBottom: j < 2 ? `1px solid ${LINE}` : 'none'}}>
                  <div style={{fontSize: 27, color: TEXT}}>{p}</div>
                  <Toggle on={on} />
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <Sfx at={0} name="whoosh" volume={0.45} />
      {t.roles.map((_, i) => (
        <Sfx key={i} at={30 + i * 10} name="pop" volume={0.3} />
      ))}
      <Sfx at={110} name="click" volume={0.5} />
      <Sfx at={125} name="click" volume={0.5} />
      <Sfx at={140} name="click" volume={0.5} />
    </AbsoluteFill>
  );
};

// ---------- 8. Profil et thèmes (42-48 s) ----------
const BANNERS = ['linear-gradient(135deg,#ff2e2e,#ff8c4a)', 'linear-gradient(135deg,#3a7bff,#8a4dff)', 'linear-gradient(135deg,#0fbf7a,#b8f36b)', 'linear-gradient(135deg,#ff5fa2,#ffc15a)'];
const CARD_BG = ['#1f1513', '#14162a', '#10201a', '#24141c'];
const SWITCH = [50, 85, 120];

const SceneProfile: React.FC = () => {
  const t = useT();
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const op = useSceneFade(180);
  const card = spring({frame: f, fps, config: {damping: 15}});
  const title = spring({frame: f - 10, fps, config: {damping: 16}});
  const idx = f < SWITCH[0] ? 0 : f < SWITCH[1] ? 1 : f < SWITCH[2] ? 2 : 3;
  const bg = interpolateColors(f, [45, 55, 80, 90, 115, 125], [CARD_BG[0], CARD_BG[1], CARD_BG[1], CARD_BG[2], CARD_BG[2], CARD_BG[3]]);
  const bannerOp = (i: number) => {
    if (i === 0) return interpolate(f, [45, 55], [1, 0], clamp);
    const startIn = SWITCH[i - 1] - 5;
    const fadeIn = interpolate(f, [startIn, startIn + 10], [0, 1], clamp);
    if (i === 3) return fadeIn;
    const startOut = SWITCH[i] - 5;
    return fadeIn * interpolate(f, [startOut, startOut + 10], [1, 0], clamp);
  };
  return (
    <AbsoluteFill style={{opacity: op}}>
      <div style={{position: 'absolute', left: 200, top: 170, width: 620, borderRadius: 32, overflow: 'hidden', background: bg, border: `1px solid ${LINE}`, boxShadow: '0 40px 120px rgba(0,0,0,0.6)', opacity: card, transform: `translateY(${interpolate(card, [0, 1], [60, 0])}px) rotate(${interpolate(card, [0, 1], [-4, 0])}deg)`}}>
        <div style={{position: 'relative', height: 220}}>
          {BANNERS.map((b, i) => (
            <div key={i} style={{position: 'absolute', inset: 0, backgroundImage: b, opacity: bannerOp(i)}} />
          ))}
        </div>
        <div style={{position: 'absolute', top: 140, left: 36, borderRadius: 90, border: `10px solid ${bg}`}}>
          <Avatar c1={RED} c2={ORANGE} letter="A" size={160} />
        </div>
        <div style={{position: 'absolute', top: 236, left: 220, padding: '12px 22px', borderRadius: 20, background: PANEL2, border: `1px solid ${LINE}`, fontSize: 24, color: MUTED, fontStyle: 'italic'}}>{t.status}</div>
        <div style={{padding: '110px 40px 40px'}}>
          <div style={{fontSize: 62, fontWeight: 800, letterSpacing: -2, ...gradText}}>Aymane</div>
          <div style={{fontSize: 28, color: MUTED, marginTop: 4}}>
            leaymane<span style={{opacity: 0.6}}>#0427</span>
          </div>
          <div style={{display: 'flex', gap: 10, marginTop: 18}}>
            {[GREEN, '#7ab8ff', '#c48bff'].map((c) => (
              <div key={c} style={{width: 36, height: 36, borderRadius: 10, background: c, opacity: 0.9}} />
            ))}
          </div>
          <div style={{height: 1, background: LINE, margin: '28px 0 20px'}} />
          <div style={{fontSize: 24, fontWeight: 600, color: TEXT}}>{t.about}</div>
          <div style={{fontSize: 28, color: MUTED, marginTop: 8}}>{t.bio}</div>
        </div>
      </div>
      <div style={{position: 'absolute', left: 960, top: 330, width: 820, opacity: title, transform: `translateX(${interpolate(title, [0, 1], [50, 0])}px)`}}>
        <div style={{fontSize: 92, fontWeight: 800, letterSpacing: -3, lineHeight: 1.02, color: TEXT}}>{t.profileTitle}</div>
        <div style={{fontSize: 36, color: MUTED, marginTop: 20}}>{t.profileSub}</div>
        <div style={{display: 'flex', gap: 26, marginTop: 50}}>
          {BANNERS.map((b, i) => (
            <div key={i} style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12}}>
              <div style={{width: 90, height: 90, borderRadius: 45, backgroundImage: b, boxShadow: idx === i ? `0 0 0 5px ${BG}, 0 0 0 9px ${TEXT}` : 'none', transform: `scale(${idx === i ? 1.08 : 1})`}} />
              <div style={{fontSize: 24, color: idx === i ? TEXT : MUTED}}>{t.themes[i]}</div>
            </div>
          ))}
        </div>
      </div>
      <Sfx at={4} name="pop" volume={0.45} />
      {SWITCH.map((s) => (
        <Sfx key={s} at={s - 4} name="swish" volume={0.45} />
      ))}
    </AbsoluteFill>
  );
};

// ---------- 9. Fonctionnalités + gratuit (48-54 s) ----------
const SceneFeatures: React.FC = () => {
  const t = useT();
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const op = useSceneFade(180);
  const free = spring({frame: f - 66, fps, config: {damping: 10}});
  const sub = spring({frame: f - 84, fps, config: {damping: 16}});
  return (
    <Center style={{opacity: op, flexDirection: 'column', gap: 60}}>
      <div style={{display: 'flex', flexWrap: 'wrap', gap: 22, width: 1500, justifyContent: 'center'}}>
        {t.features.map((label, i) => {
          const s = spring({frame: f - i * 5, fps, config: {damping: 13}});
          return (
            <div key={label} style={{padding: '20px 40px', borderRadius: 999, background: PANEL, border: `1px solid ${LINE}`, fontSize: 46, fontWeight: 600, color: TEXT, opacity: s, transform: `scale(${s})`}}>
              {label}
            </div>
          );
        })}
      </div>
      <div style={{textAlign: 'center'}}>
        <div style={{fontSize: 150, fontWeight: 800, letterSpacing: -6, ...gradText, transform: `scale(${free})`}}>{t.free}</div>
        <div style={{fontSize: 40, color: MUTED, marginTop: 6, opacity: sub, transform: `translateY(${interpolate(sub, [0, 1], [20, 0])}px)`}}>{t.freeSub}</div>
      </div>
      {[0, 10, 20, 30, 40].map((at) => (
        <Sfx key={at} at={at} name="pop" volume={0.3} />
      ))}
      <Sfx at={66} name="impact" volume={0.45} />
      <Sfx at={68} name="sparkle" volume={0.55} />
    </Center>
  );
};

// ---------- 10. Fin (54-60 s) ----------
const SceneEnd: React.FC = () => {
  const t = useT();
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: f, fps, config: {damping: 14}});
  const cta = spring({frame: f - 14, fps, config: {damping: 16}});
  const url = spring({frame: f - 22, fps, config: {damping: 12}});
  const plat = spring({frame: f - 34, fps, config: {damping: 16}});
  const op = interpolate(f, [0, 8, 150, 178], [0, 1, 1, 0], clamp);
  return (
    <Center style={{flexDirection: 'column', gap: 34, opacity: op}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 30, transform: `scale(${s})`}}>
        <Logo size={160} />
        <div style={{fontSize: 150, fontWeight: 800, letterSpacing: -6, color: TEXT}}>lapid</div>
      </div>
      <div style={{fontSize: 44, color: MUTED, opacity: cta}}>{t.cta}</div>
      <div style={{padding: '22px 56px', borderRadius: 999, backgroundImage: GRAD, color: '#1a0d08', fontSize: 56, fontWeight: 800, opacity: url, transform: `translateY(${interpolate(url, [0, 1], [30, 0])}px) scale(${interpolate(url, [0, 1], [0.8, 1])})`}}>lapid.gt.tc</div>
      <div style={{fontSize: 30, color: MUTED, letterSpacing: 1, opacity: plat}}>{t.platforms}</div>
      <Sfx at={0} name="impact" volume={0.6} />
      <Sfx at={20} name="whoosh" volume={0.45} />
      <Sfx at={24} name="sparkle" volume={0.5} />
    </Center>
  );
};

// ---------- Montage : 10 scènes calées sur les mesures de la musique (60 images = 1 mesure) ----------
export const LapidIntro: React.FC<{lang?: Lang}> = ({lang = 'fr'}) => (
  <LangCtx.Provider value={lang}>
    <AbsoluteFill style={{background: BG, fontFamily, color: TEXT}}>
      <Background />
      <Audio src={staticFile('music.wav')} volume={0.55} />
      <Sequence from={0} durationInFrames={120}><SceneLogo /></Sequence>
      <Sequence from={120} durationInFrames={120}><SceneTagline /></Sequence>
      <Sequence from={240} durationInFrames={240}><SceneChat /></Sequence>
      <Sequence from={480} durationInFrames={180}><SceneCrypto /></Sequence>
      <Sequence from={660} durationInFrames={180}><SceneIncoming /></Sequence>
      <Sequence from={840} durationInFrames={240}><SceneCall /></Sequence>
      <Sequence from={1080} durationInFrames={180}><SceneServers /></Sequence>
      <Sequence from={1260} durationInFrames={180}><SceneProfile /></Sequence>
      <Sequence from={1440} durationInFrames={180}><SceneFeatures /></Sequence>
      <Sequence from={1620} durationInFrames={180}><SceneEnd /></Sequence>
    </AbsoluteFill>
  </LangCtx.Provider>
);
