import React from 'react';
import {BRAND, C, MONO, Orb, Short, ShortFrame, Tick, card, ease, lin, mid, pop, row} from './LapidShorts';

// Deuxième série de Shorts. Même cadre que LapidShorts.tsx : 17 s, démonstration de l'image 60 à 420.
// Zone utile du corps : x 80-960, y 560-1480.
// Chaque fonction montrée existe dans Lapid : ne rien ajouter ici qui ne soit pas dans l'app.
type P = {f: number};
const abs = (top: number, extra: React.CSSProperties = {}): React.CSSProperties => ({position: 'absolute', left: 80, top, width: 880, boxSizing: 'border-box', ...extra});
const grad = (g: string): React.CSSProperties => ({color: 'transparent', backgroundImage: g, WebkitBackgroundClip: 'text', backgroundClip: 'text'});
const typed = (s: string, f: number, a: number, b: number) => s.slice(0, Math.floor(lin(f, a, b) * s.length));

const HUES: Record<string, number> = {Nexi: 212, Lina: 330, Yanis: 150, Sofia: 42, Toi: 14};
const Face: React.FC<{n: string; s: number}> = ({n, s}) => (
  <div style={{...mid, width: s, height: s, borderRadius: s, background: `linear-gradient(145deg,hsl(${HUES[n] ?? 270} 62% 56%),hsl(${(HUES[n] ?? 270) + 14} 58% 36%))`, color: '#fff', fontWeight: 800, fontSize: s * 0.42, flexShrink: 0}}>{n[0]}</div>
);
const Cross: React.FC<{s: number; p: number}> = ({s, p}) => (
  <div style={{...mid, width: s, height: s, borderRadius: s, background: C.bad, transform: `scale(${p})`, flexShrink: 0}}>
    <svg width={s * 0.56} height={s * 0.56} viewBox="0 0 24 24"><path d="M5 5L19 19M19 5L5 19" stroke="#fff" strokeWidth="4" strokeLinecap="round" /></svg>
  </div>
);

// ---------- 1. Vrai ou faux ----------
const QUIZ: [string, boolean, string][] = [
  ["L'équipe Lapid peut lire tes messages.", false, 'Ils sont chiffrés sur ton appareil.'],
  ['La boutique accepte la carte bancaire.', false, 'Tout se paie avec des orbes gagnées.'],
  ['Lapid marche sans rien installer.', true, 'Ouvre-le dans ton navigateur.'],
];
const Quiz: React.FC<P> = ({f}) => {
  if (f < 60) return null;
  const i = Math.min(2, Math.floor((f - 60) / 120));
  const g = f - 60 - i * 120;
  const [q, ok, why] = QUIZ[i];
  const inn = ease(g, 0, 16);
  const left = 1 - lin(g, 10, 62);
  const rev = pop(g, 62, 11);
  const col = ok ? C.ok : C.bad;
  return (
    <>
      <div style={abs(570, {...card, padding: '46px 48px', height: 400, opacity: inn, transform: `translateX(${(1 - inn) * 160}px)`})}>
        <div style={{fontSize: 36, fontWeight: 600, color: C.mut, marginBottom: 18}}>Question {i + 1} sur 3</div>
        <div style={{fontSize: 72, lineHeight: 1.12, fontWeight: 800, letterSpacing: -2.4}}>{q}</div>
      </div>
      <div style={abs(1010, {height: 330})}>
        {g < 62 ? (
          <div style={{...mid, height: 330}}>
            <svg width="270" height="270" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="42" fill="none" stroke={C.high} strokeWidth="9" />
              <circle cx="50" cy="50" r="42" fill="none" stroke={C.flame} strokeWidth="9" strokeLinecap="round" strokeDasharray={264} strokeDashoffset={264 * (1 - left)} transform="rotate(-90 50 50)" />
              <text x="50" y="63" textAnchor="middle" fontSize="38" fontWeight="800" fill={C.text}>{Math.max(1, Math.ceil(left * 3))}</text>
            </svg>
          </div>
        ) : (
          <div style={{...mid, flexDirection: 'column', height: 330, borderRadius: 40, background: col, transform: `scale(${0.6 + 0.4 * rev}) rotate(${(1 - rev) * -7}deg)`}}>
            <div style={{fontSize: 150, lineHeight: 1, fontWeight: 800, letterSpacing: -6, color: '#fff'}}>{ok ? 'VRAI' : 'FAUX'}</div>
            <div style={{fontSize: 44, fontWeight: 600, color: '#fff', marginTop: 18, whiteSpace: 'nowrap', opacity: lin(g, 70, 80)}}>{why}</div>
          </div>
        )}
      </div>
    </>
  );
};

// ---------- 2. L'addition ----------
const BILL: [string, string][] = [['Serveurs', '0,00'], ['Salons vocaux', '0,00'], ['Appels vidéo', '0,00'], ["Partage d'écran", '0,00'], ['Chiffrement', '0,00'], ['Publicité', 'aucune']];
const Prix: React.FC<P> = ({f}) => {
  const out = ease(f, 58, 90);
  const st = pop(f, 348, 10);
  return (
    <div style={abs(560, {height: 880, overflow: 'hidden'})}>
      <div style={{position: 'absolute', left: 60, right: 60, top: 0, height: 850, background: '#F6F0E6', color: '#1c1719', fontFamily: MONO, padding: '44px 46px', boxSizing: 'border-box', transform: `translateY(${(1 - out) * -870}px)`, borderRadius: '0 0 12px 12px'}}>
        <div style={{textAlign: 'center', fontSize: 52, fontWeight: 700, letterSpacing: 6}}>LAPID</div>
        <div style={{textAlign: 'center', fontSize: 28, opacity: 0.65, margin: '6px 0 26px'}}>Table de 5, soirée jeux</div>
        {BILL.map(([n, v], i) => (
          <div key={n} style={{...row, justifyContent: 'space-between', fontSize: 38, height: 72, borderTop: '3px dashed rgba(28,23,25,.22)', opacity: lin(f, 100 + i * 32, 104 + i * 32)}}><span>{n}</span><span>{v}</span></div>
        ))}
        <div style={{...row, justifyContent: 'space-between', borderTop: '6px solid #1c1719', marginTop: 10, paddingTop: 20, fontWeight: 700, opacity: lin(f, 304, 310)}}><span style={{fontSize: 48}}>TOTAL</span><span style={{fontSize: 80}}>0,00 €</span></div>
      </div>
      <div style={{position: 'absolute', left: 200, top: 330, padding: '16px 44px', border: `12px solid ${C.bad}`, borderRadius: 26, color: C.bad, background: 'rgba(246,240,230,.92)', fontSize: 104, fontWeight: 800, letterSpacing: -2, opacity: Math.min(1, st * 2), transform: `rotate(-11deg) scale(${2.2 - 1.2 * st})`}}>GRATUIT</div>
    </div>
  );
};

// ---------- 3. Un inconnu t'écrit ----------
const CHOICES: [string, string, string][] = [['Accepter', "La discussion s'ouvre.", C.ok], ['Refuser', 'La demande disparaît.', '#7d7482'], ['Bloquer', "Il ne peut plus t'écrire.", C.bad], ['Signaler', "L'équipe Lapid regarde.", C.flame]];
const Inconnus: React.FC<P> = ({f}) => {
  const a = pop(f, 62, 14);
  const cur = f < 150 ? -1 : Math.min(3, Math.floor((f - 150) / 66));
  return (
    <>
      <div style={abs(570, {...card, ...row, gap: 32, height: 210, padding: '0 40px', borderColor: 'rgba(255,121,0,.5)', opacity: Math.min(1, a), transform: `translateY(${(1 - a) * -90}px)`})}>
        <div style={{...mid, width: 124, height: 124, borderRadius: 62, background: C.high, fontSize: 74, fontWeight: 800, color: C.mut}}>?</div>
        <div><div style={{fontSize: 52, fontWeight: 800, letterSpacing: -1.4}}>Zed#0481</div><div style={{fontSize: 38, color: C.mut, whiteSpace: 'nowrap'}}>veut t'envoyer des messages.</div></div>
      </div>
      {CHOICES.map(([t, d, col], i) => {
        const p = ease(f, 100 + i * 9, 120 + i * 9);
        const on = cur === i;
        const k = on ? ease(f, 150 + i * 66, 164 + i * 66) : 0;
        return (
          <div key={t} style={abs(820 + i * 158, {...row, height: 138, borderRadius: 34, padding: '0 42px', background: C.panel, overflow: 'hidden', opacity: p * (cur >= 0 && !on ? 0.5 : 1), transform: `translateX(${(1 - p) * 90}px) scale(${1 + k * 0.03})`})}>
            <div style={{position: 'absolute', inset: 0, background: col, transform: `scaleX(${k})`, transformOrigin: '0 50%'}} />
            <div style={{position: 'relative', fontSize: 54, fontWeight: 800, letterSpacing: -1.4, width: 270}}>{t}</div>
            <div style={{position: 'relative', fontSize: 40, fontWeight: 600, opacity: k, whiteSpace: 'nowrap'}}>{d}</div>
          </div>
        );
      })}
    </>
  );
};

// ---------- 4. Le pote et la soundboard ----------
const PADS = ['Klaxon', 'Ding', 'Ba-dum-tss', 'Raté', 'Boing', 'Bravo'];
// [image, touche] : de plus en plus vite.
const HITS: [number, number][] = [[90, 0], [135, 0], [165, 3], [195, 0], [217, 2], [240, 0], [255, 4], [270, 0], [280, 1], [290, 0], [300, 3], [308, 0], [316, 5], [324, 0], [332, 4], [340, 0], [348, 2], [356, 0]];
const Soundboard: React.FC<P> = ({f}) => {
  const n = HITS.filter(([t]) => f >= t).length;
  const last = HITS[Math.max(0, n - 1)][0];
  const shake = n ? Math.exp(-(f - last) / 4) * (4 + n * 1.3) : 0;
  const quiet = lin(f, 366, 372);
  return (
    <div style={{transform: `translate(${Math.sin(f * 2.7) * shake}px,${Math.cos(f * 3.1) * shake}px)`}}>
      <div style={abs(560, {...row, gap: 28, opacity: ease(f, 58, 74)})}>
        <Face n="Yanis" s={130} />
        <div style={{flex: 1}}><div style={{fontSize: 54, fontWeight: 800, letterSpacing: -1.4}}>Yanis</div><div style={{fontSize: 38, color: C.mut}}>sons joués ce soir</div></div>
        <div style={{fontSize: 170, lineHeight: 1, fontWeight: 800, letterSpacing: -8, ...grad(BRAND), paddingRight: 12}}>{n}</div>
      </div>
      {PADS.map((name, i) => {
        const v = HITS.reduce((a, [t, k]) => (k === i && f >= t ? Math.max(a, Math.exp(-(f - t) / 6)) : a), 0);
        const p = pop(f, 64 + i * 4);
        return <div key={name} style={{...mid, position: 'absolute', left: 80 + (i % 2) * 452, top: 740 + Math.floor(i / 2) * 186, width: 428, height: 162, borderRadius: 38, fontSize: 56, fontWeight: 800, letterSpacing: -1.4, background: `linear-gradient(rgba(255,90,43,${v}),rgba(255,90,43,${v})),${C.high}`, boxShadow: v > 0.1 ? `0 0 ${v * 90}px rgba(255,106,43,${v * 0.8})` : 'none', opacity: Math.min(1, p), transform: `scale(${p * (1 - v * 0.09)})`}}>{name}</div>;
      })}
      <div style={abs(1318, {...card, ...row, gap: 26, height: 140, padding: '0 34px', opacity: quiet, transform: `translateY(${(1 - quiet) * 40}px)`})}><Face n="Lina" s={84} /><span style={{fontSize: 50, fontWeight: 600}}>Yanis. Lâche ce bouton.</span></div>
    </div>
  );
};

// ---------- 5. Rôles ----------
const ROLES: [string, string, string][] = [['Toi', 'Fondateur', 'linear-gradient(100deg,#FF3131,#FFB35A)'], ['Nexi', 'Modérateur', 'linear-gradient(100deg,#4f8cff,#4f8cff)'], ['Lina', 'DJ du vocal', 'linear-gradient(100deg,#ff5fa8,#b06bff)'], ['Yanis', 'Toujours en retard', 'linear-gradient(100deg,#3ddc97,#3ddc97)'], ['Sofia', 'Légende', '']];
const Roles: React.FC<P> = ({f}) => (
  <>
    {ROLES.map(([n, r, g], i) => {
      const p = ease(f, 60 + i * 7, 80 + i * 7);
      const at = 125 + i * 52;
      const k = lin(f, at, at + 10);
      const holo = `linear-gradient(100deg,#8ff0ff,#c9a0ff,#ffa3d8,#fff1a0,#8ff0ff,#c9a0ff) ${(f * 7) % 1000}px 0 / 1000px 100%`;
      const fill = g || holo;
      return (
        <div key={n} style={abs(560 + i * 178, {...card, ...row, gap: 30, height: 158, padding: '0 36px', opacity: p, transform: `translateX(${(1 - p) * 100}px) scale(${1 + Math.sin(k * Math.PI) * 0.04})`})}>
          <Face n={n} s={98} />
          <div style={{position: 'relative', fontSize: 62, fontWeight: 800, letterSpacing: -2, width: 200}}>
            <span style={{opacity: 1 - k}}>{n}</span>
            <span style={{position: 'absolute', left: 0, top: 0, paddingRight: 8, opacity: k, background: fill, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent'}}>{n}</span>
          </div>
          <div style={{...row, gap: 16, marginLeft: 'auto', padding: '14px 26px', borderRadius: 40, background: C.high, fontSize: 36, fontWeight: 600, whiteSpace: 'nowrap', transform: `scale(${pop(f, at)})`}}><span style={{width: 24, height: 24, borderRadius: 12, background: fill}} />{r}</div>
        </div>
      );
    })}
  </>
);

// ---------- 6. Le vocal de 21 h ----------
const JOIN: [string, number][] = [['Toi', 70], ['Nexi', 120], ['Lina', 165], ['Yanis', 205], ['Sofia', 240]];
const Vocal: React.FC<P> = ({f}) => {
  const here = JOIN.filter(([, t]) => f >= t).length;
  const min = 58 + Math.floor(lin(f, 60, 290) * 6);
  const live = ease(f, 300, 322);
  const time = min >= 60 ? `21:0${min - 60}` : `20:${min}`;
  return (
    <>
      <div style={abs(560, {...row, justifyContent: 'space-between', opacity: ease(f, 58, 72)})}>
        <div style={{fontFamily: MONO, fontSize: 120, fontWeight: 700, letterSpacing: -4, lineHeight: 1}}>{time}</div>
        <div style={{...row, gap: 18, fontSize: 44, fontWeight: 600, color: C.ok}}><span style={{width: 24, height: 24, borderRadius: 12, background: C.ok}} />{here} en vocal</div>
      </div>
      {JOIN.map(([n, t], i) => {
        const p = pop(f, t, 14);
        const talk = f > t + 20 && Math.sin(f / 9 + i * 2.1) > 0.15;
        const x = 80 + (i % 2) * 452;
        const y = 730 + Math.floor(i / 2) * 252;
        return (
          <div key={n} style={{...mid, flexDirection: 'column', gap: 14, position: 'absolute', left: x, top: y, width: 428, height: 230, borderRadius: 38, background: C.panel, boxSizing: 'border-box', border: `6px solid ${talk ? C.ok : 'transparent'}`, opacity: Math.min(1, p), transform: `scale(${p})`}}>
            <Face n={n} s={112} /><div style={{fontSize: 40, fontWeight: 600}}>{n}</div>
          </div>
        );
      })}
      <div style={{...mid, position: 'absolute', left: 532, top: 1234, width: 428, height: 230, borderRadius: 38, border: `4px dashed ${C.high}`, boxSizing: 'border-box', fontSize: 40, fontWeight: 600, color: C.mut, opacity: ease(f, 66, 84) * (1 - live)}}>Et toi ?</div>
      <div style={{position: 'absolute', left: 532, top: 1234, width: 428, height: 230, borderRadius: 38, overflow: 'hidden', background: 'linear-gradient(135deg,#171c4b,#7a3c8a 55%,#e0675a)', opacity: live, transform: `scale(${0.8 + 0.2 * live})`}}>
        <div style={{position: 'absolute', left: 22, top: 20, padding: '6px 18px', borderRadius: 14, background: C.bad, fontSize: 28, fontWeight: 800}}>EN DIRECT</div>
        <div style={{position: 'absolute', left: 24, bottom: 18, fontSize: 36, fontWeight: 600}}>Écran de Nexi</div>
      </div>
    </>
  );
};

// ---------- 7. Mise en forme ----------
const MD: [string, React.ReactNode][] = [
  ['**gras**', <b style={{fontWeight: 800}}>gras</b>],
  ['*italique*', <span style={{display: 'inline-block', transform: 'skewX(-12deg)'}}>italique</span>],
  ['~~barré~~', <s>barré</s>],
  ['`code`', <span style={{fontFamily: MONO, fontSize: 54, background: '#000', padding: '8px 24px', borderRadius: 16, color: C.flame}}>code</span>],
  ['||spoiler||', null],
];
const Markdown: React.FC<P> = ({f}) => (
  <>
    {MD.map(([raw, out], i) => {
      const at = 60 + i * 66;
      const p = ease(f, at, at + 14);
      const k = pop(f, at + 38, 12);
      const open = ease(f, 384, 396);
      return (
        <div key={raw} style={abs(560 + i * 178, {...card, ...row, height: 158, padding: '0 34px', opacity: p, transform: `translateY(${(1 - p) * 50}px)`})}>
          <div style={{fontFamily: MONO, fontSize: 48, color: C.mut, width: 400, whiteSpace: 'nowrap'}}>{typed(raw, f, at + 4, at + 30)}</div>
          <svg width="54" height="54" viewBox="0 0 24 24" style={{opacity: Math.min(1, k), marginRight: 34}}><path d="M4 12h15M13 6l6 6-6 6" stroke={C.flame} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <div style={{fontSize: 64, fontWeight: 400, letterSpacing: -1, whiteSpace: 'nowrap', opacity: Math.min(1, k), transform: `scale(${0.7 + 0.3 * k})`, transformOrigin: '0 50%'}}>
            {out ?? <span style={{display: 'inline-block', padding: '4px 22px', borderRadius: 16, background: open > 0.5 ? C.high : '#4a434e', color: open > 0.5 ? C.text : '#4a434e'}}>surprise</span>}
          </div>
        </div>
      );
    })}
  </>
);

// ---------- 8. Mot de passe oublié ----------
const LOST: [string, string, boolean][] = [['Ton compte', 'Récupéré avec un lien par e-mail', true], ['Tes serveurs', 'Un membre te retransmet la clé', true], ['Tes anciens messages privés', 'Illisibles, pour de bon', false]];
const Oubli: React.FC<P> = ({f}) => {
  const why = ease(f, 316, 336);
  return (
    <>
      {LOST.map(([t, d, ok], i) => {
        const at = 62 + i * 78;
        const p = ease(f, at, at + 18);
        return (
          <div key={t} style={abs(560 + i * 208, {...card, ...row, gap: 32, height: 184, padding: '0 38px', borderColor: ok ? C.line : 'rgba(237,66,69,.6)', opacity: p, transform: `translateX(${(1 - p) * -110}px)`})}>
            {ok ? <Tick s={92} p={pop(f, at + 24)} /> : <Cross s={92} p={pop(f, at + 24)} />}
            <div><div style={{fontSize: 48, fontWeight: 800, letterSpacing: -1.4, whiteSpace: 'nowrap'}}>{t}</div><div style={{fontSize: 38, color: C.mut, whiteSpace: 'nowrap', opacity: lin(f, at + 24, at + 34)}}>{d}</div></div>
          </div>
        );
      })}
      <div style={abs(1200, {borderRadius: 40, padding: '38px 44px', background: BRAND, opacity: why, transform: `translateY(${(1 - why) * 60}px)`})}>
        <div style={{fontSize: 40, fontWeight: 600, opacity: 0.9}}>Pourquoi ?</div>
        <div style={{fontSize: 54, lineHeight: 1.14, fontWeight: 800, letterSpacing: -1.6}}>Ton mot de passe protège ta clé de lecture.</div>
      </div>
    </>
  );
};

// ---------- 9. Commandes du chat ----------
const Die: React.FC<{n: number; r: number}> = ({n, r}) => {
  const dots: Record<number, [number, number][]> = {4: [[1, 1], [3, 1], [1, 3], [3, 3]], 5: [[1, 1], [3, 1], [2, 2], [1, 3], [3, 3]]};
  return <svg width="104" height="104" viewBox="0 0 4 4" style={{transform: `rotate(${r}deg)`}}><rect width="4" height="4" rx="0.8" fill="#fff" />{dots[n].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="0.4" fill="#1c1719" />)}</svg>;
};
const CMDS = ['/roll 2d6', '/coin', '/spoiler il meurt', '/rappel 10 pizza'];
const Commandes: React.FC<P> = ({f}) => {
  const i = Math.max(0, Math.min(3, Math.floor((f - 60) / 88)));
  const g = f - 60 - i * 88;
  const spin = (k: number) => 1 - ease(f, 60 + k * 88 + 40, 60 + k * 88 + 66);
  const res: React.ReactNode[] = [
    <><Die n={4} r={spin(0) * 540 - 6} /><Die n={5} r={spin(0) * -460 + 8} /><b style={{fontSize: 84, marginLeft: 12}}>9</b></>,
    <><div style={{...mid, width: 108, height: 108, borderRadius: 54, background: 'linear-gradient(145deg,#ffe08a,#c98a1b)', color: '#5a3a06', fontSize: 58, fontWeight: 800, transform: `scaleX(${Math.cos(spin(1) * 18)})`}}>P</div><b style={{fontSize: 68}}>Pile</b></>,
    <><span style={{fontSize: 58, padding: '10px 30px', borderRadius: 18, background: '#4a434e', color: '#4a434e'}}>il meurt</span><span style={{fontSize: 38, color: C.mut}}>caché</span></>,
    <><svg width="100" height="100" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="none" stroke={C.flame} strokeWidth="2.4" /><path d="M12 6.5V12l4 2.5" stroke={C.flame} strokeWidth="2.4" fill="none" strokeLinecap="round" /></svg><b style={{fontSize: 56, letterSpacing: -1.4}}>Rappel dans 10 min</b></>,
  ];
  return (
    <>
      {res.map((r, k) => {
        const p = pop(f, 60 + k * 88 + 38, 14);
        return <div key={k} style={abs(560 + k * 178, {...card, ...row, gap: 28, height: 158, padding: '0 36px', opacity: Math.min(1, p), transform: `translateY(${(1 - p) * 60}px)`})}>{r}</div>;
      })}
      <div style={abs(1300, {...row, height: 140, borderRadius: 44, padding: '0 40px', background: C.high, border: `4px solid ${C.flame}`, fontFamily: MONO, fontSize: 56, opacity: ease(f, 56, 70)})}>
        {g < 38 || i === 3 ? typed(CMDS[i], g, 2, 28).slice(0, i === 3 && g >= 38 ? 0 : 99) : ''}<span style={{color: C.flame, opacity: f % 16 < 8 ? 1 : 0}}>|</span>
      </div>
    </>
  );
};

// ---------- 10. Un compte, tous tes écrans ----------
const Bubble: React.FC<{who: string; t: string; s: number; p: number}> = ({who, t, s, p}) => (
  <div style={{...row, gap: 14 * s, marginBottom: 18 * s, opacity: Math.min(1, p), transform: `translateY(${(1 - p) * 30}px)`}}><Face n={who} s={58 * s} /><div style={{fontSize: 34 * s, fontWeight: 600, whiteSpace: 'nowrap'}}>{t}</div></div>
);
const Partout: React.FC<P> = ({f}) => {
  const a = ease(f, 60, 82);
  const b = ease(f, 150, 174);
  const m2 = pop(f, 215, 14);
  const names = ['Navigateur', 'Windows', 'macOS', 'Linux', 'Android'];
  return (
    <>
      <div style={{position: 'absolute', left: 80, top: 570, width: 720, opacity: a, transform: `translateY(${(1 - a) * 70}px)`}}>
        <div style={{height: 450, borderRadius: 30, border: `10px solid ${C.high}`, background: C.panel, padding: 36, boxSizing: 'border-box'}}>
          <div style={{fontSize: 34, fontWeight: 800, color: C.mut, marginBottom: 26}}># général</div>
          <Bubble who="Nexi" t="On lance à 21 h ?" s={1.15} p={pop(f, 88, 14)} />
          <Bubble who="Toi" t="J'arrive !" s={1.15} p={m2} />
        </div>
        <div style={{height: 26, margin: '0 -20px', borderRadius: '0 0 26px 26px', background: '#39323d'}} />
      </div>
      <div style={{position: 'absolute', left: 620, top: 700, width: 340, height: 520, borderRadius: 52, border: `12px solid #39323d`, background: '#100d12', padding: '40px 24px', boxSizing: 'border-box', opacity: b, transform: `translateY(${(1 - b) * 120}px) rotate(${(1 - b) * 8}deg)`, boxShadow: '0 30px 80px rgba(0,0,0,.6)'}}>
        <div style={{fontSize: 28, fontWeight: 800, color: C.mut, marginBottom: 22}}># général</div>
        <Bubble who="Nexi" t="On lance à 21 h ?" s={0.82} p={1} />
        <Bubble who="Toi" t="J'arrive !" s={0.82} p={m2} />
      </div>
      <div style={abs(1262, {display: 'flex', flexWrap: 'wrap', gap: 20})}>
        {names.map((n, i) => <div key={n} style={{padding: '18px 34px', borderRadius: 50, background: i === 0 ? BRAND : C.high, fontSize: 44, fontWeight: 600, transform: `scale(${pop(f, 270 + i * 15)})`}}>{n}</div>)}
      </div>
    </>
  );
};

export const SHORTS2: Record<string, Short> = {
  quiz: {lines: ['Vrai ou faux ?', 'Lapid en trois', 'questions.'], glow: '255,120,40', end: 'Alors, ton score ?', Body: Quiz, cues: [0, 120, 240].flatMap((o, i): [number, string, number][] => [[60 + o, 'swish', 0.5], [73 + o, 'tick', 0.5], [90 + o, 'tick', 0.5], [107 + o, 'tick', 0.5], [122 + o, i === 2 ? 'ding' : 'ad-stamp', 0.6]])},
  prix: {lines: ["L'addition", 'pour toute', 'ta bande.'], glow: '255,190,90', end: 'Zéro euro. Zéro pub.', Body: Prix, cues: [[60, 'swish', 0.5], ...BILL.map((_, i): [number, string, number] => [100 + i * 32, 'tick', 0.6]), [304, 'ding', 0.5], [350, 'ad-stamp', 0.7]]},
  inconnus: {lines: ['Un inconnu', "t'écrit ?", 'Tu décides.'], glow: '255,60,70', end: 'Ta messagerie, tes règles.', Body: Inconnus, cues: [[62, 'pop', 0.6], [150, 'click', 0.7], [216, 'click', 0.7], [282, 'click', 0.7], [348, 'click', 0.7]]},
  soundboard: {lines: ['Le pote qui a', 'découvert la', 'soundboard.'], glow: '255,90,43', end: 'On a tous un Yanis.', Body: Soundboard, cues: HITS.map(([t, k]): [number, string, number] => [t, ['ad-stamp', 'ding', 'impact', 'glitch', 'pop', 'sparkle'][k], 0.5])},
  roles: {lines: ['Une couleur', 'pour chaque', 'pote.'], glow: '190,90,255', end: 'Les rôles, à ta façon.', Body: Roles, cues: ROLES.map((_, i): [number, string, number] => [125 + i * 52, i === 4 ? 'sparkle' : 'pop', 0.6])},
  vocal: {lines: ['21 h.', 'Le vocal', 'se remplit.'], glow: '59,165,93', end: "Il ne manque plus que toi.", Body: Vocal, cues: [...JOIN.map(([, t]): [number, string, number] => [t, 'join', 0.6]), [302, 'swish', 0.6]]},
  markdown: {lines: ['5 façons de', 'styliser tes', 'messages.'], glow: '80,140,255', end: 'Teste-les dans ton chat.', Body: Markdown, cues: MD.flatMap((_, i): [number, string, number][] => [[64 + i * 66, 'type', 0.3], [98 + i * 66, 'pop', 0.5]])},
  oubli: {lines: ['Mot de passe', 'oublié ? Voilà', 'la vérité.'], glow: '237,66,69', end: 'Note-le quelque part.', Body: Oubli, cues: [[86, 'ding', 0.5], [164, 'ding', 0.5], [242, 'ad-stamp', 0.6], [316, 'swish', 0.5]]},
  commandes: {lines: ['4 commandes', 'cachées dans', 'le chat.'], glow: '255,170,40', end: 'Tape /aide pour tout voir.', Body: Commandes, cues: [0, 1, 2, 3].flatMap((i): [number, string, number][] => [[62 + i * 88, 'type', 0.3], [98 + i * 88, i === 1 ? 'ad-coin' : 'pop', 0.6]])},
  partout: {lines: ['Un compte.', 'Tous tes', 'écrans.'], glow: '60,130,255', end: 'Rien à installer pour essayer.', Body: Partout, cues: [[60, 'swish', 0.5], [150, 'swish', 0.5], [215, 'ding', 0.5], ...[0, 1, 2, 3, 4].map((i): [number, string, number] => [270 + i * 15, 'pop', 0.5])]},
};

export const LapidShort2: React.FC<{topic: string}> = ({topic}) => <ShortFrame {...SHORTS2[topic]} />;
