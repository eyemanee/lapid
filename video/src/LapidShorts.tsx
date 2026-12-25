import React from 'react';
import {AbsoluteFill, Audio, Easing, Sequence, interpolate, spring, staticFile, useCurrentFrame} from 'remotion';
import {loadFont} from '@remotion/google-fonts/BricolageGrotesque';

// Shorts YouTube : 1080 x 1920, 17 s à 30 i/s. Musique 120 BPM : 15 images = 1 temps.
// 0-60 accroche, 60-420 démonstration, 420-510 carte de fin (calée sur la reprise de la musique).
// Zone utile : x 80-960, y 200-1480 (le reste est couvert par les boutons de YouTube).
const {fontFamily} = loadFont('normal', {weights: ['400', '600', '800'], subsets: ['latin']});
const MONO = "'DejaVu Sans Mono', 'Liberation Mono', monospace";
const C = {bg: '#0B0A0C', panel: '#17141A', high: '#262129', line: 'rgba(255,255,255,.1)', text: '#F3EFF1', mut: '#A39BA6', flame: '#FF7900', ok: '#3BA55D', bad: '#ED4245'};
const BRAND = 'linear-gradient(135deg,#FF3131,#FF6A2B,#FF914D)';
const clamp = {extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const};
const ease = (f: number, a: number, b: number) => interpolate(f, [a, b], [0, 1], {...clamp, easing: Easing.bezier(0.22, 1, 0.36, 1)});
const lin = (f: number, a: number, b: number) => interpolate(f, [a, b], [0, 1], clamp);
const pop = (f: number, at: number, damping = 13) => (f <= at ? 0 : spring({frame: f - at, fps: 30, config: {damping, mass: 0.7, stiffness: 190}}));
const mid: React.CSSProperties = {display: 'flex', alignItems: 'center', justifyContent: 'center'};
const row: React.CSSProperties = {display: 'flex', alignItems: 'center'};
const card: React.CSSProperties = {background: C.panel, border: `2px solid ${C.line}`, borderRadius: 40, boxSizing: 'border-box'};

export type Topic = 'secret' | 'orbes' | 'serveur' | 'cinq';
const HOOK: Record<Topic, {lines: string[]; glow: string; end: string}> = {
  secret: {lines: ['Ce que le serveur', 'voit de tes', 'messages.'], glow: '255,74,38', end: 'Chiffré de bout en bout.'},
  orbes: {lines: ['Une boutique', 'sans carte', 'bancaire.'], glow: '150,90,255', end: 'Tout se gagne en jouant.'},
  serveur: {lines: ['Un serveur pour', 'ta bande en', '3 étapes.'], glow: '60,130,255', end: 'Gratuit, sans pub.'},
  cinq: {lines: ['5 trucs à tester', 'sur Lapid', 'avec tes potes.'], glow: '255,150,40', end: 'Essaie-les ce soir.'},
};

const Logo: React.FC<{s: number}> = ({s}) => (
  <svg width={s} height={s} viewBox="0 0 64 64" style={{display: 'block'}}>
    <defs>
      <linearGradient id="sla" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#ff2d2d" /><stop offset="1" stopColor="#ff9a4d" /></linearGradient>
      <linearGradient id="slb" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stopColor="#ff9a4d" /><stop offset="1" stopColor="#ff2d2d" /></linearGradient>
    </defs>
    <path fill="url(#sla)" d="M5 14 17 9C27 5 38 9 46 18L52 26 60 47 48 52C38 56 27 52 19 43L13 35Z" />
    <path fill="url(#slb)" d="M51 10 56 23C59 32 55 43 44 51 37 56 28 59 20 62L15 62 9 48C6 39 10 28 21 20 28 15 37 12 45 9Z" />
  </svg>
);

const HUE: Record<string, number> = {Nexi: 212, Lina: 330, Yanis: 150, Sofia: 42, Toi: 14};
const Pic: React.FC<{n: string; s: number}> = ({n, s}) => (
  <div style={{...mid, width: s, height: s, borderRadius: s, background: `linear-gradient(145deg,hsl(${HUE[n]} 62% 56%),hsl(${HUE[n] + 14} 58% 36%))`, color: '#fff', fontWeight: 800, fontSize: s * 0.42, flexShrink: 0}}>{n[0]}</div>
);
const Orb: React.FC<{s: number}> = ({s}) => (
  <div style={{width: s, height: s, borderRadius: s, flexShrink: 0, background: 'radial-gradient(circle at 34% 28%,#fff,#d9b8ff 18%,#9a5cff 52%,#4a1fb0)', boxShadow: `0 0 ${s * 0.45}px rgba(154,92,255,.65)`}} />
);
const Tick: React.FC<{s: number; p: number}> = ({s, p}) => (
  <div style={{...mid, width: s, height: s, borderRadius: s, background: C.ok, transform: `scale(${p})`, flexShrink: 0}}>
    <svg width={s * 0.62} height={s * 0.62} viewBox="0 0 24 24"><path d="M9 16.2L4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z" fill="#fff" /></svg>
  </div>
);

// L'accroche reste en haut toute la vidéo : quelqu'un qui arrive en route comprend le sujet.
const Hook: React.FC<{f: number; lines: string[]}> = ({f, lines}) => {
  const up = ease(f, 40, 62);
  const out = lin(f, 408, 420);
  return (
    <div style={{position: 'absolute', left: 80, top: interpolate(up, [0, 1], [640, 220]), opacity: 1 - out, transform: `scale(${interpolate(up, [0, 1], [1, 0.7]) * interpolate(ease(f, 0, 14), [0, 1], [1.08, 1])})`, transformOrigin: '0 0', fontSize: 118, lineHeight: 1.05, fontWeight: 800, letterSpacing: -4.5}}>
      {lines.map((l, i) => <div key={l} style={{whiteSpace: 'nowrap', color: i === lines.length - 1 ? 'transparent' : C.text, backgroundImage: i === lines.length - 1 ? BRAND : undefined, WebkitBackgroundClip: 'text', backgroundClip: 'text', paddingBottom: 6}}>{l}</div>)}
    </div>
  );
};

// ---------- 1. Chiffrement ----------
const PLAIN = 'On se capte à 21h ?';
const CIPHER = 'e2e1:d:-:Qm9uIGpvdXIg.x8Zk2vT1pL0aRw9sYdUe4HqB7nWc3KfJ6mVt5GzX';
const Secret: React.FC<{f: number}> = ({f}) => {
  const n = Math.floor(lin(f, 75, 125) * PLAIN.length);
  const sent = pop(f, 150);
  const shown = Math.floor(lin(f, 156, 205) * CIPHER.length);
  const opened = lin(f, 300, 335);
  const plain = PLAIN.split('').map((c, i) => (c === ' ' || i / PLAIN.length < opened ? c : CIPHER[(i * 7 + Math.floor(f / 2)) % CIPHER.length])).join('');
  const Block: React.FC<{at: number; top: number; h: number; who: string; children: React.ReactNode; dark?: boolean}> = ({at, top, h, who, children, dark}) => {
    const p = ease(f, at, at + 18);
    return (
      <div style={{position: 'absolute', left: 80, top, width: 880, opacity: p, transform: `translateY(${(1 - p) * 50}px)`}}>
        <div style={{fontSize: 38, fontWeight: 600, color: C.mut, marginBottom: 14}}>{who}</div>
        <div style={{...card, minHeight: h, padding: '34px 40px', background: dark ? '#000' : C.panel, borderColor: dark ? 'rgba(255,121,0,.55)' : C.line}}>{children}</div>
      </div>
    );
  };
  return (
    <>
      <Block at={60} top={560} h={130} who="Tu écris"><div style={{fontSize: 58, lineHeight: 1.1, fontWeight: 600}}>{PLAIN.slice(0, n)}<span style={{opacity: f < 150 && f % 16 < 8 ? 1 : 0, color: C.flame}}>|</span></div></Block>
      <Block at={138} top={810} h={250} who="Le serveur reçoit" dark>
        <div style={{fontFamily: MONO, fontSize: 42, lineHeight: 1.35, color: C.flame, wordBreak: 'break-all', opacity: sent}}>{CIPHER.slice(0, shown)}</div>
      </Block>
      <Block at={278} top={1180} h={130} who="Ton pote lit"><div style={{fontSize: 58, lineHeight: 1.1, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden'}}>{plain}</div></Block>
    </>
  );
};

// ---------- 2. Quêtes et orbes ----------
const QUESTS: [string, string, number, number][] = [['Regarde une vidéo', '45 secondes', 15, 130], ['Visite un site', '20 secondes', 10, 190], ['Discute', '10 messages', 20, 250]];
const Orbes: React.FC<{f: number}> = ({f}) => {
  const total = QUESTS.reduce((a, [, , r, at]) => a + Math.round(r * lin(f, at, at + 14)), 0);
  const bump = QUESTS.reduce((a, [, , , at]) => a + (f >= at ? Math.exp(-(f - at) / 5) * 0.14 : 0), 0);
  const shop = ease(f, 296, 318);
  const themes: [string, string][] = [['#FF3131', '#FFC15A'], ['#1e3a8a', '#7c3aed'], ['#065f46', '#84cc16'], ['#db2777', '#f9a8d4']];
  const k = f < 330 ? 0 : Math.min(3, Math.floor((f - 330) / 24) + 1);
  return (
    <>
      <div style={{...row, gap: 34, position: 'absolute', left: 80, top: 560, opacity: ease(f, 58, 74), transform: `scale(${1 + bump})`, transformOrigin: '0 50%'}}>
        <Orb s={120} /><div style={{fontSize: 150, lineHeight: 1, fontWeight: 800, letterSpacing: -6}}>{total}</div><div style={{fontSize: 52, fontWeight: 600, color: C.mut, paddingTop: 60}}>orbes</div>
      </div>
      {QUESTS.map(([n, d, r, at], i) => {
        const p = ease(f, 66 + i * 8, 86 + i * 8);
        return (
          <div key={n} style={{...card, position: 'absolute', left: 80, top: 750 + i * 196, width: 880, height: 172, padding: '28px 36px', opacity: p * (1 - shop), transform: `translateY(${(1 - p) * 50 - shop * 60}px)`}}>
            <div style={{...row, gap: 20}}>
              <div style={{flex: 1}}><div style={{fontSize: 46, fontWeight: 800, letterSpacing: -1.2, lineHeight: 1.1}}>{n}</div><div style={{fontSize: 32, color: C.mut}}>{d}</div></div>
              <div style={{...row, gap: 12, fontSize: 44, fontWeight: 800}}>+{r}<Orb s={36} /></div>
              <div style={{width: 56}}><Tick s={56} p={pop(f, at)} /></div>
            </div>
            <div style={{height: 12, borderRadius: 6, background: C.high, marginTop: 16, overflow: 'hidden'}}><div style={{width: `${lin(f, at - 45, at) * 100}%`, height: '100%', background: 'linear-gradient(90deg,#7a3cff,#c79bff)'}} /></div>
          </div>
        );
      })}
      <div style={{...card, position: 'absolute', left: 80, top: 750, width: 880, height: 560, overflow: 'hidden', opacity: shop, transform: `translateY(${(1 - shop) * 80}px)`}}>
        <div style={{height: 230, background: `linear-gradient(120deg,${themes[k][0]},${themes[k][1]})`}} />
        <div style={{position: 'absolute', left: 44, top: 140, padding: 12, borderRadius: 120, background: C.panel}}><Pic n="Toi" s={170} /></div>
        <div style={{position: 'absolute', left: 50, top: 362, fontSize: 76, fontWeight: 800, letterSpacing: -2.5, color: 'transparent', backgroundImage: `linear-gradient(120deg,${themes[k][0]},${themes[k][1]})`, WebkitBackgroundClip: 'text', backgroundClip: 'text'}}>Ton profil</div>
        <div style={{position: 'absolute', left: 50, top: 462, fontSize: 40, color: C.mut}}>Thèmes et couleurs à débloquer</div>
      </div>
    </>
  );
};

// ---------- 3. Créer un serveur ----------
const NAME = 'Les Nocturnes';
const CODE = 'K7QM2XB4';
const Serveur: React.FC<{f: number}> = ({f}) => {
  const Step: React.FC<{n: number; at: number; end: number; title: string; children: React.ReactNode}> = ({n, at, end, title, children}) => {
    const p = ease(f, at, at + 18);
    const o = lin(f, end - 8, end);
    if (f < at || f > end) return null;
    return (
      <div style={{position: 'absolute', left: 80, top: 600, width: 880, opacity: p * (1 - o), transform: `translateX(${(1 - p) * 120 - o * 120}px)`}}>
        <div style={{...row, gap: 28, marginBottom: 44}}>
          <div style={{...mid, width: 110, height: 110, borderRadius: 34, background: BRAND, fontSize: 68, fontWeight: 800}}>{n}</div>
          <div style={{fontSize: 66, fontWeight: 800, letterSpacing: -2, whiteSpace: 'nowrap'}}>{title}</div>
        </div>
        {children}
      </div>
    );
  };
  return (
    <>
      <Step n={1} at={60} end={180} title="Donne-lui un nom">
        <div style={{...card, padding: 44}}>
          <div style={{fontSize: 34, color: C.mut, marginBottom: 16}}>Nom du serveur</div>
          <div style={{height: 120, borderRadius: 28, background: C.high, padding: '0 34px', ...row, fontSize: 60, fontWeight: 600}}>{NAME.slice(0, Math.floor(lin(f, 80, 130) * NAME.length))}<span style={{color: C.flame, opacity: f % 16 < 8 ? 1 : 0}}>|</span></div>
          <div style={{...mid, height: 120, borderRadius: 28, background: BRAND, marginTop: 34, fontSize: 50, fontWeight: 800, transform: `scale(${f > 146 && f < 153 ? 0.94 : 1})`}}>Créer</div>
        </div>
      </Step>
      <Step n={2} at={180} end={300} title="Ajoute tes salons">
        <div style={{...card, padding: '30px 34px'}}>
          {[['#', 'général'], ['#', 'clips'], ['#', 'soirée jeux'], ['♪', 'Vocal']].map(([s, n], i) => {
            const p = pop(f, 195 + i * 15);
            return <div key={n} style={{...row, gap: 26, height: 112, padding: '0 24px', borderRadius: 26, marginBottom: 8, background: i === 3 ? 'rgba(59,165,93,.18)' : i === 0 ? C.high : 'transparent', fontSize: 52, fontWeight: 600, opacity: Math.min(1, p), transform: `translateX(${(1 - p) * -70}px)`}}><span style={{color: i === 3 ? C.ok : C.mut, width: 44}}>{s}</span>{n}</div>;
          })}
        </div>
      </Step>
      <Step n={3} at={300} end={420} title="Envoie le code">
        <div style={{...card, padding: 44, textAlign: 'center'}}>
          <div style={{fontFamily: MONO, fontSize: 104, letterSpacing: 8, color: C.flame, fontWeight: 700}}>{CODE}</div>
          <div style={{...mid, gap: 26, marginTop: 50}}>
            {['Toi', 'Nexi', 'Lina', 'Yanis', 'Sofia'].map((n, i) => <div key={n} style={{transform: `scale(${i ? pop(f, 325 + i * 12, 10) : 1})`}}><Pic n={n} s={128} /></div>)}
          </div>
          <div style={{fontSize: 42, color: C.mut, marginTop: 40}}>{1 + [1, 2, 3, 4].filter((i) => f > 325 + i * 12).length} membres</div>
        </div>
      </Step>
    </>
  );
};

// ---------- 4. Cinq fonctions ----------
const WAVE = [30, 54, 84, 48, 108, 132, 72, 96, 144, 114, 66, 90, 126, 156, 102, 60, 84, 120, 78, 48];
const Cinq: React.FC<{f: number}> = ({f}) => {
  const items: [string, (g: number) => React.ReactNode][] = [
    ['Les sondages', (g) => (
      <div style={{width: '100%'}}>
        {([['Course', 75], ['Survie', 25]] as [string, number][]).map(([l, p], i) => (
          <div key={l} style={{...row, position: 'relative', height: 130, borderRadius: 30, background: C.high, marginBottom: 24, overflow: 'hidden', padding: '0 36px', border: `4px solid ${i ? 'transparent' : C.flame}`}}>
            <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: `${p * ease(g, 12, 36)}%`, background: 'linear-gradient(90deg,rgba(255,90,43,.5),rgba(255,145,77,.2))'}} />
            <span style={{position: 'relative', flex: 1, fontSize: 54, fontWeight: 600}}>{l}</span><span style={{position: 'relative', fontSize: 50, fontWeight: 800}}>{Math.round(p * ease(g, 12, 36))} %</span>
          </div>
        ))}
      </div>
    )],
    ['Les vocaux', (g) => <div style={{...row, gap: 14, height: 180}}>{WAVE.map((h, i) => <div key={i} style={{width: 24, height: h * (0.8 + 0.2 * Math.sin(g / 3 + i)), borderRadius: 12, background: i / WAVE.length < lin(g, 8, 62) ? C.flame : '#4a434e'}} />)}</div>],
    ['La soundboard', (g) => (
      <div style={{display: 'flex', flexWrap: 'wrap', gap: 24, width: '100%'}}>
        {['Airhorn', 'Applaudir', 'Fail', 'Victoire'].map((n, i) => {
          const hit = [12, 42, 27, 57][i];
          const v = g >= hit ? Math.exp(-(g - hit) / 7) : 0;
          return <div key={n} style={{...mid, width: 372, height: 132, borderRadius: 32, fontSize: 48, fontWeight: 800, background: `linear-gradient(rgba(255,106,43,${v}),rgba(255,106,43,${v})),${C.high}`, transform: `scale(${1 - v * 0.08})`}}>{n}</div>;
        })}
      </div>
    )],
    ["Le partage d'écran", (g) => (
      <svg width="768" height="400" viewBox="0 0 366 190" style={{borderRadius: 30}}>
        <defs><linearGradient id="ssky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#171c4b" /><stop offset="1" stopColor="#e0675a" /></linearGradient></defs>
        <rect width="366" height="190" fill="url(#ssky)" /><circle cx="262" cy="80" r="32" fill="#ffd9a0" />
        {[0, 1].map((i) => <path key={i} transform={`translate(${i * 366 - ((g * 2) % 366)} 0)`} d="M0 148 L46 116 L104 152 L170 112 L236 150 L300 118 L366 148 V190 H0Z" fill="#241a40" />)}
        <rect y="158" width="366" height="32" fill="#120d24" /><rect y="158" width="366" height="3" fill="#ff914d" />
        <rect x="96" y={134 - Math.max(0, Math.sin(g / 7)) * 44} width="24" height="24" rx="6" fill="#fff" />
        <rect x="14" y="13" width="96" height="26" rx="8" fill={C.bad} /><text x="62" y="31" textAnchor="middle" fill="#fff" fontFamily={fontFamily} fontWeight="800" fontSize="14">EN DIRECT</text>
      </svg>
    )],
    ['Les vidéos dans le chat', (g) => (
      <div style={{...mid, position: 'relative', width: 768, height: 400, borderRadius: 30, background: 'linear-gradient(135deg,#3a1420,#8a2b2b 55%,#ff914d)'}}>
        <div style={{...mid, width: 150, height: 150, borderRadius: 75, background: 'rgba(0,0,0,.55)', transform: `scale(${1 + 0.05 * Math.sin(g / 4)})`}}><svg width="84" height="84" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="#fff" /></svg></div>
        <div style={{position: 'absolute', left: 34, right: 34, bottom: 30, height: 12, borderRadius: 6, background: 'rgba(255,255,255,.3)'}}><div style={{width: `${lin(g, 0, 72) * 70}%`, height: '100%', borderRadius: 6, background: '#fff'}} /></div>
      </div>
    )],
  ];
  const i = Math.max(0, Math.min(4, Math.floor((f - 60) / 72)));
  const g = f - 60 - i * 72;
  if (f < 60) return null;
  const p = pop(g + 1, 0, 15);
  const [title, draw] = items[i];
  return (
    <>
      <div style={{position: 'absolute', left: 80, top: 570, width: 880, opacity: Math.min(1, p * 1.4), transform: `translateY(${(1 - p) * 110}px) rotate(${(1 - p) * (i % 2 ? 3 : -3)}deg)`}}>
        <div style={{fontSize: 210, lineHeight: 0.95, fontWeight: 800, letterSpacing: -10, color: 'transparent', backgroundImage: BRAND, WebkitBackgroundClip: 'text', backgroundClip: 'text', display: 'inline-block', paddingRight: 20}}>{i + 1}</div>
        <div style={{fontSize: 76, fontWeight: 800, letterSpacing: -2.6, whiteSpace: 'nowrap', margin: '4px 0 30px'}}>{title}</div>
        <div style={{...card, ...mid, padding: 54, minHeight: 420}}>{draw(g)}</div>
      </div>
      <div style={{...row, gap: 14, position: 'absolute', left: 80, top: 1430}}>{items.map((_, k) => <div key={k} style={{width: k === i ? 90 : 26, height: 12, borderRadius: 6, background: k <= i ? C.flame : C.high}} />)}</div>
    </>
  );
};

const End: React.FC<{f: number; line: string}> = ({f, line}) => {
  if (f < 420) return null;
  const up = (at: number): React.CSSProperties => ({opacity: ease(f, at, at + 18), transform: `translateY(${(1 - ease(f, at, at + 18)) * 44}px)`});
  return (
    <div style={{position: 'absolute', left: 0, right: 0, top: 480, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
      <div style={{transform: `scale(${0.4 + 0.6 * pop(f, 419, 11)})`}}><Logo s={300} /></div>
      <div style={{fontSize: 200, lineHeight: 1.15, fontWeight: 800, letterSpacing: -9, ...up(424)}}>Lapid</div>
      <div style={{fontSize: 56, fontWeight: 600, color: '#d8cfd2', marginTop: 10, whiteSpace: 'nowrap', ...up(430)}}>{line}</div>
      <div style={{marginTop: 56, padding: '26px 60px', borderRadius: 80, background: BRAND, fontSize: 62, fontWeight: 800, letterSpacing: -1, ...up(436)}}>lapid.gt.tc</div>
    </div>
  );
};

const BODY: Record<Topic, React.FC<{f: number}>> = {secret: Secret, orbes: Orbes, serveur: Serveur, cinq: Cinq};
type Cue = [number, string, number];
const CUES: Record<Topic, Cue[]> = {
  secret: [[72, 'type', 0.35], [150, 'swish', 0.5], [158, 'glitch', 0.4], [278, 'swish', 0.4], [335, 'ding', 0.5]],
  orbes: [[130, 'ad-coin', 0.6], [190, 'ad-coin', 0.6], [250, 'ad-coin', 0.6], [298, 'swish', 0.5], [354, 'pop', 0.5], [378, 'pop', 0.5], [402, 'pop', 0.5]],
  serveur: [[80, 'type', 0.35], [147, 'click', 0.7], [180, 'swish', 0.5], [195, 'pop', 0.5], [210, 'pop', 0.5], [225, 'pop', 0.5], [240, 'pop', 0.5], [300, 'swish', 0.5], [337, 'join', 0.5], [349, 'join', 0.5], [361, 'join', 0.5], [373, 'join', 0.5]],
  cinq: [[60, 'ad-stamp', 0.6], [132, 'ad-stamp', 0.6], [204, 'ad-stamp', 0.6], [276, 'ad-stamp', 0.6], [348, 'ad-stamp', 0.6]],
};

export type Short = {lines: string[]; glow: string; end: string; Body: React.FC<{f: number}>; cues: Cue[]};
export {BRAND, C, MONO, Logo, Orb, Tick, card, clamp, ease, lin, mid, pop, row};
export const LapidShort: React.FC<{topic: Topic}> = ({topic}) => <ShortFrame {...HOOK[topic]} Body={BODY[topic]} cues={CUES[topic]} />;

// Cadre commun à tous les Shorts : fond, accroche, carte de fin, musique et bruitages.
export const ShortFrame: React.FC<Short> = ({lines, glow, end, Body, cues}) => {
  const f = useCurrentFrame();
  const beat = f < 300 || f >= 420 ? Math.exp(-(f % 15) / 5) * 0.12 : 0;
  return (
    <AbsoluteFill style={{background: C.bg, color: C.text, fontFamily, overflow: 'hidden'}}>
      <AbsoluteFill style={{background: `radial-gradient(900px 900px at ${50 + Math.sin(f / 40) * 16}% ${f < 420 ? 74 : 38}%,rgba(${glow},${0.3 + beat}),transparent 72%)`}} />
      <Hook f={f} lines={lines} />
      <div style={{opacity: 1 - lin(f, 408, 420)}}><Body f={f} /></div>
      <End f={f} line={end} />
      <AbsoluteFill style={{background: '#fff', opacity: interpolate(f, [418, 420, 430], [0, 0.35, 0], clamp)}} />
      <Audio src={staticFile('ad-music.wav')} startFrom={240} volume={(k) => interpolate(k, [0, 480, 510], [0.7, 0.7, 0], clamp)} />
      <Sequence from={0} durationInFrames={90} layout="none"><Audio src={staticFile('sfx/ad-slam.wav')} volume={0.7} /></Sequence>
      <Sequence from={420} durationInFrames={90} layout="none"><Audio src={staticFile('sfx/ad-drop.wav')} volume={0.6} /></Sequence>
      {cues.map(([at, name, volume], i) => <Sequence key={i} from={at} durationInFrames={name === 'type' ? 48 : 90} layout="none"><Audio src={staticFile(`sfx/${name}.wav`)} volume={volume} /></Sequence>)}
    </AbsoluteFill>
  );
};
