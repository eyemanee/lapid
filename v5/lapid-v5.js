/*
  Lapid v5 — extension de la v4 (à charger APRÈS le <script> principal de index.html) :
    <script src="v5/lapid-v5.js"></script>
  Ajoute : nouveau design, cartes de profil (bannière, pronoms, nom d'affichage, badges, bio repliable),
  catégories et création de salons texte/vocal, panneau « Voix connectée », écran d'appel avec tuiles,
  caméra et partage d'écran (PeerJS), soundboard mixée au micro, markdown étendu, embeds personnalisés
  (badge APP réservé aux admins), lecteurs vidéo (YouTube, Vimeo, Twitch, Dailymotion, Streamable, mp4/webm),
  changelogs avec fenêtre « Nouveautés » gérés dans le panneau admin, sons gérés dans le panneau admin.
  Base utilisée : profiles(display_name,pronouns,banner_url,accent), server_channels.category,
  lapid_changelogs, lapid_sounds. Les messages restent chiffrés de bout en bout (les embeds sont dans le texte chiffré).
*/
(function(){"use strict";
if(typeof S==="undefined"||typeof renderSide!=="function"){console.error("Lapid v5 : charge ce fichier après le script principal de index.html");return}
const V5={started:null,vid:{cam:null,screen:null},vout:new Map(),rv:new Map(),vel:new Map(),raw:null,mix:null,stage:false,focus:null,sounds:[],soundsAt:0,sbuf:new Map(),cls:[],admSnd:[],lastSnd:0,clT:null};
window.LapidV5=V5;
const EMB="::embed::";
const URL_RE=/\bhttps?:\/\/[^\s<>]+[^\s<>.,;:!?)\]'"]/g;
const dn=p=>p?.display_name||p?.username||"Utilisateur";
const isHttp=u=>/^https?:\/\//i.test(String(u||""));
const inCall=()=>!!(V.chanId||(V.dm&&V.dm.state==="on"));

/* ================= ICÔNES ================= */
Object.assign(IC,{
cam:"M17 10.5V7a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3.5l4 4v-11l-4 4z",
screen:"M20 18a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2H1v2h22v-2h-3zM4 6h16v10H4V6z",
sound:"M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z",
signal:"M2 22h3v-5H2zm5 0h3v-9H7zm5 0h3V9h-3zm5 0h3V3h-3z",
expand:"M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z",
embed:"M9.4 16.6 4.8 12l4.6-4.6L8 6l-6 6 6 6 1.4-1.4zm5.2 0 4.6-4.6-4.6-4.6L16 6l6 6-6 6-1.4-1.4z",
crown:"M5 16 3 5l5.5 5L12 4l3.5 6L21 5l-2 11H5zm14 3a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-1h14v1z",
spark:"M12 2l2.4 7.2H22l-6.2 4.5 2.4 7.3L12 16.5 5.8 21l2.4-7.3L2 9.2h7.6z",
play:"M8 5v14l11-7z"});
IC.camoff=IC.cam+IC.slash;

/* ================= DESIGN ================= */
const CSS=`
:root{--bg0:#07080b;--bg1:#0e1015;--bg2:#111319;--bg3:#181b23;--bg4:#20242e;--hov:rgba(255,255,255,.045);--sel:rgba(255,122,31,.11);--line:rgba(255,255,255,.06);--line2:rgba(255,255,255,.1);--txt:#eceef3;--mut:#8e93a3;--acc:#ff7a1f;--acc2:#ffb067;--vio:#8b5cff;--panel:#14161d}
html:not(.desktop),html:not(.desktop) body{background:radial-gradient(900px 600px at -10% -10%,rgba(255,122,31,.10),transparent 60%),radial-gradient(800px 600px at 110% 110%,rgba(139,92,255,.10),transparent 60%),#07080b}
.srv{border-radius:15px;box-shadow:inset 0 0 0 1px var(--line)}
.srv:hover,.srv.on{border-radius:12px}
.srv.on{box-shadow:0 6px 18px rgba(255,122,31,.35)}
.item{border-radius:10px}
.item.on{background:var(--sel);box-shadow:inset 2px 0 var(--acc)}
.btn{border-radius:10px}
.btn:not(.sec):not(.danger):not(.ok){background:linear-gradient(135deg,var(--acc),#ff9a4d)}
.modal{border-radius:18px}
.composer{border-radius:14px;border-color:var(--line2);transition:border-color .15s,box-shadow .15s}
.composer:focus-within{border-color:rgba(255,122,31,.45);box-shadow:0 0 0 3px rgba(255,122,31,.12)}
.topbar{background:linear-gradient(180deg,rgba(255,255,255,.025),transparent)}
.msg.head{margin-top:14px}
.tab.on{background:var(--sel);color:var(--acc2)}
@media (min-width:769px){
.app{gap:6px;padding:0 8px 8px;grid-template-columns:68px 264px minmax(0,1fr)}
.titlebar{justify-content:center}
.titlebar::before{content:"";position:absolute;left:16px;top:10px;width:16px;height:16px;border-radius:5px;background:linear-gradient(135deg,var(--acc),var(--vio));box-shadow:0 0 14px rgba(255,122,31,.5)}
.titlebar::after{content:"lapid";position:absolute;left:40px;font-weight:800;letter-spacing:-.02em;font-size:14px}
.rail{padding-bottom:96px}
.srv.on::before,.srv.unread:not(.on)::before,.srv:hover:not(.on)::before{left:-12px}
.sidebar{border:1px solid var(--line);border-radius:18px;padding-bottom:88px}
.main{border:1px solid var(--line);border-radius:18px;overflow:hidden}
.userBar{left:14px;bottom:14px;width:324px;border-radius:14px;background:var(--bg3)}
}
/* markdown */
.mdh{display:block;font-weight:800;line-height:1.25;margin:4px 0 2px}.mdh1{font-size:1.5em}.mdh2{font-size:1.25em}.mdh3{font-size:1.1em}
.mdsub{display:block;font-size:.8em;color:var(--mut)}
.body blockquote{display:block;border-left:4px solid rgba(255,255,255,.18);padding-left:10px;margin:2px 0}
.body ul,.body ol{margin:2px 0 2px 24px;white-space:normal}.body li{white-space:pre-wrap}
/* embeds */
.embeds{display:flex;flex-direction:column;gap:6px;margin-top:6px;max-width:min(520px,100%)}
.emb{position:relative;border-radius:8px;background:var(--bg1);border:1px solid var(--line);border-left:4px solid var(--ec,#ff7a1f);padding:10px 14px 12px;overflow:hidden}
.embProv{font-size:12px;color:var(--mut)}
.embLink{display:block;font-weight:600;margin:2px 0 8px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.player{position:relative;aspect-ratio:16/9;border-radius:6px;background:#000;overflow:hidden;cursor:pointer;display:grid;place-items:center}
.player img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.playB{position:relative;width:56px;height:56px;border-radius:50%;background:rgba(0,0,0,.65);display:grid;place-items:center;color:#fff;transition:transform .15s,background .15s}
.player:hover .playB{transform:scale(1.08);background:var(--ec)}
.embGrid{display:flex;gap:14px}.embMain{flex:1;min-width:0}
.embAuth{display:flex;gap:8px;align-items:center;font-size:13px;font-weight:600;margin-bottom:6px}
.embAuth img,.embFoot img{width:22px;height:22px;border-radius:50%;object-fit:cover}
.embTitle{font-weight:700;font-size:16px;color:var(--txt);display:block;margin-bottom:6px}a.embTitle{color:#6cb6ff}
.embDesc{font-size:14px;color:#d9dbe2;white-space:pre-wrap;overflow-wrap:anywhere}
.emb .embThumb{width:80px;height:80px;max-width:none;border-radius:8px;object-fit:cover;flex:none;margin:0}
.emb .embImg{display:block;width:100%;max-width:100%;max-height:360px;object-fit:cover;margin-top:12px;border-radius:8px}
.embFoot{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--mut);margin-top:10px;font-weight:600}
.appTag{font-size:10px;font-weight:800;background:#5865f2;color:#fff;border-radius:4px;padding:1px 5px;margin-left:6px;vertical-align:2px}
/* lecteur flottant */
.pip{position:fixed;right:20px;bottom:20px;z-index:70;width:min(480px,calc(100vw - 24px));border-radius:14px;overflow:hidden;background:#000;border:1px solid var(--line2);box-shadow:0 20px 60px rgba(0,0,0,.6)}
.pip header{display:flex;align-items:center;gap:4px;padding:5px 5px 5px 12px;background:var(--bg3);font-size:13px;font-weight:600;cursor:move;touch-action:none}
.pip iframe,.pip video{display:block;width:100%;aspect-ratio:16/9;border:0;background:#000}
.pip.big{width:min(960px,calc(100vw - 24px))}
/* salons */
.grpH .catT{display:flex;align-items:center;gap:2px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.03em}
.catT.col svg{transform:rotate(-90deg)}
.vt{font-size:12px;color:var(--ok);font-variant-numeric:tabular-nums;margin-left:auto}
.vusers{padding:0 0 4px 30px}
.vuser{cursor:pointer;border-radius:6px;padding:3px 6px;width:100%;text-align:left}
.vuser:hover{background:var(--hov);color:var(--txt)}
.live{font-size:10px;font-weight:800;background:#ed4245;color:#fff;border-radius:4px;padding:1px 5px}
.ctype{display:flex;align-items:center;gap:12px;padding:12px;border-radius:12px;background:var(--bg3);border:1px solid var(--line);margin-top:8px;cursor:pointer}
.ctype:has(input:checked){border-color:var(--acc);background:rgba(255,122,31,.08)}
.ctype input{accent-color:var(--acc)}.ctype small{display:block;color:var(--mut);font-size:12px}
/* panneau vocal */
.voicePanel{padding:8px;border-top:0}
.vp5{border-radius:14px;background:var(--bg3);border:1px solid var(--line2);padding:10px}
.vpTop{display:flex;align-items:center;gap:10px}
.vpSig{width:36px;height:36px;flex:none;border-radius:10px;display:grid;place-items:center;color:var(--ok);background:rgba(59,165,93,.12);border:1px solid rgba(59,165,93,.3)}
.vpTop .nm b{display:block;font-size:14px}.vpTop .nm small{color:var(--mut);font-size:12px;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.vpBtns{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:10px}
.vpB{height:36px;border-radius:9px;background:var(--bg4);border:1px solid var(--line);display:grid;place-items:center;color:var(--txt)}
.vpB:hover{background:#2a2f3c}.vpB.on{background:var(--acc);color:#111}
/* écran d'appel */
.stage{position:absolute;inset:0;z-index:12;display:flex;flex-direction:column;background:radial-gradient(120% 80% at 50% 0,#1b1e29,#08090c);animation:fade .2s}
.stTop{height:52px;flex:none;display:flex;align-items:center;gap:10px;padding:0 10px 0 18px;border-bottom:1px solid var(--line)}
.stT{margin-left:auto;font-variant-numeric:tabular-nums;color:var(--ok);font-weight:600}
.stGrid{flex:1;min-height:0;display:grid;gap:10px;padding:16px;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));grid-auto-rows:minmax(170px,1fr);overflow:auto;align-content:center}
.tile{position:relative;border-radius:16px;background:var(--bg3);border:1px solid var(--line);display:grid;place-items:center;overflow:hidden;min-height:170px;cursor:pointer;transition:box-shadow .15s}
.tile.speaking{box-shadow:0 0 0 3px var(--ok)}
.tile .av{width:88px;height:88px;font-size:32px}
.tile video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000}
.tile video.mirror{transform:scaleX(-1)}
.tile.focus{grid-column:1/-1;grid-row:span 2}
.tLab{position:absolute;left:10px;bottom:10px;padding:3px 9px;border-radius:8px;background:rgba(0,0,0,.6);font-size:13px;font-weight:600;display:flex;gap:6px;align-items:center;max-width:calc(100% - 20px)}
.stBar{flex:none;display:flex;justify-content:center;gap:12px;padding:14px;flex-wrap:wrap}
.stB{width:52px;height:52px;border-radius:50%;background:var(--bg4);border:1px solid var(--line2);display:grid;place-items:center;color:var(--txt);transition:filter .15s,transform .1s}
.stB:hover{filter:brightness(1.25)}.stB:active{transform:scale(.95)}
.stB.on{background:var(--txt);color:#111}.stB.off{color:var(--bad)}.stB.red{background:var(--bad);color:#fff;border-color:transparent}
/* carte de profil */
.modal.pcard5{padding:0;width:min(360px,100%);overflow:hidden}
.pc5 .pcBan{height:120px;background:linear-gradient(135deg,var(--acc),var(--vio));background-size:cover;background-position:center}
.pcTop{display:flex;align-items:flex-end;gap:8px;padding:0 16px;margin-top:-46px}
.av.pcAv{width:92px;height:92px;font-size:34px;border:6px solid var(--panel);flex:none}
.av.pcAv.dot::after{width:24px;height:24px;border-width:4px;border-color:var(--panel);right:-2px;bottom:-2px}
.pcBub{position:relative;margin-bottom:12px;min-width:0}
.pcBub>*{display:inline-flex;align-items:center;gap:6px;padding:8px 12px;border-radius:16px;background:var(--bg3);border:1px solid var(--line2);font-size:13px;color:var(--mut);max-width:210px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pcBub button:hover{color:var(--txt)}
.pcBub::before{content:"";position:absolute;left:-7px;top:-8px;width:10px;height:10px;border-radius:50%;background:var(--bg3);border:1px solid var(--line2)}
.pcBody{padding:10px 16px 16px}
.pcName{font-size:22px;font-weight:800;line-height:1.2}
.pcSub{font-size:14px;margin-top:2px;opacity:.85}
.pcBadges{display:flex;gap:4px;margin-top:8px;flex-wrap:wrap}
.pcBadge{display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:8px;background:var(--bg3);border:1px solid var(--line2);font-size:12px;font-weight:600}
.pcTip{display:flex;gap:8px;align-items:flex-start;margin-top:12px;padding:12px;border-radius:10px;border:1px solid rgba(88,140,255,.65);background:rgba(40,80,160,.13);font-size:14px}
.pcBio{margin-top:12px;font-size:14px}
.pcBio.clamp{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.pcMore{font-size:13px;font-weight:600;margin-top:4px;color:var(--txt)}.pcMore:hover{text-decoration:underline}
.pcMeta{margin-top:12px;font-size:12px;color:var(--mut)}
.pcBtns{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}
.pfWrap{display:flex;gap:32px;align-items:flex-start;flex-wrap:wrap}.pfForm{flex:1;min-width:260px}.pfPrev{width:340px}
.pfPrev .pc5{border-radius:14px;overflow:hidden;background:var(--panel);border:1px solid var(--line2)}
/* changelog & soundboard */
.modal.cl5{padding:0;width:min(540px,100%)}
.cl5Head{padding:26px 24px 18px;background:radial-gradient(120% 140% at 0 0,rgba(255,122,31,.35),transparent 60%),radial-gradient(120% 140% at 100% 0,rgba(139,92,255,.35),transparent 60%)}
.cl5V{display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:800;padding:3px 10px;border-radius:20px;background:rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.2);margin-bottom:10px}
.cl5Head h2{font-size:24px}
.cl5Img{display:block;width:100%;max-height:260px;object-fit:cover}
.cl5Body{padding:18px 24px 4px;font-size:15px}
.cl5 .row.end{padding:0 24px 22px}
.sbGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(100px,1fr));gap:8px;margin-top:12px}
.sbB{display:flex;flex-direction:column;align-items:center;gap:4px;padding:12px 6px;border-radius:12px;background:var(--bg3);border:1px solid var(--line2);transition:transform .1s,background .15s}
.sbB span{font-size:26px}.sbB small{font-size:12px;color:var(--mut);text-align:center}
.sbB:hover{border-color:var(--acc)}.sbB.hit{transform:scale(.94);background:rgba(255,122,31,.18)}
@media (max-width:768px){.pip{left:8px;right:8px;width:auto;bottom:calc(80px + var(--sb))}.pfPrev{width:100%}.stB{width:48px;height:48px}}
`;
const st=document.createElement("style");st.id="lapidV5Css";st.textContent=CSS;document.head.append(st);
document.documentElement.classList.add("v5");
if(/LapidAndroid/.test(navigator.userAgent))document.documentElement.classList.add("android");

/* ================= PROFILS ================= */
loadProfiles=async function(ids,force=false){const miss=[...new Set(ids)].filter(i=>i&&(force||!S.profiles[i]||!S.profiles[i]._v5));if(!miss.length)return;
  const[a,b]=await Promise.all([sb.from("profiles").select("id,username,avatar_url,status,bio,public_key,display_name,pronouns,banner_url,accent,created_at").in("id",miss),sb.from("lapid_wallets").select("user_id,equipped").in("user_id",miss)]);
  const eq={};(b.data||[]).forEach(w=>eq[w.user_id]=w.equipped||{});
  (a.data||[]).forEach(p=>{p.eq=eq[p.id]||{};p._v5=1;if(S.me&&p.id===S.me.id)Object.assign(S.me,p);else S.profiles[p.id]=p})};
function bannerStyle(p){const u=isHttp(p.banner_url)?safeUrl(p.banner_url):"";if(u)return`background-image:url(&quot;${u}&quot;)`;if(HEX.test(p.accent||""))return`background:${p.accent}`;return""}
function pcardHTML(uid,preview){const me=uid===S.user.id,p=me?S.me:prof(uid),u=esc(uid),bio=String(p.bio||""),long=bio.length>140||bio.split("\n").length>3,srv=curServer();
  const B=(i,t,c="")=>`<span class="pcBadge"${c?` style="color:${c}"`:""}>${ic(i,14)}${t}</span>`,badges=[];
  if(S.admins.has(uid))badges.push(B("shield","Équipe Lapid","var(--acc)"));
  if(srv&&srv.owner_id===uid)badges.push(B("crown","Propriétaire","#f0b232"));
  if(p.public_key)badges.push(B("lock","Chiffré"));
  if(!me&&isFriend(uid))badges.push(B("wave","Ami"));
  const act=preview?"":"pcStatus";
  const bub=me?`<button data-act="${act}">${p.status?esc(p.status):ic("plus",14)+" Ajouter un statut"}</button>`:p.status?`<span>${esc(p.status)}</span>`:"";
  const tip=me&&!preview&&!LS.get("pcTip",false)?`<div class="pcTip"><span style="flex:1">Ton profil (nom, avatar, bannière, statut et bio) est visible par tous les utilisateurs de Lapid. Tu peux le modifier dans les <a href="#" data-act="editProfile">paramètres de profil</a> à tout moment.</span><button class="ib sm" data-act="pcTipX" title="Fermer">${ic("x",16)}</button></div>`:"";
  let btns="";if(!preview){const f=friendRow(uid),bl=S.blocks.has(uid);
    if(me)btns='<button class="btn sec" data-act="editProfile">Modifier le profil</button>';
    else if(bl)btns=`<button class="btn sec" data-act="fUnblock" data-u="${u}">Débloquer</button>`;
    else btns=`<button class="btn" data-act="pMsg" data-u="${u}">Message</button>`+(f?.status==="accepted"?`<button class="btn sec" data-act="pCall" data-u="${u}" title="Appel vocal">${ic("phone",16)}</button><button class="btn sec" data-act="pRemove" data-u="${u}">Retirer l'ami</button>`:f&&f.addressee===S.user.id?`<button class="btn ok" data-act="fAccept" data-id="${esc(f.id)}">Accepter la demande</button>`:f?'<button class="btn sec" disabled>Demande envoyée</button>':`<button class="btn sec" data-act="pAdd" data-u="${u}">Ajouter en ami</button>`)+`<button class="btn danger" data-act="pBlock" data-u="${u}">Bloquer</button>`}
  const since=p.created_at?` · Membre depuis le ${new Date(p.created_at).toLocaleDateString("fr-FR",{day:"numeric",month:"short",year:"numeric"})}`:"";
  return `<div class="pc5"><div class="pcBan${bnCls(p)}" style="${bannerStyle(p)}"></div><div class="pcTop">${avHTML(p,"pcAv",true)}${bub?`<div class="pcBub">${bub}</div>`:""}</div><div class="pcBody"><h2 class="pcName${nc(p)}">${esc(dn(p))}</h2><div class="pcSub selectable">${esc(p.username)}${p.pronouns?` <span class="dotSep">•</span> ${esc(p.pronouns)}`:""}</div>${badges.length?`<div class="pcBadges">${badges.join("")}</div>`:""}${tip}${bio?`<div class="pcBio body selectable${long?" clamp":""}">${md(bio)}</div>${long?'<button class="pcMore" data-act="pcMore">Afficher la bio complète</button>':""}`:""}<div class="pcMeta">${esc(preview?ST_LABEL[myStatus()]:statusText(uid))}${since}</div>${btns?`<div class="pcBtns">${btns}</div>`:""}</div></div>`}
openProfile=async function(uid){if(!uid)return;await loadProfiles([uid],true);const m=modal(pcardHTML(uid,false));m.classList.add("pcard5")};
USER_SEC.profile={t:"Profils",r:async()=>{const me=S.me;return `<h2 class="sTitle">Profils</h2><div class="pfWrap"><div class="pfForm">
  <label class="f" style="margin-top:0">Nom d'affichage</label><input class="in" id="pfDn" maxlength="32" value="${esc(me.display_name||"")}" placeholder="${esc(me.username)}">
  <label class="f">Pronoms</label><input class="in" id="pfPr" maxlength="40" value="${esc(me.pronouns||"")}" placeholder="ex. il/lui">
  <label class="f">Avatar</label><div class="row"><button class="btn sm" data-sa="avatar">Changer l'avatar</button>${me.avatar_url?'<button class="btn sec sm" data-sa="avatarDel">Retirer</button>':""}</div>
  <label class="f">Bannière</label><div class="row"><input class="in" id="pfBan" placeholder="Lien https d'une image" value="${esc(me.banner_url||"")}"><button class="btn sec sm" data-sa="bannerUp">Importer</button></div>
  <label class="f">Couleur de la bannière</label><div class="row"><input type="color" id="pfAcc" value="${HEX.test(me.accent||"")?me.accent:"#ff7a1f"}"><label class="row" style="gap:6px"><input type="checkbox" id="pfAccOn"${me.accent?" checked":""}> Utiliser cette couleur (si pas d'image)</label></div>
  <label class="f">Statut personnalisé</label><input class="in" id="pfStatus" maxlength="60" value="${esc(me.status||"")}" placeholder="Qu'est-ce que tu racontes ?">
  <label class="f">À propos de moi</label><textarea class="in" id="pfBio" rows="5" maxlength="190" placeholder="Parle un peu de toi… (markdown accepté)">${esc(me.bio||"")}</textarea>
  <div class="row end"><button class="btn" data-sa="saveProfile">Enregistrer</button></div>
  <label class="f">Cosmétiques</label><p class="sub">Couleur de pseudo, décoration d'avatar et bannière s'équipent dans la <a href="#" data-nav="#shop">Boutique</a>.</p></div>
  <div class="pfPrev"><label class="f" style="margin-top:0">Aperçu</label>${pcardHTML(S.user.id,true)}</div></div>`}};
SA.bannerUp=async()=>{const f=await pickImage(),url=f&&await uploadImage(f);if(url){const i=$("#pfBan");if(i)i.value=url;toast("Image importée : clique sur Enregistrer")}};
SA.saveProfile=async b=>{const v=id=>($("#"+id)?.value||"").trim(),ban=v("pfBan");if(ban&&!/^https:\/\//i.test(ban))return toast("Lien de bannière invalide (il doit commencer par https://)","bad");
  const row={status:v("pfStatus").slice(0,60)||null,bio:v("pfBio").slice(0,190),display_name:v("pfDn").slice(0,32)||null,pronouns:v("pfPr").slice(0,40)||null,banner_url:ban||null,accent:$("#pfAccOn")?.checked?$("#pfAcc").value:null};
  b.disabled=true;const{error}=await sb.from("profiles").update(row).eq("id",S.user.id);b.disabled=false;if(error)return toast(error.message,"bad");Object.assign(S.me,row);renderUserBar();toast("Profil enregistré ✔");refreshSec();debounce("wallet",loadWallet,500)};

/* ================= MARKDOWN ================= */
md=function(text){const keep=[],K=h=>"\u0001"+(keep.push(h)-1)+"\u0001";let s=esc(text);
  s=s.replace(/```(?:[a-z0-9+#-]*\n)?([\s\S]*?)```/gi,(_,c)=>K(`<pre><code>${c}</code></pre>`));
  s=s.replace(/`([^`\n]+)`/g,(_,c)=>K(`<code>${c}</code>`));
  s=s.replace(/\[([^\]\n]{1,200})\]\((https?:\/\/[^\s)]+)\)/g,(_,t,u)=>K(`<a class="link" href="${u}" target="_blank" rel="noopener noreferrer" title="${u}">${t}</a>`));
  s=s.replace(/&lt;(https?:\/\/[^\s&]+)&gt;/g,(_,u)=>K(`<a class="link" href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`));
  s=s.replace(/\bhttps?:\/\/[^\s<]+[^\s<.,;:!?)\]'"]/g,u=>K(`<a class="link" href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`));
  s=s.replace(/\*\*\*(.+?)\*\*\*/g,"<b><i>$1</i></b>").replace(/\*\*(.+?)\*\*/g,"<b>$1</b>").replace(/__(.+?)__/g,"<u>$1</u>").replace(/(^|[^*\w])\*(?!\s)(.+?)\*(?!\w)/gm,"$1<i>$2</i>").replace(/(^|[^_\w])_(?!\s)([^_\n]+?)_(?!\w)/gm,"$1<i>$2</i>").replace(/~~(.+?)~~/g,"<s>$1</s>").replace(/\|\|(.+?)\|\|/g,`<span class="spoil" onclick="this.classList.add('on')">$1</span>`);
  s=s.replace(/(^|[\s(])@([\w.-]{2,32})/g,(_,b,n)=>`${b}<span class="ment">@${n}</span>`);
  const em=S.assets[S.cur?.serverId]||[];
  if(em.length)s=s.replace(/:([\w-]{2,32}):/g,(m,n)=>{const a=em.find(x=>x.name===n);return a?`<img class="inlineEmoji" src="${esc(safeUrl(a.url))}" alt=":${n}:" title=":${n}:">`:m});
  const L=s.split("\n"),out=[];let i=0;const push=(h,b)=>out.push({h,b});
  while(i<L.length){const l=L[i];let m;
    if(/^&gt;&gt;&gt; ?/.test(l)){push(`<blockquote>${[l.replace(/^&gt;&gt;&gt; ?/,""),...L.slice(i+1)].join("\n")}</blockquote>`,1);break}
    if(/^&gt; ?/.test(l)){const q=[];while(i<L.length&&/^&gt; ?/.test(L[i]))q.push(L[i++].replace(/^&gt; ?/,""));push(`<blockquote>${q.join("\n")}</blockquote>`,1);continue}
    if((m=l.match(/^(#{1,3}) (.+)$/))){push(`<span class="mdh mdh${m[1].length}">${m[2]}</span>`,1);i++;continue}
    if((m=l.match(/^-# (.+)$/))){push(`<span class="mdsub">${m[1]}</span>`,1);i++;continue}
    if(/^\s*[-*•] \S/.test(l)){const it=[];while(i<L.length&&/^\s*[-*•] \S/.test(L[i]))it.push(L[i++].replace(/^\s*[-*•] /,""));push(`<ul>${it.map(x=>`<li>${x}</li>`).join("")}</ul>`,1);continue}
    if(/^\s*\d{1,3}[.)] \S/.test(l)){const st=parseInt(l,10)||1,it=[];while(i<L.length&&/^\s*\d{1,3}[.)] \S/.test(L[i]))it.push(L[i++].replace(/^\s*\d{1,3}[.)] /,""));push(`<ol start="${st}">${it.map(x=>`<li>${x}</li>`).join("")}</ol>`,1);continue}
    push(l,0);i++}
  s=out.map((o,k)=>(k&&!o.b&&!out[k-1].b?"\n":"")+o.h).join("");
  return s.replace(/\u0001(\d+)\u0001/g,(_,i)=>keep[i])};

/* ================= EMBEDS & LECTEURS VIDÉO ================= */
function ensureEmbed(m){if(!m||typeof m.content!=="string"||!m.content.startsWith(EMB))return m;try{const o=JSON.parse(m.content.slice(EMB.length));m._embed=o&&typeof o.e==="object"?o.e:{};m.content=typeof o.t==="string"&&o.t?o.t:null}catch{}return m}
const _openMsg=openMsg;openMsg=async function(m){const r=await _openMsg(m);return ensureEmbed(r)};
const _msgHTML=msgHTML;msgHTML=function(m,prev){ensureEmbed(m);return _msgHTML(m,prev)};
const _startEdit=startEdit;startEdit=function(id){const m=S.msgs.find(x=>x.id===id);if(m&&m._embed)return toast("Un embed ne peut pas être modifié : supprime-le puis renvoie-le","bad");_startEdit(id)};
function embedCard(e){e=e||{};const T=(v,n)=>String(v||"").slice(0,n),col=HEX.test(e.color||"")?e.color:"#ff7a1f",u=k=>isHttp(e[k])?esc(safeUrl(String(e[k]))):"";
  const au=T(e.author,64),ti=T(e.title,200),ds=T(e.desc,2000),ft=T(e.footer,100),th=u("thumb"),im=u("image"),lk=u("url"),ai=u("author_icon"),fi=u("footer_icon");
  if(!au&&!ti&&!ds&&!th&&!im&&!ft)return"";
  return `<div class="emb custom" style="--ec:${col}"><div class="embGrid"><div class="embMain">${au?`<div class="embAuth">${ai?`<img src="${ai}" alt="">`:""}${esc(au)}</div>`:""}${ti?(lk?`<a class="embTitle" href="${lk}" target="_blank" rel="noopener noreferrer">${esc(ti)}</a>`:`<div class="embTitle">${esc(ti)}</div>`):""}${ds?`<div class="embDesc">${md(ds)}</div>`:""}</div>${th?`<img class="embThumb att" src="${th}" alt="" loading="lazy">`:""}</div>${im?`<img class="embImg att" src="${im}" alt="" loading="lazy">`:""}${ft?`<div class="embFoot">${fi?`<img src="${fi}" alt="">`:""}${esc(ft)}</div>`:""}</div>`}
const tw=src=>({prov:"Twitch",col:"#9146ff",src});
function vidInfo(u){let x;try{x=new URL(u)}catch{return null}const h=x.hostname.toLowerCase().replace(/^(www|m)\./,""),p=x.pathname,host=encodeURIComponent(location.hostname||"localhost");let m;
  const yt=id=>{const t=parseInt(String(x.searchParams.get("t")||x.searchParams.get("start")||"").replace(/s$/,""),10);return{prov:"YouTube",col:"#ff0033",thumb:`https://i.ytimg.com/vi/${id}/hqdefault.jpg`,src:`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0${t>0?"&start="+t:""}`}};
  if(h==="youtu.be"&&(m=p.match(/^\/([\w-]{11})/)))return yt(m[1]);
  if(h==="youtube.com"||h==="music.youtube.com"){const v=x.searchParams.get("v");if(v&&/^[\w-]{11}$/.test(v))return yt(v);if((m=p.match(/^\/(?:shorts|embed|live)\/([\w-]{11})/)))return yt(m[1])}
  if(h==="vimeo.com"&&(m=p.match(/^\/(\d{4,})/)))return{prov:"Vimeo",col:"#1ab7ea",src:`https://player.vimeo.com/video/${m[1]}?autoplay=1`};
  if((h==="dailymotion.com"&&(m=p.match(/^\/video\/([a-z0-9]+)/i)))||(h==="dai.ly"&&(m=p.match(/^\/([a-z0-9]+)/i))))return{prov:"Dailymotion",col:"#0a64ff",thumb:`https://www.dailymotion.com/thumbnail/video/${m[1]}`,src:`https://geo.dailymotion.com/player.html?video=${m[1]}&autoplay=1`};
  if(h==="clips.twitch.tv"&&(m=p.match(/^\/([\w-]+)/)))return tw(`https://clips.twitch.tv/embed?clip=${m[1]}&parent=${host}`);
  if(h==="twitch.tv"){if((m=p.match(/^\/videos\/(\d+)/)))return tw(`https://player.twitch.tv/?video=v${m[1]}&parent=${host}`);if((m=p.match(/^\/\w+\/clip\/([\w-]+)/)))return tw(`https://clips.twitch.tv/embed?clip=${m[1]}&parent=${host}`);if((m=p.match(/^\/(\w{3,25})\/?$/)))return tw(`https://player.twitch.tv/?channel=${m[1]}&parent=${host}`)}
  if(h==="streamable.com"&&(m=p.match(/^\/(\w+)$/)))return{prov:"Streamable",col:"#2c7cf6",src:`https://streamable.com/e/${m[1]}?autoplay=1`};
  if(/\.(mp4|webm|ogv|mov|m4v)$/i.test(p))return{direct:1};
  if(/\.(png|jpe?g|gif|webp|avif)$/i.test(p))return{img:1};
  return null}
const fileName=u=>{try{return decodeURIComponent(new URL(u).pathname.split("/").pop())||u}catch{return u}};
function linkEmbed(u,m){const v=vidInfo(u);if(!v)return"";const su=esc(safeUrl(u));if(!su)return"";
  if(v.img)return m.image_url===u?"":`<img class="att" src="${su}" loading="lazy" alt="">`;
  const play=`<span class="playB">${ic("play",28)}</span>`;
  if(v.direct)return `<div class="emb"><div class="embProv">Vidéo</div><a class="embLink link" href="${su}" target="_blank" rel="noopener noreferrer">${esc(fileName(u))}</a><div class="player" data-act="pip" data-src="${su}" data-direct="1" data-t="${esc(fileName(u))}">${play}</div></div>`;
  return `<div class="emb" style="--ec:${v.col}"><div class="embProv">${esc(v.prov)}</div><a class="embLink link" href="${su}" target="_blank" rel="noopener noreferrer">${esc(u)}</a><div class="player" data-act="pip" data-src="${esc(v.src)}" data-t="${esc(v.prov)}">${v.thumb?`<img src="${esc(v.thumb)}" loading="lazy" alt="">`:""}${play}</div></div>`}
function decorate(){const box=$("#messages");if(!box||!S.cur)return;const byId=new Map(S.msgs.map(m=>[m.id,m]));
  for(const el of $$(".msg[data-id]",box)){const m=byId.get(el.dataset.id),c=m&&$(".c",el);if(!c)continue;const p=prof(m.user_id),nm=$(".name",el),bot=m._embed&&m._embed.bot&&S.admins.has(m.user_id);
    if(nm){if(bot){nm.innerHTML=esc(String(m._embed.bot).slice(0,32))+'<span class="appTag">APP</span>';const av=$(".gut .av",el),bu=isHttp(m._embed.bot_icon)?safeUrl(String(m._embed.bot_icon)):"";if(av&&bu){av.style.backgroundImage=`url("${bu}")`;av.textContent=""}}else if(p.display_name)nm.textContent=p.display_name}
    if(S.blocks.has(m.user_id)||m._locked||S.editing===m.id)continue;
    let h=m._embed?embedCard(m._embed):"";
    if(m.content){const urls=[...new Set(m.content.match(URL_RE)||[])].slice(0,3);for(const u of urls)h+=linkEmbed(u,m)}
    if(h)c.insertAdjacentHTML("beforeend",`<div class="embeds">${h}</div>`)}}
const _renderMsgs=renderMsgs;renderMsgs=function(mode){if(!S.cur)return;const el=$("#messages"),atB=mode==="bottom"||(mode!=="keep"&&nearBottom());_renderMsgs(mode);try{decorate()}catch(e){console.warn("v5 embeds",e)}if(atB)el.scrollTop=el.scrollHeight};
function openPip(src,title,direct){let p=$("#pip");if(!p){p=document.createElement("div");p.id="pip";p.className="pip";document.body.append(p)}
  p.innerHTML=`<header><span class="nm">${esc(title||"Vidéo")}</span><button class="ib sm" data-pip="big" title="Agrandir / réduire">${ic("expand",16)}</button><button class="ib sm" data-pip="x" title="Fermer">${ic("x",16)}</button></header>${direct?`<video src="${esc(src)}" controls autoplay playsinline></video>`:`<iframe src="${esc(src)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`}`;
  p.onclick=e=>{const b=e.target.closest("[data-pip]");if(!b)return;if(b.dataset.pip==="x")p.remove();else p.classList.toggle("big")};
  const hd=$("header",p);hd.onpointerdown=e=>{if(e.target.closest("button"))return;const r=p.getBoundingClientRect(),dx=e.clientX-r.left,dy=e.clientY-r.top;hd.setPointerCapture(e.pointerId);
    hd.onpointermove=ev=>{p.style.left=Math.max(0,Math.min(innerWidth-r.width,ev.clientX-dx))+"px";p.style.top=Math.max(0,Math.min(innerHeight-40,ev.clientY-dy))+"px";p.style.right="auto";p.style.bottom="auto"};
    hd.onpointerup=()=>{hd.onpointermove=null}}}
function embedModal(){if(!S.cur)return toast("Ouvre d'abord une conversation","bad");const F=(k,l,ph="",max=300)=>`<div><label class="f">${l}</label><input class="in" data-e="${k}" maxlength="${max}" placeholder="${esc(ph)}"></div>`;
  const m=modal(`<h2>${ic("embed",20)} Créer un embed</h2><p class="sub">Il sera chiffré comme un message normal.</p>${S.isAdmin?`<div class="g2">${F("bot","Nom du bot (admins)","ex. Pomni",32)}${F("bot_icon","Avatar du bot (URL)","https://…")}</div>`:""}
  ${F("text","Texte au-dessus (optionnel)","",1000)}<div class="g2">${F("author","Auteur","",64)}${F("author_icon","Icône de l'auteur (URL)","https://…")}</div>
  <div class="g2">${F("title","Titre","An EXIT?",200)}${F("url","Lien du titre (URL)","https://…")}</div>
  <label class="f">Description (markdown)</label><textarea class="in" data-e="desc" rows="4" maxlength="2000"></textarea>
  <div class="g2">${F("thumb","Miniature (URL)","https://…")}${F("image","Grande image (URL)","https://…")}</div>
  <div class="g2">${F("footer","Pied de page","",100)}${F("footer_icon","Icône du pied (URL)","https://…")}</div>
  <label class="f">Couleur de la barre</label><input type="color" data-e="color" value="#ed4245">
  <label class="f">Aperçu</label><div id="embPrev"></div>
  <div class="row end"><button class="btn sec" data-x>Annuler</button><button class="btn" data-ok>Envoyer</button></div>`);m.style.width="min(620px,100%)";
  const read=()=>{const o={};$$("[data-e]",m).forEach(i=>{const v=i.value.trim();if(v)o[i.dataset.e]=v});return o};
  const upd=()=>{const{text,...e}=read();$("#embPrev",m).innerHTML=(text?`<div class="body">${md(text)}</div>`:"")+(embedCard(e)||'<p class="sub">Remplis au moins un titre, une description ou une image.</p>')};m.addEventListener("input",upd);upd();
  $("[data-x]",m).onclick=closeModal;
  $("[data-ok]",m).onclick=()=>{const{text,...e}=read();if(!e.title&&!e.desc&&!e.image&&!e.thumb)return toast("Ajoute au moins un titre, une description ou une image","bad");
    for(const k of["url","thumb","image","author_icon","footer_icon","bot_icon"])if(e[k]&&!isHttp(e[k]))return toast("Les liens doivent commencer par https://","bad");
    if(!S.isAdmin){delete e.bot;delete e.bot_icon}const payload=EMB+JSON.stringify({t:text||null,e});if(payload.length>4000)return toast("Embed trop long (4000 caractères max)","bad");closeModal();send(payload)}}

/* ================= SALONS & CATÉGORIES ================= */
renderSide=function(){const s=curServer();if(!s)return renderHomeSide();
  const own=s.owner_id===S.user.id,chs=S.channels[s.id]||[];
  $("#sideHead").innerHTML=`<span class="t">${esc(s.name)}</span><button class="ib" data-act="invite" title="Inviter">${ic("invite",18)}</button>${own?`<button class="ib" data-act="addch" data-type="text" title="Créer un salon">${ic("plus",18)}</button>`:""}<button class="ib" data-act="srvset" title="Paramètres du serveur">${ic("gear",18)}</button>`;
  const tRow=c=>{const n=S.unread[c.id]||0;return `<button class="item${S.cur?.id===c.id?" on":""}${n?" unread":""}" data-ch="${esc(c.id)}"><span class="hash">#</span><span class="nm">${esc(c.name)}</span>${n?badge(n):""}</button>`};
  const vRow=c=>{const us=V.states[c.id]||[],t0=us.length?Math.min(...us.map(u=>+u.at||Date.now())):0;
    return `<button class="item${V.chanId===c.id?" on":""}" data-vc="${esc(c.id)}"><span class="hash">${ic("vol",18)}</span><span class="nm">${esc(c.name)}</span>${us.length?`<span class="vt" data-vt="${t0}">${fmtDur(Date.now()-t0)}</span>`:""}</button><div class="vusers">${us.map(u=>{const p=prof(u.uid);return `<div class="vuser row" data-prof="${esc(u.uid)}">${avHTML(p,"s")}<span class="nm${nc(p)}">${esc(dn(p))}</span>${u.screen?'<span class="live">EN DIRECT</span>':""}${u.cam?ic("cam",14):""}${u.muted||u.deaf?ic(u.deaf?"headoff":"micoff",14):""}</div>`}).join("")}${V.chanId===c.id?`<button class="vuser row" data-act="invite">${ic("invite",16)}<span class="nm">Inviter dans le salon vocal</span>${ic("chevR",16)}</button>`:""}</div>`};
  const head=(t,type)=>`<div class="grpH"><span>${t}</span>${own?`<button data-act="addch" data-type="${type}" title="Créer un salon">${ic("plus",16)}</button>`:""}</div>`;
  const unc=chs.filter(c=>!c.category),ut=unc.filter(c=>c.type!=="voice"),uv=unc.filter(c=>c.type==="voice"),cats=[];chs.forEach(c=>{if(c.category&&!cats.includes(c.category))cats.push(c.category)});
  let h="";if(ut.length||own)h+=head("Salons textuels","text")+ut.map(tRow).join("");if(uv.length||own)h+=head("Salons vocaux","voice")+uv.map(vRow).join("");
  for(const cat of cats){const col=LS.get(`cat:${s.id}:${cat}`,false),list=chs.filter(c=>c.category===cat),show=col?list.filter(c=>S.cur?.id===c.id||V.chanId===c.id||S.unread[c.id]):list;
    h+=`<div class="grpH" data-cat-h="${esc(cat)}"><button class="catT${col?" col":""}" data-act="catToggle" data-cat="${esc(cat)}">${ic("chev",14)}<span>${esc(cat)}</span></button>${own?`<button data-act="addch" data-type="text" data-cat="${esc(cat)}" title="Créer un salon dans ${esc(cat)}">${ic("plus",16)}</button>`:""}</div>`+show.filter(c=>c.type!=="voice").map(tRow).join("")+show.filter(c=>c.type==="voice").map(vRow).join("")}
  $("#sideList").innerHTML=h||'<p class="empty">Aucun salon pour le moment.</p>'};
createChannel=function(type="text",cat=""){const s=curServer();if(!s)return Promise.resolve(false);if(s.owner_id!==S.user.id){toast("Seul le propriétaire du serveur peut créer des salons","bad");return Promise.resolve(false)}
  const cats=[...new Set((S.channels[s.id]||[]).map(c=>c.category).filter(Boolean))];
  return new Promise(res=>{const m=modal(`<h2>Créer un salon</h2><p class="sub">dans ${esc(cat||s.name)}</p><label class="f">Type de salon</label>
    <label class="ctype"><input type="radio" name="ct" value="text"${type!=="voice"?" checked":""}><span class="hash" style="font-size:22px">#</span><span class="nm"><b>Texte</b><small>Messages, images, GIF, embeds et vidéos</small></span></label>
    <label class="ctype"><input type="radio" name="ct" value="voice"${type==="voice"?" checked":""}><span class="hash">${ic("vol",22)}</span><span class="nm"><b>Vocal</b><small>Voix, caméra, partage d'écran et soundboard</small></span></label>
    <label class="f">Nom du salon</label><input class="in" id="cN" maxlength="40" placeholder="nouveau-salon">
    <label class="f">Catégorie (optionnelle)</label><input class="in" id="cC" maxlength="40" list="cCats" value="${esc(cat)}" placeholder="ex. Gaming"><datalist id="cCats">${cats.map(c=>`<option value="${esc(c)}">`).join("")}</datalist><p class="sub" style="margin-top:4px">Tape un nouveau nom pour créer une catégorie.</p>
    <div class="row end"><button class="btn sec" data-x>Annuler</button><button class="btn" data-ok>Créer le salon</button></div>`),n=$("#cN",m);n.focus();
    const go=async()=>{const t=$("input[name=ct]:checked",m).value;let name=n.value.trim();if(t!=="voice")name=name.toLowerCase().replace(/\s+/g,"-").replace(/[^\p{L}\p{N}_-]/gu,"");name=name.slice(0,40);if(!name)return toast("Donne un nom au salon","bad");
      const category=$("#cC",m).value.trim().slice(0,40)||null,b=$("[data-ok]",m);b.disabled=true;
      const{error}=await sb.from("server_channels").insert({server_id:s.id,name,type:t,category,position:(S.channels[s.id]||[]).length});b.disabled=false;if(error)return toast(error.message,"bad");
      closeModal();toast(t==="voice"?"Salon vocal créé 🔊":"Salon créé ✔");await reloadServers();res(true)};
    $("[data-ok]",m).onclick=go;n.onkeydown=e=>{if(e.key==="Enter")go()};$("[data-x]",m).onclick=()=>{closeModal();res(false)}})};
async function updCh(q,row){const{error}=await q.update(row);if(error)toast(error.message,"bad");await reloadServers()}
async function moveCh(c,dir){const list=(S.channels[c.server_id]||[]).filter(x=>(x.type==="voice")===(c.type==="voice")&&(x.category||"")===(c.category||"")),i=list.indexOf(c),j=i+dir;if(i<0||j<0||j>=list.length)return;
  const all=S.channels[c.server_id],a=list[i],b=list[j],pa=all.indexOf(a),pb=all.indexOf(b);
  const r=await Promise.all([sb.from("server_channels").update({position:pb}).eq("id",a.id),sb.from("server_channels").update({position:pa}).eq("id",b.id)]);const er=r.find(x=>x.error);if(er)toast(er.error.message,"bad");reloadServers()}
document.addEventListener("contextmenu",e=>{const s=curServer();if(!s||!S.user||s.owner_id!==S.user.id)return;const it=e.target.closest("#sideList [data-ch],#sideList [data-vc]"),cat=e.target.closest("#sideList [data-cat-h]");if(!it&&!cat)return;e.preventDefault();
  if(cat){const name=cat.dataset.catH;return showCtx(e.clientX,e.clientY,[{t:"Créer un salon ici",f:()=>createChannel("text",name)},{t:"Renommer la catégorie",f:async()=>{const n=await ask("Renommer la catégorie","Nouveau nom",name,"Renommer");if(n)updCh(sb.from("server_channels").eq("server_id",s.id).eq("category",name),{category:n.slice(0,40)})}},{t:"Supprimer la catégorie (garde les salons)",d:1,f:()=>updCh(sb.from("server_channels").eq("server_id",s.id).eq("category",name),{category:null})}])}
  const c=chanById(it.dataset.ch||it.dataset.vc);if(!c)return;
  showCtx(e.clientX,e.clientY,[{t:"Renommer",f:async()=>{let n=await ask("Renommer le salon","Nouveau nom",c.name,"Renommer");if(!n)return;if(c.type!=="voice")n=n.toLowerCase().replace(/\s+/g,"-");updCh(sb.from("server_channels").eq("id",c.id),{name:n.slice(0,40)})}},
    {t:"Changer de catégorie…",f:async()=>{const n=await ask("Catégorie","Nom de la catégorie",c.category||"","Déplacer");if(n)updCh(sb.from("server_channels").eq("id",c.id),{category:n.slice(0,40)})}},
    ...(c.category?[{t:"Retirer de la catégorie",f:()=>updCh(sb.from("server_channels").eq("id",c.id),{category:null})}]:[]),
    {t:"Monter",f:()=>moveCh(c,-1)},{t:"Descendre",f:()=>moveCh(c,1)},
    {t:"Supprimer le salon",d:1,f:async()=>{if(!await confirmBox("Supprimer le salon",`« ${c.name} » et tous ses messages seront supprimés.`,"Supprimer"))return;if(V.chanId===c.id)await leaveVoice(true);const{error}=await sb.rpc("lapid_delete_server_channel",{p_channel:c.id});if(error)toast(error.message,"bad");reloadServers()}}])});

/* ================= MICRO MIXÉ (soundboard) ================= */
getMic=async function(){if(V.stream)return V.stream;const ns=S.settings.ns!==false;let raw;
  try{raw=await navigator.mediaDevices.getUserMedia({audio:{deviceId:S.settings.mic?{ideal:S.settings.mic}:undefined,echoCancellation:ns,noiseSuppression:ns,autoGainControl:true},video:false})}
  catch(e){toast("Micro inaccessible : "+(e.name==="NotAllowedError"?"autorisation refusée":e.name==="NotFoundError"?"aucun micro détecté":e.message),"bad");return null}
  const prev=V5.raw;V5.raw=raw;
  try{const a=ac(),dest=a.createMediaStreamDestination(),src=a.createMediaStreamSource(raw);src.connect(dest);try{V5.mix?.src.disconnect()}catch{}V5.mix={dest,src};V.stream=dest.stream}catch(e){console.warn("mixage",e);V5.mix=null;V.stream=raw}
  if(prev&&prev!==raw)prev.getTracks().forEach(t=>t.stop());
  applyMute(false);watchLevel(S.user.id,raw);return V.stream};
stopMic=function(){V.stream?.getTracks().forEach(t=>t.stop());V5.raw?.getTracks().forEach(t=>t.stop());try{V5.mix?.src.disconnect()}catch{}V5.mix=null;V5.raw=null;V.stream=null;V.an.clear()};
function vPayload(){return{uid:S.user.id,peerId:V.peerId,muted:V.muted,deaf:V.deaf,at:V5.joinAt||Date.now(),cam:!!V5.vid.cam,screen:!!V5.vid.screen}}
function syncVoiceTrack(){if(!V.chanId)return;const ch=V.vch.get(V.chanId);if(ch)Promise.resolve(ch.track(vPayload())).catch(()=>{})}
applyMute=function(sync=true){V5.raw?.getAudioTracks().forEach(t=>t.enabled=!V.muted&&!V.deaf);if(V.stream&&V.stream!==V5.raw)V.stream.getAudioTracks().forEach(t=>t.enabled=!V.deaf);$$("#audios audio").forEach(a=>a.muted=V.deaf);if(sync)syncVoiceTrack();renderVoicePanel()};
levels=function(){if(!V.an.size){clearInterval(V.lvl);V.lvl=null;return}for(const[uid,{an,buf}]of V.an){an.getByteTimeDomainData(buf);let m=0;for(let i=0;i<buf.length;i++){const v=Math.abs(buf[i]-128);if(v>m)m=v}const on=m>10&&!(uid===S.user?.id&&(V.muted||V.deaf));
  $$(`.vusers .av[data-uid="${uid}"],#voicePanel .av[data-uid="${uid}"],#stage .tile[data-uid="${uid}"]`).forEach(e=>e.classList.toggle("speaking",on))}};

/* ================= VOCAL : SALONS & APPELS ================= */
joinVoice=async function(id){if(V.chanId===id){openStage();return}if(V.joining)return;if(V.dm)return toast("Termine d'abord ton appel privé","bad");V.joining=true;
  try{if(V.chanId)await leaveVoice(true);
    const st=await getMic();if(!st)return;
    try{await ensurePeer()}catch{stopMic();return toast("Serveur vocal injoignable, réessaie","bad")}
    const ch=voiceChan(id);await ch.ready;V.chanId=id;V5.joinAt=Date.now();
    await ch.track(vPayload());
    for(const[uid,a]of Object.entries(ch.presenceState())){const pe=a[a.length-1];if(uid!==S.user.id&&pe?.peerId){const c=V.peer.call(pe.peerId,V.stream,{metadata:{kind:"voice",chan:id,uid:S.user.id}});if(c)bindCall(c,uid)}}
    SND.join();startTimer();renderSide();openStage()}
  finally{V.joining=false}};
const _leaveVoice=leaveVoice;leaveVoice=async function(silent){if(V.chanId){stopAllVid();dropRemote()}V5.stage=false;await _leaveVoice(silent);renderStage()};
const _endDmCall=endDmCall;endDmCall=function(n){if(V.dm){stopAllVid();dropRemote()}V5.stage=false;_endDmCall(n);renderStage()};
const _startTimer=startTimer;startTimer=function(){_startTimer();if(V.dm&&V.dm.state==="on")openStage()};
const _bindCall=bindCall;bindCall=function(call,uid){_bindCall(call,uid);for(const src of["cam","screen"])if(V5.vid[src]&&!V5.vout.has(src+":"+uid))sendVid(src,uid,call.peer)};
const _closePeerCall=closePeerCall;closePeerCall=function(uid){_closePeerCall(uid);for(const[k,r]of[...V5.rv])if(k.startsWith(uid+":")){try{r.call.close()}catch{}V5.rv.delete(k)}for(const[k,c]of[...V5.vout])if(k.endsWith(":"+uid)){try{c.close()}catch{}V5.vout.delete(k)}if(V5.stage)renderStage()};
const _onPeerCall=onPeerCall;onPeerCall=function(call){const m=call.metadata||{};if(m.kind!=="vid")return _onPeerCall(call);
  const uid=m.uid,src=m.src==="screen"?"screen":"cam";if(!uid||S.blocks.has(uid)||!V.calls.has(uid)){try{call.close()}catch{}return}
  const key=uid+":"+src,old=V5.rv.get(key);if(old&&old.call!==call)try{old.call.close()}catch{}
  V5.rv.set(key,{call,stream:null});call.answer();
  call.on("stream",s=>{const r=V5.rv.get(key);if(r&&r.call===call){r.stream=s;if(!V5.stage||src==="screen")openStage();else renderStage()}});
  const end=()=>{const r=V5.rv.get(key);if(r&&r.call===call){V5.rv.delete(key);renderStage()}};call.on("close",end);call.on("error",end)};
if(V.peer&&!V.peer.destroyed){try{V.peer.off("call");V.peer.on("call",c=>onPeerCall(c))}catch{}}

/* --- caméra & partage d'écran --- */
function sendVid(src,uid,peerId){const s=V5.vid[src];if(!s||!V.peer||!peerId)return;try{const c=V.peer.call(peerId,s,{metadata:{kind:"vid",src,uid:S.user.id}});if(c)V5.vout.set(src+":"+uid,c)}catch(e){console.warn("vidéo",e)}}
async function toggleVid(src){if(V5.vid[src])return stopVid(src);if(!inCall())return toast("Rejoins d'abord un salon vocal ou un appel","bad");let s;
  try{if(src==="cam")s=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30}},audio:false});
    else{if(!navigator.mediaDevices?.getDisplayMedia)return toast("Le partage d'écran n'est pas pris en charge sur cet appareil","bad");s=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:{ideal:30}},audio:false})}}
  catch(e){if(e.name==="NotAllowedError"&&src==="screen")return;return toast((src==="cam"?"Caméra":"Partage d'écran")+" impossible : "+(e.name==="NotAllowedError"?"autorisation refusée":e.name==="NotFoundError"?"aucune caméra détectée":e.message),"bad")}
  if(!inCall()){s.getTracks().forEach(t=>t.stop());return}
  V5.vid[src]=s;s.getVideoTracks()[0]?.addEventListener("ended",()=>{if(V5.vid[src]===s)stopVid(src)});
  for(const[uid,c]of V.calls)sendVid(src,uid,c.peer);syncVoiceTrack();openStage();renderVoicePanel()}
function stopVid(src){const s=V5.vid[src];if(!s)return;V5.vid[src]=null;s.getTracks().forEach(t=>t.stop());
  for(const[k,c]of[...V5.vout])if(k.startsWith(src+":")){const uid=k.slice(src.length+1);try{c.close()}catch{}V5.vout.delete(k);sig(uid,"vid-off",{src})}
  syncVoiceTrack();renderVoicePanel()}
function stopAllVid(){stopVid("cam");stopVid("screen");for(const c of V5.vout.values())try{c.close()}catch{}V5.vout.clear()}
function dropRemote(){for(const r of V5.rv.values())try{r.call.close()}catch{}V5.rv.clear();V5.vel.clear();V5.focus=null}
const sigOut=new Map();
function sig(uid,ev,payload){let ch=sigOut.get(uid);if(!ch){ch=sb.channel("lapid5-"+uid);ch.ready=new Promise(r=>ch.subscribe(s=>{if(s==="SUBSCRIBED")r()}));sigOut.set(uid,ch)}return ch.ready.then(()=>ch.send({type:"broadcast",event:ev,payload:{...payload,from:S.user.id}})).catch(()=>{})}

/* --- panneau « Voix connectée » --- */
renderVoicePanel=function(){const p=$("#voicePanel");trackPresence();if(!V.chanId&&!V.dm){p.classList.add("hidden");p.innerHTML="";renderUserBar();renderStage();return}p.classList.remove("hidden");
  let title,sub,live=true;if(V.chanId){const c=chanById(V.chanId),s=S.servers.find(x=>x.id===c?.server_id);title="Voix connectée";sub=`${c?.name||""} / ${s?.name||""}`}else{title={out:"Appel en cours…",in:"Appel entrant",on:"Appel connecté"}[V.dm.state];sub=dn(prof(V.dm.uid));live=V.dm.state==="on"}
  const B=(act,i,t,on)=>`<button class="vpB${on?" on":""}" data-act="${act}" title="${t}">${ic(i,20)}</button>`;
  p.innerHTML=`<div class="vp5"><div class="vpTop"><span class="vpSig">${ic("signal",20)}</span><div class="nm"><b class="vOk">${title}</b><small>${esc(sub)}${V.timer?` · <span id="vTime">${fmtDur(Date.now()-V.start)}</span>`:""}</small></div><button class="ib red rot" data-act="hang" title="Raccrocher">${ic("phone",20)}</button></div>${live?`<div class="vpBtns">${B("cam",V5.vid.cam?"cam":"camoff",V5.vid.cam?"Couper la caméra":"Activer la caméra",V5.vid.cam)}${B("screen","screen",V5.vid.screen?"Arrêter le partage d'écran":"Partager l'écran",V5.vid.screen)}${B("sboard","sound","Soundboard",false)}${B("stage","expand","Écran d'appel",V5.stage)}</div>`:""}</div>`;
  renderUserBar();renderStage()};

/* --- écran d'appel --- */
function openStage(){if(!inCall())return;V5.stage=true;if(isMobile())document.body.classList.add("chatOpen");renderStage()}
function closeStage(){V5.stage=false;renderStage();$("#voicePanel .vpB[data-act=stage]")?.classList.remove("on")}
function renderStage(){let el=$("#stage");if(!V5.stage||!inCall()){if(el)el.remove();if(!inCall())V5.stage=false;return}
  if(!el){el=document.createElement("div");el.id="stage";el.className="stage";$("#main").append(el)}
  const me=S.user.id,dm=!V.chanId,c=dm?null:chanById(V.chanId),srv=c&&S.servers.find(x=>x.id===c.server_id);
  const title=dm?dn(prof(V.dm.uid)):(c?.name||"Vocal"),sub=dm?"Appel privé":(srv?.name||"");
  const states=dm?[{uid:V.dm.uid}]:(V.states[V.chanId]||[]),uids=[...new Set([me,...states.map(x=>x.uid)])],so=uid=>uid===me?{muted:V.muted,deaf:V.deaf}:(states.find(x=>x.uid===uid)||{});
  const vids=[];for(const src of["screen","cam"])if(V5.vid[src])vids.push({k:me+":"+src,uid:me,src,stream:V5.vid[src],local:true});
  for(const[k,r]of V5.rv)if(r.stream){const i=k.lastIndexOf(":"),uid=k.slice(0,i),src=k.slice(i+1);if(uids.includes(uid))vids.push({k,uid,src,stream:r.stream})}
  const camU=new Set(vids.filter(v=>v.src==="cam").map(v=>v.uid)),tiles=[...vids.map(v=>({k:v.k,uid:v.uid,v})),...uids.filter(u=>!camU.has(u)).map(u=>({k:"a:"+u,uid:u}))];
  const lab=(uid,src)=>{const s=so(uid);return `<span class="tLab">${s.deaf?ic("headoff",14):s.muted?ic("micoff",14):""}<span class="nm">${esc(dn(prof(uid)))}${uid===me?" (toi)":""}</span>${src==="screen"?'<span class="live">EN DIRECT</span>':""}</span>`};
  const B=(act,i,t,cls="")=>`<button class="stB ${cls}" data-act="${act}" title="${t}">${ic(i,22)}</button>`;
  el.innerHTML=`<header class="stTop">${ic(dm?"phone":"vol",20)}<b style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:40%">${esc(title)}</b><span class="sub nm">${esc(sub)}</span><span class="stT" id="stT">${V.start?fmtDur(Date.now()-V.start):""}</span><button class="ib" data-act="stageClose" title="Revenir au chat">${ic("chat",18)}</button></header>
  <div class="stGrid">${tiles.map(t=>`<div class="tile${t.v?" vid":""}${V5.focus===t.k?" focus":""}" data-uid="${esc(t.uid)}" data-k="${esc(t.k)}" data-act="tileFocus">${t.v?"":avHTML(prof(t.uid))}${lab(t.uid,t.v?.src)}</div>`).join("")}</div>
  <div class="stBar">${B("mute",V.muted?"micoff":"mic",V.muted?"Réactiver le micro":"Couper le micro",V.muted?"off":"")}${B("deaf",V.deaf?"headoff":"head",V.deaf?"Réactiver le son":"Couper le son",V.deaf?"off":"")}${B("cam",V5.vid.cam?"cam":"camoff",V5.vid.cam?"Couper la caméra":"Activer la caméra",V5.vid.cam?"on":"")}${B("screen","screen",V5.vid.screen?"Arrêter le partage":"Partager l'écran",V5.vid.screen?"on":"")}${B("sboard","sound","Soundboard")}<button class="stB red rot" data-act="hang" title="Raccrocher">${ic("phone",22)}</button></div>`;
  const used=new Set();for(const v of vids){used.add(v.k);let ve=V5.vel.get(v.k);if(!ve){ve=document.createElement("video");ve.autoplay=true;ve.playsInline=true;ve.muted=true;V5.vel.set(v.k,ve)}if(ve.srcObject!==v.stream)ve.srcObject=v.stream;ve.classList.toggle("mirror",!!v.local&&v.src==="cam");
    const tile=[...el.querySelectorAll(".tile[data-k]")].find(x=>x.dataset.k===v.k);if(tile){tile.prepend(ve);ve.play().catch(()=>{})}}
  for(const k of[...V5.vel.keys()])if(!used.has(k))V5.vel.delete(k)}
document.addEventListener("click",e=>{if(V5.stage&&e.target.closest("[data-ch],[data-dm],[data-act=home],[data-s]"))closeStage()},true);
setInterval(()=>{const now=Date.now();$$("[data-vt]").forEach(e=>e.textContent=fmtDur(now-(+e.dataset.vt)));const t=$("#stT");if(t&&V.start&&V.timer)t.textContent=fmtDur(now-V.start)},1000);

/* ================= SOUNDBOARD ================= */
const BUILTIN=[{id:"b-ding",name:"Ding",emoji:"🔔"},{id:"b-horn",name:"Klaxon",emoji:"📯"},{id:"b-clap",name:"Applaudissements",emoji:"👏"},{id:"b-drum",name:"Ba-dum-tss",emoji:"🥁"},{id:"b-fail",name:"Raté",emoji:"🎺"},{id:"b-boing",name:"Boing",emoji:"🌀"}].map(s=>({...s,builtin:1,volume:1}));
function synth(a,id){const sr=a.sampleRate,mk=(sec,f)=>{const n=Math.floor(sr*sec),b=a.createBuffer(1,n,sr),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.max(-1,Math.min(1,f(i/sr)));return b};
  const sin=(f,t)=>Math.sin(2*Math.PI*f*t),saw=(f,t)=>2*((f*t)%1)-1,nz=()=>Math.random()*2-1;
  switch(id){
  case"b-ding":return mk(1.6,t=>.45*Math.exp(-3*t)*(sin(1318,t)+.5*sin(2636,t)+.25*sin(1975,t)));
  case"b-horn":return mk(1.4,t=>{const e=Math.min(1,t*30)*(t>1.2?Math.max(0,1-(t-1.2)*5):1);return .2*e*(saw(440,t)+saw(554,t)+saw(659,t))});
  case"b-clap":return mk(2.2,t=>{let v=0;for(let k=0;k<16;k++){const dt=t-(k*.12+((k*37)%7)*.011);if(dt>=0&&dt<.09)v+=nz()*Math.exp(-dt*55)}return .45*v*Math.max(0,1-t/2.4)});
  case"b-drum":return mk(1.6,t=>{const hit=(s,f,dec,noise)=>{const dt=t-s;if(dt<0)return 0;return Math.exp(-dt*dec)*(noise?nz()*.6:sin(f,dt))};return .5*(hit(0,150,12)+.8*hit(.2,190,10)+.7*hit(.42,60,6)+.6*hit(.42,0,4,1)+.5*hit(.2,0,25,1))});
  case"b-fail":return mk(2.2,t=>{const seg=Math.min(3,Math.floor(t/.45)),f=[392,370,349,330][seg],dt=t-seg*.45,vib=seg===3?8*Math.sin(2*Math.PI*6*t):0;return .22*Math.exp(-(seg===3?.9:2.5)*dt)*saw(f+vib,t)});
  case"b-boing":return mk(.9,t=>.5*Math.exp(-3*t)*Math.sin(2*Math.PI*(200*t+18*Math.sin(2*Math.PI*9*t)*Math.exp(-2*t))));}
  return mk(.2,()=>0)}
async function loadSounds(force){if(!force&&Date.now()-V5.soundsAt<60000)return;const{data}=await sb.from("lapid_sounds").select("*").order("created_at");V5.sounds=data||[];V5.soundsAt=Date.now()}
async function playSound(s){if(Date.now()-V5.lastSnd<700)return;V5.lastSnd=Date.now();const a=ac();let buf=V5.sbuf.get(s.id);
  if(!buf){try{if(s.builtin)buf=synth(a,s.id);else{const r=await fetch(s.url);if(!r.ok)throw 0;buf=await a.decodeAudioData(await r.arrayBuffer())}V5.sbuf.set(s.id,buf)}catch{return toast("Impossible de lire ce son (lien invalide ou bloqué par CORS)","bad")}}
  const src=a.createBufferSource(),g=a.createGain();src.buffer=buf;g.gain.value=Math.max(0,Math.min(2,+s.volume||1))*.9;src.connect(g);
  if(!V.deaf)g.connect(a.destination);if(V5.mix&&V.stream)g.connect(V5.mix.dest);src.start()}
async function soundboardModal(){await loadSounds();const vs=V.chanId?chanById(V.chanId)?.server_id:null,all=[...BUILTIN,...V5.sounds.filter(s=>!s.server_id||s.server_id===vs)];
  const m=modal(`<h2>${ic("sound",20)} Soundboard</h2><p class="sub">${V5.mix&&V.stream?"Les sons sont mixés à ton micro : tout le monde dans l'appel les entend.":"Tu n'es pas en vocal : aperçu local uniquement."}</p><div class="sbGrid">${all.map(s=>`<button class="sbB" data-snd="${esc(s.id)}"><span>${esc(s.emoji||"🔊")}</span><small>${esc(s.name)}</small></button>`).join("")}</div>${S.isAdmin?'<p class="sub" style="margin-top:12px">Ajoute des sons dans Administration → Soundboard.</p>':""}`);
  m.onclick=e=>{const b=e.target.closest("[data-snd]");if(!b)return;const s=all.find(x=>x.id===b.dataset.snd);if(s){playSound(s);b.classList.add("hit");setTimeout(()=>b.classList.remove("hit"),250)}}}

/* ================= CHANGELOGS ================= */
function showChangelog(c,preview){if(!c)return;if(!preview&&!$("#modal").classList.contains("hidden")){clearTimeout(V5.clT);V5.clT=setTimeout(()=>showChangelog(c),4000);return}
  if(!preview)LS.set("clSeen:"+S.user.id,c.id);const img=isHttp(c.image_url)?safeUrl(c.image_url):"";
  const m=modal(`<div class="cl5Head"><span class="cl5V">${ic("spark",12)} Version ${esc(c.version)}</span><h2>${esc(c.title)}</h2><p class="sub">Nouveautés de Lapid${c.published_at?" · "+fmtDate(c.published_at):""}</p></div>${img?`<img class="cl5Img" src="${esc(img)}" alt="">`:""}<div class="cl5Body body selectable">${md(c.body||"")}</div><div class="row end"><button class="btn" data-ok>C'est parti !</button></div>`);m.classList.add("cl5");$("[data-ok]",m).onclick=closeModal}
async function checkChangelog(){const{data}=await sb.from("lapid_changelogs").select("*").eq("published",true).order("published_at",{ascending:false,nullsFirst:false}).limit(1);const c=data?.[0];if(c&&LS.get("clSeen:"+S.user.id,"")!==c.id)showChangelog(c)}
USER_SEC.whatsnew={t:"Nouveautés",r:async()=>{const{data,error}=await sb.from("lapid_changelogs").select("*").eq("published",true).order("published_at",{ascending:false}).limit(30);if(error)throw error;
  return `<h2 class="sTitle">Nouveautés</h2>`+((data||[]).map(c=>{const img=isHttp(c.image_url)?safeUrl(c.image_url):"";return `<div class="sCard" style="margin-bottom:12px"><div class="row"><span class="chip on" style="margin:0">v${esc(c.version)}</span><b style="flex:1">${esc(c.title)}</b><span class="sub">${fmtDate(c.published_at)}</span></div>${img?`<img class="cl5Img" style="border-radius:10px;margin-top:10px" src="${esc(img)}" alt="">`:""}<div class="body selectable" style="margin-top:8px">${md(c.body||"")}</div></div>`}).join("")||'<p class="empty">Aucune note de version pour le moment.</p>')}};
ADM_SEC.changelogs={t:"Changelogs",r:async()=>{const{data,error}=await sb.from("lapid_changelogs").select("*").order("created_at",{ascending:false});if(error)throw error;V5.cls=data||[];
  return `<div class="row" style="margin-bottom:8px"><h2 class="sTitle" style="flex:1;margin:0">Changelogs — ${V5.cls.length}</h2><button class="btn" data-sa="clNew">+ Nouvelle version</button></div><p class="sub">Quand tu publies une version, la fenêtre « Nouveautés » s'affiche une seule fois pour chaque utilisateur (tout de suite pour ceux qui sont connectés). Le contenu accepte le markdown.</p>`
  +(V5.cls.map(c=>`<div class="aRow${c.published?"":" off"}"><div style="flex:1;min-width:0"><b>v${esc(c.version)} — ${esc(c.title)}</b>${c.published?'<span class="chip on">Publié</span>':'<span class="chip">Brouillon</span>'}<div class="sub">${c.published?"Publié le "+fmtDate(c.published_at):"Créé le "+fmtDate(c.created_at)}</div></div><button class="sBtn" data-sa="clPrev" data-id="${esc(c.id)}">Aperçu</button><button class="sBtn" data-sa="clEdit" data-id="${esc(c.id)}">Modifier</button><button class="sBtn" data-sa="clPub" data-id="${esc(c.id)}">${c.published?"Dépublier":"Publier"}</button><button class="ib red" data-sa="clDel" data-id="${esc(c.id)}" title="Supprimer">${ic("x",18)}</button></div>`).join("")||'<p class="empty">Aucun changelog.</p>')}};
function clForm(c){const isNew=!c;c=c||{version:"",title:"",body:"",image_url:"",published:false};
  const m=modal(`<h2>${isNew?"Nouvelle version":"Modifier le changelog"}</h2><div class="g2"><div><label class="f">Version</label><input class="in" id="clV" maxlength="20" value="${esc(c.version)}" placeholder="5.0"></div><div><label class="f">Image (URL, optionnelle)</label><input class="in" id="clI" value="${esc(c.image_url||"")}" placeholder="https://…"></div></div>
  <label class="f">Titre</label><input class="in" id="clT" maxlength="120" value="${esc(c.title)}" placeholder="Appels vidéo, soundboard et plus">
  <label class="f">Contenu (markdown)</label><textarea class="in" id="clB" rows="10" maxlength="8000" placeholder="## Nouveau&#10;- Partage d'écran&#10;- Soundboard">${esc(c.body||"")}</textarea>
  <label class="tgl"><span>Publier<br><span class="sub">Affiche la fenêtre de nouveautés à tout le monde.</span></span><input type="checkbox" id="clP"${c.published?" checked":""}><i></i></label>
  <div class="row end"><button class="btn sec" data-x>Annuler</button><button class="btn" data-ok>${isNew?"Créer":"Enregistrer"}</button></div>`);m.style.width="min(640px,100%)";
  $("[data-x]",m).onclick=closeModal;
  $("[data-ok]",m).onclick=async e=>{const v=$("#clV",m).value.trim().replace(/^v/i,""),title=$("#clT",m).value.trim(),img=$("#clI",m).value.trim(),pub=$("#clP",m).checked;
    if(!v)return toast("Indique un numéro de version","bad");if(!title)return toast("Donne un titre","bad");if(img&&!isHttp(img))return toast("Lien d'image invalide","bad");
    const row={version:v,title,body:$("#clB",m).value,image_url:img||null,published:pub,published_at:pub?(c.published&&c.published_at?c.published_at:new Date().toISOString()):null};
    e.target.disabled=true;const r=isNew?await sb.from("lapid_changelogs").insert(row):await sb.from("lapid_changelogs").update(row).eq("id",c.id);e.target.disabled=false;
    if(r.error)return toast(r.error.message,"bad");closeModal();toast(pub?"Changelog publié 🎉":"Brouillon enregistré ✔");refreshSec()}}
Object.assign(SA,{
  clNew:()=>clForm(),clEdit:b=>clForm(V5.cls.find(c=>c.id===b.dataset.id)),clPrev:b=>showChangelog(V5.cls.find(c=>c.id===b.dataset.id),true),
  clPub:async b=>{const c=V5.cls.find(x=>x.id===b.dataset.id);if(!c)return;const pub=!c.published;const{error}=await sb.from("lapid_changelogs").update({published:pub,published_at:pub?new Date().toISOString():null}).eq("id",c.id);if(error)return toast(error.message,"bad");toast(pub?"Changelog publié 🎉":"Changelog dépublié");refreshSec()},
  clDel:async b=>{const c=V5.cls.find(x=>x.id===b.dataset.id);if(!c||!await confirmBox("Supprimer le changelog",`« v${c.version} — ${c.title} » sera supprimé.`,"Supprimer"))return;const{error}=await sb.from("lapid_changelogs").delete().eq("id",c.id);if(error)return toast(error.message,"bad");refreshSec()},
  sndNew:()=>sndForm(),
  sndTest:b=>{const s=V5.admSnd.find(x=>x.id===b.dataset.id);if(s){V5.sbuf.delete(s.id);playSound(s)}},
  sndDel:async b=>{const s=V5.admSnd.find(x=>x.id===b.dataset.id);if(!s||!await confirmBox("Supprimer le son",`« ${s.name} » sera retiré de la soundboard.`,"Supprimer"))return;const{error}=await sb.from("lapid_sounds").delete().eq("id",s.id);if(error)return toast(error.message,"bad");V5.soundsAt=0;refreshSec()}});

/* ================= ADMIN : SOUNDBOARD ================= */
ADM_SEC.sounds={t:"Soundboard",r:async()=>{const{data,error}=await sb.from("lapid_sounds").select("*").is("server_id",null).order("created_at");if(error)throw error;V5.admSnd=data||[];
  return `<div class="row" style="margin-bottom:8px"><h2 class="sTitle" style="flex:1;margin:0">Soundboard — ${V5.admSnd.length} son(s)</h2><button class="btn" data-sa="sndNew">+ Nouveau son</button></div><p class="sub">Ces sons s'ajoutent aux 6 sons intégrés et sont disponibles pour tout le monde. Utilise un lien direct vers un fichier MP3, OGG ou WAV hébergé sur un site qui autorise CORS (Supabase Storage, GitHub raw…). Évite les sons très longs.</p>`
  +(V5.admSnd.map(s=>`<div class="aRow"><span style="font-size:24px">${esc(s.emoji||"🔊")}</span><div style="flex:1;min-width:0"><b>${esc(s.name)}</b><div class="sub nm">${esc(s.url)} · volume ${s.volume??1}</div></div><button class="sBtn" data-sa="sndTest" data-id="${esc(s.id)}">Écouter</button><button class="ib red" data-sa="sndDel" data-id="${esc(s.id)}" title="Supprimer">${ic("x",18)}</button></div>`).join("")||'<p class="empty">Aucun son personnalisé.</p>')}};
function sndForm(){const m=modal(`<h2>Nouveau son</h2><div class="g2"><div><label class="f">Nom</label><input class="in" id="snN" maxlength="32"></div><div><label class="f">Émoji</label><input class="in" id="snE" maxlength="8" value="🔊"></div></div><label class="f">Lien du fichier audio</label><input class="in" id="snU" placeholder="https://…/son.mp3"><label class="f">Volume</label><input type="range" id="snV" min="0.1" max="2" step="0.1" value="1" style="width:100%"><div class="row end"><button class="btn sec" data-x>Annuler</button><button class="btn sec" data-t>Écouter</button><button class="btn" data-ok>Ajouter</button></div>`),v=id=>$("#"+id,m).value.trim();$("#snN",m).focus();
  $("[data-x]",m).onclick=closeModal;
  $("[data-t]",m).onclick=()=>{if(!isHttp(v("snU")))return toast("Lien invalide","bad");const id="t-"+Date.now();V5.lastSnd=0;playSound({id,url:v("snU"),volume:+v("snV")})};
  $("[data-ok]",m).onclick=async e=>{if(!v("snN"))return toast("Donne un nom au son","bad");if(!isHttp(v("snU")))return toast("Le lien doit commencer par https://","bad");e.target.disabled=true;const{error}=await sb.from("lapid_sounds").insert({name:v("snN"),emoji:v("snE")||"🔊",url:v("snU"),volume:+v("snV")||1,server_id:null});e.target.disabled=false;if(error)return toast(error.message,"bad");closeModal();V5.soundsAt=0;toast("Son ajouté 🔊");refreshSec()}}

/* ================= NAVIGATION DES PARAMÈTRES ================= */
userNav=function(){return[
  {items:[{id:"account",i:"user",l:"Compte",subs:[["acc-info","Infos du compte"],["acc-sec","Mot de passe et sécurité"],["acc-status","Statut du compte"]]},{id:"profile",i:"edit",l:"Profils"},{id:"privacy",i:"lock",l:"Données et confidentialité"},{id:"notifs",i:"bell",l:"Notifications"}]},
  {t:"Paramètres de l'application",items:[{id:"voice",i:"mic",l:"Voix et audio"},{id:"look",i:"palette",l:"Apparence"}]},
  {t:"Lapid",items:[{id:"whatsnew",i:"spark",l:"Nouveautés"},{id:"#shop",i:"shop",l:"Boutique"},{id:"#quests",i:"quest",l:"Quêtes"},...(S.isAdmin?[{id:"#admin",i:"shield",l:"Administration"}]:[])]},
  {items:[{id:"#logout",i:"logout",l:"Se déconnecter",d:1}]}]};
const admNav=()=>[{t:"Administration",items:[{id:"overview",i:"chart",l:"Vue d'ensemble"},{id:"users",i:"members",l:"Utilisateurs"},{id:"servers",i:"grid",l:"Serveurs"},{id:"quests",i:"quest",l:"Quêtes"},{id:"shop",i:"shop",l:"Boutique"},{id:"changelogs",i:"spark",l:"Changelogs"},{id:"sounds",i:"sound",l:"Soundboard"},{id:"ann",i:"mega",l:"Annonces"}]},{items:[{id:"#user",i:"back",l:"Paramètres utilisateur"}]}];
navHTML=function(){const q=($("#sSearch")?.value||"").trim().toLowerCase(),groups=SET.kind==="admin"?admNav():userNav();
  return groups.map(g=>{const its=g.items.filter(i=>!q||i.l.toLowerCase().includes(q)||(i.subs||[]).some(s=>s[1].toLowerCase().includes(q)));if(!its.length)return"";
    return(g.t?`<div class="sGrp">${esc(g.t)}</div>`:'<div class="sSep"></div>')+its.map(i=>`<button class="sNavI${SET.sec===i.id?" on":""}${i.d?" d":""}" data-nav="${i.id}">${ic(i.i,20)}<span>${esc(i.l)}</span></button>`+(i.subs&&(SET.sec===i.id||q)?`<div class="sSubs">${i.subs.map(s=>`<button class="sSub${SET.sec===i.id&&SET.anchor===s[0]?" on":""}" data-nav="${i.id}" data-anchor="${s[0]}">${esc(s[1])}</button>`).join("")}</div>`:"")).join("")}).join("")};
const _look=USER_SEC.look.r;USER_SEC.look.r=async()=>(await _look()).replace("· v4","· v5");

/* ================= ACTIONS ================= */
Object.assign(ACT,{
  addch:a=>createChannel(a.dataset.type||"text",a.dataset.cat||""),
  catToggle:a=>{const k=`cat:${S.serverId}:${a.dataset.cat}`;LS.set(k,!LS.get(k,false));renderSide()},
  cam:()=>toggleVid("cam"),screen:()=>toggleVid("screen"),sboard:()=>soundboardModal(),
  stage:()=>V5.stage?closeStage():openStage(),stageClose:()=>closeStage(),
  tileFocus:a=>{V5.focus=V5.focus===a.dataset.k?null:a.dataset.k;renderStage()},
  embed:()=>embedModal(),pip:a=>openPip(a.dataset.src,a.dataset.t,!!a.dataset.direct),
  pcStatus:()=>{closeModal();editCustomStatus()},pcTipX:a=>{LS.set("pcTip",true);a.closest(".pcTip")?.remove()},
  pcMore:a=>{const b=a.previousElementSibling;if(!b)return;b.classList.toggle("clamp");a.textContent=b.classList.contains("clamp")?"Afficher la bio complète":"Réduire"},
  pCall:a=>{closeModal();callUser(a.dataset.u)}});

/* ================= DÉMARRAGE ================= */
function injectComposer(){const cmp=$("#composer");if(cmp&&!$("[data-act=embed]",cmp))$("[data-act=emoji]",cmp)?.insertAdjacentHTML("beforebegin",`<button type="button" class="ib" data-act="embed" title="Créer un embed">${ic("embed")}</button>`)}
async function v5Start(){if(!S.started||!S.user||V5.started===S.user.id)return;V5.started=S.user.id;
  try{await loadProfiles([S.user.id,...Object.keys(S.profiles)],true)}catch(e){console.warn(e)}
  const me=S.user.id;
  const db=sb.channel("v5db-"+me).on("postgres_changes",{event:"*",schema:"public",table:"lapid_changelogs"},p=>{const n=p.new;if(n&&n.published&&n.author!==me&&LS.get("clSeen:"+me,"")!==n.id)showChangelog(n)}).on("postgres_changes",{event:"*",schema:"public",table:"lapid_sounds"},()=>{V5.soundsAt=0}).subscribe();
  const sg=sb.channel("lapid5-"+me).on("broadcast",{event:"vid-off"},({payload})=>{const k=payload?.from+":"+(payload?.src==="screen"?"screen":"cam"),r=V5.rv.get(k);if(r){try{r.call.close()}catch{}V5.rv.delete(k);renderStage()}}).subscribe();
  S.subs.push(db,sg);
  renderRail();renderSide();renderUserBar();if(S.cur)renderMsgs("keep");if(V.chanId||V.dm)renderVoicePanel();
  setTimeout(()=>checkChangelog().catch(console.warn),1500)}
const _enterApp=enterApp;enterApp=async function(u){await _enterApp(u);v5Start()};
const _cleanup=cleanup;cleanup=function(){_cleanup();stopAllVid();dropRemote();V5.stage=false;$("#stage")?.remove();$("#pip")?.remove();sigOut.forEach(c=>sb.removeChannel(c));sigOut.clear();V5.started=null};
injectComposer();
if(S.started&&S.user)v5Start();
console.info("Lapid v5 chargé");
})();
