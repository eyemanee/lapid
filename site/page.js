// Bascule français / anglais des pages d'information.
(() => {
  const b = document.getElementById('lang');
  const set = (l, save) => {
    document.documentElement.lang = l;
    document.querySelectorAll('[data-lang]').forEach((e) => { e.hidden = e.dataset.lang !== l; });
    document.title = document.body.dataset[l];
    b.textContent = l === 'en' ? 'Français' : 'English';
    if (save) try { localStorage.setItem('lapidSiteLang', l); } catch (e) {}
  };
  let l = new URLSearchParams(location.search).get('lang');
  if (l !== 'fr' && l !== 'en') try { l = localStorage.getItem('lapidSiteLang'); } catch (e) {}
  if (l !== 'fr' && l !== 'en') l = /^fr/i.test(navigator.language || 'fr') ? 'fr' : 'en';
  set(l);
  b.onclick = () => set(document.documentElement.lang === 'en' ? 'fr' : 'en', true);
})();
