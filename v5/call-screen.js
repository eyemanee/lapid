/* Lapid V5 — écran d'appel. Charger après le script V4, avant </body> :
   <script src="v5/call-screen.js"></script>
   Réutilise la connexion et les contrôles V4 ; ne capture aucun média.
*/
(() => {
  'use strict';
  const panel = document.getElementById('voicePanel');
  if (!panel || document.getElementById('lapid-call-screen') || typeof V === 'undefined') return;
  const style = document.createElement('style');
  style.textContent = `
    #lapid-call-launch{margin-top:8px;width:100%}
    #lapid-call-screen{position:fixed;inset:0;margin:auto;width:min(680px,calc(100vw - 24px));max-width:none;max-height:calc(100dvh - 24px);overflow:auto;border-radius:22px;padding:24px;color:var(--txt);background:var(--bg3);border:1px solid var(--line2);box-shadow:0 24px 80px #0009}
    #lapid-call-screen::backdrop{background:#0009;backdrop-filter:blur(8px)}
    #lapid-call-screen header,#lapid-call-screen footer{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
    #lapid-call-screen header>div{flex:1;min-width:0;overflow-wrap:anywhere}
    #lapid-call-screen footer{justify-content:center;margin-top:24px}
    #lapid-call-screen ul{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr));gap:10px;list-style:none;padding:0;margin:20px 0 0}
    #lapid-call-screen li{display:flex;flex-direction:column;align-items:center;gap:8px;padding:16px;background:var(--bg1);border:1px solid var(--line);border-radius:14px;text-align:center;overflow-wrap:anywhere}
  `;
  document.head.append(style);
  const dialog = document.createElement('dialog');
  dialog.id = 'lapid-call-screen';
  dialog.setAttribute('aria-labelledby', 'lapid-call-title');
  dialog.innerHTML = `<header><div><h2 id="lapid-call-title">Appel</h2><p class="sub" data-state></p></div><button class="btn sec sm" data-close>Réduire</button></header><ul aria-label="Participants"></ul><footer><button class="btn sec" data-control="mute"></button><button class="btn sec" data-control="deaf"></button><button class="btn danger" data-control="hang">Raccrocher</button></footer>`;
  document.body.append(dialog);
  const list = dialog.querySelector('ul');
  const title = dialog.querySelector('h2');
  const state = dialog.querySelector('[data-state]');
  let rosterKey = null;
  function update() {
    const dm = V.dm;
    const active = !panel.classList.contains('hidden') && !!(V.chanId || dm?.state === 'on');
    if (!active) {
      panel.querySelector('#lapid-call-launch')?.remove();
      if (dialog.open) dialog.close();
      rosterKey = null;
      return;
    }
    if (!panel.querySelector('#lapid-call-launch')) {
      const button = document.createElement('button');
      button.id = 'lapid-call-launch';
      button.className = 'btn sec sm';
      button.textContent = "Ouvrir l’écran d’appel";
      button.onclick = () => { if (!dialog.open) { dialog.showModal(); update(); } };
      panel.append(button);
    }
    if (!dialog.open) return;
    title.textContent = V.chanId ? (chanById(V.chanId)?.name || 'Salon vocal') : prof(dm.uid).username;
    const time = panel.querySelector('#vTime')?.textContent;
    state.textContent = time ? 'Voix connectée · ' + time : 'Voix connectée';
    const mute = dialog.querySelector('[data-control="mute"]');
    const deaf = dialog.querySelector('[data-control="deaf"]');
    mute.textContent = V.muted ? 'Réactiver le micro' : 'Couper le micro';
    deaf.textContent = V.deaf ? 'Réactiver le son' : 'Couper le son';
    mute.setAttribute('aria-pressed', String(!!V.muted));
    deaf.setAttribute('aria-pressed', String(!!V.deaf));
    const ids = [...new Set(V.chanId ? [S.user?.id, ...(V.states[V.chanId] || []).map(x => x.uid)] : [S.user?.id, dm.uid])].filter(Boolean);
    const users = ids.map(id => prof(id));
    const key = JSON.stringify(users.map(p => [p.id, p.username, p.avatar_url]));
    if (key === rosterKey) return;
    rosterKey = key;
    list.replaceChildren(...users.map(p => {
      const li = document.createElement('li');
      const avatar = document.createElement('div');
      avatar.innerHTML = avHTML(p);
      avatar.setAttribute('aria-hidden', 'true');
      const label = document.createElement('strong');
      label.textContent = p.username;
      li.append(avatar, label);
      return li;
    }));
  }
  dialog.querySelector('[data-close]').onclick = () => dialog.close();
  for (const button of dialog.querySelectorAll('[data-control]')) {
    button.onclick = () => {
      const target = panel.querySelector(`[data-act="${button.dataset.control}"]`);
      target?.click();
      update();
    };
  }
  new MutationObserver(update).observe(panel, {childList:true, subtree:true, characterData:true, attributes:true, attributeFilter:['class']});
  update();
})();
