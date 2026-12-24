/* ===== Lapid v1 : pack de fonctionnalites. Reponses, transfert, sondages, messages vocaux et fichiers chiffres, epingles,
   messages enregistres, recherche, rappels, commandes /, autocompletion, sourdine, non lus, recompense du jour, raccourcis. ===== */
(()=>{'use strict';
if(typeof S==='undefined'||typeof sb==='undefined'||typeof renderMsgs!=='function'){console.warn('[lapid plus] script principal introuvable');return}
const L=(f,e)=>S.settings.lang==='en'?e:f;
const FW='::fw::',POLL='::poll::',FIL='::file::',BK='lapid-files',MAX=10*1024*1024;
const F={reply:null,newId:null,pins:new Set(),ref:new Map(),refQ:new Set(),votes:new Map(),voteL:new Set(),saved:new Set(),rt:null,uid:null,daily:null,blobs:new Map(),au:null,url:null,play:null,rec:null,ac:null,sc:null};
window.LapidPlus=F;
const real=id=>!!id&&!String(id).startsWith('tmp-');
const nm=u=>{const p=prof(u)||{};return p.display_name||p.username||'?'};
const cut=(s,n)=>{s=String(s||'');return s.length>n?s.slice(0,n-1)+'…':s};
const sec=n=>{n=Math.max(0,Math.round(n||0));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')};
const size=n=>n<1024?n+' o':n<1048576?Math.round(n/1024)+' Ko':(n/1048576).toFixed(1)+' Mo';
const fail=e=>toast((e&&e.message)||String(e),'bad');
const I={reply:'M10 9V5l-7 7 7 7v-4.1c5 0 8.5 1.6 11 5.1-1-5-4-10-11-11z',fwd:'M14 9V5l7 7-7 7v-4.1c-5 0-8.500 1.600-11 5.100 1-5 4-10 11-11z',save:'M17 3H7a2 2 0 0 0-2 2v16l7-3 7 3V5a2 2 0 0 0-2-2z',play:'M8 5v14l11-7z',pause:'M6 5h4v14H6zm8 0h4v14h-4z',file:'M6 2a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6H6zm7 7V3.500L18.500 9H13z',down:'M16.590 8.590 12 13.170 7.410 8.590 6 10l6 6 6-6z'};
const sv=(n,s=18)=>`<svg width='${s}' height='${s}' viewBox='0 0 24 24' fill='currentColor' aria-hidden='true'><path d='${I[n]}'/></svg>`;

/* ---------- format des messages (tout est dans le contenu chiffre) ---------- */
function ens(m){if(!m||typeof m.content!=='string')return m;let c=m.content;const x=/^::rp::([0-9a-f-]{36})::/.exec(c);
  if(x){m._rp=x[1];c=c.slice(x[0].length)}
  if(c.startsWith(FW)){m._fw=true;c=c.slice(FW.length)}
  if(c.startsWith(POLL)){try{const o=JSON.parse(c.slice(POLL.length));if(o&&typeof o.q==='string'&&Array.isArray(o.o)&&o.o.length>1&&o.o.length<11){m._poll={q:o.q.slice(0,300),o:o.o.map(v=>String(v).slice(0,100))};c=''}}catch(e){}}
  else if(c.startsWith(FIL)){try{const o=JSON.parse(c.slice(FIL.length));if(o&&/^[0-9a-f-]{36}\/[0-9a-f-]{36}$/.test(o.p)&&typeof o.k==='string'){m._file={p:o.p,k:o.k,n:String(o.n||'fichier').slice(0,200),m:String(o.m||''),s:+o.s||0,d:+o.d||0,v:o.v?1:0};c=''}}catch(e){}}
  m.content=c||null;return m}
function snip(m){if(!m)return'';if(m._locked)return L('Message chiffré','Encrypted message');if(m._poll)return'📊 '+m._poll.q;if(m._file)return m._file.v?L('🎤 Message vocal','🎤 Voice message'):'📎 '+m._file.n;
  if(m.content)return cut(m.content.replace(/\|\|[\s\S]+?\|\|/g,'▒▒▒').replace(/\s+/g,' '),140);if(m._embed)return m._embed.title||'Embed';return m.image_url?'📷 Image':''}
const _open=openMsg;openMsg=async function(m){return ens(await _open(m))};
const _html=msgHTML;msgHTML=function(m,prev){ens(m);return _html(m,prev)};
let pre='';
const _seal=seal;seal=async function(c,t,i){const p=pre;pre='';return _seal(c,p?p+(t||''):t,i)};
const _saveEdit=saveEdit;saveEdit=function(m,v){pre=m?(m._rp?'::rp::'+m._rp+'::':'')+(m._fw?FW:''):'';try{return _saveEdit(m,v)}finally{pre=''}};
const _startEdit=startEdit;startEdit=function(id){const m=S.msgs.find(x=>x.id===id);if(m&&(m._poll||m._file))return toast(L('Ce type de message ne peut pas être modifié','This kind of message cannot be edited'),'bad');return _startEdit(id)};
const _send=send;send=function(content,img){const c=S.cur,t=String(content||'').trim();if(F.reply&&c&&F.reply.c===c.id&&(t||img)){content='::rp::'+F.reply.id+'::'+t;setReply(null)}return _send.call(this,content,img)};
async function sendTo(c,content,img){if(S.cur&&S.cur.id===c.id)return send(content,img||null);const s=await seal(c,content,img||null);
  const{error}=await sb.from('messages').insert({user_id:S.user.id,content:s,[c.kind==='ch'?'channel_id':'conversation_id']:c.id});if(error)throw error}

/* ---------- repondre ---------- */
function setReply(m){F.reply=m?{id:m.id,c:S.cur.id}:null;let b=$('#lfReply');if(!m){if(b)b.remove();return}
  if(!b){b=document.createElement('div');b.id='lfReply';$('#composer').before(b)}
  b.innerHTML=`${sv('reply',16)}<span class='lfCut'>${L('Réponse à','Replying to')} <b>${esc(nm(m.user_id))}</b> · ${esc(snip(m))}</span><button type='button' class='ib' data-act='lfReplyX' title='${L('Annuler','Cancel')}'>${ic('x',16)}</button>`;$('#input').focus()}
function quote(id){const m=S.msgs.find(x=>x.id===id)||F.ref.get(id);let h;if(m===undefined)h='…';else if(!m)h=`<i>${L('Message supprimé ou inaccessible','Deleted or unavailable message')}</i>`;else if(S.blocks.has(m.user_id))h=`<i>${L('Message d’un utilisateur bloqué','Message from a blocked user')}</i>`;else h=`<b>${esc(nm(m.user_id))}</b> <span>${esc(snip(m))}</span>`;
  return `<button type='button' class='lfQ' data-lfq='${esc(id)}'>${sv('reply',14)}<span class='lfCut'>${h}</span></button>`}
async function getRef(id){const h=S.msgs.find(x=>x.id===id);if(h)return h;if(F.ref.has(id))return F.ref.get(id);await loadRefs([id]);return F.ref.get(id)}
async function loadRefs(ids){ids=ids.filter(i=>!F.refQ.has(i));if(!ids.length)return;ids.forEach(i=>F.refQ.add(i));
  try{const{data,error}=await sb.from('messages').select('*').in('id',ids);if(error)throw error;await loadProfiles((data||[]).map(m=>m.user_id));await Promise.all((data||[]).map(m=>openMsg(m)));
    ids.forEach(i=>F.ref.set(i,(data||[]).find(m=>m.id===i)||null));
    stay(()=>document.querySelectorAll('#messages [data-lfq]').forEach(b=>{if(ids.includes(b.dataset.lfq))b.outerHTML=quote(b.dataset.lfq)}))}
  catch(e){console.warn('[lapid plus] réponses',e)}finally{ids.forEach(i=>F.refQ.delete(i))}}
function stay(f){const el=$('#messages'),b=S.stick;f();if(b&&el)el.scrollTop=el.scrollHeight}

/* ---------- sondages ---------- */
function pollHTML(m){const v=F.votes.get(m.id)||new Map(),n=m._poll.o.map(()=>0),who=m._poll.o.map(()=>[]);for(const[u,o]of v)if(o<n.length){n[o]++;who[o].push(nm(u))}const tot=n.reduce((a,b)=>a+b,0),mine=S.user?v.get(S.user.id):undefined;
  return `<div class='lfPoll' data-lfp='${esc(m.id)}'><b class='lfPq'>${esc(m._poll.q)}</b>${m._poll.o.map((o,i)=>{const p=tot?Math.round(n[i]/tot*100):0;return `<button type='button' class='lfO${mine===i?' on':''}' data-lfv='${i}' title='${esc(who[i].slice(0,12).join(', '))}'><i style='width:${p}%'></i><span>${esc(o)}</span><em>${n[i]} · ${p} %</em></button>`}).join('')}<small>${tot} vote${tot>1?'s':''} · ${L('clique encore pour retirer ton vote','click again to remove your vote')}</small></div>`}
function paintPoll(id){const m=S.msgs.find(x=>x.id===id);if(!m||!m._poll)return;document.querySelectorAll('#messages .lfPoll').forEach(p=>{if(p.dataset.lfp===id)p.outerHTML=pollHTML(m)})}
async function loadVotes(ids){ids=ids.filter(i=>real(i)&&!F.voteL.has(i));if(!ids.length)return;ids.forEach(i=>F.voteL.add(i));const{data,error}=await sb.from('lapid_poll_votes').select('message_id,user_id,option').in('message_id',ids);
  if(error){ids.forEach(i=>F.voteL.delete(i));console.warn('[lapid plus] votes',error.message);return}
  ids.forEach(i=>F.votes.set(i,new Map()));(data||[]).forEach(v=>F.votes.get(v.message_id).set(v.user_id,v.option));await loadProfiles((data||[]).map(v=>v.user_id));ids.forEach(paintPoll)}
async function vote(id,i){if(!real(id))return;let v=F.votes.get(id);if(!v)F.votes.set(id,v=new Map());const me=S.user.id,old=v.get(me),off=old===i;if(off)v.delete(me);else v.set(me,i);paintPoll(id);
  const{error}=off?await sb.from('lapid_poll_votes').delete().match({message_id:id,user_id:me}):await sb.from('lapid_poll_votes').upsert({message_id:id,user_id:me,option:i},{onConflict:'message_id,user_id'});
  if(error){if(old===undefined)v.delete(me);else v.set(me,old);paintPoll(id);fail(error)}}
function newPoll(q=''){if(!S.cur)return;const m=modal(`<h2>${L('Créer un sondage','Create a poll')}</h2><label class='f'>Question</label><input class='in' id='lfPq' maxlength='300'><label class='f'>${L('Réponses','Answers')}</label><div id='lfPo'></div><button type='button' class='btn sec sm' id='lfPa'>${L('Ajouter une réponse','Add an answer')}</button><div class='row end'><button class='btn sec' data-x>${L('Annuler','Cancel')}</button><button class='btn' data-ok>${L('Publier','Post')}</button></div>`),box=$('#lfPo',m),c=S.cur;
  const add=()=>{if(box.children.length>=10)return toast(L('10 réponses maximum','10 answers maximum'),'bad');const i=document.createElement('input');i.className='in';i.maxLength=100;i.style.marginBottom='8px';i.placeholder=L('Réponse ','Answer ')+(box.children.length+1);box.append(i)};add();add();
  $('#lfPq',m).value=q;$('#lfPq',m).focus();$('#lfPa',m).onclick=add;$('[data-x]',m).onclick=closeModal;
  $('[data-ok]',m).onclick=()=>{const t=$('#lfPq',m).value.trim(),o=[...box.children].map(i=>i.value.trim()).filter(Boolean);if(!t||o.length<2)return toast(L('Il faut une question et au moins 2 réponses','You need a question and at least 2 answers'),'bad');closeModal();Promise.resolve(sendTo(c,POLL+JSON.stringify({q:t,o}))).catch(fail)}}

/* ---------- fichiers et vocaux : chiffres avant l'envoi ---------- */
async function canAttach(c){if(c.kind!=='ch')return true;const{data,error}=await sb.rpc('lapid_channel_perms',{p_channel:c.id});if(error){fail(error);return false}const p=BigInt(data||0);if((p&65536n)&&(p&8192n))return true;toast(L('Tu n’as pas la permission de joindre des fichiers ici','You are not allowed to attach files here'),'bad');return false}
async function upFile(blob,info){const k=crypto.getRandomValues(new Uint8Array(32)),iv=crypto.getRandomValues(new Uint8Array(12)),key=await crypto.subtle.importKey('raw',k,'AES-GCM',false,['encrypt']);
  const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,await blob.arrayBuffer()),p=S.user.id+'/'+crypto.randomUUID();
  const{error}=await sb.storage.from(BK).upload(p,new Blob([iv,ct],{type:'application/octet-stream'}),{contentType:'application/octet-stream',upsert:false});if(error)throw error;return Object.assign({p,k:b64(k),s:blob.size},info)}
async function sendFile(blob,info,c){c=c||S.cur;if(!c||!blob)return;if(!blob.size)return toast(L('Fichier vide','Empty file'),'bad');if(blob.size>MAX)return toast(L('Fichier trop lourd (10 Mo maximum)','File too large (10 MB max)'),'bad');
  try{if(!await canAttach(c))return;toast(L('Chiffrement et envoi…','Encrypting and sending…'));const f=await upFile(blob,info);await sendTo(c,FIL+JSON.stringify(f))}catch(e){toast(L('Envoi impossible : ','Could not send: ')+e.message,'bad')}}
async function getFile(f){if(F.blobs.has(f.p))return F.blobs.get(f.p);const{data,error}=await sb.storage.from(BK).download(f.p);if(error)throw new Error(L('Fichier introuvable ou supprimé','File not found or deleted'));const u=new Uint8Array(await data.arrayBuffer()),key=await crypto.subtle.importKey('raw',unb64(f.k),'AES-GCM',false,['decrypt']);
  const r=await crypto.subtle.decrypt({name:'AES-GCM',iv:u.slice(0,12)},key,u.slice(12));if(F.blobs.size>20)F.blobs.delete(F.blobs.keys().next().value);F.blobs.set(f.p,r);return r}
function pickFile(){const c=S.cur,i=document.createElement('input');i.type='file';i.onchange=()=>{const f=i.files[0];if(f)addFile(f,c)};i.click()}
function addFile(f,c){if(f.type.startsWith('image/')&&S.cur===c)return sendImage(f);return sendFile(f,{n:f.name,m:f.type},c)}
const isAudio=f=>f.v||/^audio\//.test(f.m);
function fileHTML(m){const f=m._file;if(isAudio(f))return `<div class='lfV' data-lff='${esc(m.id)}'><button type='button' class='lfPl' data-lfplay title='${L('Lire','Play')}'>${sv('play',20)}</button><div class='lfW'>${f.v?'':`<small class='lfCut'>${esc(f.n)}</small>`}<div class='lfBar' data-lfseek><i></i></div></div><span class='lfT'>${f.d?sec(f.d):''}</span></div>`;
  return `<div class='lfFile' data-lff='${esc(m.id)}'>${sv('file',30)}<div class='lfW'><b class='lfCut'>${esc(f.n)}</b><small>${size(f.s)}</small></div><button type='button' class='btn sec sm' data-lfdl>${L('Télécharger','Download')}</button></div>`}
async function dl(m,b){b.disabled=true;try{const r=await getFile(m._file),a=document.createElement('a'),u=URL.createObjectURL(new Blob([r],{type:'application/octet-stream'}));a.href=u;a.download=m._file.n;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000)}catch(e){fail(e)}b.disabled=false}
function paintPlay(){const a=F.au;document.querySelectorAll('#messages .lfV').forEach(v=>{const on=F.play&&F.play.id===v.dataset.lff,run=on&&a&&!a.paused,b=v.querySelector('.lfPl');if(b.dataset.on!==String(!!run)){b.dataset.on=String(!!run);b.innerHTML=sv(run?'pause':'play',20)}
  const d=on?(F.play.d||(isFinite(a.duration)?a.duration:0)):0;v.querySelector('.lfBar i').style.width=on&&d?Math.min(100,a.currentTime/d*100)+'%':'0%';if(on)v.querySelector('.lfT').textContent=sec(a.currentTime)+(d?' / '+sec(d):'')})}
async function playFile(m,frac){const a=F.au||(F.au=new Audio());if(!a._lf){a._lf=1;['timeupdate','play','pause'].forEach(ev=>a.addEventListener(ev,paintPlay));a.addEventListener('ended',()=>{F.play=null;renderPlayReset()})}
  try{if(F.play&&F.play.id===m.id){if(frac!==undefined){const d=F.play.d||a.duration;if(isFinite(d))a.currentTime=d*frac;return}if(a.paused)await a.play();else a.pause();return}
    const r=await getFile(m._file);a.pause();if(F.url)URL.revokeObjectURL(F.url);F.url=URL.createObjectURL(new Blob([r],{type:/^audio\/[\w.+-]+/.test(m._file.m)?m._file.m:'audio/webm'}));a.src=F.url;F.play={id:m.id,d:m._file.d};renderPlayReset();await a.play()}catch(e){F.play=null;paintPlay();toast(L('Lecture impossible : ','Could not play: ')+e.message,'bad')}}
function renderPlayReset(){document.querySelectorAll('#messages .lfV').forEach(v=>{const m=S.msgs.find(x=>x.id===v.dataset.lff);if(m&&m._file)v.querySelector('.lfT').textContent=m._file.d?sec(m._file.d):''});paintPlay()}
async function recStart(){const c=S.cur;if(!c)return;if(F.rec)return recStop(true);if(!window.MediaRecorder||!navigator.mediaDevices)return toast(L('Enregistrement non disponible dans ce navigateur','Recording is not available in this browser'),'bad');
  let st;try{st=await navigator.mediaDevices.getUserMedia({audio:S.settings.mic?{deviceId:S.settings.mic}:true})}catch(e){return toast(L('Micro inaccessible : ','Microphone unavailable: ')+e.message,'bad')}
  const mt=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(t=>MediaRecorder.isTypeSupported(t));let mr;try{mr=new MediaRecorder(st,mt?{mimeType:mt,audioBitsPerSecond:48000}:undefined)}catch(e){st.getTracks().forEach(t=>t.stop());return fail(e)}
  const r=F.rec={mr,st,c,t:Date.now(),parts:[],keep:false};mr.ondataavailable=e=>{if(e.data&&e.data.size)r.parts.push(e.data)};
  mr.onstop=()=>{clearInterval(r.iv);st.getTracks().forEach(t=>t.stop());const b=$('#lfRec');if(b)b.remove();if(F.rec===r)F.rec=null;const d=((r.end||Date.now())-r.t)/1000;if(!r.keep)return;if(d<0.6)return toast(L('Message vocal trop court','Voice message too short'),'bad');const type=(mr.mimeType||mt||'audio/webm').split(';')[0];sendFile(new Blob(r.parts,{type}),{n:'vocal',m:type,d:Math.round(d*10)/10,v:1},c)};
  const b=document.createElement('div');b.id='lfRec';b.innerHTML=`<i class='lfDot'></i><span class='lfCut'>${L('Enregistrement','Recording')} <b id='lfRt'>0:00</b></span><button type='button' class='btn sec sm' data-act='lfRecX'>${L('Annuler','Cancel')}</button><button type='button' class='btn sm' data-act='lfRecOk'>${L('Envoyer','Send')}</button>`;$('#composer').before(b);
  r.iv=setInterval(()=>{const s=(Date.now()-r.t)/1000,t=$('#lfRt');if(t)t.textContent=sec(s);if(s>=300)recStop(true)},250);mr.start(1000)}
function recStop(keep){const r=F.rec;if(!r||r.mr.state==='inactive')return;r.keep=keep;r.end=Date.now();r.mr.stop()}
const _del=delMsg;delMsg=async function(id){const l=S.msgs,m=l.find(x=>x.id===id),r=await _del(id);if(m&&m._file&&m.user_id===S.user.id&&!m._fw&&S.msgs===l&&!l.includes(m))sb.storage.from(BK).remove([m._file.p]).then(()=>{},()=>{});return r};

/* ---------- decoration des messages ---------- */
function deco(){const el=$('#messages');if(!el||!S.cur)return;const by=new Map();el.querySelectorAll('.msg[data-id]').forEach(e=>by.set(e.dataset.id,e));const refs=[],polls=[];
  for(const m of S.msgs){const r=by.get(String(m.id)),c=r&&r.querySelector(':scope > .c');if(!c)continue;
    if(real(m.id)&&!m._failed){const b=document.createElement('button');b.type='button';b.className='rxQuick lfRq';b.dataset.lfr='';b.title=L('Répondre','Reply');b.innerHTML=sv('reply');r.append(b)}
    if(F.newId===m.id){const d=document.createElement('div');d.className='lfNew';d.innerHTML=`<span>${L('Nouveaux messages','New messages')}</span>`;r.before(d)}
    if(F.pins.has(m.id)){const s=document.createElement('span');s.className='lfPin';s.title=L('Message épinglé','Pinned message');s.innerHTML=ic('pin',12);(c.querySelector('.meta')||c.querySelector('.body')||c).append(s)}
    if(m._locked||S.blocks.has(m.user_id))continue;
    if(m._fw){const s=document.createElement('div');s.className='lfFw';s.innerHTML=sv('fwd',13)+L('Transféré','Forwarded');const t=c.querySelector('.meta');t?t.after(s):c.prepend(s)}
    if(m._rp){c.insertAdjacentHTML('afterbegin',quote(m._rp));if(!S.msgs.some(x=>x.id===m._rp)&&!F.ref.has(m._rp))refs.push(m._rp)}
    if(m._poll||m._file){const w=document.createElement('div');w.innerHTML=m._poll?pollHTML(m):fileHTML(m);const rx=c.querySelector(':scope > .rxBar'),n=w.firstElementChild;rx?rx.before(n):c.append(n);if(m._poll&&!F.voteL.has(m.id))polls.push(m.id)}}
  if(refs.length)loadRefs([...new Set(refs)]);if(polls.length)loadVotes(polls);if(F.play)paintPlay()}
const _rm=renderMsgs;renderMsgs=function(mode){const el=$('#messages'),atB=mode==='bottom'||(mode!=='keep'&&nearBottom()),t=el?el.scrollTop:0,r=_rm.apply(this,arguments);try{deco()}catch(e){console.warn('[lapid plus]',e)}if(el&&S.cur)el.scrollTop=atB?el.scrollHeight:t;downBtn();return r};
function downBtn(){const b=$('#lfDown');if(b)b.hidden=!S.cur||nearBottom()}

/* ---------- epingles, enregistres, recherche ---------- */
const col=c=>c.kind==='ch'?'channel_id':'conversation_id';
async function loadPins(){const c=S.cur;if(!c)return;const{data,error}=await sb.from('lapid_pins').select('message_id').eq(col(c),c.id);if(error||S.cur!==c)return;const n=new Set((data||[]).map(p=>p.message_id)),ch=n.size!==F.pins.size||[...n].some(i=>!F.pins.has(i));F.pins=n;if(ch&&S.msgs.length&&!S.editing)renderMsgs('keep')}
async function pin(m,on){const{error}=await sb.rpc('lapid_pin_message',{p_message:m.id,p_on:on});if(error)return fail(error);on?F.pins.add(m.id):F.pins.delete(m.id);renderMsgs('keep');toast(on?L('Message épinglé','Message pinned'):L('Message désépinglé','Message unpinned'))}
async function save(m,on){const q=sb.from('lapid_saved'),{error}=on?await q.insert({message_id:m.id}):await q.delete().match({user_id:S.user.id,message_id:m.id});if(error&&error.code!=='23505')return fail(error);on?F.saved.add(m.id):F.saved.delete(m.id);toast(on?L('Message enregistré','Message saved'):L('Message retiré','Message removed'))}
function where(m){if(m.channel_id){const c=chanById(m.channel_id),s=c&&S.servers.find(x=>x.id===c.server_id);return'#'+(c?c.name:'?')+(s?' · '+s.name:'')}const d=S.dms.find(x=>x.id===m.conversation_id);return'@'+(d?nm(d.other):'?')}
function rows(list,w){return list.map(m=>`<button type='button' class='lfRow' data-lfgo='${esc(m.id)}' data-c='${esc(m.channel_id||m.conversation_id||'')}' data-k='${m.channel_id?'ch':'dm'}'>${avHTML(prof(m.user_id),'s')}<span class='lfW'><b>${esc(nm(m.user_id))}</b> <small>${when(new Date(m.created_at))}${w?' · '+esc(where(m)):''}</small><span class='lfSn'>${esc(snip(m))}</span></span></button>`).join('')}
async function listModal(title,ids,empty,w){const m=modal(`<h2>${title}</h2><div class='lfList'><div class='load'>${L('Chargement…','Loading…')}</div></div>`),box=$('.lfList',m);
  try{const a=await ids();let l=[];if(a.length){const{data,error}=await sb.from('messages').select('*').in('id',a);if(error)throw error;l=a.map(i=>data.find(x=>x.id===i)).filter(Boolean);await loadProfiles(l.map(x=>x.user_id));await Promise.all(l.map(x=>openMsg(x)))}box.innerHTML=rows(l,w)||`<p class='empty'>${empty}</p>`}catch(e){box.textContent=e.message}}
const idsOf=async q=>{const{data,error}=await q;if(error)throw error;return data.map(x=>x.message_id)};
function showPins(){const c=S.cur;if(c)listModal(L('Messages épinglés','Pinned messages'),()=>idsOf(sb.from('lapid_pins').select('message_id').eq(col(c),c.id).order('created_at',{ascending:false})),L('Aucun message épinglé ici.','No pinned messages here.'))}
function showSaved(){listModal(L('Messages enregistrés','Saved messages'),()=>idsOf(sb.from('lapid_saved').select('message_id').order('created_at',{ascending:false}).limit(100)),L('Rien pour l’instant. Ouvre le menu d’un message puis choisis « Enregistrer ».','Nothing yet. Open a message menu and choose Save.'),true)}
function searchBox(){const c=S.cur;if(!c)return;const m=modal(`<h2>${L('Rechercher dans ','Search in ')}${c.kind==='ch'?'#':'@'}${esc(c.name)}</h2><input class='in' id='lfSq' placeholder='${L('Un mot, un pseudo, un fichier','A word, a name, a file')}'><p class='sub' id='lfSi'></p><div class='lfList' id='lfSr'></div>`),q=$('#lfSq',m),out=$('#lfSr',m),inf=$('#lfSi',m),all=[];let done=false;q.focus();
  const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''),paint=()=>{const k=norm(q.value.trim());const r=k.length<2?[]:all.filter(x=>!x._locked&&!S.blocks.has(x.user_id)&&norm(snip(x)+' '+(x.content||'')+' '+nm(x.user_id)).includes(k)).slice(0,60);out.innerHTML=k.length<2?'':rows(r)||`<p class='empty'>${L('Aucun résultat','No results')}</p>`;inf.textContent=all.length+L(' messages parcourus',' messages scanned')+(done?'':'…')};
  q.oninput=()=>debounce('lfs',paint,200);
  (async()=>{let before;while(m.isConnected&&all.length<1000){const p=await fetchMsgs(c,before);if(!p.length)break;all.push(...p.slice().reverse());before=p[0].created_at;paint();if(p.length<PAGE)break}done=true;if(m.isConnected)paint()})().catch(e=>{inf.textContent=e.message})}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function jump(id){let el;for(let i=0;i<40;i++){el=msgEl(id);if(el||!S.hasMore)break;if(S.loadingOld)await wait(120);else await loadOlder()}
  if(!el)return toast(L('Message introuvable','Message not found'),'bad');S.stick=false;el.scrollIntoView({block:'center'});el.classList.add('lfFlash');setTimeout(()=>el.classList.remove('lfFlash'),1800)}
function msgEl(id){return document.querySelector(`#messages .msg[data-id='${CSS.escape(String(id))}']`)}
async function go(id,cid,k){closeModal();if(!S.cur||S.cur.id!==cid){k==='ch'?openChannel(chanById(cid)):openDm(S.dms.find(d=>d.id===cid));for(let i=0;i<60&&!(S.cur&&S.cur.id===cid&&S.msgs.length);i++)await wait(100)}if(S.cur&&S.cur.id===cid)jump(id)}

/* ---------- transfert ---------- */
function forward(m){const raw=m._file?FIL+JSON.stringify(m._file):(m.content||''),dst=[...S.dms.filter(d=>visibleDm(d)&&!isRequest(d)).map(d=>({kind:'dm',id:d.id,other:d.other,name:prof(d.other).username,l:'@'+nm(d.other)})),...S.servers.flatMap(s=>(S.channels[s.id]||[]).filter(c=>c.type!=='voice').map(c=>({kind:'ch',id:c.id,serverId:s.id,name:c.name,l:'#'+c.name+' · '+s.name})))];
  const w=modal(`<h2>${L('Transférer le message','Forward message')}</h2><p class='sub lfCut'>${esc(snip(m))}</p><input class='in' id='lfFq' placeholder='${L('Rechercher une conversation','Search a conversation')}'><div class='lfList' id='lfFl'></div>`),q=$('#lfFq',w),box=$('#lfFl',w);
  const paint=()=>{const k=q.value.trim().toLowerCase();box.innerHTML=dst.map((d,i)=>[d,i]).filter(([d])=>d.l.toLowerCase().includes(k)).slice(0,60).map(([d,i])=>`<div class='lfRow'><span class='lfW lfCut'>${esc(d.l)}</span><button type='button' class='btn sec sm' data-i='${i}'>${L('Envoyer','Send')}</button></div>`).join('')||`<p class='empty'>${L('Aucune conversation','No conversation')}</p>`};
  q.oninput=paint;paint();q.focus();box.onclick=async e=>{const b=e.target.closest('[data-i]');if(!b)return;b.disabled=true;try{await sendTo(dst[b.dataset.i],FW+raw,m.image_url||null);b.textContent=L('Envoyé','Sent')}catch(x){b.disabled=false;fail(x)}}}

/* ---------- rappels (sur cet appareil) ---------- */
const rk=()=>'rem:'+S.user.id;
function addRem(min,o){const a=LS.get(rk(),[]);a.push(Object.assign({at:Date.now()+min*60000},o));LS.set(rk(),a.slice(-50));toast(L('Rappel programmé à ','Reminder set for ')+time(new Date(Date.now()+min*60000)))}
function remMenu(m,x,y){const o={id:m.id,c:S.cur.id,k:S.cur.kind,u:nm(m.user_id)};setTimeout(()=>showCtx(x,y,[[20,'20 min'],[60,L('1 heure','1 hour')],[180,L('3 heures','3 hours')],[1440,L('Demain','Tomorrow')],[10080,L('Dans une semaine','In a week')]].map(([n,t])=>({t,f:()=>addRem(n,o)}))),0)}
function checkRem(){const a=LS.get(rk(),[]),now=Date.now(),due=a.filter(r=>r.at<=now);if(!due.length)return;LS.set(rk(),a.filter(r=>r.at>now));
  due.forEach(r=>{const t=r.t||L('Message de ','Message from ')+r.u,open=()=>{if(r.id)go(r.id,r.c,r.k)};SND.msg();notify(L('Rappel Lapid','Lapid reminder'),t,open);const d=document.createElement('div');d.className='toast glass-panel lfRem';d.innerHTML=`<b>${L('Rappel','Reminder')}</b><span>${esc(t)}</span>${r.id?`<button type='button' class='btn sm'>${L('Voir','View')}</button>`:''}<button type='button' class='ib' data-x>${ic('x',16)}</button>`;const b=d.querySelector('.btn');if(b)b.onclick=()=>{d.remove();open()};d.querySelector('[data-x]').onclick=()=>d.remove();$('#toasts').append(d)})}

/* ---------- sourdine et non lus ---------- */
const muted=id=>LS.get('muted',[]).includes(id);
function toggleMuted(id){const a=LS.get('muted',[]),i=a.indexOf(id);i>-1?a.splice(i,1):a.push(id);LS.set('muted',a);renderSide();toast(i>-1?L('Notifications réactivées','Notifications on'):L('Conversation en sourdine','Conversation muted'))}
function markRead(ids){ids.forEach(i=>delete S.unread[i]);LS.set('unread',S.unread);renderRail();renderSide()}
function markUnread(m){const c=S.cur,n=S.msgs.slice(S.msgs.indexOf(m)).filter(x=>x.user_id!==S.user.id).length||1;S.unread[c.id]=n;LS.set('unread',S.unread);F.newId=m.id;renderRail();renderSide();renderMsgs('keep')}
const _bump=bumpUnread;bumpUnread=function(id){if(muted(id))return;return _bump(id)};
const _nt=notifyMsg;notifyMsg=function(n){const cid=n.channel_id||n.conversation_id,ment=isMention(n.content);if(muted(cid)&&!ment)return;
  if(n.channel_id&&n._rp&&!ment){getRef(n._rp).then(o=>{if(!o||o.user_id!==S.user.id)return;SND.msg();logMention(n);notify(nm(n.user_id)+L(' t’a répondu',' replied to you'),snip(n),()=>openChannel(chanById(n.channel_id)))}).catch(()=>{});return}
  return _nt.call(this,!n.content&&(n._poll||n._file)?Object.assign({},n,{content:snip(n)}):n)};
const _oc=openChat;openChat=async function(c){const n=S.unread[c.id]||0;setReply(null);closeAc();F.newId=null;F.pins=new Set();const p=_oc.call(this,c);loadPins().catch(()=>{});await p;
  if(S.cur===c&&n){const o=S.msgs.filter(m=>m.user_id!==S.user.id),f=o[Math.max(0,o.length-n)];if(f){F.newId=f.id;renderMsgs('bottom')}}};

/* ---------- menus ---------- */
const _mm=msgMenu;msgMenu=function(id,x,y){const m=S.msgs.find(z=>z.id===id),sc=showCtx;if(!m||!real(id)||m._failed||m._pending)return _mm(id,x,y);
  showCtx=function(x2,y2,it){showCtx=sc;it=Array.isArray(it)?it.slice():[];const bad=it.filter(i=>i.d);it=it.filter(i=>!i.d);it.unshift({t:L('Répondre','Reply'),f:()=>setReply(m)});
    if(!m._locked&&!m._poll&&!m._embed)it.push({t:L('Transférer','Forward'),f:()=>forward(m)});
    const pn=F.pins.has(id),sd=F.saved.has(id);it.push({t:pn?L('Désépingler','Unpin'):L('Épingler','Pin'),f:()=>pin(m,!pn)},{t:sd?L('Retirer des enregistrés','Remove from saved'):L('Enregistrer','Save'),f:()=>save(m,!sd)},{t:L('Me le rappeler…','Remind me…'),f:()=>remMenu(m,x2,y2)},{t:L('Marquer comme non lu','Mark as unread'),f:()=>markUnread(m)});
    return sc(x2,y2,it.concat(bad))};
  try{return _mm(id,x,y)}finally{showCtx=sc}};
const below=a=>{const r=a.getBoundingClientRect();return[r.left,r.bottom+6]};
Object.assign(ACT,{lfReplyX:()=>setReply(null),lfRecX:()=>recStop(false),lfRecOk:()=>recStop(true),lfPins:showPins,lfSaved:showSaved,lfMic:recStart,
  lfDown:()=>{const e=$('#messages');e.scrollTop=e.scrollHeight;S.stick=true;downBtn()},
  lfPlus:a=>{const r=a.getBoundingClientRect();showCtx(r.left,r.top-190,[{t:'Image',f:()=>ACT.upload()},{t:L('Fichier (10 Mo max)','File (10 MB max)'),f:pickFile},{t:L('Sondage','Poll'),f:()=>newPoll()},{t:L('Message vocal','Voice message'),f:recStart}])},
  lfMore:a=>{const c=S.cur;if(!c)return;showCtx(...below(a),[{t:L('Rechercher des messages','Search messages'),f:searchBox},{t:L('Messages épinglés','Pinned messages'),f:showPins},{t:L('Messages enregistrés','Saved messages'),f:showSaved},{t:muted(c.id)?L('Réactiver les notifications','Unmute'):L('Mettre en sourdine','Mute'),f:()=>toggleMuted(c.id)},{t:L('Raccourcis et commandes','Shortcuts and commands'),f:help}])},
  lfDaily:async a=>{a.disabled=true;const{data,error}=await sb.rpc('lapid_daily_claim');if(error){fail(error);F.daily=null;return daily()}F.daily=data;toast('+'+data.reward+L(' orbes ! Série : ',' orbs! Streak: ')+data.streak+L(' j',' d'));await loadWallet();renderTop();renderPage()}});
const _rt=renderTop;renderTop=function(){const r=_rt.apply(this,arguments);try{const tb=$('#topbar');if(S.cur&&tb&&!tb.querySelector('[data-act=lfMore]')){const s=tb.querySelector('[data-act=search]'),h=`<button class='ib lfDesk' data-act='lfPins' title='${L('Messages épinglés','Pinned messages')}'>${ic('pin')}</button><button class='ib' data-act='lfMore' title='${L('Plus d’options','More options')}'>${ic('dotsV')}</button>`;s?s.insertAdjacentHTML('beforebegin',h):tb.insertAdjacentHTML('beforeend',h)}}catch(e){console.warn('[lapid plus]',e)}return r};
const _rs=renderSide;renderSide=function(){const r=_rs.apply(this,arguments);try{const mu=LS.get('muted',[]);document.querySelectorAll('#sideList [data-ch],#sideList .dmI[data-dm]').forEach(e=>e.classList.toggle('lfMuted',mu.includes(e.dataset.ch||e.dataset.dm)));
  if(!S.serverId){const q=document.querySelector('#sideList .navI[data-v=quests]');if(q&&!document.querySelector('#sideList [data-act=lfSaved]'))q.insertAdjacentHTML('afterend',`<button class='item navI' data-act='lfSaved'>${sv('save',22)}<span class='nm'>${L('Enregistrés','Saved')}</span></button>`)}}catch(e){console.warn('[lapid plus]',e)}return r};
document.addEventListener('contextmenu',e=>{const t=e.target;if(!(t instanceof Element)||!S.user)return;const d=t.closest('#sideList .dmI[data-dm]'),s=t.closest('#rail .srv[data-s]');
  if(d){e.preventDefault();const id=d.dataset.dm,pn=LS.get('pins',[]).includes(id);showCtx(e.clientX,e.clientY,[{t:L('Marquer comme lu','Mark as read'),f:()=>markRead([id])},{t:muted(id)?L('Réactiver les notifications','Unmute'):L('Mettre en sourdine','Mute'),f:()=>toggleMuted(id)},{t:pn?L('Désépingler','Unpin'):L('Épingler','Pin'),f:()=>{const a=LS.get('pins',[]),i=a.indexOf(id);i>-1?a.splice(i,1):a.push(id);LS.set('pins',a);renderSide()}},{t:L('Fermer la conversation','Close conversation'),f:()=>hideDm(id)}])}
  else if(s&&s.dataset.s){e.preventDefault();const id=s.dataset.s,ch=(S.channels[id]||[]).map(c=>c.id);showCtx(e.clientX,e.clientY,[{t:L('Marquer le serveur comme lu','Mark server as read'),f:()=>markRead(ch)},{t:L('Ouvrir le serveur','Open server'),f:()=>selectServer(id)}])}});

/* ---------- commandes et autocompletion ---------- */
const CMD=[['shrug','¯\\_(ツ)_/¯','¯\\_(ツ)_/¯'],['tableflip','(╯°□°)╯︵ ┻━┻','(╯°□°)╯︵ ┻━┻'],['unflip','┬─┬ ノ( ゜-゜ノ)','┬─┬ ノ( ゜-゜ノ)'],['me','Parler à la 3e personne','Speak in third person'],['spoiler','Cacher ton message','Hide your message'],['roll','Lancer un dé : /roll 20 ou /roll 2d6','Roll dice: /roll 20 or /roll 2d6'],['coin','Pile ou face','Flip a coin'],['poll','Créer un sondage','Create a poll'],['rappel','Rappel : /rappel 10 sortir la pizza','Reminder: /rappel 10 take the pizza out'],['tts','Lire à voix haute','Read aloud'],['aide','Voir les commandes et raccourcis','See commands and shortcuts']];
function rnd(n){const a=new Uint32Array(1);crypto.getRandomValues(a);return a[0]%n+1}
function cmd(v){const x=/^\/([a-z]+)(?:\s+([\s\S]*))?$/i.exec(v.trim());if(!x)return null;const a=(x[2]||'').trim(),sp=a?a+' ':'';
  switch(x[1].toLowerCase()){case'shrug':return sp+'¯\\\\_(ツ)_/¯'.replace('\\\\','\\');case'tableflip':return sp+'(╯°□°)╯︵ ┻━┻';case'unflip':return sp+'┬─┬ ノ( ゜-゜ノ)';case'me':return a?'*'+a+'*':null;case'spoiler':return a?'||'+a+'||':null;
    case'coin':return'🪙 **'+(rnd(2)===1?L('Pile','Heads'):L('Face','Tails'))+'**';
    case'roll':{const d=/^(?:(\d{1,2})d)?(\d{1,4})?$/i.exec(a);if(!d)return null;const n=Math.max(1,Math.min(20,+(d[1]||1))),f=Math.max(2,+(d[2]||6)),r=Array.from({length:n},()=>rnd(f));return'🎲 **'+r.reduce((p,q)=>p+q,0)+'** ('+n+'d'+f+(n>1?' : '+r.join(', '):'')+')'}
    case'poll':case'sondage':return()=>newPoll(a);case'aide':case'help':return help;
    case'rappel':case'remind':{const r=/^(\d{1,5})\s*(?:min|m)?\s+([\s\S]+)$/i.exec(a);return r&&+r[1]>0?()=>addRem(+r[1],{t:r[2].slice(0,200)}):()=>toast(L('Exemple : /rappel 10 sortir la pizza','Example: /rappel 10 take the pizza out'),'bad')}}return null}
const _sub=submit;submit=function(){const ta=$('#input'),r=S.cur&&ta.value.startsWith('/')?cmd(ta.value):null;closeAc();if(typeof r==='function'){ta.value='';autosize();saveDraft();r();return}if(typeof r==='string')ta.value=r;return _sub.apply(this,arguments)};
const EM='thumbsup 👍 thumbsdown 👎 heart ❤️ joy 😂 rofl 🤣 smile 😄 grin 😁 wink 😉 heart_eyes 😍 kissing_heart 😘 sunglasses 😎 thinking 🤔 cry 😢 sob 😭 rage 😡 skull 💀 fire 🔥 tada 🎉 eyes 👀 clap 👏 pray 🙏 muscle 💪 wave 👋 ok_hand 👌 100 💯 rocket 🚀 star ⭐ sparkles ✨ pizza 🍕 video_game 🎮 headphones 🎧 cat 🐱 dog 🐶 robot 🤖 clown 🤡 shrug 🤷 facepalm 🤦 salute 🫡 white_check_mark ✅ x ❌ warning ⚠️ zzz 💤 party 🥳 sleeping 😴 exploding_head 🤯 nerd 🤓 cold_face 🥶 hot_face 🥵 poop 💩 ghost 👻 crown 👑 gem 💎 moneybag 💰 beer 🍺 coffee ☕ cake 🎂 gift 🎁 musical_note 🎵 soccer ⚽ trophy 🏆 rainbow 🌈 moon 🌙 sun ☀️'.split(' ');
function closeAc(){F.ac=null;const b=$('#lfAc');if(b)b.remove()}
function acUpdate(){const ta=$('#input'),v=ta.value.slice(0,ta.selectionStart);let x,it=[],from=0;
  if((x=/^\/([a-z]*)$/i.exec(v))){it=CMD.filter(c=>c[0].startsWith(x[1].toLowerCase())).map(c=>({v:'/'+c[0]+' ',h:`<b>/${c[0]}</b><small>${esc(L(c[1],c[2]))}</small>`}))}
  else if((x=/(?:^|\s)@([\w.-]*)$/.exec(v))&&S.cur){from=v.length-x[1].length-1;const k=x[1].toLowerCase(),ids=S.cur.kind==='ch'?(S.members[S.cur.serverId]||[]).map(m=>m.user_id):[S.cur.other];it=ids.filter(u=>u!==S.user.id).map(prof).filter(p=>p.username.toLowerCase().includes(k)||String(p.display_name||'').toLowerCase().includes(k)).map(p=>({v:'@'+p.username+' ',h:avHTML(p,'s')+`<b>${esc(nm(p.id))}</b><small>${esc(p.username)}</small>`}))}
  else if((x=/(?:^|\s):([\w-]{2,})$/.exec(v))){from=v.length-x[1].length-1;const k=x[1].toLowerCase();it=(S.assets[S.cur&&S.cur.serverId]||[]).filter(a=>a.name.toLowerCase().includes(k)).map(a=>({v:':'+a.name+': ',h:`<img class='inlineEmoji' src='${esc(safeUrl(a.url))}' alt=''><b>:${esc(a.name)}:</b>`}));for(let i=0;i<EM.length;i+=2)if(EM[i].includes(k))it.push({v:EM[i+1]+' ',h:`<span>${EM[i+1]}</span><b>:${EM[i]}:</b>`})}
  it=it.slice(0,8);if(!it.length)return closeAc();F.ac={it,from,to:v.length,i:0};acPaint()}
function acPaint(){let b=$('#lfAc');if(!b){b=document.createElement('div');b.id='lfAc';b.onmousedown=e=>{e.preventDefault();const t=e.target.closest('[data-i]');if(t)acPick(+t.dataset.i)};$('#composer').append(b)}b.innerHTML=F.ac.it.map((o,i)=>`<div class='lfA${i===F.ac.i?' on':''}' data-i='${i}'>${o.h}</div>`).join('')}
function acPick(i){const a=F.ac,ta=$('#input'),o=a&&a.it[i];if(!o)return;ta.value=ta.value.slice(0,a.from)+o.v+ta.value.slice(a.to);ta.selectionStart=ta.selectionEnd=a.from+o.v.length;closeAc();ta.focus();autosize()}
function help(){const k=(a,b)=>`<div class='lfK'><kbd>${a}</kbd><span>${b}</span></div>`;modal(`<h2>${L('Raccourcis et commandes','Shortcuts and commands')}</h2><div class='lfList'>${k('Ctrl + K',L('Changer de conversation','Switch conversation'))}${k('Ctrl + F',L('Rechercher dans la conversation','Search this conversation'))}${k('Ctrl + /',L('Afficher cette aide','Show this help'))}${k('Alt + ↑ / ↓',L('Salon précédent ou suivant','Previous or next channel'))}${k('↑',L('Modifier ton dernier message','Edit your last message'))}${k(L('Échap','Esc'),L('Annuler la réponse','Cancel the reply'))}${CMD.map(c=>k('/'+c[0],esc(L(c[1],c[2])))).join('')}</div>`)}
document.addEventListener('keydown',e=>{if(!S.started)return;const mod=e.ctrlKey||e.metaKey,inp=e.target&&e.target.id==='input',stop=()=>{e.preventDefault();e.stopImmediatePropagation()};
  if(inp&&F.ac&&!e.isComposing){const a=F.ac;if(e.key==='ArrowDown'||e.key==='ArrowUp'){a.i=(a.i+(e.key==='ArrowDown'?1:-1)+a.it.length)%a.it.length;acPaint();return stop()}if(e.key==='Tab'||(e.key==='Enter'&&!e.shiftKey&&a.it[a.i].v.trim()!==$('#input').value.trim())){acPick(a.i);return stop()}if(e.key==='Escape'){closeAc();return stop()}}
  if(e.key==='Escape'&&inp&&F.reply){setReply(null);return stop()}
  if(mod&&!e.shiftKey&&!e.altKey&&e.key.toLowerCase()==='f'&&S.cur){searchBox();return stop()}
  if(mod&&e.key==='/'){help();return stop()}
  if(e.altKey&&!mod&&(e.key==='ArrowDown'||e.key==='ArrowUp')){const l=[...document.querySelectorAll('#sideList [data-ch],#sideList .dmI[data-dm]')];if(!l.length)return;const i=l.findIndex(x=>x.classList.contains('on')),d=e.key==='ArrowDown'?1:-1;l[(i<0?(d>0?0:l.length-1):(i+d+l.length)%l.length)].click();stop()}},true);

/* ---------- clics dans les messages ---------- */
document.addEventListener('click',e=>{const t=e.target;if(!(t instanceof Element))return;if(F.ac&&!t.closest('#composer'))closeAc();let a;
  if((a=t.closest('[data-lfgo]')))return void go(a.dataset.lfgo,a.dataset.c,a.dataset.k);if((a=t.closest('[data-lfq]')))return void jump(a.dataset.lfq);
  const el=t.closest('#messages .msg[data-id]'),m=el&&S.msgs.find(x=>String(x.id)===el.dataset.id);if(!m)return;
  if(t.closest('[data-lfr]'))setReply(m);else if((a=t.closest('[data-lfv]')))vote(m.id,+a.dataset.lfv);else if(t.closest('[data-lfplay]'))playFile(m);else if((a=t.closest('[data-lfdl]')))dl(m,a);
  else if((a=t.closest('[data-lfseek]'))&&F.play&&F.play.id===m.id){const r=a.getBoundingClientRect();playFile(m,Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)))}});

/* ---------- recompense du jour ---------- */
async function daily(){const{data,error}=await sb.rpc('lapid_daily_status');if(error)return console.warn('[lapid plus]',error.message);F.daily=data;F.dDay=new Date().toDateString();if(S.view==='quests'&&!S.cur)renderPage()}
const _qh=questsHTML;questsHTML=function(){const h=_qh();if(!S.wallet)return h;const d=F.daily;if(!d||F.dDay!==new Date().toDateString()){if(!F.dL){F.dL=true;daily().finally(()=>{F.dL=false})}if(!d)return h}
  return `<div class='quest'><div class='lfW'><b>${L('Récompense du jour','Daily reward')}</b> <span class='orbs'>${ic('orb',13)}${d.reward}</span><div class='sub'>${d.streak?L('Série en cours : ','Current streak: ')+d.streak+L(' jour',' day')+(d.streak>1?'s':'')+'. ':''}${L('Reviens chaque jour : la récompense monte de 20 à 50 orbes.','Come back every day: the reward goes from 20 to 50 orbs.')}</div></div><button class='btn sm' data-act='lfDaily'${d.available?'':' disabled'}>${d.available?L('Récupérer','Claim'):L('Déjà récupérée','Claimed')}</button></div>`+h};

/* ---------- installation ---------- */
const css=document.createElement('style');css.id='lapidPlus';css.textContent=`
#composer [data-act=upload]{display:none!important}
.lfCut{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lfW{flex:1;min-width:0}
#lfReply,#lfRec{display:flex;align-items:center;gap:10px;margin:0 16px 6px;padding:8px 12px;border-radius:12px;background:var(--bg3);border:1px solid var(--line2);font-size:13px;color:var(--mut);flex:none}#lfReply b,#lfRec b{color:var(--txt)}#lfReply .lfCut,#lfRec .lfCut{flex:1}#lfReply>svg{color:var(--acc);flex:none}
.lfDot{width:10px;height:10px;border-radius:50%;background:var(--bad);flex:none;animation:lfB 1.200s infinite}@keyframes lfB{50%{opacity:.25}}
.lfRq{right:90px}
.lfQ{display:flex;align-items:center;gap:6px;max-width:100%;padding:0 0 3px;border:0;background:none;color:var(--mut);font:inherit;font-size:12.5px;cursor:pointer;text-align:left}.lfQ b{color:var(--txt)}.lfQ svg{flex:none;transform:scaleX(-1)}.lfQ:hover,.lfQ:hover span{color:var(--txt)}
.lfFw{display:flex;align-items:center;gap:5px;font-size:12px;font-style:italic;color:var(--mut)}
.lfPin{display:inline-flex;margin-left:6px;color:var(--acc);vertical-align:-1px}
.lfNew{display:flex;align-items:center;margin:10px 16px 4px;color:var(--bad);font-size:11.5px;font-weight:650}.lfNew::before{content:'';flex:1;height:1px;background:currentColor;opacity:.6;margin-right:8px}
.lfFlash{animation:lfF 1.800s}@keyframes lfF{0%,60%{background:color-mix(in srgb,var(--acc) 22%,transparent)}}
.lfPoll{display:flex;flex-direction:column;gap:6px;max-width:440px;margin-top:6px;padding:14px;border-radius:14px;background:var(--bg3);border:1px solid var(--line2)}.lfPq{font-size:15px;overflow-wrap:anywhere}.lfPoll small{color:var(--mut);font-size:12px}
.lfO{position:relative;display:flex;align-items:center;gap:10px;min-height:40px;padding:8px 12px;border-radius:10px;border:1px solid var(--line2);background:var(--bg2);color:var(--txt);font:inherit;font-size:14px;text-align:left;cursor:pointer;overflow:hidden}.lfO:hover{border-color:var(--mut)}.lfO i{position:absolute;inset:0 auto 0 0;background:color-mix(in srgb,var(--acc) 22%,transparent);transition:width .25s ease-out}.lfO span{position:relative;flex:1;min-width:0;overflow-wrap:anywhere}.lfO em{position:relative;font-style:normal;font-size:12px;color:var(--mut);font-variant-numeric:tabular-nums;white-space:nowrap}.lfO.on{border-color:var(--acc)}
.lfV,.lfFile{display:flex;align-items:center;gap:12px;width:min(380px,100%);margin-top:6px;padding:10px 12px;border-radius:14px;background:var(--bg3);border:1px solid var(--line2)}.lfFile small,.lfV small{display:block;color:var(--mut);font-size:12px}.lfFile b{display:block;font-size:14px}.lfFile>svg{color:var(--mut);flex:none}
.lfPl{width:38px;height:38px;flex:none;display:grid;place-items:center;border:0;border-radius:50%;background:var(--acc);color:#160b04;cursor:pointer}.lfBar{height:18px;display:flex;align-items:center;cursor:pointer;position:relative}.lfBar::before{content:'';position:absolute;left:0;right:0;height:4px;border-radius:4px;background:var(--bg4)}.lfBar i{position:relative;height:4px;width:0;border-radius:4px;background:var(--acc)}.lfT{font-size:12px;color:var(--mut);font-variant-numeric:tabular-nums;white-space:nowrap}
.lfList{max-height:min(56vh,480px);overflow-y:auto;margin-top:10px;display:flex;flex-direction:column;gap:4px}.lfRow{display:flex;align-items:flex-start;gap:10px;width:100%;flex:none;padding:10px;border:0;border-radius:10px;background:none;color:var(--txt);font:inherit;font-size:14px;text-align:left}button.lfRow{cursor:pointer}.lfRow:hover{background:var(--hov)}.lfRow small{color:var(--mut);font-size:12px}.lfSn{display:block;color:var(--mut);overflow-wrap:anywhere}div.lfRow{align-items:center}
.lfMuted{opacity:.5}.lfRem{display:flex;align-items:center;gap:10px}
#lfAc{position:absolute;left:0;right:0;bottom:calc(100% + 8px);padding:6px;border-radius:14px;background:var(--bg2);border:1px solid var(--line2);box-shadow:0 18px 44px rgba(0,0,0,.5);z-index:26}.lfA{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:9px;font-size:14px;cursor:pointer}.lfA small{color:var(--mut);margin-left:auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lfA.on,.lfA:hover{background:var(--sel)}
#lfDown{position:absolute;right:8px;bottom:calc(100% + 12px);width:40px;height:40px;display:grid;place-items:center;border-radius:50%;border:1px solid var(--line2);background:var(--bg3);color:var(--txt);cursor:pointer;z-index:6;box-shadow:0 8px 22px rgba(0,0,0,.4)}#lfDown[hidden]{display:none}
.lfK{display:flex;align-items:center;gap:14px;padding:7px 4px;font-size:14px}.lfK kbd{min-width:104px;font:inherit;font-size:12.5px;font-weight:600;padding:3px 8px;border-radius:7px;background:var(--bg4)}.lfK span{color:var(--mut)}
#ctx{max-height:calc(100vh - 16px);overflow-y:auto}
@media (max-width:768px){.lfDesk,.lfRq,#composer [data-act=lfMic]{display:none!important}#lfReply,#lfRec{margin:0 10px 6px}}
@media (prefers-reduced-motion:reduce){.lfDot,.lfFlash{animation:none}.lfFlash{background:color-mix(in srgb,var(--acc) 22%,transparent)}}`;
css.textContent+=`
.main.drag::after{content:'${L('Dépose ton fichier ici','Drop your file here')}'}`;document.body.append(css);
const comp=$('#composer'),ta=$('#input'),box=$('#messages');
comp.insertAdjacentHTML('afterbegin',`<button type='button' class='ib' data-act='lfPlus' title='${L('Ajouter','Add')}'>${ic('plus')}</button>`);
const sb2=comp.querySelector('button[type=submit]');if(sb2)sb2.insertAdjacentHTML('beforebegin',`<button type='button' class='ib' data-act='lfMic' title='${L('Message vocal','Voice message')}'>${ic('mic')}</button>`);
comp.insertAdjacentHTML('beforeend',`<button type='button' id='lfDown' data-act='lfDown' title='${L('Aller en bas','Jump to bottom')}' hidden>${sv('down',22)}</button>`);
ta.addEventListener('input',acUpdate);box.addEventListener('scroll',downBtn,{passive:true});
const other=l=>{const a=[...(l||[])];return a.some(f=>f.type.startsWith('image/'))?null:a[0]};
ta.addEventListener('paste',e=>{const f=other(e.clipboardData&&e.clipboardData.files);if(f){e.preventDefault();addFile(f,S.cur)}});
$('#main').addEventListener('drop',e=>{const f=other(e.dataTransfer&&e.dataTransfer.files);if(f&&S.cur)addFile(f,S.cur)});
function start(){F.uid=S.user.id;sb.from('lapid_saved').select('message_id').then(({data})=>{F.saved=new Set((data||[]).map(x=>x.message_id))});
  F.rt=sb.channel('lf-'+F.uid).on('postgres_changes',{event:'*',schema:'public',table:'lapid_poll_votes'},p=>{const r=p.eventType==='DELETE'?p.old:p.new,v=r&&F.votes.get(r.message_id);if(!v)return;if(p.eventType==='DELETE')v.delete(r.user_id);else v.set(r.user_id,r.option);loadProfiles([r.user_id]).then(()=>paintPoll(r.message_id))})
   .on('postgres_changes',{event:'*',schema:'public',table:'lapid_pins'},p=>{const r=p.eventType==='DELETE'?p.old:p.new;if(S.cur&&r&&(F.pins.has(r.message_id)||(r.channel_id||r.conversation_id)===S.cur.id))loadPins()}).subscribe();
  try{renderSide();renderTop();if(S.cur){loadPins();renderMsgs('keep')}}catch(e){console.warn('[lapid plus]',e)}}
function stop(){recStop(false);if(F.au)F.au.pause();if(F.rt)sb.removeChannel(F.rt);setReply(null);closeAc();Object.assign(F,{rt:null,uid:null,daily:null,play:null,newId:null});F.pins.clear();F.saved.clear();F.votes.clear();F.voteL.clear();F.ref.clear();F.blobs.clear()}
const _cl=cleanup;cleanup=function(){try{stop()}catch(e){console.warn(e)}return _cl.apply(this,arguments)};
setInterval(()=>{if(!S.started||!S.user||!S.me)return;if(F.uid!==S.user.id)start();checkRem()},3000);
console.info('[lapid plus] fonctionnalités chargées');
})();
