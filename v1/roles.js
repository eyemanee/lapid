/* ===== Lapid v1 : roles et permissions (serveur + salons), parametres de serveur et de salon, moderation
   (pseudo, exclusion temporaire, expulsion, bannissement), moderation vocale, mode lent, salon spoiler,
   statistiques, journal d'audit, emojis OpenMoji. Tout est gratuit. Base : migration lapid_v1_roles_permissions. ===== */
(function(){'use strict';
if(typeof S==='undefined'||typeof sb==='undefined'||typeof ACT==='undefined'){console.error('Lapid roles : script principal introuvable');return}

/* ---------- outils ---------- */
const q=(s,r=document)=>r.querySelector(s),qa=(s,r=document)=>Array.from(r.querySelectorAll(s));
const E=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const say=(t,k)=>{try{toast(t,k)}catch(e){alert(t)}};
const errMsg=e=>(e&&(e.message||e.details||e.hint))||String(e);
const me=()=>S.user&&S.user.id;
const dname=p=>(p&&(p.display_name||p.username))||'Utilisateur';
const fmtS=s=>s<60?s+' s':s<3600?Math.round(s/60)+' min':Math.round(s/3600)+' h';
const ago=d=>{const s=(Date.now()-new Date(d))/1000;if(s<60)return'à l\'instant';if(s<3600)return'il y a '+Math.floor(s/60)+' min';if(s<86400)return'il y a '+Math.floor(s/3600)+' h';return new Date(d).toLocaleDateString('fr-FR',{day:'numeric',month:'short',year:'numeric'})};
const I={
 shield:'M12 2 4 5v6c0 5.1 3.4 9.8 8 11 4.6-1.2 8-5.9 8-11V5l-8-3zm0 5.3a2.3 2.3 0 1 1 0 4.6 2.3 2.3 0 0 1 0-4.6zm0 6c2.1 0 3.9.9 4.4 2.3-1 1.5-2.6 2.6-4.4 3.1-1.8-.5-3.4-1.6-4.4-3.1.5-1.4 2.3-2.3 4.4-2.3z',
 person:'M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zm0 2c-4.4 0-8 2.2-8 5v2h16v-2c0-2.8-3.6-5-8-5z',
 users:'M16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm-8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm0 2c-2.3 0-7 1.2-7 3.5V19h14v-2.5C15 14.2 10.3 13 8 13zm8 0c-.3 0-.6 0-1 .1a4.2 4.2 0 0 1 2 3.4V19h6v-2.5c0-2.3-4.7-3.5-7-3.5z',
 pencil:'M3 17.25V21h3.75L17.8 9.94l-3.75-3.75L3 17.25zM20.7 7.04a1 1 0 0 0 0-1.41l-2.33-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.82-1.83z',
 eye:'M12 5C7 5 2.7 8.1 1 12c1.7 3.9 6 7 11 7s9.3-3.1 11-7c-1.7-3.9-6-7-11-7zm0 11.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9zm0-7a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
 dots:'M6 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
 lock:'M17 9h-1V7a4 4 0 0 0-8 0v2H7a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2zm-7-2a2 2 0 0 1 4 0v2h-4V7z',
 x:'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
 plus:'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
 back:'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z',
 gear:'M19.14 12.94a7.5 7.5 0 0 0 0-1.88l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.6-.22l-2.39.96a7 7 0 0 0-1.62-.94l-.36-2.54A.5.5 0 0 0 13.9 2h-3.84a.5.5 0 0 0-.49.42l-.36 2.54a7 7 0 0 0-1.62.94l-2.39-.96a.5.5 0 0 0-.6.22L2.68 8.48a.5.5 0 0 0 .12.64l2.03 1.58a7.5 7.5 0 0 0 0 1.88l-2.03 1.58a.5.5 0 0 0-.12.64l1.92 3.32c.13.22.39.3.6.22l2.39-.96c.5.38 1.04.7 1.62.94l.36 2.54c.05.24.25.42.49.42h3.84c.24 0 .45-.18.49-.42l.36-2.54a7 7 0 0 0 1.62-.94l2.39.96c.22.08.47 0 .6-.22l1.92-3.32a.5.5 0 0 0-.12-.64l-2.03-1.58zM12 15.6a3.6 3.6 0 1 1 0-7.2 3.6 3.6 0 0 1 0 7.2z',
 search:'M15.5 14h-.79l-.28-.27A6.5 6.5 0 1 0 14 15.5l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z',
 grip:'M9 5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm6 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM9 10.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm6 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM9 16a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm6 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z',
 trash:'M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z',
 chevR:'M10 6 8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z',
 check:'M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z',
 info:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z',
 hash:'M10 3 9 8H5v2h3.6l-.8 4H4v2h3.4l-1 5h2l1-5h4l-1 5h2l1-5H19v-2h-3.6l.8-4H20V8h-3.4l1-5h-2l-1 5h-4l1-5h-2zm.6 7h4l-.8 4h-4l.8-4z',
 vol:'M3 10v4h4l5 5V5L7 10H3zm13.5 2A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1A9 9 0 0 0 14 3.2z'};
const sv=(d,s=20)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd" aria-hidden="true"><path d="${d}"/></svg>`;

/* ---------- permissions ---------- */
const B=n=>{try{return BigInt(n||0)}catch(e){return 0n}};
const P={VIEW:1n,MANAGE_CH:2n,MANAGE_ROLES:4n,EXPR:8n,AUDIT:16n,INSIGHTS:32n,MANAGE_SRV:64n,INVITE:128n,NICK:256n,MANAGE_NICK:512n,KICK:1024n,BAN:2048n,MODERATE:4096n,SEND:8192n,THREADS:16384n,EMBED:32768n,ATTACH:65536n,REACT:131072n,EXT_EMOJI:262144n,EVERYONE:524288n,MANAGE_MSG:1048576n,HISTORY:2097152n,TTS:4194304n,CONNECT:8388608n,SPEAK:16777216n,VIDEO:33554432n,VAD:67108864n,PRIO:134217728n,MUTE:268435456n,DEAF:536870912n,MOVE:1073741824n,REQ:2147483648n,ADMIN:4294967296n};
const ALL=8589934591n,DEF=2275926401n;
const has=(p,b)=>(B(p)&b)!==0n;
const SECS=[
 ['Permissions générales du serveur',[
  ['VIEW','Voir les salons','Permet de voir les salons textuels et vocaux.','c'],
  ['MANAGE_CH','Gérer les salons','Créer, modifier ou supprimer des salons et des catégories.','c'],
  ['MANAGE_ROLES','Gérer les rôles','Créer ou modifier des rôles situés sous ton rôle le plus élevé. Permet aussi de modifier les permissions des salons auxquels tu as accès.','c'],
  ['EXPR','Gérer les émojis','Ajouter, renommer ou supprimer les émojis du serveur.','g'],
  ['AUDIT','Voir les logs du serveur','Consulter l\'historique des modifications et des actions de modération.','g'],
  ['INSIGHTS','Voir les statistiques du serveur','Accéder aux statistiques d\'activité du serveur.','g'],
  ['MANAGE_SRV','Gérer le serveur','Modifier le nom et l\'icône du serveur.','g']]],
 ['Permissions de membre',[
  ['INVITE','Créer une invitation','Voir et partager le lien d\'invitation du serveur.','c'],
  ['NICK','Changer de pseudo','Modifier son propre pseudo sur le serveur.','g'],
  ['MANAGE_NICK','Gérer les pseudos','Modifier le pseudo des autres membres.','g'],
  ['KICK','Expulser des membres','Retirer du serveur les membres placés plus bas dans la hiérarchie.','g'],
  ['BAN','Bannir des membres','Bannir définitivement ou temporairement des membres du serveur.','g'],
  ['MODERATE','Modérer les membres','Appliquer des exclusions temporaires : le membre ne peut plus écrire ni réagir.','g']]],
 ['Permissions des salons textuels',[
  ['SEND','Envoyer des messages','Publier des messages dans les salons textuels.','t'],
  ['THREADS','Envoyer des messages dans les fils','Poster dans les fils publics ou privés.','t'],
  ['EMBED','Intégrer des liens','Afficher les aperçus enrichis (liens, vidéos) dans les messages.','t'],
  ['ATTACH','Joindre des fichiers','Envoyer des images et des GIF.','t'],
  ['REACT','Ajouter des réactions','Réagir aux messages avec des émojis.','t'],
  ['EXT_EMOJI','Utiliser des émojis externes','Utiliser les émojis d\'autres serveurs.','t'],
  ['EVERYONE','Mentionner @everyone, @here et tous les rôles','Notifier de larges groupes de membres.','t'],
  ['MANAGE_MSG','Gérer les messages','Supprimer les messages des autres membres. Ignore aussi le mode lent.','t'],
  ['HISTORY','Voir l\'historique des messages','Lire les messages envoyés avant d\'avoir rejoint le serveur.','t'],
  ['TTS','Envoyer des messages TTS','Envoyer des messages lus à voix haute avec /tts.','t']]],
 ['Permissions des salons vocaux',[
  ['CONNECT','Se connecter','Rejoindre un salon vocal.','v'],
  ['SPEAK','Parler','Parler dans un salon vocal.','v'],
  ['VIDEO','Vidéo','Activer la caméra ou le partage d\'écran.','v'],
  ['VAD','Utiliser la détection de voix','Parler sans maintenir la touche V (sinon : appuyer pour parler).','v'],
  ['PRIO','Voix prioritaire','Baisser le volume des autres membres en maintenant la touche B.','v'],
  ['MUTE','Couper le micro des membres','Empêcher d\'autres membres de parler en vocal.','v'],
  ['DEAF','Mettre en sourdine les membres','Empêcher d\'autres membres d\'entendre en vocal.','v'],
  ['MOVE','Déplacer les membres','Déplacer des membres d\'un salon vocal à un autre.','v'],
  ['REQ','Demander la parole','Lever la main pour demander la parole quand on n\'a pas le droit de parler.','v']]],
 ['Permissions avancées',[
  ['ADMIN','Administrateur','Accorde toutes les permissions et contourne toutes les restrictions de salon. À réserver aux personnes de confiance absolue.','g']]]];
const PAL=['#1abc9c','#2ecc71','#3498db','#9b59b6','#e91e63','#f1c40f','#e67e22','#e74c3c','#95a5a6','#607d8b','#11806a','#1f8b4c','#206694','#71368a','#ad1457','#c27c0e','#a84300','#992d22','#979c9f','#546e7a'];
const EMO='👑 🛡️ ⚔️ 🏰 💎 ⭐ 🔥 ⚡ 🌙 ☀️ 🌈 🍀 🌹 🌾 🎈 🎉 🎮 🎧 🎨 🎵 📚 💻 🔧 🔨 🧠 💀 👻 🤖 🐱 🐶 🦊 🐉 🦅 🐝 🍕 ☕ 🚀 🏆 🎯 💫 ❤️ 🧡 💛 💚 💙 💜 🖤 🤍'.split(' ');
const SLOW=[[0,'Désactivé'],[5,'5 s'],[10,'10 s'],[15,'15 s'],[30,'30 s'],[60,'1 min'],[120,'2 min'],[300,'5 min'],[600,'10 min'],[900,'15 min'],[1800,'30 min'],[3600,'1 h'],[7200,'2 h'],[21600,'6 h']];

/* ---------- etat ---------- */
const R={roles:{},mr:{},ow:{},ld:{},lt:{},last:{},smute:false,sdeaf:false,granted:new Set(),hands:{},vst:{},ptt:false,prio:new Map(),vms:new Map(),tm:{}};
window.LapidRoles=R;
const srv=id=>S.servers.find(s=>s.id===id);
const chSid=c=>{const ch=typeof c==='object'?c:chanById(c);return ch&&ch.server_id};
const roles=sid=>R.roles[sid]||[];
const defRole=sid=>roles(sid).find(r=>r.is_default);
const roleById=id=>{for(const k in R.roles){const r=R.roles[k].find(x=>x.id===id);if(r)return r}return null};
function userRoles(sid,uid){const set=(R.mr[sid]||{})[uid];return set?roles(sid).filter(r=>set.has(r.id)&&!r.is_default):[]}
const member=(sid,uid)=>(S.members[sid]||[]).find(m=>m.user_id===uid);
const nickOf=(sid,uid)=>{const m=member(sid,uid);return (m&&m.nickname)||null};
const timedOut=(sid,uid)=>{const m=member(sid,uid);return !!(m&&m.timeout_until&&new Date(m.timeout_until)>new Date())};
function sp(sid,uid=me()){const s=srv(sid);if(!s||!uid)return 0n;if(s.owner_id===uid||(S.admins&&S.admins.has(uid)))return ALL;const ms=S.members[sid];if(ms&&!ms.some(m=>m.user_id===uid))return 0n;const d=defRole(sid);let p=d?B(d.permissions):DEF;for(const r of userRoles(sid,uid))p|=B(r.permissions);return (p&P.ADMIN)?ALL:p}
function cp(c,uid=me()){const ch=typeof c==='object'?c:chanById(c);if(!ch)return 0n;let p=sp(ch.server_id,uid);if(p===ALL||!p)return p;const ow=(R.ow[ch.server_id]||{})[ch.id]||{},d=defRole(ch.server_id);if(d&&ow[d.id])p=(p&~B(ow[d.id].deny))|B(ow[d.id].allow);let a=0n,dn=0n;const set=(R.mr[ch.server_id]||{})[uid];if(set)for(const rid of set){const o=ow[rid];if(o&&(!d||rid!==d.id)){a|=B(o.allow);dn|=B(o.deny)}}p=(p&~dn)|a;return (p&P.VIEW)?p:0n}
function topPos(sid,uid){const s=srv(sid);if(!s)return 0;if(s.owner_id===uid)return 2147483647;if(S.admins&&S.admins.has(uid))return 2147483646;let t=0;for(const r of userRoles(sid,uid))if(r.position>t)t=r.position;return t}
const canAct=(sid,uid)=>{if(uid===me())return false;const s=srv(sid);if(!s||s.owner_id===uid)return false;return topPos(sid,me())>topPos(sid,uid)};
const lockedRole=r=>{if(!r||r.is_default)return false;return sp(r.server_id)!==ALL&&r.position>=topPos(r.server_id,me())};
const sortedRoles=sid=>roles(sid).filter(r=>!r.is_default).sort((a,b)=>b.position-a.position).concat(roles(sid).filter(r=>r.is_default));
const colorRole=(sid,uid)=>userRoles(sid,uid).filter(r=>r.color||r.style==='holographic').sort((a,b)=>b.position-a.position)[0];
const iconRole=(sid,uid)=>userRoles(sid,uid).filter(r=>r.icon).sort((a,b)=>b.position-a.position)[0];
const roleIconHTML=i=>/^https:\/\//.test(i||'')?`<img src="${E(i)}" alt="">`:E(i||'');
const roleCount=r=>Object.values(R.mr[r.server_id]||{}).filter(s=>s.has(r.id)).length;
const isPrivate=ch=>{const d=defRole(ch.server_id),o=d&&((R.ow[ch.server_id]||{})[ch.id]||{})[d.id];return !!(o&&(B(o.deny)&P.VIEW))};

/* ---------- chargement ---------- */
function loadRoles(sid,force){if(!sid)return Promise.resolve();if(R.lt[sid]&&!force)return R.lt[sid];
  const run=(async()=>{const ids=(S.channels[sid]||[]).map(c=>c.id);
    const [a,b,c]=await Promise.all([sb.from('server_roles').select('*').eq('server_id',sid),sb.from('server_member_roles').select('user_id,role_id').eq('server_id',sid),ids.length?sb.from('channel_overwrites').select('*').in('channel_id',ids):Promise.resolve({data:[]})]);
    if(a.error){console.warn('[lapid rôles]',a.error.message);return}
    R.roles[sid]=a.data||[];const mr={};(b.data||[]).forEach(x=>{(mr[x.user_id]=mr[x.user_id]||new Set()).add(x.role_id)});R.mr[sid]=mr;
    const ow={};(c.data||[]).forEach(o=>{(ow[o.channel_id]=ow[o.channel_id]||{})[o.role_id]=o});R.ow[sid]=ow;R.ld[sid]=true;refreshUI(sid)})();
  R.lt[sid]=run;return run}
function refreshUI(sid){if(sid!==S.serverId)return;try{renderSide()}catch(e){}try{renderMembers()}catch(e){}decorateMsgs();composerState();if(SS.open&&!dirty())renderSS()}
function bump(sid,chans){const s=sid||S.serverId;if(!s)return;clearTimeout(R.tm[s]);R.tm[s]=setTimeout(async()=>{if(chans){try{await reloadServers()}catch(e){}}await loadRoles(s,true)},350)}
let rt=null;
function subscribe(){if(rt||!S.user)return;rt=sb.channel('lp-roles-'+me())
  .on('postgres_changes',{event:'*',schema:'public',table:'server_roles'},p=>bump((p.new&&p.new.server_id)||(p.old&&p.old.server_id),true))
  .on('postgres_changes',{event:'*',schema:'public',table:'server_member_roles'},p=>bump((p.new&&p.new.server_id)||(p.old&&p.old.server_id),true))
  .on('postgres_changes',{event:'*',schema:'public',table:'channel_overwrites'},p=>bump(chSid((p.new&&p.new.channel_id)||(p.old&&p.old.channel_id)),true))
  .subscribe()}

/* ---------- noms : couleur, icone, pseudo de serveur ---------- */
function paintName(el,sid,uid,skipNick){if(!el||!sid||!uid)return;
  const nk=!skipNick&&nickOf(sid,uid);if(nk&&el.textContent!==nk){el.textContent=nk;el.title=dname(prof(uid))}
  el.classList.remove('lpRole','lpRoleG','lpRoleH');el.style.removeProperty('color');
  const r=colorRole(sid,uid);if(r){if(r.style==='holographic')el.classList.add('lpRoleH');else if(r.style==='gradient'&&r.color&&r.color2){el.classList.add('lpRoleG');el.style.setProperty('--c1',r.color);el.style.setProperty('--c2',r.color2)}else if(r.color){el.classList.add('lpRole');el.style.color=r.color}}
  let ic=el.nextElementSibling&&el.nextElementSibling.classList.contains('lpRIc')?el.nextElementSibling:null;const ir=iconRole(sid,uid);
  if(ir){if(!ic){ic=document.createElement('span');ic.className='lpRIc';el.after(ic)}if(ic.dataset.v!==ir.icon){ic.innerHTML=roleIconHTML(ir.icon);ic.dataset.v=ir.icon}ic.title=ir.name}else if(ic)ic.remove()}
const curCh=()=>S.cur&&S.cur.kind==='ch'?chanById(S.cur.id):null;
function decorateMsgs(){const box=q('#messages');if(!box)return;const ch=curCh();
  box.classList.toggle('lpSpoil',!!(ch&&ch.content_visibility==='spoiler'));if(!ch)return;const sid=ch.server_id,by={};S.msgs.forEach(m=>by[m.id]=m);
  box.classList.toggle('lpNoRx',!has(cp(ch),P.REACT));
  const myRoles=userRoles(sid,me());
  qa('.msg[data-id]',box).forEach(el=>{const m=by[el.dataset.id];if(!m)return;const uid=m.user_id,ap=cp(ch,uid);
    const nm=q('.meta .name[data-prof]',el);if(nm)paintName(nm,sid,uid);
    if(!has(ap,P.EMBED))qa('.emb:not(.custom)',el).forEach(x=>x.remove());
    if(uid!==me()&&typeof m.content==='string'){const t=m.content;
      if(/(^|[^\w])@(everyone|here)\b/i.test(t)&&has(ap,P.EVERYONE))el.classList.add('mention');
      else if(myRoles.some(r=>t.includes('@'+r.name)&&(r.mentionable||has(ap,P.EVERYONE))))el.classList.add('mention')}})}

/* ---------- liste des salons ---------- */
const _renderSide=renderSide;
renderSide=function(){const r=_renderSide.apply(this,arguments);try{postSide()}catch(e){console.warn('[lapid rôles] salons',e)}return r};
function postSide(){const s=typeof curServer==='function'&&curServer();if(!s)return;if(!R.ld[s.id])loadRoles(s.id);const p=sp(s.id),canCh=has(p,P.MANAGE_CH);
  qa('[data-lp9add]').forEach(b=>b.remove());
  qa('#sideHead [data-act=addch],#sideList [data-act=addch]').forEach(b=>{if(canCh)b.dataset.act='lpAddch';else b.remove()});
  const head=q('#sideHead');
  if(head){const inv=q('[data-act=invite]',head);if(inv&&!has(p,P.INVITE))inv.remove();
    if(canCh&&!q('[data-act=lpAddch]',head)){const b=document.createElement('button');b.className='ib';b.dataset.act='lpAddch';b.dataset.type='text';b.title='Créer un salon';b.innerHTML=sv(I.plus,18);head.insertBefore(b,q('[data-act=srvset]',head))}}
  if(canCh)qa('#sideList .grpH[data-cat-h]').forEach(h=>{if(!q('[data-act=lpAddch]',h)){const b=document.createElement('button');b.dataset.act='lpAddch';b.dataset.type='text';b.dataset.cat=h.dataset.catH;b.title='Créer un salon dans '+h.dataset.catH;b.innerHTML=sv(I.plus,16);h.append(b)}});
  qa('#sideList .item[data-ch],#sideList .item[data-vc]').forEach(it=>{const ch=chanById(it.dataset.ch||it.dataset.vc);if(!ch)return;const cpp=cp(ch);
    if(isPrivate(ch))it.classList.add('lpPriv');
    if((has(cpp,P.MANAGE_CH)||has(cpp,P.MANAGE_ROLES))&&!q('.lpGear',it)){const g=document.createElement('span');g.className='lpGear';g.dataset.lpchset=ch.id;g.title='Modifier le salon';g.innerHTML=sv(I.gear,16);it.append(g)}});
  qa('#sideList .vusers').forEach(box=>{const btn=box.previousElementSibling,cid=btn&&btn.dataset.vc;
    qa('.vuser[data-prof]',box).forEach(v=>{const uid=v.dataset.prof;paintName(q('.nm',v),s.id,uid);const st=R.vst[uid]||{};
      v.classList.toggle('lpHand',!!(cid&&R.hands[cid]&&R.hands[cid].has(uid)));v.classList.toggle('lpSMute',!!st.m);v.classList.toggle('lpSDeaf',!!st.d)})})}

/* ---------- liste des membres (roles affiches separement) ---------- */
renderMembers=function(){const el=q('#members');if(!el)return;if(!S.cur||S.cur.kind!=='ch'){el.classList.add('hidden');return}el.classList.remove('hidden');
  const ch=curCh(),sid=(ch&&ch.server_id)||S.cur.serverId;if(!R.ld[sid])loadRoles(sid);
  const mem=(S.members[sid]||[]).filter(m=>!ch||has(cp(ch,m.user_id),P.VIEW));
  const nm=m=>(m.nickname||dname(prof(m.user_id))).toLowerCase();mem.sort((a,b)=>nm(a).localeCompare(nm(b)));
  const hoisted=roles(sid).filter(r=>r.hoist&&!r.is_default).sort((a,b)=>b.position-a.position),groups=new Map(hoisted.map(r=>[r.id,[]])),on=[],off=[];
  for(const m of mem){if(!stOf(m.user_id)){off.push(m);continue}const hr=userRoles(sid,m.user_id).filter(r=>r.hoist).sort((a,b)=>b.position-a.position)[0];if(hr&&groups.has(hr.id))groups.get(hr.id).push(m);else on.push(m)}
  const row=m=>{const p=prof(m.user_id);return `<div class="item lpMem" data-prof="${E(p.id)}" style="cursor:pointer">${avHTML(p,'s')}<span class="nm${nc(p)}" data-lpname="${E(p.id)}">${E(m.nickname||dname(p))}</span>${timedOut(sid,m.user_id)?'<span class="lpTO" title="Exclu temporairement">⏳</span>':''}</div>`};
  let h='';for(const r of hoisted){const l=groups.get(r.id);if(l.length)h+=`<div class="grpH">${E(r.name)} — ${l.length}</div>`+l.map(row).join('')}
  h+=`<div class="grpH">En ligne — ${on.length}</div>${on.map(row).join('')}<div class="grpH">Hors ligne — ${off.length}</div><div style="opacity:.5">${off.map(row).join('')}</div>`;
  el.innerHTML=h;qa('[data-lpname]',el).forEach(n=>paintName(n,sid,n.dataset.lpname,true))};

/* ---------- messages : envoi, TTS, moderation ---------- */
const _send=send;
send=function(content,image_url){const c=S.cur;if(c&&c.kind==='ch'){const ch=chanById(c.id);if(ch){const p=cp(ch);
    if(!has(p,P.SEND)){say('Tu n\'as pas la permission d\'envoyer des messages dans ce salon','bad');return Promise.resolve()}
    if(p!==ALL&&timedOut(ch.server_id,me())){say('Tu es exclu temporairement de ce serveur','bad');return Promise.resolve()}
    if(image_url&&!has(p,P.ATTACH)){say('Tu n\'as pas la permission de joindre des fichiers ici','bad');return Promise.resolve()}
    const sm=+(ch.slowmode||0);if(sm&&!has(p,P.MANAGE_MSG)&&!has(p,P.MANAGE_CH)){const left=Math.ceil(((R.last[ch.id]||0)+sm*1000-Date.now())/1000);if(left>0){say('Mode lent : attends encore '+fmtS(left),'bad');return Promise.resolve()}R.last[ch.id]=Date.now()}
    if(typeof content==='string'){if(/@(everyone|here)\b/i.test(content)&&!has(p,P.EVERYONE))content=content.replace(/@(everyone|here)\b/gi,'@\u200b$1');
      if(/^\/tts\s/i.test(content)&&!has(p,P.TTS)){content=content.replace(/^\/tts\s+/i,'');say('Message envoyé sans lecture à voix haute (permission manquante)')}}}}
  return _send.call(this,content,image_url)};
const _sendImage=sendImage;
sendImage=function(f){const ch=curCh();if(ch&&!has(cp(ch),P.ATTACH))return say('Tu n\'as pas la permission de joindre des fichiers ici','bad');return _sendImage.apply(this,arguments)};
if(ACT.upload){const _up=ACT.upload;ACT.upload=function(){const ch=curCh();if(ch&&!has(cp(ch),P.ATTACH))return say('Tu n\'as pas la permission de joindre des fichiers ici','bad');return _up.apply(this,arguments)}}
const _msgHTML=msgHTML;
msgHTML=function(m,prev){if(m&&typeof m.content==='string'&&/^\/tts\s/i.test(m.content))return _msgHTML.call(this,Object.assign({},m,{content:'🔊 '+m.content.replace(/^\/tts\s+/i,'')}),prev);return _msgHTML.apply(this,arguments)};
const T0=Date.now(),spoken=new Set();
function ttsCheck(){if(!('speechSynthesis' in window))return;const ch=curCh();if(!ch)return;try{if(typeof myStatus==='function'&&myStatus()==='dnd')return}catch(e){}
  for(const m of S.msgs){if(!m||spoken.has(m.id)||m._pending||typeof m.content!=='string'||!/^\/tts\s/i.test(m.content))continue;spoken.add(m.id);const at=new Date(m.created_at).getTime();
    if(at<T0||Date.now()-at>60000||(S.blocks&&S.blocks.has(m.user_id))||!has(cp(ch,m.user_id),P.TTS))continue;
    const u=new SpeechSynthesisUtterance((nickOf(ch.server_id,m.user_id)||dname(prof(m.user_id)))+' a dit : '+m.content.replace(/^\/tts\s+/i,'').slice(0,300));u.lang=document.documentElement.lang==='en'?'en-US':'fr-FR';speechSynthesis.speak(u)}}
const _renderMsgs=renderMsgs;
renderMsgs=function(){const r=_renderMsgs.apply(this,arguments);try{decorateMsgs();ttsCheck()}catch(e){console.warn('[lapid rôles] messages',e)}return r};
const _msgMenu=msgMenu;
msgMenu=function(id,x,y){const r=_msgMenu.apply(this,arguments);try{const m=S.msgs.find(z=>z.id===id),ch=curCh();if(!m||!ch||m.user_id===me()||m._pending||m._failed)return r;
    const s=srv(ch.server_id);if(s&&s.owner_id===me())return r;if(!has(cp(ch),P.MANAGE_MSG))return r;const f=()=>modDelete(m),ctx=q('#ctx');
    if(!ctx||ctx.classList.contains('hidden'))showCtx(x,y,[{t:'Supprimer le message (modération)',d:1,f}]);else{const b=document.createElement('button');b.className='d';b.textContent='Supprimer le message (modération)';b.onclick=e=>{e.stopPropagation();hideCtx();f()};ctx.append(b)}}catch(e){}return r};
async function modDelete(m){if(!await confirmBox('Supprimer le message','Le message de '+dname(prof(m.user_id))+' sera supprimé pour tout le monde. L\'action est notée dans le journal du serveur.','Supprimer'))return;
  const i=S.msgs.indexOf(m);if(i>-1){S.msgs.splice(i,1);renderMsgs('keep')}const{error}=await sb.rpc('lapid_mod_delete_message',{p_message:m.id});if(error){if(i>-1){S.msgs.splice(i,0,m);renderMsgs('keep')}say('Suppression impossible : '+errMsg(error),'bad')}}

/* ---------- zone de saisie : permission, exclusion, mode lent ---------- */
function composerState(){const ta=q('#input'),comp=q('#composer');if(!ta)return;const ch=curCh();let msg=null;
  if(ch){const p=cp(ch);if(!has(p,P.SEND))msg='Tu n\'as pas la permission d\'envoyer des messages dans ce salon.';else if(p!==ALL&&timedOut(ch.server_id,me())){const m=member(ch.server_id,me());msg='Tu es exclu temporairement jusqu\'à '+new Date(m.timeout_until).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})+'.'}}
  if(msg){if(ta.dataset.lpPh===undefined)ta.dataset.lpPh=ta.placeholder||'';ta.placeholder=msg;ta.disabled=true;comp&&comp.classList.add('lpLocked')}
  else if(ta.dataset.lpPh!==undefined){ta.placeholder=ta.dataset.lpPh;delete ta.dataset.lpPh;ta.disabled=false;comp&&comp.classList.remove('lpLocked')}
  const up=comp&&q('[data-act=upload]',comp);if(up)up.style.display=ch&&!has(cp(ch),P.ATTACH)?'none':'';
  let sl=q('#lpSlow');const sm=ch&&!msg?+(ch.slowmode||0):0;
  if(sm&&comp){if(!sl){sl=document.createElement('div');sl.id='lpSlow';comp.after(sl)}const p=cp(ch),bypass=has(p,P.MANAGE_MSG)||has(p,P.MANAGE_CH),left=Math.ceil(((R.last[ch.id]||0)+sm*1000-Date.now())/1000);
    sl.textContent=bypass?'Mode lent : '+fmtS(sm)+' (tu n\'es pas concerné)':left>0?'Mode lent · encore '+fmtS(left):'Mode lent · 1 message toutes les '+fmtS(sm);sl.hidden=false}else if(sl)sl.hidden=true}
const _renderTop=renderTop;
renderTop=function(){const r=_renderTop.apply(this,arguments);try{const ch=curCh(),tb=q('#topbar');if(ch&&tb&&ch.topic&&!q('.lpTopic',tb)){const t=document.createElement('button');t.className='lpTopic';t.title=ch.topic;t.innerHTML=md(String(ch.topic).split('\n')[0]);t.onclick=e=>{if(e.target.closest('a'))return;modal(`<h2>#${E(ch.name)}</h2><div class="body lpTopicFull">${md(ch.topic)}</div><div class="row end"><button class="btn" data-x>Fermer</button></div>`);const x=q('#modal [data-x]');if(x)x.onclick=closeModal};const a=q('.t',tb);a?a.after(t):tb.append(t)}composerState();decorateMsgs()}catch(e){}return r};

/* ---------- messages en mode spoiler ---------- */
document.addEventListener('click',e=>{const t=e.target;if(!(t instanceof Element))return;const m=t.closest('#messages.lpSpoil .msg');if(m&&!m.classList.contains('lpShow')){m.classList.add('lpShow');e.stopPropagation();e.preventDefault()}},true);

/* ---------- vocal : permissions, moderation, priorite, demande de parole ---------- */
function muteReason(){if(!V.chanId)return null;const p=cp(V.chanId);if(R.smute)return'Un modérateur a coupé ton micro sur ce serveur';if(!has(p,P.SPEAK)&&!R.granted.has(V.chanId))return has(p,P.REQ)?'Tu n\'as pas la parole ici : utilise « Demander la parole »':'Tu n\'as pas la permission de parler dans ce salon';if(!has(p,P.VAD)&&!R.ptt)return'Maintiens la touche V pour parler (détection de voix désactivée ici)';return null}
const _toggleMute=toggleMute;
toggleMute=function(){if(V.chanId&&V.muted){const w=muteReason();if(w)return say(w,'bad')}return _toggleMute.apply(this,arguments)};
const _toggleDeaf=toggleDeaf;
toggleDeaf=function(){if(V.chanId&&V.deaf&&R.sdeaf)return say('Un modérateur t\'a mis en sourdine sur ce serveur','bad');return _toggleDeaf.apply(this,arguments)};
ACT.mute=()=>toggleMute();ACT.deaf=()=>toggleDeaf();
const _joinVoice=joinVoice;
joinVoice=async function(id){const c=chanById(id);if(c&&!has(cp(c),P.CONNECT)){say('Tu n\'as pas la permission de rejoindre ce salon vocal','bad');return}R.granted.delete(id);R.ptt=false;const r=await _joinVoice.apply(this,arguments);guard();return r};
['cam','screen'].forEach(k=>{const f=ACT[k];if(f)ACT[k]=function(){const v5=window.LapidV5;const on=v5&&v5.vid&&v5.vid[k];if(V.chanId&&!on&&!has(cp(V.chanId),P.VIDEO))return say('Tu n\'as pas la permission « Vidéo » dans ce salon','bad');return f.apply(this,arguments)}});
function vmChan(sid){let c=R.vms.get(sid);if(c)return c;c=sb.channel('lpvm:'+sid);c.on('broadcast',{event:'m'},({payload})=>onVm(sid,payload||{}));c.subscribe();R.vms.set(sid,c);return c}
function vmSync(){const want=new Set();if(S.serverId)want.add(S.serverId);const vc=V.chanId&&chanById(V.chanId);if(vc)want.add(vc.server_id);
  for(const[k,c]of R.vms)if(!want.has(k)){try{sb.removeChannel(c)}catch(e){}R.vms.delete(k)}want.forEach(vmChan);
  const vsid=vc&&vc.server_id;if(R.vsid!==vsid){R.vsid=vsid;R.smute=false;R.sdeaf=false;R.granted.clear();R.prio.clear();applyPrio()}}
function vmSend(sid,pl){pl.by=me();const c=vmChan(sid);Promise.resolve(c.send({type:'broadcast',event:'m',payload:pl})).catch(()=>{});onVm(sid,Object.assign({},pl,{_self:1}))}
function onVm(sid,pl){const by=pl.by,to=pl.to,ch=pl.ch&&chanById(pl.ch);if(!by)return;const ok=bit=>ch&&ch.server_id===sid&&has(cp(ch,by),bit);
  if(pl.a==='hand'){if(!pl.ch)return;const s=R.hands[pl.ch]=R.hands[pl.ch]||new Set();pl.on?s.add(by):s.delete(by);if(!pl._self&&pl.on&&V.chanId===pl.ch&&has(cp(ch),P.MUTE))say('✋ '+dname(prof(by))+' demande la parole');rerenderVoice();return}
  if(pl.a==='grant'){if(!ok(P.MUTE))return;if(R.hands[pl.ch])R.hands[pl.ch].delete(to);if(to===me()&&V.chanId===pl.ch){R.granted.add(pl.ch);say('🎙️ '+dname(prof(by))+' t\'a donné la parole')}rerenderVoice();return}
  if(pl.a==='smute'||pl.a==='sdeaf'){if(!ok(pl.a==='smute'?P.MUTE:P.DEAF))return;const st=R.vst[to]=R.vst[to]||{};st[pl.a==='smute'?'m':'d']=!!pl.on;
    if(to===me()&&!pl._self){if(pl.a==='smute'){R.smute=!!pl.on;say(pl.on?'🔇 '+dname(prof(by))+' a coupé ton micro (serveur)':'🎙️ Ton micro est rétabli');if(!pl.on&&V.muted){V.muted=false;applyMute()}}else{R.sdeaf=!!pl.on;say(pl.on?'🔕 '+dname(prof(by))+' t\'a mis en sourdine (serveur)':'🔊 Sourdine retirée');if(!pl.on&&V.deaf){V.deaf=false;applyMute()}}guard()}rerenderVoice();return}
  if(pl.a==='move'){if(!ok(P.MOVE)||to!==me()||!V.chanId||V.chanId===pl.ch||pl._self)return;say('➡️ '+dname(prof(by))+' t\'a déplacé vers 🔊'+ch.name);_joinVoice(pl.ch);return}
  if(pl.a==='prio'){if(!pl.on||!ok(P.PRIO))R.prio.delete(by);else R.prio.set(by,Date.now());applyPrio()}}
function rerenderVoice(){try{postSide()}catch(e){}try{if(typeof renderVoicePanel==='function')renderVoicePanel()}catch(e){}}
function applyPrio(){const now=Date.now();for(const[k,t]of R.prio)if(now-t>15000)R.prio.delete(k);const act=[...R.prio.keys()].filter(u=>u!==me());if(!act.length&&!R.prioWas)return;R.prioWas=act.length>0;qa('#audios audio').forEach(a=>{if(act.length&&!act.includes(a.dataset.uid)){if(a.dataset.lpVol===undefined)a.dataset.lpVol=a.volume;a.volume=Math.min(+a.dataset.lpVol,.25)}else if(a.dataset.lpVol!==undefined){a.volume=+a.dataset.lpVol;delete a.dataset.lpVol}})}
function guard(){vmSync();if(!V.chanId)return;const p=cp(V.chanId),speak=has(p,P.SPEAK)||R.granted.has(V.chanId),vad=has(p,P.VAD);
  if((R.smute||!speak||(!vad&&!R.ptt))&&!V.muted){V.muted=true;applyMute()}
  if(R.sdeaf&&!V.deaf){V.deaf=true;applyMute()}}
const typing=t=>t&&(t.closest('input,textarea,select,[contenteditable="true"]'));
document.addEventListener('keydown',e=>{if(!V.chanId||e.repeat||e.ctrlKey||e.metaKey||e.altKey||typing(e.target))return;const k=e.key.toLowerCase(),p=cp(V.chanId);
  if(k==='v'&&!has(p,P.VAD)&&!R.smute&&(has(p,P.SPEAK)||R.granted.has(V.chanId))){R.ptt=true;if(V.muted){V.muted=false;if(V.deaf&&!R.sdeaf)V.deaf=false;applyMute()}}
  if(k==='b'&&has(p,P.PRIO)){const c=chanById(V.chanId);vmSend(c.server_id,{a:'prio',on:true,ch:c.id})}});
document.addEventListener('keyup',e=>{if(!V.chanId)return;const k=e.key.toLowerCase(),p=cp(V.chanId);
  if(k==='v'&&R.ptt){R.ptt=false;if(!has(p,P.VAD)&&!V.muted){V.muted=true;applyMute()}}
  if(k==='b'&&has(p,P.PRIO)){const c=chanById(V.chanId);vmSend(c.server_id,{a:'prio',on:false,ch:c.id})}});
if(typeof renderVoicePanel==='function'){const _rvp=renderVoicePanel;renderVoicePanel=function(){const r=_rvp.apply(this,arguments);try{const pn=q('#voicePanel');if(pn&&V.chanId){const p=cp(V.chanId),speak=has(p,P.SPEAK)||R.granted.has(V.chanId),hand=R.hands[V.chanId]&&R.hands[V.chanId].has(me());let h='';
    if(R.smute)h+='<div class="lpVNote">🔇 Micro coupé par un modérateur</div>';
    if(!speak&&has(p,P.REQ))h+=`<button class="lpHandB${hand?' on':''}" data-lphand>✋ ${hand?'Baisser la main':'Demander la parole'}</button>`;else if(!speak)h+='<div class="lpVNote">Tu écoutes seulement dans ce salon</div>';
    else if(!has(p,P.VAD))h+='<div class="lpVNote">Maintiens <kbd>V</kbd> pour parler</div>';
    if(has(p,P.PRIO))h+='<div class="lpVNote">Voix prioritaire : maintiens <kbd>B</kbd></div>';
    if(h){const d=document.createElement('div');d.className='lpVExtra';d.innerHTML=h;pn.append(d)}}}catch(e){}return r}}

/* ---------- menus : clic droit sur un membre ou un salon ---------- */
function memberMenu(sid,uid,x,y){const p=sp(sid),u=prof(uid),nm=nickOf(sid,uid)||dname(u),items=[],self=uid===me(),act=canAct(sid,uid);
  items.push({t:'Profil',f:()=>openProfile(uid)});
  if(!self&&typeof insertAtCursor==='function'&&curCh())items.push({t:'Mentionner',f:()=>insertAtCursor('@'+u.username+' ')});
  if((self&&has(p,P.NICK))||(!self&&has(p,P.MANAGE_NICK)&&act))items.push({t:'Changer le pseudo',f:()=>nickModal(sid,uid)});
  if(has(p,P.MANAGE_ROLES))items.push({t:'Rôles…',f:()=>rolesModal(sid,uid)});
  const vc=Object.keys(V.states||{}).find(k=>{const c=chanById(k);return c&&c.server_id===sid&&(V.states[k]||[]).some(s=>s.uid===uid)});
  if(vc&&!self){const c=chanById(vc),cpp=cp(c),st=R.vst[uid]||{};
    if(has(cpp,P.MUTE))items.push({t:st.m?'Rétablir le micro (serveur)':'Couper le micro (serveur)',f:()=>vmSend(sid,{a:'smute',to:uid,ch:vc,on:!st.m})});
    if(has(cpp,P.DEAF))items.push({t:st.d?'Retirer la sourdine (serveur)':'Mettre en sourdine (serveur)',f:()=>vmSend(sid,{a:'sdeaf',to:uid,ch:vc,on:!st.d})});
    if(has(cpp,P.MUTE)&&R.hands[vc]&&R.hands[vc].has(uid))items.push({t:'✋ Donner la parole',f:()=>vmSend(sid,{a:'grant',to:uid,ch:vc})});
    if(has(cpp,P.MOVE))items.push({t:'Déplacer vers…',f:()=>moveModal(sid,uid,vc)})}
  if(!self&&has(p,P.MODERATE)&&act)items.push(timedOut(sid,uid)?{t:'Retirer l\'exclusion temporaire',f:()=>memberAct(sid,uid,'timeout',{minutes:0})}:{t:'Exclure temporairement '+nm,d:1,f:()=>timeoutModal(sid,uid)});
  if(!self&&has(p,P.KICK)&&act)items.push({t:'Expulser '+nm,d:1,f:async()=>{if(await confirmBox('Expulser '+nm,nm+' sera retiré du serveur. Il pourra revenir avec une invitation.','Expulser'))memberAct(sid,uid,'kick')}});
  if(!self&&has(p,P.BAN)&&act)items.push({t:'Bannir '+nm,d:1,f:()=>banModal(sid,uid)});
  items.push({t:'Copier l\'identifiant',f:()=>copy(uid)});
  showCtx(x,y,items)}
function chanMenu(ch,x,y){const p=cp(ch),items=[];if(has(p,P.MANAGE_CH)||has(p,P.MANAGE_ROLES)){items.push({t:'Modifier le salon',f:()=>openChannelSettings(ch.id,'overview')});if(has(p,P.MANAGE_ROLES))items.push({t:'Permissions du salon',f:()=>openChannelSettings(ch.id,'perms')})}
  if(has(p,P.MANAGE_CH))items.push({t:'Supprimer le salon',d:1,f:()=>deleteChannel(ch)});items.push({t:'Copier l\'identifiant',f:()=>copy(ch.id)});showCtx(x,y,items)}
window.addEventListener('contextmenu',e=>{const t=e.target;if(!(t instanceof Element)||!S.serverId)return;
  const ci=t.closest('#sideList .item[data-ch],#sideList .item[data-vc]');if(ci){const ch=chanById(ci.dataset.ch||ci.dataset.vc);if(ch){const p=cp(ch);if(has(p,P.MANAGE_CH)||has(p,P.MANAGE_ROLES)){e.preventDefault();e.stopPropagation();chanMenu(ch,e.clientX,e.clientY)}}return}
  const pr=t.closest('#members [data-prof],#sideList .vuser[data-prof],#messages .meta .name[data-prof],#messages .gut[data-prof]');if(pr){e.preventDefault();e.stopPropagation();memberMenu(S.serverId,pr.dataset.prof,e.clientX,e.clientY)}},true);
window.addEventListener('click',e=>{const t=e.target;if(!(t instanceof Element))return;
  const g=t.closest('[data-lpchset]');if(g){e.preventDefault();e.stopPropagation();openChannelSettings(g.dataset.lpchset,'overview');return}
  const hb=t.closest('[data-lphand]');if(hb){e.preventDefault();e.stopPropagation();const c=chanById(V.chanId);if(c){const on=!(R.hands[c.id]&&R.hands[c.id].has(me()));vmSend(c.server_id,{a:'hand',on,ch:c.id})}return}},true);

/* ---------- actions sur les membres ---------- */
async function memberAct(sid,uid,action,o={}){const{error}=await sb.rpc('lapid_member_action',{p_server:sid,p_user:uid,p_action:action,p_reason:o.reason||null,p_minutes:o.minutes==null?null:o.minutes,p_nick:o.nick==null?null:o.nick});
  if(error){say(errMsg(error),'bad');return false}
  say({kick:'Membre expulsé',ban:'Membre banni',unban:'Bannissement révoqué',timeout:o.minutes?'Exclusion temporaire appliquée':'Exclusion temporaire retirée',nick:'Pseudo mis à jour'}[action]||'OK');
  delete S.members[sid];try{await loadMembers(sid)}catch(e){}try{renderMembers()}catch(e){}try{renderSide()}catch(e){}if(action==='kick'||action==='ban')delete (R.mr[sid]||{})[uid];if(SS.open&&!dirty())renderSS();return true}
async function nickModal(sid,uid){const cur=nickOf(sid,uid)||'';const n=await ask(uid===me()?'Changer mon pseudo':'Changer le pseudo de '+dname(prof(uid)),'Pseudo sur ce serveur (vide = nom normal)',cur,'Enregistrer');if(n===null&&cur==='')return;memberAct(sid,uid,'nick',{nick:n||''})}
function timeoutModal(sid,uid){const D=[[1,'60 secondes'],[5,'5 minutes'],[10,'10 minutes'],[60,'1 heure'],[1440,'1 jour'],[10080,'1 semaine']];
  const m=modal(`<h2>Exclure temporairement ${E(dname(prof(uid)))}</h2><p class="sub">Pendant la durée choisie, ce membre ne pourra plus écrire ni réagir sur le serveur.</p><label class="f">Durée</label><div class="lpChips">${D.map((d,i)=>`<label class="lpChip"><input type="radio" name="lpto" value="${d[0]}"${i===2?' checked':''}><span>${d[1]}</span></label>`).join('')}</div><label class="f">Raison (facultatif)</label><input class="in" id="lpToR" maxlength="300"><div class="row end"><button class="btn sec" data-x>Annuler</button><button class="btn danger" data-ok>Exclure</button></div>`);
  q('[data-x]',m).onclick=closeModal;q('[data-ok]',m).onclick=()=>{const v=+(q('input[name=lpto]:checked',m)||{}).value||10,r=q('#lpToR',m).value.trim();closeModal();memberAct(sid,uid,'timeout',{minutes:v,reason:r})}}
function banModal(sid,uid){const D=[[0,'Définitif'],[60,'1 heure'],[1440,'24 heures'],[10080,'7 jours'],[43200,'30 jours']];
  const m=modal(`<h2>Bannir ${E(dname(prof(uid)))}</h2><p class="sub">Ce membre sera retiré du serveur et ne pourra plus le rejoindre pendant la durée choisie.</p><label class="f">Durée</label><div class="lpChips">${D.map((d,i)=>`<label class="lpChip"><input type="radio" name="lpban" value="${d[0]}"${i===0?' checked':''}><span>${d[1]}</span></label>`).join('')}</div><label class="f">Raison (facultatif)</label><input class="in" id="lpBanR" maxlength="500"><div class="row end"><button class="btn sec" data-x>Annuler</button><button class="btn danger" data-ok>Bannir</button></div>`);
  q('[data-x]',m).onclick=closeModal;q('[data-ok]',m).onclick=()=>{const v=+(q('input[name=lpban]:checked',m)||{}).value||0,r=q('#lpBanR',m).value.trim();closeModal();memberAct(sid,uid,'ban',{minutes:v,reason:r})}}
function moveModal(sid,uid,from){const vcs=(S.channels[sid]||[]).filter(c=>c.type==='voice'&&c.id!==from);if(!vcs.length)return say('Aucun autre salon vocal','bad');
  const m=modal(`<h2>Déplacer ${E(dname(prof(uid)))}</h2><div class="list">${vcs.map(c=>`<button class="item" data-to="${E(c.id)}">${sv(I.vol,18)}<span class="nm">${E(c.name)}</span></button>`).join('')}</div>`);
  m.onclick=e=>{const b=e.target.closest('[data-to]');if(b){closeModal();vmSend(sid,{a:'move',to:uid,ch:b.dataset.to})}}}
function rolesModal(sid,uid){const draw=()=>{const set=(R.mr[sid]||{})[uid]||new Set(),rs=sortedRoles(sid).filter(r=>!r.is_default);
    return `<h2>Rôles de ${E(nickOf(sid,uid)||dname(prof(uid)))}</h2>${rs.length?`<div class="lpRoleChecks">${rs.map(r=>`<label class="lpRC${lockedRole(r)?' off':''}"><input type="checkbox" data-rid="${r.id}"${set.has(r.id)?' checked':''}${lockedRole(r)?' disabled':''}><i class="lpDot" style="background:${r.color||'#99aab5'}"></i><span>${E(r.name)}</span>${r.icon?`<span class="lpRIc">${roleIconHTML(r.icon)}</span>`:''}${lockedRole(r)?sv(I.lock,13):''}</label>`).join('')}</div>`:'<p class="sub">Aucun rôle pour le moment. Crée-en un dans Paramètres du serveur → Rôles.</p>'}<div class="row end"><button class="btn sec" data-lpopen>Gérer les rôles</button><button class="btn" data-x>Terminé</button></div>`};
  const m=modal(draw());const bind=()=>{q('[data-x]',m).onclick=closeModal;q('[data-lpopen]',m).onclick=()=>{closeModal();openServerSettings('roles')}};bind();
  m.onchange=async e=>{const c=e.target.closest('[data-rid]');if(!c)return;c.disabled=true;const{error}=await sb.rpc('lapid_role_member',{p_role:c.dataset.rid,p_user:uid,p_on:c.checked});if(error){say(errMsg(error),'bad');c.checked=!c.checked}else{const set=(R.mr[sid]=R.mr[sid]||{})[uid]=(R.mr[sid][uid]||new Set());c.checked?set.add(c.dataset.rid):set.delete(c.dataset.rid);refreshUI(sid)}c.disabled=false}}
if(typeof openProfile==='function'){const _op=openProfile;openProfile=function(uid){const r=_op.apply(this,arguments);setTimeout(()=>popRoles(uid),40);return r}}
function popRoles(uid){const sid=S.serverId,pop=q('#pop5');if(!sid||!pop||q('.lpPopRoles',pop))return;const rs=userRoles(sid,uid).sort((a,b)=>b.position-a.position),canM=has(sp(sid),P.MANAGE_ROLES);if(!rs.length&&!canM)return;
  const d=document.createElement('div');d.className='lpPopRoles';d.innerHTML=`<b>Rôles</b><div>${rs.map(r=>`<span class="lpChipR"><i class="lpDot" style="background:${r.color||'#99aab5'}"></i>${r.icon?`<span class="lpRIc">${roleIconHTML(r.icon)}</span>`:''}${E(r.name)}</span>`).join('')}${canM?'<button class="lpChipR lpAddR" data-lpaddr title="Gérer les rôles">+</button>':''}</div>`;
  const nk=nickOf(sid,uid);if(nk){const n=document.createElement('div');n.className='lpPopNick';n.textContent='Pseudo sur ce serveur : '+nk;d.prepend(n)}
  const host=q('.pcBody',pop)||pop;host.append(d);const a=q('[data-lpaddr]',d);if(a)a.onclick=e=>{e.stopPropagation();rolesModal(sid,uid)}}

/* ---------- creation de salon ---------- */
function createChannelModal(type,cat){const s=typeof curServer==='function'&&curServer();if(!s)return Promise.resolve(false);const p=sp(s.id);if(!has(p,P.MANAGE_CH)){say('Il te faut la permission « Gérer les salons »','bad');return Promise.resolve(false)}
  const cats=[...new Set((S.channels[s.id]||[]).map(c=>c.category).filter(Boolean))],canR=has(p,P.MANAGE_ROLES),rs=sortedRoles(s.id).filter(r=>!r.is_default&&!lockedRole(r));
  return new Promise(res=>{const m=modal(`<h2>Créer un salon</h2><p class="sub">${cat?'dans '+E(cat):'dans '+E(s.name)}</p>
   <label class="f">Type de salon</label><div class="lpTypes"><label class="lpType"><input type="radio" name="lpct" value="text"${type!=='voice'?' checked':''}><span class="lpTI">${sv(I.hash,24)}</span><span><b>Texte</b><small>Messages, images, GIF, avis, blagues et embeds</small></span></label><label class="lpType"><input type="radio" name="lpct" value="voice"${type==='voice'?' checked':''}><span class="lpTI">${sv(I.vol,24)}</span><span><b>Vocal</b><small>Voix, vidéo, partage d'écran et soundboard</small></span></label></div>
   <label class="f">Nom du salon</label><div class="lpNameIn"><span>${sv(I.hash,18)}</span><input class="in" id="lpcN" maxlength="40" placeholder="nouveau-salon"></div>
   <label class="f">Catégorie (facultatif)</label><input class="in" id="lpcC" maxlength="32" list="lpcCats" value="${E(cat||'')}" placeholder="ex. Gaming"><datalist id="lpcCats">${cats.map(c=>`<option value="${E(c)}">`).join('')}</datalist>
   ${canR?`<div class="lpPrivRow"><div>${sv(I.lock,18)}<span><b>Salon privé</b><small>Seuls les rôles choisis (et les administrateurs) pourront voir ce salon.</small></span></div><button type="button" class="lpTog" data-lppriv role="switch"><i></i></button></div><div class="lpRoleChecks" id="lpcRoles" hidden>${rs.map(r=>`<label class="lpRC"><input type="checkbox" value="${r.id}"><i class="lpDot" style="background:${r.color||'#99aab5'}"></i><span>${E(r.name)}</span></label>`).join('')||'<p class="sub">Aucun rôle disponible : seuls les administrateurs verront ce salon.</p>'}</div>`:''}
   <p class="lpErr" hidden></p><div class="row end"><button class="btn sec" data-x>Annuler</button><button class="btn" data-ok>Créer le salon</button></div>`,true);
   const n=q('#lpcN',m),ok=q('[data-ok]',m),err=q('.lpErr',m),pv=q('[data-lppriv]',m);setTimeout(()=>n.focus(),30);
   m.onchange=()=>{const t=(q('input[name=lpct]:checked',m)||{}).value;q('.lpNameIn span',m).innerHTML=sv(t==='voice'?I.vol:I.hash,18)};
   if(pv)pv.onclick=()=>{pv.classList.toggle('on');q('#lpcRoles',m).hidden=!pv.classList.contains('on')};
   q('[data-x]',m).onclick=()=>{closeModal();res(false)};
   const go=async()=>{if(ok.disabled)return;const t=(q('input[name=lpct]:checked',m)||{}).value||'text',name=n.value.trim(),category=q('#lpcC',m).value.trim()||null;if(!name){err.textContent='Donne un nom au salon';err.hidden=false;return}
     ok.disabled=true;ok.textContent='Création…';err.hidden=true;
     try{const{data,error}=await sb.rpc('lapid_create_channel',{p_server:s.id,p_name:name,p_type:t,p_category:category});if(error)throw error;const cid=data&&data.id;
       if(cid&&pv&&pv.classList.contains('on')){const d=defRole(s.id);const chosen=new Set(qa('#lpcRoles input:checked',m).map(i=>i.value));if(sp(s.id)!==ALL)userRoles(s.id,me()).forEach(r=>chosen.add(r.id));
         if(d){const r1=await sb.rpc('lapid_overwrite_set',{p_channel:cid,p_role:d.id,p_allow:0,p_deny:1});if(r1.error)throw r1.error}
         for(const rid of chosen){const r2=await sb.rpc('lapid_overwrite_set',{p_channel:cid,p_role:rid,p_allow:1,p_deny:0});if(r2.error)throw r2.error}}
       closeModal();say(t==='voice'?'Salon vocal créé':'Salon créé');await reloadServers();await loadRoles(s.id,true);const c=cid&&chanById(cid);if(c&&t!=='voice')openChannel(c);res(true)}
     catch(x){err.textContent='Création impossible : '+errMsg(x);err.hidden=false;ok.disabled=false;ok.textContent='Créer le salon'}};
   ok.onclick=go;n.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();go()}}})}
createChannel=createChannelModal;
ACT.lpAddch=a=>createChannelModal(a.dataset.type||'text',a.dataset.cat||'');
ACT.addch=ACT.lpAddch;
async function deleteChannel(ch){if(!await confirmBox('Supprimer le salon','« '+ch.name+' » et tous ses messages seront supprimés définitivement.','Supprimer'))return false;
  if(V.chanId===ch.id){try{await leaveVoice(true)}catch(e){}}const{error}=await sb.rpc('lapid_delete_server_channel',{p_channel:ch.id});if(error){say(errMsg(error),'bad');return false}say('Salon supprimé');await reloadServers();return true}

/* =====================================================================
   PARAMETRES (serveur et salon) : plein ecran, facon Discord
   ===================================================================== */
const SS={open:false,kind:null,sid:null,page:null,roleId:null,tab:'display',draft:null,orig:null,chId:null,owSel:null,owDraft:null,owOrig:null,emo:false,preview:false,cache:{}};
const snap=o=>JSON.stringify(o,(k,v)=>typeof v==='bigint'?v.toString():v);
const dirty=()=>!!(SS.open&&((SS.draft&&snap(SS.draft)!==snap(SS.orig))||(SS.owDraft&&snap(SS.owDraft)!==snap(SS.owOrig))));
function closeSS(force){if(!force&&dirty()){shakeSave();return}const o=q('#lpSS');if(o)o.remove();document.body.classList.remove('lpOpen');Object.assign(SS,{open:false,draft:null,orig:null,owDraft:null,owOrig:null,emo:false,preview:false})}
function shakeSave(){const b=q('#lpSS .lpSave');if(b){b.classList.remove('shake');void b.offsetWidth;b.classList.add('shake','show')}}
function shellEl(){let o=q('#lpSS');if(o)return o;o=document.createElement('div');o.id='lpSS';o.className='lpShell';o.innerHTML='<aside class="lpNav"><div class="lpNavIn"></div></aside><main class="lpMain"><div class="lpPage"></div><div class="lpSave"><span>Attention — il reste des modifications non enregistrées !</span><div><button class="lpLink" data-lp="reset">Réinitialiser</button><button class="btn lpOk" data-lp="save">Enregistrer les modifications</button></div></div><button class="lpEsc" data-lp="close" title="Fermer (Échap)"><span>'+sv(I.x,20)+'</span><small>ÉCHAP</small></button></main>';
  document.body.append(o);document.body.classList.add('lpOpen');bindShell(o);return o}
function renderSS(){if(!SS.open)return;const o=shellEl(),nav=q('.lpNavIn',o),pg=q('.lpPage',o);try{if(SS.kind==='server'){nav.innerHTML=SS.page==='role'?navRole():navServer();pg.innerHTML=pageServer()}else{nav.innerHTML=navChannel();pg.innerHTML=pageChannel()}}catch(e){console.error(e);pg.innerHTML='<p class="empty">Erreur d\'affichage : '+E(e.message)+'</p>'}updDirty();afterRender()}
function updDirty(){const b=q('#lpSS .lpSave');if(b)b.classList.toggle('show',dirty())}
const sw=(on,act,val,dis)=>`<button type="button" class="lpTog${on?' on':''}" data-lp="${act}" data-v="${E(val)}" role="switch" aria-checked="${!!on}"${dis?' disabled':''}><i></i></button>`;
const navI=(page,label,on,extra='')=>`<button class="lpNavI${on?' on':''}" data-lp="nav" data-v="${page}"${extra}>${label}</button>`;

/* ---------- serveur ---------- */
function openServerSettings(page){const s=typeof curServer==='function'&&curServer();if(!s)return;if(SS.open&&dirty())return shakeSave();
  Object.assign(SS,{open:true,kind:'server',sid:s.id,page:page||firstPage(s.id),roleId:null,draft:null,orig:null,owDraft:null,owOrig:null,cache:{}});
  Promise.all([S.members[s.id]?null:loadMembers(s.id),loadRoles(s.id)]).then(()=>{if(SS.open&&SS.sid===s.id&&!dirty())renderSS()});initPage();renderSS()}
serverSettings=openServerSettings;ACT.srvset=()=>openServerSettings();
function firstPage(sid){const p=sp(sid);if(has(p,P.MANAGE_SRV))return'overview';if(has(p,P.MANAGE_ROLES))return'roles';return'profile'}
function navServer(){const s=srv(SS.sid);if(!s)return'';const p=sp(s.id),own=s.owner_id===me(),pg=SS.page;let h=`<div class="lpNavH">${E(s.name)}</div>`;
  if(has(p,P.MANAGE_SRV))h+=navI('overview','Vue d\'ensemble',pg==='overview');
  if(has(p,P.MANAGE_ROLES))h+=navI('roles','Rôles',pg==='roles');
  if(has(p,P.EXPR))h+=navI('emojis','Émojis',pg==='emojis');
  h+=navI('profile','Mon profil de serveur',pg==='profile');
  const memb=[P.KICK,P.BAN,P.MODERATE,P.MANAGE_ROLES,P.MANAGE_NICK].some(b=>has(p,b));
  h+='<div class="lpNavH">Gestion des membres</div>';if(memb)h+=navI('members','Membres',pg==='members');if(has(p,P.INVITE))h+=navI('invites','Invitations',pg==='invites');if(has(p,P.BAN))h+=navI('bans','Bannissements',pg==='bans');
  if(has(p,P.AUDIT)||has(p,P.INSIGHTS)){h+='<div class="lpNavH">Modération</div>';if(has(p,P.AUDIT))h+=navI('audit','Journal d\'audit',pg==='audit');if(has(p,P.INSIGHTS))h+=navI('insights','Statistiques',pg==='insights')}
  h+=navI('security','Chiffrement',pg==='security');
  h+=`<div class="lpNavSep"></div><button class="lpNavI lpDanger" data-lp="${own?'srvDelete':'srvLeave'}">${own?'Supprimer le serveur':'Quitter le serveur'}${sv(I.trash,16)}</button>`;return h}
function initPage(){SS.draft=null;SS.orig=null;SS.emo=false;const s=srv(SS.sid);if(SS.kind!=='server'||!s)return;
  if(SS.page==='overview'){SS.draft={name:s.name,icon:s.icon_url||''};SS.orig=Object.assign({},SS.draft)}
  else if(SS.page==='profile'){SS.draft={nick:nickOf(s.id,me())||''};SS.orig=Object.assign({},SS.draft)}
  else if(SS.page==='role'){const r=roleById(SS.roleId);if(r){SS.draft={name:r.name,color:r.color||'',color2:r.color2||'',style:r.style||'solid',icon:r.icon||'',hoist:!!r.hoist,mentionable:!!r.mentionable,permissions:B(r.permissions)};SS.orig=Object.assign({},SS.draft)}}
  if(['bans','audit','insights'].includes(SS.page))loadPageData(SS.page)}
async function loadPageData(pg){const sid=SS.sid;let d=null;
  if(pg==='bans'){const r=await sb.from('server_bans').select('*').eq('server_id',sid).order('created_at',{ascending:false});d=r.error?{err:r.error.message}:r.data||[];if(Array.isArray(d))await loadProfiles(d.map(b=>b.user_id).concat(d.map(b=>b.banned_by)).filter(Boolean))}
  if(pg==='audit'){const r=await sb.from('server_audit_log').select('*').eq('server_id',sid).order('created_at',{ascending:false}).limit(150);d=r.error?{err:r.error.message}:r.data||[];if(Array.isArray(d))await loadProfiles(d.map(a=>a.actor).concat(d.map(a=>/^[0-9a-f-]{36}$/.test(a.target||'')?a.target:null)).filter(Boolean))}
  if(pg==='insights'){const r=await sb.rpc('lapid_server_insights',{p_server:sid});d=r.error?{err:r.error.message}:r.data}
  SS.cache[pg]=d;if(SS.open&&SS.page===pg&&SS.sid===sid)renderSS()}
function pageServer(){const s=srv(SS.sid);if(!s)return'<p class="empty">Serveur introuvable.</p>';const p=sp(s.id);
  switch(SS.page){
  case'overview':{const d=SS.draft||{},u=d.icon;return `<h2 class="lpH">Vue d'ensemble du serveur</h2><div class="lpOver"><div class="lpSrvIc"${u?` style="background-image:url('${E(u)}')"`:''}>${u?'':E((s.name||'?').slice(0,2).toUpperCase())}</div><div><p class="lpSub">Une image carrée d'au moins 128×128 pixels est conseillée.</p><div class="row"><button class="btn sec" data-lp="srvIcon">Changer l'icône</button>${u?'<button class="lpLink" data-lp="srvIconRm">Retirer</button>':''}</div></div></div><label class="lpL">Nom du serveur</label><input class="in lpIn" data-f="name" maxlength="50" value="${E(d.name)}">`}
  case'roles':return pageRoles();
  case'role':return pageRole();
  case'emojis':{const em=(S.assets[s.id]||[]);return `<h2 class="lpH">Émojis</h2><p class="lpSub">Ajoute des émojis personnalisés que tout le monde pourra utiliser sur ce serveur avec <code>:nom:</code>. Les émojis classiques s'affichent avec OpenMoji.</p><button class="btn" data-lp="emoAdd">Importer un émoji</button><div class="lpTblH lpEmoH"><span>Image</span><span>Nom</span><span></span></div>${em.map(a=>`<div class="lpEmoRow"><img src="${E(a.url||a.image_url)}" alt=""><code>:${E(a.name)}:</code><button class="lpSq" data-lp="emoDel" data-id="${E(a.id)}" title="Supprimer">${sv(I.trash,18)}</button></div>`).join('')||'<p class="empty">Aucun émoji pour le moment.</p>'}`}
  case'profile':{const d=SS.draft||{},can=has(p,P.NICK);return `<h2 class="lpH">Mon profil de serveur</h2><p class="lpSub">Ton pseudo n'apparaît que sur « ${E(s.name)} ».</p><label class="lpL">Pseudo sur ce serveur</label><input class="in lpIn" data-f="nick" maxlength="32" placeholder="${E(dname(S.me))}" value="${E(d.nick)}"${can?'':' disabled'}>${can?'':'<p class="lpNote">Tu n\'as pas la permission « Changer de pseudo » sur ce serveur.</p>'}${userRoles(s.id,me()).length?`<label class="lpL">Mes rôles</label><div class="lpChipsR">${userRoles(s.id,me()).sort((a,b)=>b.position-a.position).map(r=>`<span class="lpChipR"><i class="lpDot" style="background:${r.color||'#99aab5'}"></i>${E(r.name)}</span>`).join('')}</div>`:''}`}
  case'members':return pageMembers();
  case'invites':{const link=typeof inviteLink==='function'?inviteLink(s):s.invite_code;return `<h2 class="lpH">Invitations</h2><p class="lpSub">Partage ce lien pour inviter des amis sur « ${E(s.name)} ». Les personnes bannies ne peuvent pas l'utiliser.</p><div class="lpInv"><input class="in" readonly value="${E(link)}"><button class="btn" data-lp="copyInv">Copier</button></div><p class="lpHint">Code : <code>${E(s.invite_code||'')}</code></p>`}
  case'bans':{const d=SS.cache.bans;if(!d)return'<h2 class="lpH">Bannissements</h2><p class="empty">Chargement…</p>';if(d.err)return`<h2 class="lpH">Bannissements</h2><p class="empty">${E(d.err)}</p>`;
    return `<h2 class="lpH">Bannissements</h2><p class="lpSub">${d.length} membre${d.length>1?'s':''} banni${d.length>1?'s':''}.</p>${d.map(b=>{const u=prof(b.user_id),exp=b.expires_at&&new Date(b.expires_at);return `<div class="lpBan">${avHTML(u,'s')}<div><b>${E(dname(u))}</b><small>${E(b.reason||'Aucune raison')} · ${exp?(exp<new Date()?'expiré':'jusqu\'au '+exp.toLocaleString('fr-FR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})):'définitif'}${b.banned_by?' · par '+E(dname(prof(b.banned_by))):''}</small></div><button class="btn sec sm" data-lp="unban" data-id="${E(b.user_id)}">Révoquer</button></div>`}).join('')||'<p class="empty">Personne n\'est banni. 🎉</p>'}`}
  case'audit':return pageAudit();
  case'insights':return pageInsights();
  case'security':return `<h2 class="lpH">Chiffrement</h2><div class="lpCard"><p>🔒 Les messages de ce serveur sont chiffrés de bout en bout. La clé est transmise automatiquement aux nouveaux membres par les membres en ligne.</p>${s.owner_id===me()?'<button class="btn sec" data-lp="rekey" style="margin-top:12px">Réinitialiser la clé</button>':''}</div><p class="lpHint">Les rôles, permissions, pseudos de serveur et le journal d'audit ne sont pas chiffrés : le serveur en a besoin pour appliquer les règles.</p>`;
  default:return'<p class="empty">Choisis une section.</p>'}}
function pageRoles(){const sid=SS.sid,rs=sortedRoles(sid).filter(r=>!r.is_default),d=defRole(sid);if(!R.ld[sid])return'<h2 class="lpH">Rôles</h2><p class="empty">Chargement…</p>';
  return `<h2 class="lpH">Rôles</h2><p class="lpSub">Utilise les rôles pour regrouper les membres de ton serveur et leur attribuer des permissions.</p>
  ${d?`<button class="lpDefCard" data-lp="editRole" data-id="${d.id}"><span class="lpDefIc">${sv(I.users,22)}</span><span class="lpDefT"><b>Permissions par défaut</b><small>@everyone · s'applique à tous les membres du serveur</small></span>${sv(I.chevR,22)}</button>`:''}
  <div class="lpBar"><label class="lpSearch">${sv(I.search,18)}<input data-filter=".lpRoleRow" placeholder="Rechercher des rôles"></label><button class="btn" data-lp="newRole">Créer un rôle</button></div>
  <p class="lpHint">Les membres prennent la couleur de leur rôle le plus haut dans cette liste. Glisse les rôles pour les réordonner.</p>
  <div class="lpTblH"><span>Rôles — ${rs.length}</span><span>Membres</span><span></span></div>
  <div class="lpRoleList">${rs.map(r=>{const lk=lockedRole(r);return `<div class="lpRoleRow" data-rid="${r.id}" data-key="${E(r.name.toLowerCase())}"${lk?'':' draggable="true"'}><span class="lpGrip">${lk?'':sv(I.grip,16)}</span><span class="lpShield" style="color:${r.color||'#99aab5'}">${r.icon?`<span class="lpRIc">${roleIconHTML(r.icon)}</span>`:sv(I.shield,24)}</span><span class="lpRName">${E(r.name)}${lk?`<span class="lpLock" title="Ce rôle est au niveau ou au-dessus du tien">${sv(I.lock,14)}</span>`:''}</span><span class="lpRCount">${roleCount(r)} ${sv(I.person,16)}</span><span class="lpRAct"><button class="lpSq" data-lp="editRole" data-id="${r.id}" title="${lk?'Voir':'Modifier'}">${sv(lk?I.eye:I.pencil,18)}</button><button class="lpSq" data-lp="roleMenu" data-id="${r.id}" title="Plus">${sv(I.dots,18)}</button></span></div>`}).join('')||'<p class="empty">Aucun rôle. Crée le premier !</p>'}</div>`}
function navRole(){const sid=SS.sid,canM=has(sp(sid),P.MANAGE_ROLES);return `<div class="lpNavTop"><button class="lpBack" data-lp="backRoles">${sv(I.back,20)}<span>Retour</span></button>${canM?`<button class="lpIb" data-lp="newRole" title="Créer un rôle">${sv(I.plus,20)}</button>`:''}</div>`+sortedRoles(sid).map(r=>`<button class="lpNavI lpNavR${SS.roleId===r.id?' on':''}" data-lp="editRole" data-id="${r.id}"><i class="lpDot" style="background:${r.is_default?'#99aab5':(r.color||'#99aab5')}"></i>${lockedRole(r)?sv(I.lock,13):''}<span>${E(r.name)}</span></button>`).join('')}
function stylePrev(k,d){if(k==='gradient')return `class="lpRoleG" style="--c1:${d.color||'#ff7a1f'};--c2:${d.color2||'#9b59b6'}"`;if(k==='holographic')return'class="lpRoleH"';return `class="lpRole" style="color:${d.color||'#e8e8ee'}"`}
function swatches(f,val,dis){val=(val||'').toLowerCase();const D=dis?' disabled':'';return `<div class="lpSwatch"><button class="lpBig lpDefC${!val?' on':''}" data-lp="setColor" data-f="${f}" data-v="" title="Couleur par défaut"${D}>${!val?sv(I.check,22):''}</button><label class="lpBig lpCustom${val&&!PAL.includes(val)?' on':''}" style="background:${val||'#4f545c'}" title="Couleur personnalisée">${sv(I.pencil,14)}<input type="color" data-fc="${f}" value="${val||'#ff7a1f'}"${D}></label><div class="lpPal">${PAL.map(c=>`<button style="background:${c}" data-lp="setColor" data-f="${f}" data-v="${c}" title="${c}"${D}>${val===c?sv(I.check,16):''}</button>`).join('')}</div></div>`}
function pageRole(){const r=roleById(SS.roleId),sid=SS.sid;if(!r||!SS.draft)return'<p class="empty">Rôle introuvable.</p>';const d=SS.draft,lk=lockedRole(r)||!has(sp(sid),P.MANAGE_ROLES),mine=sp(sid),D=lk?' disabled':'';
  if(r.is_default)SS.tab='perms';const cnt=roleCount(r);const tabs=r.is_default?[['perms','Permissions']]:[['display','Affichage'],['perms','Permissions'],['members','Gérer les membres ('+cnt+')']];
  let h=`<div class="lpRHead"><h2 class="lpH2">Modifier le rôle — ${E(r.is_default?'@everyone':(d.name||r.name))}</h2>${!r.is_default&&!lk?`<button class="lpIb" data-lp="roleMenu" data-id="${r.id}" title="Plus">${sv(I.dots,20)}</button>`:''}</div>`;
  if(lk)h+='<div class="lpNote">🔒 Ce rôle est au niveau ou au-dessus de ton rôle le plus élevé : tu peux le consulter mais pas le modifier.</div>';
  if(r.is_default)h+='<p class="lpSub">Ces permissions s\'appliquent à tous les membres du serveur, sauf si un salon les remplace.</p>';
  h+=`<div class="lpTabs">${tabs.map(t=>`<button class="lpTab${SS.tab===t[0]?' on':''}" data-lp="tab" data-v="${t[0]}">${t[1]}</button>`).join('')}</div>`;
  if(SS.tab==='display'){
    h+=`<label class="lpL">Nom du rôle <em>*</em></label><input class="in lpIn" data-f="name" maxlength="100" value="${E(d.name)}"${D}><hr class="lpHr">
    <label class="lpL">Style du rôle</label><div class="lpStyles">${[['solid','Uni'],['gradient','Dégradé'],['holographic','Holographique']].map(([k,l])=>`<button class="lpStyle${d.style===k?' on':''}" data-lp="setStyle" data-v="${k}"${D}><div class="lpStyPrev">${avHTML(S.me,'s')}<div><b ${stylePrev(k,d)}>${E(dname(S.me))}</b><small>Lapid, c'est la base</small></div></div><span>${l}</span></button>`).join('')}</div>
    <div class="lpFree"><span>✨</span><div><b>Tous les styles de rôle sont gratuits</b><small>Dégradé et holographique inclus, sans boost ni abonnement.</small></div></div>
    <label class="lpL">Couleur du rôle${d.style==='gradient'?' principale':''} <em>*</em></label><p class="lpSub2">Les membres prennent la couleur de leur rôle le plus haut dans la liste des rôles.</p>${swatches('color',d.color,lk)}
    ${d.style==='gradient'?`<label class="lpL">Couleur secondaire</label>${swatches('color2',d.color2,lk)}`:''}${d.style==='holographic'?'<p class="lpHint">Le style holographique utilise un arc-en-ciel animé, la couleur sert pour la pastille du rôle.</p>':''}<hr class="lpHr">
    <label class="lpL">Icône du rôle</label><p class="lpSub2">Choisis un émoji ou importe une image (64×64 minimum conseillé). Les membres affichent l'icône de leur rôle le plus haut.</p>
    <div class="lpIconRow"><div class="lpIconPrev">${d.icon?roleIconHTML(d.icon):sv(I.shield,30)}</div><button class="btn sec sm" data-lp="iconEmoji"${D}>Choisir un émoji</button><button class="btn sec sm" data-lp="iconUpload"${D}>Importer une image</button>${d.icon?`<button class="lpLink" data-lp="iconClear"${D}>Retirer</button>`:''}</div>
    ${SS.emo&&!lk?`<div class="lpEmoGrid">${EMO.map(e=>`<button data-lp="iconPick" data-v="${e}">${e}</button>`).join('')}</div>`:''}<hr class="lpHr">
    <div class="lpPerm"><div><b>Afficher les membres de ce rôle séparément</b><p>Ils apparaissent dans leur propre groupe dans la liste des membres.</p></div>${sw(d.hoist,'setBool','hoist',lk)}</div>
    <div class="lpPerm"><div><b>Permettre à tout le monde de @mentionner ce rôle</b><p>Les membres de ce rôle seront notifiés quand quelqu'un écrit @${E(d.name||'rôle')}.</p></div>${sw(d.mentionable,'setBool','mentionable',lk)}</div>`}
  else if(SS.tab==='perms'){
    h+=`<div class="lpBar"><label class="lpSearch">${sv(I.search,18)}<input data-filter=".lpPerm" placeholder="Rechercher des permissions"></label></div>`;
    SECS.forEach(([t,list],i)=>{h+=`<div class="lpPermSec"><div class="lpPermSecH"><h3>${t}</h3>${i===0&&!lk?'<button class="lpLink" data-lp="clearPerms">Effacer les permissions</button>':''}</div>`+list.map(([k,l,desc])=>{const bit=P[k],on=has(d.permissions,bit),can=!lk&&(mine===ALL||has(mine,bit));return `<div class="lpPerm" data-key="${E((l+' '+desc).toLowerCase())}"><div><b>${l}</b><p>${desc}</p>${k==='ADMIN'&&on?'<p class="lpWarn">⚠️ Les membres avec ce rôle ont toutes les permissions et ignorent les restrictions des salons.</p>':''}</div>${sw(on,'perm',k,!can)}</div>`}).join('')+'</div>'})}
  else{const set=new Set(Object.entries(R.mr[sid]||{}).filter(([,s])=>s.has(r.id)).map(([u])=>u));
    h+=`<div class="lpBar"><label class="lpSearch">${sv(I.search,18)}<input data-filter=".lpMRow" placeholder="Rechercher des membres"></label>${lk?'':'<button class="btn" data-lp="addMembers">Ajouter des membres</button>'}</div>`+[...set].map(uid=>{const u=prof(uid);return `<div class="lpMRow" data-key="${E((dname(u)+' '+u.username).toLowerCase())}">${avHTML(u,'s')}<div><b>${E(nickOf(sid,uid)||dname(u))}</b><small>${E(u.username)}</small></div>${lk?'':`<button class="lpSq" data-lp="rmMember" data-id="${E(uid)}" title="Retirer du rôle">${sv(I.x,16)}</button>`}</div>`}).join('')+(set.size?'':'<p class="empty">Personne n\'a ce rôle.</p>')}
  return h}
function pageMembers(){const sid=SS.sid,p=sp(sid),mem=(S.members[sid]||[]).slice().sort((a,b)=>topPos(sid,b.user_id)-topPos(sid,a.user_id)),s=srv(sid);
  return `<h2 class="lpH">Membres du serveur</h2><p class="lpSub">${mem.length} membre${mem.length>1?'s':''}. Clic droit sur un membre (ici ou ailleurs) pour plus d'actions.</p><div class="lpBar"><label class="lpSearch">${sv(I.search,18)}<input data-filter=".lpMemRow" placeholder="Rechercher des membres"></label></div>
  <div class="lpTblH lpMemH"><span>Nom</span><span>Membre depuis</span><span>Rôles</span><span></span></div>${mem.map(m=>{const u=prof(m.user_id),rs=userRoles(sid,m.user_id).sort((a,b)=>b.position-a.position);
    return `<div class="lpMemRow" data-key="${E((dname(u)+' '+u.username+' '+(m.nickname||'')).toLowerCase())}" data-uid="${E(m.user_id)}">${avHTML(u,'s')}<div class="lpMN"><b data-lpname="${E(m.user_id)}">${E(m.nickname||dname(u))}</b><small>${E(u.username)}${s&&s.owner_id===m.user_id?' · 👑 propriétaire':''}${timedOut(sid,m.user_id)?' · ⏳ exclu':''}</small></div><span class="lpMD">${m.joined_at?new Date(m.joined_at).toLocaleDateString('fr-FR',{day:'numeric',month:'short',year:'numeric'}):''}</span><div class="lpChipsR">${rs.map(r=>`<span class="lpChipR"><i class="lpDot" style="background:${r.color||'#99aab5'}"></i>${E(r.name)}</span>`).join('')}${has(p,P.MANAGE_ROLES)?`<button class="lpChipR lpAddR" data-lp="memRoles" data-id="${E(m.user_id)}" title="Gérer les rôles">+</button>`:''}</div><button class="lpSq" data-lp="memMenu" data-id="${E(m.user_id)}" title="Actions">${sv(I.dots,18)}</button></div>`}).join('')}`}
const AUD={channel_create:'a créé le salon',channel_delete:'a supprimé le salon',channel_update:'a modifié le salon',overwrite_update:'a modifié les permissions du salon',role_create:'a créé le rôle',role_update:'a modifié le rôle',role_delete:'a supprimé le rôle',role_reorder:'a réordonné les rôles',member_role_add:'a ajouté un rôle à',member_role_remove:'a retiré un rôle à',member_kick:'a expulsé',member_ban:'a banni',member_unban:'a révoqué le bannissement de',member_timeout:'a exclu temporairement',member_nick:'a changé le pseudo de',server_update:'a modifié le serveur',message_delete:'a supprimé un message de'};
const AUD_IC={channel:'#️⃣',overwrite:'🔐',role:'🛡️',member:'👤',server:'⚙️',message:'🗑️'};
function pageAudit(){const d=SS.cache.audit;if(!d)return'<h2 class="lpH">Journal d\'audit</h2><p class="empty">Chargement…</p>';if(d.err)return `<h2 class="lpH">Journal d'audit</h2><p class="empty">${E(d.err)}</p>`;
  const tgt=a=>{const t=a.target||'',det=a.details||{};if(/^member_|^message_/.test(a.action))return'<b>'+E(dname(prof(t)))+'</b>';if(a.action.startsWith('channel_')||a.action==='overwrite_update'){const c=chanById(t);return'<b>#'+E(c?c.name:(det.name||'salon supprimé'))+'</b>'+(det.role?' pour '+E(det.role):'')}if(a.action.startsWith('role_')&&a.action!=='role_reorder')return'<b>'+E(det.name||'')+'</b>';return''};
  const extra=a=>{const det=a.details||{},x=[];if(det.role&&a.action.startsWith('member_role'))x.push('rôle '+E(det.role));if(det.reason)x.push('raison : '+E(det.reason));if(det.minutes)x.push(a.action==='member_ban'?'pendant '+fmtS(det.minutes*60):'pendant '+fmtS(det.minutes*60));if(a.action==='member_timeout'&&!det.minutes)x.push('exclusion retirée');if(det.nick!==undefined)x.push(det.nick?'→ '+E(det.nick):'pseudo retiré');if(det.name&&a.action==='server_update')x.push('nom → '+E(det.name));return x.length?'<small>'+x.join(' · ')+'</small>':''};
  return `<h2 class="lpH">Journal d'audit</h2><p class="lpSub">Les 150 dernières actions de gestion et de modération.</p><div class="lpBar"><label class="lpSearch">${sv(I.search,18)}<input data-filter=".lpAud" placeholder="Filtrer (membre, action, salon…)"></label></div>${d.map(a=>{const u=prof(a.actor),line=`<b>${E(dname(u))}</b> ${AUD[a.action]||E(a.action)} ${tgt(a)}`;return `<div class="lpAud" data-key="${E(line.replace(/<[^>]+>/g,'').toLowerCase())}"><span class="lpAudI">${AUD_IC[a.action.split('_')[0]]||'•'}</span>${avHTML(u,'s')}<div><p>${line}</p>${extra(a)}</div><time>${ago(a.created_at)}</time></div>`}).join('')||'<p class="empty">Aucune action enregistrée pour le moment.</p>'}`}
function pageInsights(){const d=SS.cache.insights;if(!d)return'<h2 class="lpH">Statistiques</h2><p class="empty">Chargement…</p>';if(d.err)return `<h2 class="lpH">Statistiques</h2><p class="empty">${E(d.err)}</p>`;
  const days=d.days||[],mx=Math.max(1,...days.map(x=>x.n)),chs=d.channels||[],cm=Math.max(1,...chs.map(x=>x.n));
  return `<h2 class="lpH">Statistiques du serveur</h2><p class="lpSub">Seuls des nombres sont calculés : le contenu des messages reste chiffré.</p><div class="lpStats"><div><b>${d.members}</b><span>membres</span></div><div><b>+${d.joined30}</b><span>arrivées (30 j)</span></div><div><b>${d.msgs7}</b><span>messages (7 j)</span></div><div><b>${d.active7}</b><span>membres actifs (7 j)</span></div></div>
  <h3 class="lpH3">Messages par jour (14 derniers jours)</h3><div class="lpChart">${days.map(x=>`<div class="lpBarC" title="${E(x.d)} : ${x.n} message${x.n>1?'s':''}"><i style="height:${Math.round(x.n/mx*100)}%"></i><span>${new Date(x.d+'T12:00:00').toLocaleDateString('fr-FR',{day:'numeric'})}</span></div>`).join('')}</div>
  <h3 class="lpH3">Salons les plus actifs (30 j)</h3>${chs.map(c=>`<div class="lpTop"><span>#${E(c.name)}</span><div><i style="width:${Math.round(c.n/cm*100)}%"></i></div><b>${c.n}</b></div>`).join('')||'<p class="empty">Pas encore de messages.</p>'}`}

/* ---------- salon ---------- */
function openChannelSettings(chId,page){const ch=chanById(chId);if(!ch)return;if(SS.open&&dirty())return shakeSave();const p=cp(ch);if(!has(p,P.MANAGE_CH)&&!has(p,P.MANAGE_ROLES))return say('Tu n\'as pas la permission de modifier ce salon','bad');
  Object.assign(SS,{open:true,kind:'channel',sid:ch.server_id,chId,page:page==='perms'&&has(p,P.MANAGE_ROLES)?'perms':has(p,P.MANAGE_CH)?'overview':'perms',preview:false,cache:{}});initChannelPage();loadRoles(ch.server_id).then(()=>{if(SS.open&&SS.chId===chId&&!dirty()){initChannelPage();renderSS()}});renderSS()}
function initChannelPage(){const ch=chanById(SS.chId);SS.draft=null;SS.orig=null;SS.owDraft=null;SS.owOrig=null;if(!ch)return;
  if(SS.page==='overview'){SS.draft={name:ch.name,topic:ch.topic||'',slowmode:+(ch.slowmode||0),content_visibility:ch.content_visibility||'default',category:ch.category||''};SS.orig=Object.assign({},SS.draft)}
  if(SS.page==='perms'){const ow=(R.ow[ch.server_id]||{})[ch.id]||{},o={};for(const rid in ow)o[rid]={a:B(ow[rid].allow).toString(),d:B(ow[rid].deny).toString()};const d=defRole(ch.server_id);if(d&&!o[d.id])o[d.id]={a:'0',d:'0'};SS.owDraft=o;SS.owOrig=JSON.parse(JSON.stringify(o));if(!SS.owSel||!o[SS.owSel])SS.owSel=d?d.id:Object.keys(o)[0]}}
function navChannel(){const ch=chanById(SS.chId);if(!ch)return'';const p=cp(ch);return `<div class="lpNavH lpChH">${ch.type==='voice'?sv(I.vol,14):'#'} ${E(ch.name)}${ch.category?` <em>${E(ch.category)}</em>`:''}</div>`+(has(p,P.MANAGE_CH)?navI('overview',sv(I.info,18)+'<span>Vue d\'ensemble</span>',SS.page==='overview'):'')+(has(p,P.MANAGE_ROLES)?navI('perms',sv(I.lock,18)+'<span>Permissions</span>',SS.page==='perms'):'')+(has(p,P.INVITE)?navI('invites',sv(I.person,18)+'<span>Invitations</span>',SS.page==='invites'):'')+(has(p,P.MANAGE_CH)?`<div class="lpNavSep"></div><button class="lpNavI lpDanger" data-lp="chDelete">${sv(I.trash,18)}<span>Supprimer le salon</span></button>`:'')}
const chPermKeys=ch=>SECS.flatMap(([t,l])=>l.filter(x=>x[3]==='c'||(ch.type==='voice'?x[3]==='v':x[3]==='t')).map(x=>[t,x]));
function pageChannel(){const ch=chanById(SS.chId);if(!ch)return'<p class="empty">Salon introuvable.</p>';
  if(SS.page==='overview'){const d=SS.draft||{},left=1024-(d.topic||'').length,cats=[...new Set((S.channels[ch.server_id]||[]).map(c=>c.category).filter(Boolean))];
    return `<h2 class="lpH">Vue d'ensemble</h2><label class="lpL">Nom du salon</label><input class="in lpIn" data-f="name" maxlength="40" value="${E(d.name)}">
    ${ch.type!=='voice'?`<label class="lpL">Sujet du salon</label><div class="lpEditor"><div class="lpTool"><button data-lp="fmt" data-v="**" title="Gras"><b>B</b></button><button data-lp="fmt" data-v="*" title="Italique"><i>I</i></button><button data-lp="fmt" data-v="__" title="Souligné"><u>U</u></button><button data-lp="fmt" data-v="~~" title="Barré"><s>S</s></button><span class="lpToolSep"></span><button data-lp="preview" class="${SS.preview?'on':''}" title="Aperçu">${sv(I.eye,18)}</button></div>${SS.preview?`<div class="lpTopicPrev body">${md(d.topic||'')||'<span class="sub">Aucun sujet</span>'}</div>`:`<textarea class="lpTA" data-f="topic" maxlength="1024" placeholder="Dis à tout le monde comment utiliser ce salon">${E(d.topic)}</textarea>`}<span class="lpCount${left<50?' warn':''}">${left}</span></div>`:''}
    ${ch.type!=='voice'?`<label class="lpL">Mode lent</label><select class="in lpIn" data-f="slowmode">${SLOW.map(([v,l])=>`<option value="${v}"${+d.slowmode===v?' selected':''}>${l}</option>`).join('')}</select><p class="lpHint">Les membres ne peuvent envoyer qu'un message par intervalle, sauf s'ils ont « Gérer les messages » ou « Gérer les salons ».</p>
    <label class="lpL">Visibilité du contenu</label><label class="lpRadio"><input type="radio" name="lpvis" data-f="content_visibility" value="default"${d.content_visibility!=='spoiler'?' checked':''}><span><b>Par défaut</b><small>Le contenu du salon est toujours visible.</small></span></label><label class="lpRadio"><input type="radio" name="lpvis" data-f="content_visibility" value="spoiler"${d.content_visibility==='spoiler'?' checked':''}><span><b>Salon spoiler</b><small>Les messages sont floutés jusqu'à ce qu'on clique dessus.</small></span></label>`:''}
    <label class="lpL">Catégorie</label><input class="in lpIn" data-f="category" maxlength="32" list="lpCats2" value="${E(d.category)}" placeholder="Aucune"><datalist id="lpCats2">${cats.map(c=>`<option value="${E(c)}">`).join('')}</datalist>`}
  if(SS.page==='invites'){const s=srv(ch.server_id),link=typeof inviteLink==='function'?inviteLink(s):s.invite_code;return `<h2 class="lpH">Invitations</h2><p class="lpSub">Ce lien invite sur le serveur entier. Les personnes arriveront dans les salons qu'elles ont le droit de voir.</p><div class="lpInv"><input class="in" readonly value="${E(link)}"><button class="btn" data-lp="copyInv">Copier</button></div>`}
  const o=SS.owDraft||{},sid=ch.server_id,d=defRole(sid),mine=cp(ch),sel=SS.owSel,selR=roleById(sel),ids=Object.keys(o).sort((a,b)=>(roleById(b)||{position:-1}).position-(roleById(a)||{position:-1}).position);
  const avail=sortedRoles(sid).filter(r=>!o[r.id]&&!r.is_default),priv=d&&o[d.id]&&(B(o[d.id].d)&P.VIEW)!==0n,lkSel=selR&&lockedRole(selR);
  let h=`<h2 class="lpH">Permissions du salon</h2><p class="lpSub">Remplace les permissions des rôles pour ce salon uniquement.</p>
  <div class="lpPrivRow lpCard"><div>${sv(I.lock,20)}<span><b>Salon privé</b><small>En rendant ce salon privé, seuls les rôles autorisés ci-dessous (et les administrateurs) pourront le voir.</small></span></div>${sw(priv,'chPriv','',!has(mine,P.VIEW))}</div>
  <h3 class="lpH3">Permissions avancées</h3><div class="lpOw"><div class="lpOwL"><div class="lpOwLH"><span>Rôles</span>${avail.length?`<select class="lpAddOw" data-lpsel="addOw"><option value="">+ Ajouter</option>${avail.map(r=>`<option value="${r.id}"${lockedRole(r)?' disabled':''}>${E(r.name)}</option>`).join('')}</select>`:''}</div>${ids.map(rid=>{const r=roleById(rid);if(!r)return'';return `<button class="lpOwI${rid===sel?' on':''}" data-lp="owSel" data-id="${rid}"><i class="lpDot" style="background:${r.is_default?'#99aab5':(r.color||'#99aab5')}"></i><span>${E(r.name)}</span>${!r.is_default&&!lockedRole(r)?`<span class="lpOwX" data-lp="owRm" data-id="${rid}" title="Retirer">${sv(I.x,14)}</span>`:''}</button>`}).join('')}</div><div class="lpOwR">`;
  if(selR&&o[sel]){const a=B(o[sel].a),dn=B(o[sel].d);let cur='';
    for(const[t,[k,l,desc]]of chPermKeys(ch)){if(t!==cur){h+=`<h4 class="lpOwSec">${t.replace('Permissions ','')}</h4>`;cur=t}const bit=P[k],st=(dn&bit)?'deny':(a&bit)?'allow':'n',dis=lkSel||(mine!==ALL&&!has(mine,bit));const lab=k==='MANAGE_ROLES'?'Gérer les permissions':l;
      h+=`<div class="lpPerm"><div><b>${lab}</b><p>${desc}</p></div><div class="lpTri${dis?' dis':''}" data-k="${k}"><button data-lp="tri" data-v="deny" class="d${st==='deny'?' on':''}" title="Refuser"${dis?' disabled':''}>${sv(I.x,16)}</button><button data-lp="tri" data-v="n" class="n${st==='n'?' on':''}" title="Hériter du rôle"${dis?' disabled':''}>/</button><button data-lp="tri" data-v="allow" class="a${st==='allow'?' on':''}" title="Autoriser"${dis?' disabled':''}>${sv(I.check,16)}</button></div></div>`}}
  else h+='<p class="empty">Choisis un rôle à gauche.</p>';
  return h+'</div></div>'}

/* ---------- evenements de la fenetre de parametres ---------- */
function afterRender(){const o=q('#lpSS');if(!o)return;qa('[data-lpname]',o).forEach(n=>paintName(n,SS.sid,n.dataset.lpname,true))}
function go(page,extra){if(dirty())return shakeSave();SS.page=page;Object.assign(SS,extra||{});if(SS.kind==='server')initPage();else initChannelPage();renderSS();const pg=q('#lpSS .lpMain');if(pg)pg.scrollTop=0}
const H={
  close:()=>closeSS(),nav:b=>go(b.dataset.v),
  reset:()=>{if(SS.kind==='server')initPage();else initChannelPage();renderSS()},
  save:b=>saveSS(b),
  tab:b=>{SS.tab=b.dataset.v;renderSS()},
  editRole:b=>{if(dirty()&&SS.roleId!==b.dataset.id)return shakeSave();const r=roleById(b.dataset.id);go('role',{roleId:b.dataset.id,tab:r&&r.is_default?'perms':(SS.page==='role'?SS.tab:'display')})},
  backRoles:()=>go('roles',{roleId:null}),
  newRole:async()=>{if(dirty())return shakeSave();const{data,error}=await sb.rpc('lapid_role_save',{p_server:SS.sid,p_role:null,p_data:{name:'nouveau rôle'}});if(error)return say(errMsg(error),'bad');await loadRoles(SS.sid,true);go('role',{roleId:data.id,tab:'display'})},
  roleMenu:(b,e)=>{const r=roleById(b.dataset.id);if(!r)return;const it=[];if(!lockedRole(r))it.push({t:'Modifier',f:()=>H.editRole(b)});it.push({t:'Copier l\'identifiant',f:()=>copy(r.id)});if(!lockedRole(r)&&!r.is_default)it.push({t:'Supprimer le rôle',d:1,f:()=>delRole(r)});const rc=b.getBoundingClientRect();showCtx(rc.left-120,rc.bottom+4,it)},
  setStyle:b=>{SS.draft.style=b.dataset.v;if(b.dataset.v==='gradient'&&!SS.draft.color2)SS.draft.color2='#9b59b6';if(b.dataset.v==='gradient'&&!SS.draft.color)SS.draft.color='#ff7a1f';renderSS()},
  setColor:b=>{SS.draft[b.dataset.f]=b.dataset.v;renderSS()},
  setBool:b=>{SS.draft[b.dataset.v]=!SS.draft[b.dataset.v];renderSS()},
  perm:b=>{const bit=P[b.dataset.v];SS.draft.permissions=B(SS.draft.permissions)^bit;renderSS()},
  clearPerms:()=>{const mine=sp(SS.sid);SS.draft.permissions=mine===ALL?0n:(B(SS.draft.permissions)&~mine);renderSS()},
  iconEmoji:()=>{SS.emo=!SS.emo;renderSS()},
  iconPick:b=>{SS.draft.icon=b.dataset.v;SS.emo=false;renderSS()},
  iconClear:()=>{SS.draft.icon='';renderSS()},
  iconUpload:async()=>{const f=await pickImage();if(!f)return;if(f.size>1024*1024)return say('Image trop lourde (1 Mo maximum)','bad');say('Envoi de l\'image…');const url=await uploadImage(f);if(url){SS.draft.icon=url;renderSS()}},
  addMembers:()=>addMembersModal(),
  rmMember:async b=>{const{error}=await sb.rpc('lapid_role_member',{p_role:SS.roleId,p_user:b.dataset.id,p_on:false});if(error)return say(errMsg(error),'bad');await loadRoles(SS.sid,true);renderSS()},
  memRoles:b=>rolesModal(SS.sid,b.dataset.id),
  memMenu:(b)=>{const rc=b.getBoundingClientRect();memberMenu(SS.sid,b.dataset.id,rc.left-160,rc.bottom+4)},
  unban:async b=>{if(await memberAct(SS.sid,b.dataset.id,'unban'))loadPageData('bans')},
  copyInv:()=>{const s=srv(SS.sid);copy(typeof inviteLink==='function'?inviteLink(s):s.invite_code);say('Lien copié')},
  rekey:async()=>{const s=srv(SS.sid);if(s&&typeof rekeyServer==='function'){await rekeyServer(s);renderSS()}},
  srvIcon:async()=>{const f=await pickImage();if(!f)return;say('Envoi de l\'icône…');const url=await uploadImage(f);if(url){SS.draft.icon=url;renderSS()}},
  srvIconRm:()=>{SS.draft.icon='';renderSS()},
  emoAdd:async()=>{const f=await pickImage();if(!f)return;let n=await ask('Nom de l\'émoji','Lettres, chiffres, - et _ (2 à 32 caractères)',(f.name||'emoji').replace(/\.[^.]+$/,'').replace(/[^\w-]/g,'_').slice(0,32),'Importer');if(!n)return;n=n.replace(/[^\w-]/g,'_');if(n.length<2)return say('Nom trop court','bad');say('Envoi de l\'émoji…');const url=await uploadImage(f);if(!url)return;const{error}=await sb.from('server_assets').insert({server_id:SS.sid,kind:'emoji',name:n,image_url:url});if(error)return say(errMsg(error),'bad');await reloadServers();renderSS();say('Émoji ajouté : :'+n+':')},
  emoDel:async b=>{if(!await confirmBox('Supprimer l\'émoji','Il disparaîtra des messages qui l\'utilisent.','Supprimer'))return;const{error}=await sb.from('server_assets').delete().eq('id',b.dataset.id);if(error)return say(errMsg(error),'bad');await reloadServers();renderSS()},
  srvDelete:async()=>{const s=srv(SS.sid);if(!s||!await confirmBox('Supprimer le serveur','« '+s.name+' » et tous ses messages seront définitivement supprimés.','Supprimer'))return;leaveSrv(s,true)},
  srvLeave:async()=>{const s=srv(SS.sid);if(!s||!await confirmBox('Quitter le serveur','Tu ne feras plus partie de « '+s.name+' ».','Quitter'))return;leaveSrv(s,false)},
  fmt:b=>{const ta=q('#lpSS textarea[data-f=topic]');if(!ta)return;const m=b.dataset.v,a=ta.selectionStart,z=ta.selectionEnd,v=ta.value,sel=v.slice(a,z)||'texte';ta.value=v.slice(0,a)+m+sel+m+v.slice(z);ta.focus();ta.setSelectionRange(a+m.length,a+m.length+sel.length);ta.dispatchEvent(new Event('input',{bubbles:true}))},
  preview:()=>{SS.preview=!SS.preview;renderSS()},
  chDelete:async()=>{const ch=chanById(SS.chId);if(ch&&await deleteChannel(ch))closeSS(true)},
  owSel:(b,e)=>{if(e.target.closest('[data-lp=owRm]'))return;SS.owSel=b.dataset.id;renderSS()},
  owRm:(b,e)=>{e.stopPropagation();delete SS.owDraft[b.dataset.id];const d=defRole(SS.sid);SS.owSel=d&&d.id;renderSS()},
  tri:b=>{const k=b.closest('[data-k]').dataset.k,bit=P[k],o=SS.owDraft[SS.owSel];let a=B(o.a)&~bit,d=B(o.d)&~bit;if(b.dataset.v==='allow')a|=bit;if(b.dataset.v==='deny')d|=bit;o.a=a.toString();o.d=d.toString();renderSS()},
  chPriv:()=>{const sid=SS.sid,d=defRole(sid);if(!d)return;const o=SS.owDraft[d.id]=SS.owDraft[d.id]||{a:'0',d:'0'};const priv=(B(o.d)&P.VIEW)!==0n;if(priv){o.d=(B(o.d)&~P.VIEW).toString()}else{o.d=(B(o.d)|P.VIEW).toString();o.a=(B(o.a)&~P.VIEW).toString();if(sp(sid)!==ALL)userRoles(sid,me()).forEach(r=>{const x=SS.owDraft[r.id]=SS.owDraft[r.id]||{a:'0',d:'0'};x.a=(B(x.a)|P.VIEW).toString();x.d=(B(x.d)&~P.VIEW).toString()})}renderSS()}};
async function leaveSrv(s,del){closeSS(true);if(V.chanId){const c=chanById(V.chanId);if(c&&c.server_id===s.id){try{await leaveVoice(true)}catch(e){}}}
  const{error}=del?await sb.from('servers').delete().eq('id',s.id):await sb.from('server_members').delete().eq('server_id',s.id).eq('user_id',me());if(error)return say(errMsg(error),'bad');
  S.serverId=null;try{E2E.grp.delete(s.id)}catch(e){}await reloadServers();selectServer(null);say(del?'Serveur supprimé':'Tu as quitté le serveur')}
async function delRole(r){if(!await confirmBox('Supprimer le rôle','« '+r.name+' » sera retiré de tous les membres. Cette action est définitive.','Supprimer'))return;const{error}=await sb.rpc('lapid_role_delete',{p_role:r.id});if(error)return say(errMsg(error),'bad');SS.draft=null;SS.orig=null;await loadRoles(SS.sid,true);go('roles',{roleId:null});say('Rôle supprimé')}
function addMembersModal(){const sid=SS.sid,rid=SS.roleId,set=new Set(Object.entries(R.mr[sid]||{}).filter(([,s])=>s.has(rid)).map(([u])=>u)),cand=(S.members[sid]||[]).filter(m=>!set.has(m.user_id));
  const m=modal(`<h2>Ajouter des membres</h2><input class="in" id="lpAmQ" placeholder="Rechercher…"><div class="lpRoleChecks lpAm">${cand.map(x=>{const u=prof(x.user_id);return `<label class="lpRC" data-key="${E((dname(u)+' '+u.username).toLowerCase())}"><input type="checkbox" value="${E(x.user_id)}">${avHTML(u,'s')}<span>${E(x.nickname||dname(u))}</span></label>`}).join('')||'<p class="sub">Tout le monde a déjà ce rôle.</p>'}</div><div class="row end"><button class="btn sec" data-x>Annuler</button><button class="btn" data-ok>Ajouter</button></div>`);
  q('#lpAmQ',m).oninput=e=>{const v=e.target.value.toLowerCase();qa('.lpAm [data-key]',m).forEach(l=>l.hidden=!l.dataset.key.includes(v))};q('[data-x]',m).onclick=closeModal;
  q('[data-ok]',m).onclick=async()=>{const ids=qa('.lpAm input:checked',m).map(i=>i.value);closeModal();for(const u of ids){const{error}=await sb.rpc('lapid_role_member',{p_role:rid,p_user:u,p_on:true});if(error){say(errMsg(error),'bad');break}}await loadRoles(sid,true);renderSS()}}
async function saveSS(b){if(!dirty())return;b.disabled=true;try{
  if(SS.kind==='server'){const s=srv(SS.sid),d=SS.draft;
    if(SS.page==='overview'){const{error}=await sb.rpc('lapid_server_update',{p_server:s.id,p_name:d.name!==SS.orig.name?d.name:null,p_icon:d.icon!==SS.orig.icon?d.icon:null});if(error)throw error;await reloadServers()}
    else if(SS.page==='profile'){const{error}=await sb.rpc('lapid_member_action',{p_server:s.id,p_user:me(),p_action:'nick',p_nick:d.nick});if(error)throw error;delete S.members[s.id];await loadMembers(s.id);try{renderMembers()}catch(e){}}
    else if(SS.page==='role'){if(!String(d.name||'').trim())throw new Error('Donne un nom au rôle');const{error}=await sb.rpc('lapid_role_save',{p_server:s.id,p_role:SS.roleId,p_data:{name:d.name,color:d.color||'',color2:d.color2||'',style:d.style,icon:d.icon||'',hoist:d.hoist,mentionable:d.mentionable,permissions:Number(B(d.permissions))}});if(error)throw error;await loadRoles(s.id,true);try{await reloadServers()}catch(e){}}
    initPage()}
  else{const ch=chanById(SS.chId);if(!ch)throw new Error('Salon introuvable');
    if(SS.page==='overview'){const d=SS.draft,o=SS.orig,patch={};for(const k in d)if(d[k]!==o[k])patch[k]=d[k];const{error}=await sb.rpc('lapid_channel_update',{p_channel:ch.id,p_patch:patch});if(error)throw error;await reloadServers()}
    else if(SS.page==='perms'){const all=new Set(Object.keys(SS.owDraft).concat(Object.keys(SS.owOrig)));
      const order=[...all].sort((a,b)=>{const ra=roleById(a),rb=roleById(b);return (ra&&ra.is_default?1:0)-(rb&&rb.is_default?1:0)});
      for(const rid of order){const n=SS.owDraft[rid]||{a:'0',d:'0'},o=SS.owOrig[rid]||{a:'0',d:'0'};if(n.a===o.a&&n.d===o.d)continue;const{error}=await sb.rpc('lapid_overwrite_set',{p_channel:ch.id,p_role:rid,p_allow:Number(n.a),p_deny:Number(n.d)});if(error)throw error}
      await loadRoles(ch.server_id,true);try{await reloadServers()}catch(e){}}
    initChannelPage()}
  say('Modifications enregistrées');renderSS()}catch(e){say(errMsg(e),'bad')}finally{b.disabled=false}}
function bindShell(o){
  o.addEventListener('click',e=>{const b=e.target.closest('[data-lp]');if(!b||b.disabled)return;const f=H[b.dataset.lp];if(f){e.preventDefault();f(b,e)}});
  o.addEventListener('input',e=>{const t=e.target;
    if(t.dataset.filter){const v=t.value.toLowerCase();qa(t.dataset.filter,o).forEach(r=>{r.hidden=!!v&&!String(r.dataset.key||r.textContent).toLowerCase().includes(v)});return}
    if(t.dataset.fc){SS.draft[t.dataset.fc]=t.value;const l=t.closest('.lpCustom');if(l)l.style.background=t.value;qa('.lpStyle b',o).forEach((x,i)=>{const k=['solid','gradient','holographic'][i];if(k==='solid')x.style.color=SS.draft.color||'';else if(k==='gradient'){x.style.setProperty('--c1',SS.draft.color||'#ff7a1f');x.style.setProperty('--c2',SS.draft.color2||'#9b59b6')}});updDirty();return}
    if(t.dataset.f&&SS.draft){SS.draft[t.dataset.f]=t.type==='radio'?t.value:t.dataset.f==='slowmode'?+t.value:t.value;if(t.dataset.f==='topic'){const c=q('.lpCount',o);if(c){const l=1024-t.value.length;c.textContent=l;c.classList.toggle('warn',l<50)}}updDirty()}});
  o.addEventListener('change',e=>{const t=e.target;if(t.dataset.fc){renderSS();return}if(t.dataset.f&&SS.draft&&(t.type==='radio'||t.tagName==='SELECT')){SS.draft[t.dataset.f]=t.dataset.f==='slowmode'?+t.value:t.value;updDirty()}
    if(t.dataset.lpsel==='addOw'&&t.value){SS.owDraft[t.value]={a:'0',d:'0'};SS.owSel=t.value;renderSS()}});
  o.addEventListener('dragstart',e=>{const r=e.target.closest('.lpRoleRow[draggable]');if(!r)return;SS.drag=r.dataset.rid;r.classList.add('drag');e.dataTransfer.effectAllowed='move';try{e.dataTransfer.setData('text/plain',r.dataset.rid)}catch(x){}});
  o.addEventListener('dragover',e=>{const r=e.target.closest('.lpRoleRow');if(!r||!SS.drag)return;e.preventDefault();qa('.lpRoleRow.over',o).forEach(x=>x!==r&&x.classList.remove('over'));r.classList.add('over')});
  o.addEventListener('dragend',()=>{SS.drag=null;qa('.lpRoleRow',o).forEach(x=>x.classList.remove('over','drag'))});
  o.addEventListener('drop',async e=>{const r=e.target.closest('.lpRoleRow');if(!r||!SS.drag)return;e.preventDefault();const from=SS.drag,to=r.dataset.rid;SS.drag=null;if(from===to)return renderSS();
    const ids=sortedRoles(SS.sid).filter(x=>!x.is_default).map(x=>x.id),i=ids.indexOf(from);ids.splice(i,1);ids.splice(ids.indexOf(to),0,from);
    const old=roles(SS.sid).map(x=>({id:x.id,p:x.position}));ids.forEach((id,k)=>{const x=roleById(id);if(x)x.position=ids.length-k});renderSS();
    const{error}=await sb.rpc('lapid_role_reorder',{p_server:SS.sid,p_ids:ids});if(error){old.forEach(x=>{const y=roleById(x.id);if(y)y.position=x.p});say(errMsg(error),'bad');renderSS()}else{await loadRoles(SS.sid,true);try{renderSide()}catch(x){}}});
  o.addEventListener('keydown',e=>{if(e.key==='Escape'&&!q('#modal:not(.hidden)')){e.stopPropagation();closeSS()}})}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&SS.open&&!q('#modal:not(.hidden)')&&!(e.target&&e.target.closest&&e.target.closest('#lpSS'))){closeSS()}});

/* ---------- branchements ---------- */
const _selectServer=selectServer;
selectServer=function(id){const r=_selectServer.apply(this,arguments);if(id){loadRoles(id);subscribe()}vmSync();return r};
const _reloadServers=reloadServers;
reloadServers=async function(){const r=await _reloadServers.apply(this,arguments);if(S.serverId)loadRoles(S.serverId,true);return r};
setInterval(()=>{if(!S.user)return;subscribe();try{guard()}catch(e){}try{composerState()}catch(e){}applyPrio()},700);
if(S.serverId)loadRoles(S.serverId);

/* ---------- styles ---------- */
const css=document.createElement('style');css.id='lapidRoles';css.textContent=`
@font-face{font-family:"OpenMoji";src:url("https://cdn.jsdelivr.net/npm/openmoji@17.0.0/font/OpenMoji-color-glyf_colr_0/OpenMoji-color-glyf_colr_0.woff2") format("woff2"),url("https://cdn.jsdelivr.net/gh/hfg-gmuend/openmoji/font/OpenMoji-color-glyf_colr_0/OpenMoji-color-glyf_colr_0.woff2") format("woff2");font-display:swap;unicode-range:U+00A9,U+00AE,U+203C,U+2049,U+2122,U+2139,U+2194-2199,U+21A9-21AA,U+231A-231B,U+2328,U+23CF,U+23E9-23F3,U+23F8-23FA,U+24C2,U+25AA-25AB,U+25B6,U+25C0,U+25FB-25FE,U+2600-27BF,U+2934-2935,U+2B05-2B07,U+2B1B-2B1C,U+2B50,U+2B55,U+3030,U+303D,U+3297,U+3299,U+FE0F,U+200D,U+20E3,U+1F000-1FAFF,U+E0020-E007F}
html:root{--ff:'Bricolage Grotesque','OpenMoji','Segoe UI Variable Text','Segoe UI',system-ui,-apple-system,Roboto,'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif}
html body,html body button,html body input,html body textarea,html body select{font-family:var(--ff)}
code,pre,pre code{font-family:ui-monospace,SFMono-Regular,'JetBrains Mono',Menlo,Consolas,'OpenMoji',monospace}
.lpRole{background:none!important;-webkit-text-fill-color:currentColor!important;animation:none!important}
.lpRoleG{background:linear-gradient(90deg,var(--c1),var(--c2),var(--c1))!important;background-size:200% auto!important;-webkit-background-clip:text!important;background-clip:text!important;-webkit-text-fill-color:transparent!important;animation:lpGr 5s linear infinite!important}
.lpRoleH{background:linear-gradient(90deg,#a9c9ff,#ffbbec,#c5f9d7,#fff6a5,#a9c9ff)!important;background-size:250% auto!important;-webkit-background-clip:text!important;background-clip:text!important;-webkit-text-fill-color:transparent!important;animation:lpGr 4s linear infinite!important;filter:drop-shadow(0 0 6px rgba(255,187,236,.25))}
@keyframes lpGr{to{background-position:200% center}}
.lpRIc{display:inline-grid;place-items:center;margin-left:5px;font-size:15px;line-height:1;vertical-align:-2px}.lpRIc img{width:16px;height:16px;object-fit:contain;border-radius:3px}
#sideList .item{position:relative}.lpGear{margin-left:auto;display:none;color:var(--mut);padding:2px;border-radius:6px}#sideList .item:hover .lpGear,#sideList .item.on .lpGear{display:grid}.lpGear:hover{color:var(--txt);background:var(--hov)}
#sideList .item.lpPriv>.hash{position:relative}#sideList .item.lpPriv>.hash::after{content:"";position:absolute;right:-3px;bottom:-1px;width:8px;height:8px;border-radius:2px;background:var(--mut);box-shadow:0 0 0 2px var(--bg1)}
.vuser.lpHand .nm::after{content:" ✋"}.vuser.lpSMute{opacity:.75}.vuser.lpSMute .nm::before{content:"🔇 "}.vuser.lpSDeaf .nm::before{content:"🔕 "}
.lpTO{margin-left:4px;font-size:12px}
#composer.lpLocked{opacity:.65}#composer.lpLocked textarea{cursor:not-allowed}
#lpSlow{font-size:12px;color:var(--mut);padding:2px 18px 6px;text-align:right;font-variant-numeric:tabular-nums}
.lpTopic{margin-left:10px;padding-left:12px;border-left:1px solid var(--line2);color:var(--mut);font-size:13px;max-width:42vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:left;cursor:pointer;min-width:0;flex:0 1 auto}.lpTopic:hover{color:var(--txt)}.lpTopic *{display:inline;margin:0;font-size:inherit}
.lpTopicFull{margin:10px 0 16px;max-height:50vh;overflow:auto}
#messages.lpSpoil .msg:not(.lpShow) .body,#messages.lpSpoil .msg:not(.lpShow) .att,#messages.lpSpoil .msg:not(.lpShow) .emb{filter:blur(9px) saturate(.6);cursor:pointer;user-select:none;transition:filter .25s}
#messages.lpSpoil .msg:not(.lpShow) .c{position:relative}#messages.lpSpoil .msg:not(.lpShow) .c::after{content:"Spoiler · clique pour afficher";position:absolute;right:8px;top:4px;font-size:11px;font-weight:700;color:var(--mut);pointer-events:none}
#messages.lpNoRx .rxQuick,#messages.lpNoRx .rx.add{display:none!important}
.lpVExtra{display:grid;gap:6px;margin-top:8px}.lpVNote{font-size:12px;color:var(--mut)}.lpVNote kbd{font:inherit;font-weight:700;padding:1px 6px;border-radius:6px;background:var(--bg4);color:var(--txt)}
.lpHandB{width:100%;padding:8px 10px;border-radius:10px;background:var(--bg4);font-weight:650;transition:transform .15s,background .15s}.lpHandB:hover{background:var(--sel)}.lpHandB.on{background:color-mix(in srgb,var(--acc) 25%,var(--bg4));color:#fff}
.lpPopRoles{padding:10px 14px 12px;border-top:1px solid var(--line);display:grid;gap:8px}.lpPopRoles>b{font-size:12px;color:var(--mut);font-weight:650}.lpPopRoles>div{display:flex;flex-wrap:wrap;gap:6px}.lpPopNick{font-size:12px;color:var(--mut)}
.lpChipsR{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.lpChipR{display:inline-flex;align-items:center;gap:6px;padding:3px 9px;border-radius:999px;background:var(--bg4);font-size:12px;font-weight:600;color:var(--txt);border:1px solid var(--line)}.lpChipR .lpRIc{margin:0}.lpAddR{cursor:pointer;width:24px;justify-content:center;padding:3px 0;font-size:15px}.lpAddR:hover{background:var(--sel)}
.lpDot{display:inline-block;width:12px;height:12px;border-radius:50%;flex:none;box-shadow:inset 0 0 0 1px rgba(0,0,0,.25)}
.lpRoleChecks{display:grid;gap:4px;margin:12px 0;max-height:46vh;overflow:auto}.lpRC{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:10px;cursor:pointer}.lpRC:hover{background:var(--hov)}.lpRC.off{opacity:.5;cursor:not-allowed}.lpRC input{accent-color:var(--acc);width:16px;height:16px}.lpRC svg{margin-left:auto;color:var(--mut)}.lpRC .av{flex:none}
.lpChips{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}.lpChip input{position:absolute;opacity:0;pointer-events:none}.lpChip span{display:inline-block;padding:7px 12px;border-radius:999px;background:var(--bg4);font-weight:600;cursor:pointer;border:1px solid var(--line);transition:all .15s}.lpChip input:checked+span{background:var(--acc);color:#fff;border-color:transparent}
.lpTypes{display:grid;gap:8px;margin-top:6px}.lpType{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:12px;background:var(--bg3);border:1px solid var(--line);cursor:pointer;transition:border-color .15s,background .15s}.lpType:has(input:checked){border-color:var(--acc);background:color-mix(in srgb,var(--acc) 10%,var(--bg3))}.lpType input{accent-color:var(--acc)}.lpType b{display:block}.lpType small{color:var(--mut)}.lpTI{color:var(--mut);display:grid}
.lpNameIn{display:flex;align-items:center;gap:6px;background:var(--bg0);border-radius:10px;padding-left:10px;border:1px solid var(--line)}.lpNameIn span{color:var(--mut);display:grid}.lpNameIn .in{border:0;background:transparent;flex:1}
.lpPrivRow{display:flex;align-items:center;justify-content:space-between;gap:14px;margin-top:14px}.lpPrivRow>div{display:flex;gap:10px;align-items:flex-start}.lpPrivRow small{display:block;color:var(--mut);font-size:12.5px;margin-top:2px}.lpPrivRow svg{flex:none;margin-top:2px;color:var(--mut)}
.lpErr{color:var(--bad);font-size:13px;margin-top:10px}
body.lpOpen #modal{z-index:9500!important}body.lpOpen #ctx{z-index:9600!important}body.lpOpen #toasts{z-index:9700!important}
.lpShell{position:fixed;inset:0;z-index:9000;display:flex;background:var(--bg2);animation:lpIn .22s cubic-bezier(.2,.8,.2,1)}
@keyframes lpIn{from{opacity:0;transform:scale(1.03)}to{opacity:1;transform:none}}
.lpNav{flex:1 0 220px;display:flex;justify-content:flex-end;background:var(--bg1);overflow:auto;border-right:1px solid var(--line)}
.lpNavIn{width:244px;padding:56px 10px 40px 18px;display:flex;flex-direction:column;gap:2px}
.lpNavH{font-size:11.5px;font-weight:750;letter-spacing:.05em;text-transform:uppercase;color:var(--mut);padding:14px 10px 6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.lpNavH:first-child{padding-top:0}
.lpChH{text-transform:none;letter-spacing:0;font-size:13.5px;color:var(--txt);display:flex;align-items:center;gap:4px}.lpChH em{font-style:normal;font-size:10.5px;text-transform:uppercase;letter-spacing:.06em;color:var(--mut);margin-left:6px}
.lpNavI{display:flex;align-items:center;gap:10px;width:100%;text-align:left;padding:8px 10px;border-radius:9px;color:var(--mut);font-weight:550;font-size:15px;transition:background .12s,color .12s}.lpNavI:hover{background:var(--hov);color:var(--txt)}.lpNavI.on{background:var(--sel);color:var(--txt)}.lpNavI svg{flex:none}
.lpNavR span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lpNavR svg{color:var(--mut)}
.lpDanger{color:#ff6b6b}.lpDanger svg{margin-left:auto}.lpDanger:hover{background:rgba(237,66,69,.12);color:#ff8585}
.lpNavSep{height:1px;background:var(--line);margin:10px 10px}
.lpNavTop{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px}.lpBack{display:flex;align-items:center;gap:8px;font-weight:750;font-size:17px;padding:6px 8px;border-radius:9px}.lpBack:hover{background:var(--hov)}
.lpIb{display:grid;place-items:center;width:34px;height:34px;border-radius:9px;color:var(--mut)}.lpIb:hover{background:var(--hov);color:var(--txt)}
.lpMain{flex:1 1 800px;position:relative;overflow:auto;min-width:0}
.lpPage{max-width:760px;padding:56px 40px 120px}
.lpEsc{position:fixed;top:44px;right:max(20px,calc(50vw - 640px));display:grid;justify-items:center;gap:6px;color:var(--mut)}.lpEsc span{display:grid;place-items:center;width:38px;height:38px;border-radius:50%;border:2px solid currentColor;transition:all .15s}.lpEsc small{font-size:11px;font-weight:750;letter-spacing:.04em}.lpEsc:hover{color:var(--txt)}.lpEsc:hover span{background:var(--hov);transform:rotate(90deg)}
.lpH{font-size:24px;font-weight:750;letter-spacing:-.02em;margin-bottom:6px}.lpH2{font-size:19px;font-weight:700;letter-spacing:-.01em}.lpH3{font-size:15px;font-weight:700;margin:26px 0 10px}
.lpSub{color:var(--mut);margin-bottom:18px;line-height:1.5}.lpSub2{color:var(--mut);font-size:13px;margin:-2px 0 10px}.lpHint{color:var(--mut);font-size:13px;margin:10px 0}
.lpL{display:block;font-weight:700;font-size:14.5px;margin:22px 0 8px}.lpL em{color:var(--bad);font-style:normal}
.lpIn{width:100%}.lpHr{border:0;height:1px;background:var(--line);margin:26px 0 4px}
.lpNote{padding:10px 14px;border-radius:12px;background:color-mix(in srgb,var(--acc) 10%,var(--bg3));border:1px solid color-mix(in srgb,var(--acc) 30%,transparent);font-size:13.5px;margin:12px 0}
.lpCard{padding:16px;border-radius:14px;background:var(--bg3);border:1px solid var(--line)}
.lpLink{color:#7ab7ff;font-weight:600;padding:4px 6px;border-radius:6px}.lpLink:hover{text-decoration:underline}
.lpDefCard{display:flex;align-items:center;gap:14px;width:100%;padding:14px 18px;border-radius:14px;background:var(--bg3);border:1px solid var(--line);text-align:left;margin-bottom:22px;transition:background .15s,border-color .15s,transform .15s}.lpDefCard:hover{background:var(--bg4);border-color:var(--line2);transform:translateY(-1px)}.lpDefIc{display:grid;place-items:center;width:42px;height:42px;border-radius:50%;background:var(--bg1);color:var(--mut)}.lpDefT{flex:1}.lpDefT b{display:block;font-size:16px}.lpDefT small{color:var(--mut)}.lpDefCard>svg{color:var(--mut)}
.lpBar{display:flex;gap:12px;align-items:center;margin:6px 0 8px}.lpSearch{flex:1;display:flex;align-items:center;gap:10px;padding:0 14px;height:42px;border-radius:12px;background:var(--bg0);border:1px solid var(--line);color:var(--mut)}.lpSearch:focus-within{border-color:var(--acc)}.lpSearch input{flex:1;background:none;border:0;outline:0;color:var(--txt);font-size:15px;height:100%}
.lpTblH{display:grid;grid-template-columns:1fr 120px 104px;font-size:12px;font-weight:750;text-transform:uppercase;letter-spacing:.04em;color:var(--mut);padding:18px 10px 8px;border-bottom:1px solid var(--line)}
.lpRoleRow{display:grid;grid-template-columns:18px 34px 1fr 120px 104px;align-items:center;gap:6px;padding:10px;border-bottom:1px solid var(--line);border-radius:10px;transition:background .12s}.lpRoleRow:hover{background:var(--hov)}.lpRoleRow[draggable=true]{cursor:grab}.lpRoleRow.drag{opacity:.4}.lpRoleRow.over{box-shadow:inset 0 2px 0 var(--acc)}
.lpGrip{color:var(--mut);opacity:0;display:grid}.lpRoleRow:hover .lpGrip{opacity:1}.lpShield{display:grid;place-items:center}.lpShield .lpRIc{margin:0;font-size:20px}.lpShield .lpRIc img{width:22px;height:22px}
.lpRName{font-weight:650;font-size:15.5px;display:flex;align-items:center;gap:6px;min-width:0}.lpLock{color:var(--mut);display:grid}.lpRCount{display:flex;align-items:center;gap:4px;color:var(--mut);justify-content:center;font-variant-numeric:tabular-nums}.lpRAct{display:flex;gap:8px;justify-content:flex-end}
.lpSq{display:grid;place-items:center;width:42px;height:42px;border-radius:11px;background:var(--bg4);color:var(--txt);transition:background .12s,transform .12s}.lpSq:hover{background:var(--sel);transform:translateY(-1px)}.lpSq:active{transform:scale(.95)}
.lpRHead{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px}
.lpTabs{display:flex;gap:26px;border-bottom:1px solid var(--line);margin:6px 0 10px}.lpTab{padding:10px 0;font-weight:650;color:var(--mut);border-bottom:2px solid transparent;margin-bottom:-1px;transition:color .12s}.lpTab:hover{color:var(--txt)}.lpTab.on{color:var(--txt);border-color:var(--acc)}
.lpStyles{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.lpStyle{border-radius:12px;border:2px solid var(--line);background:var(--bg3);overflow:hidden;text-align:left;transition:border-color .15s,transform .15s}.lpStyle:hover:not(:disabled){transform:translateY(-2px)}.lpStyle.on{border-color:var(--acc)}.lpStyle>span{display:block;text-align:center;padding:7px;background:var(--bg1);font-size:13px;font-weight:650;color:var(--mut)}.lpStyle.on>span{color:var(--txt)}
.lpStyPrev{display:flex;gap:10px;align-items:center;padding:14px 12px;min-height:66px}.lpStyPrev b{display:block;font-size:15px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:130px}.lpStyPrev small{color:var(--mut);font-size:12px}
.lpFree{display:flex;gap:12px;align-items:center;margin-top:12px;padding:12px 16px;border-radius:12px;background:linear-gradient(110deg,color-mix(in srgb,var(--acc) 18%,var(--bg3)),var(--bg3) 70%);border:1px solid var(--line)}.lpFree>span{font-size:22px}.lpFree b{display:block}.lpFree small{color:var(--mut)}
.lpSwatch{display:flex;gap:12px;align-items:flex-start;flex-wrap:wrap}.lpBig{position:relative;width:66px;height:50px;border-radius:9px;display:grid;place-items:center;color:#fff;cursor:pointer;border:2px solid transparent}.lpDefC{background:#99aab5}.lpBig.on{border-color:#fff}.lpCustom svg{position:absolute;top:4px;right:4px;width:13px;height:13px;opacity:.9}.lpCustom input{position:absolute;inset:0;opacity:0;cursor:pointer;width:100%;height:100%}
.lpPal{display:grid;grid-template-columns:repeat(10,22px);gap:6px}.lpPal button{width:22px;height:22px;border-radius:6px;display:grid;place-items:center;color:#fff;transition:transform .12s}.lpPal button:hover:not(:disabled){transform:scale(1.15)}
.lpIconRow{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.lpIconPrev{width:56px;height:56px;border-radius:12px;background:var(--bg3);border:1px dashed var(--line2);display:grid;place-items:center;font-size:30px;color:var(--mut)}.lpIconPrev img{width:40px;height:40px;object-fit:contain}
.lpEmoGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(40px,1fr));gap:4px;margin-top:12px;padding:10px;border-radius:12px;background:var(--bg1);border:1px solid var(--line)}.lpEmoGrid button{font-size:24px;height:40px;border-radius:8px;transition:transform .12s,background .12s}.lpEmoGrid button:hover{background:var(--hov);transform:scale(1.15)}
.lpPerm{display:flex;justify-content:space-between;align-items:flex-start;gap:18px;padding:16px 0;border-bottom:1px solid var(--line)}.lpPerm b{font-size:15.5px;font-weight:650}.lpPerm p{color:var(--mut);font-size:13.5px;margin-top:4px;line-height:1.45}.lpPerm p.lpWarn{color:#ffb347}
.lpPermSec{margin-top:18px}.lpPermSecH{display:flex;align-items:center;justify-content:space-between}.lpPermSecH h3{font-size:17px;font-weight:750}
.lpTog{position:relative;flex:none;width:44px;height:26px;border-radius:999px;background:#72767d;transition:background .2s;margin-top:2px}.lpTog i{position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:transform .2s cubic-bezier(.34,1.56,.64,1);box-shadow:0 1px 3px rgba(0,0,0,.3)}.lpTog.on{background:var(--acc)}.lpTog.on i{transform:translateX(18px)}.lpTog:disabled{opacity:.4;cursor:not-allowed}
.lpMRow,.lpBan{display:flex;align-items:center;gap:12px;padding:10px;border-bottom:1px solid var(--line)}.lpMRow>div,.lpBan>div{flex:1;min-width:0}.lpMRow small,.lpBan small{display:block;color:var(--mut);font-size:12.5px}
.lpMemH{grid-template-columns:1fr 130px 1fr 50px}.lpMemRow{display:grid;grid-template-columns:34px 1fr 130px 1fr 42px;gap:10px;align-items:center;padding:10px;border-bottom:1px solid var(--line)}.lpMemRow:hover{background:var(--hov)}.lpMN{min-width:0}.lpMN b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.lpMN small,.lpMD{color:var(--mut);font-size:12.5px}
.lpEmoH{grid-template-columns:70px 1fr 50px}.lpEmoRow{display:grid;grid-template-columns:70px 1fr 50px;align-items:center;padding:8px 10px;border-bottom:1px solid var(--line)}.lpEmoRow img{width:34px;height:34px;object-fit:contain}
.lpOver{display:flex;gap:22px;align-items:center;padding:18px;border-radius:14px;background:var(--bg3);border:1px solid var(--line)}.lpSrvIc{width:96px;height:96px;border-radius:26px;background:var(--grad,var(--acc)) center/cover;display:grid;place-items:center;font-size:30px;font-weight:800;color:#fff;flex:none}
.lpInv{display:flex;gap:10px}.lpInv .in{flex:1}
.lpAud{display:grid;grid-template-columns:28px 34px 1fr auto;gap:10px;align-items:center;padding:10px;border-bottom:1px solid var(--line)}.lpAud p{line-height:1.4}.lpAud small{color:var(--mut);font-size:12.5px}.lpAud time{color:var(--mut);font-size:12px;white-space:nowrap}.lpAudI{font-size:18px;text-align:center}
.lpStats{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}.lpStats>div{padding:16px;border-radius:14px;background:var(--bg3);border:1px solid var(--line)}.lpStats b{display:block;font-size:28px;font-weight:800;letter-spacing:-.03em;background:var(--grad,var(--acc));-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;font-variant-numeric:tabular-nums}.lpStats span{color:var(--mut);font-size:12.5px}
.lpChart{display:flex;gap:6px;align-items:flex-end;height:170px;padding:14px;border-radius:14px;background:var(--bg3);border:1px solid var(--line)}.lpBarC{flex:1;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:6px}.lpBarC i{display:block;width:100%;min-height:3px;border-radius:6px 6px 3px 3px;background:var(--grad,var(--acc));transition:height .5s cubic-bezier(.2,.8,.2,1)}.lpBarC span{font-size:11px;color:var(--mut)}
.lpTop{display:grid;grid-template-columns:160px 1fr 50px;gap:10px;align-items:center;padding:6px 0}.lpTop span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:600}.lpTop div{height:10px;border-radius:6px;background:var(--bg4);overflow:hidden}.lpTop i{display:block;height:100%;background:var(--grad,var(--acc));border-radius:6px}.lpTop b{text-align:right;font-variant-numeric:tabular-nums}
.lpEditor{position:relative;border-radius:12px;background:var(--bg0);border:1px solid var(--line);overflow:hidden}.lpEditor:focus-within{border-color:var(--acc)}.lpTool{display:flex;align-items:center;gap:2px;padding:6px 8px;background:var(--bg3);border-bottom:1px solid var(--line)}.lpTool button{width:32px;height:30px;border-radius:7px;display:grid;place-items:center;font-size:16px;color:var(--mut)}.lpTool button:hover,.lpTool button.on{background:var(--hov);color:var(--txt)}.lpToolSep{width:1px;height:18px;background:var(--line2);margin:0 6px}
.lpTA{display:block;width:100%;min-height:170px;resize:vertical;background:none;border:0;outline:0;color:var(--txt);padding:14px 16px 28px;font-size:15px;line-height:1.5}.lpTopicPrev{min-height:170px;padding:14px 16px 28px}.lpCount{position:absolute;right:12px;bottom:8px;font-size:12px;font-weight:700;color:var(--mut);font-variant-numeric:tabular-nums}.lpCount.warn{color:#ffb347}
.lpRadio{display:flex;gap:12px;align-items:flex-start;padding:10px 0;cursor:pointer}.lpRadio input{accent-color:var(--acc);width:20px;height:20px;margin-top:2px}.lpRadio b{display:block}.lpRadio small{color:var(--mut);font-size:13px}
.lpOw{display:grid;grid-template-columns:220px 1fr;gap:18px;align-items:start}.lpOwL{position:sticky;top:12px;display:grid;gap:2px}.lpOwLH{display:flex;align-items:center;justify-content:space-between;font-size:12px;font-weight:750;text-transform:uppercase;color:var(--mut);padding:4px 6px 8px}.lpAddOw{max-width:110px;background:var(--bg4);color:var(--txt);border:0;border-radius:8px;padding:4px 6px;font-size:12px;font-weight:600}
.lpOwI{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:9px;color:var(--mut);font-weight:600;text-align:left}.lpOwI:hover{background:var(--hov);color:var(--txt)}.lpOwI.on{background:var(--sel);color:var(--txt)}.lpOwI span:nth-child(2){flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lpOwX{display:grid;opacity:0;padding:2px;border-radius:5px}.lpOwI:hover .lpOwX{opacity:1}.lpOwX:hover{background:rgba(237,66,69,.2);color:#ff7b7b}
.lpOwSec{font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:var(--mut);margin:18px 0 0;font-weight:750}.lpOwR .lpPerm b{font-size:14.5px}
.lpTri{display:flex;flex:none;border-radius:9px;overflow:hidden;border:1px solid var(--line2)}.lpTri button{width:34px;height:30px;display:grid;place-items:center;font-weight:800;color:var(--mut);background:var(--bg3);transition:background .12s,color .12s}.lpTri button+button{border-left:1px solid var(--line2)}.lpTri .d.on{background:#da373c;color:#fff}.lpTri .n.on{background:var(--bg4);color:var(--txt)}.lpTri .a.on{background:#23a55a;color:#fff}.lpTri.dis{opacity:.45}
.lpSave{position:sticky;bottom:18px;margin:0 auto;max-width:720px;width:calc(100% - 40px);display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 10px 10px 18px;border-radius:14px;background:#0b0b0e;box-shadow:0 10px 40px rgba(0,0,0,.5);border:1px solid var(--line2);transform:translateY(160%);opacity:0;transition:transform .3s cubic-bezier(.34,1.4,.64,1),opacity .2s;pointer-events:none;font-weight:600}.lpSave.show{transform:none;opacity:1;pointer-events:auto}.lpSave>div{display:flex;gap:8px;align-items:center}.lpOk{background:#23a55a!important;background-image:none!important}
.lpSave.shake{animation:lpShake .45s;background:#da373c}@keyframes lpShake{20%,60%{transform:translateX(-8px)}40%,80%{transform:translateX(8px)}}
@media (max-width:820px){.lpShell{flex-direction:column}.lpNav{flex:none;justify-content:flex-start;border-right:0;border-bottom:1px solid var(--line)}.lpNavIn{width:auto;flex-direction:row;padding:10px;overflow-x:auto;padding-right:70px}.lpNavI{white-space:nowrap;width:auto;font-size:14px}.lpNavH{display:none}.lpNavSep{display:none}.lpPage{padding:20px 16px 120px}.lpEsc{top:8px;right:8px}.lpEsc small{display:none}.lpStyles{grid-template-columns:1fr}.lpStats{grid-template-columns:repeat(2,1fr)}.lpOw{grid-template-columns:1fr}.lpOwL{position:static}.lpMemRow{grid-template-columns:34px 1fr 42px}.lpMemRow .lpMD,.lpMemRow .lpChipsR{display:none}.lpMemH{display:none}.lpRoleRow{grid-template-columns:34px 1fr 60px 96px}.lpGrip{display:none}.lpTblH{grid-template-columns:1fr 60px 96px}.lpPal{grid-template-columns:repeat(10,1fr)}}
@media (prefers-reduced-motion:reduce){.lpShell,.lpSave,.lpRoleG,.lpRoleH{animation:none!important;transition:none!important}}
`;
document.head.append(css);
console.info('Lapid v1 : rôles et permissions chargés');
})();
