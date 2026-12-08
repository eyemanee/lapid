"use strict";

/*
 * Lapid — client de bureau (Electron)
 *
 * Charge l'application web (https://lapid.gt.tc/app) dans une fenêtre native :
 *   • vibrancy macOS / acrylic Windows 11 derrière l'effet Liquid Glass du site
 *   • barre de titre intégrée (.titlebar de l'app, 36 px), état de fenêtre mémorisé, instance unique
 *   • micro, caméra, partage d'écran et notifications autorisés uniquement pour l'origine de l'app
 *   • liens externes ouverts dans le navigateur, page hors ligne
 *   • badge de messages non lus (window.lapidDesktop.setBadge)
 *
 * LAPID_URL=http://localhost:5500/index.html npm start   → autre adresse
 */

const {
  app, BrowserWindow, Menu, shell, session, ipcMain, desktopCapturer,
  nativeTheme, systemPreferences, screen, clipboard
} = require("electron");
const path = require("path");
const fs = require("fs");
const os = require("os");
const { pathToFileURL } = require("url");

const APP_URL = process.env.LAPID_URL || "https://lapid.gt.tc/app";
const APP_ORIGIN = new URL(APP_URL).origin;
const OFFLINE_FILE = path.join(__dirname, "offline.html");
const OFFLINE_URL = pathToFileURL(OFFLINE_FILE).href;

const isMac = process.platform === "darwin";
const isWin = process.platform === "win32";
const isLinux = process.platform === "linux";

// Matériau « acrylic » natif : Windows 11 22H2+ (build 22621)
const winBuild = isWin ? parseInt(os.release().split(".")[2] || "0", 10) : 0;
const winGlass = isWin && winBuild >= 22621;
const useGlass = isMac || winGlass;

const ALLOWED_PERMISSIONS = new Set([
  "media",
  "display-capture",
  "notifications",
  "clipboard-read",
  "clipboard-sanitized-write",
  "fullscreen",
  "speaker-selection"
]);

// Le son des appels entrants doit pouvoir démarrer sans clic préalable
app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");

let win = null;
let quitting = false;

/* ------------------------------------------------------------------ */
/* Utilitaires                                                         */
/* ------------------------------------------------------------------ */

function originOf(url) {
  try { return new URL(url).origin; } catch { return ""; }
}

function isInternal(url) {
  if (!url) return false;
  if (url.startsWith(OFFLINE_URL)) return true;
  if (originOf(url) === APP_ORIGIN) return true;
  try {
    return new URL(url).hostname.endsWith(".supabase.co"); // flux d'authentification
  } catch {
    return false;
  }
}

function isWebLink(url) {
  return /^(https?:|mailto:)/i.test(url || "");
}

/* ------------------------------------------------------------------ */
/* État de la fenêtre (taille, position, maximisée)                    */
/* ------------------------------------------------------------------ */

function stateFile() {
  return path.join(app.getPath("userData"), "window.json");
}

function readState() {
  try { return JSON.parse(fs.readFileSync(stateFile(), "utf8")); } catch { return {}; }
}

function writeState() {
  if (!win || win.isDestroyed()) return;
  try {
    const b = win.getNormalBounds();
    fs.writeFileSync(stateFile(), JSON.stringify({ ...b, maximized: win.isMaximized() }));
  } catch { /* ignoré */ }
}

function onScreen(b) {
  return screen.getAllDisplays().some(({ workArea: a }) =>
    b.x < a.x + a.width && b.x + b.width > a.x &&
    b.y < a.y + a.height && b.y + b.height > a.y);
}

/* ------------------------------------------------------------------ */
/* CSS injecté dans l'app (glass natif + zones de déplacement)         */
/* ------------------------------------------------------------------ */

function desktopCSS() {
  const css = [];
  if (useGlass) {
    // Laisse apparaître la vibrancy / l'acrylic derrière l'interface
    css.push("html, body { background: transparent !important; }");
  }
  if (isMac || isWin) {
    // Barre de titre système masquée : la barre .titlebar de l'app (et l'en-tête des paramètres)
    // sert à déplacer la fenêtre. Les éléments cliquables restent cliquables (voir aussi preload.js).
    css.push(
      ".titlebar, .sTop, .auth { -webkit-app-region: drag; }",
      ":is(.titlebar, .sTop, .auth) :is(button, a, input, textarea, select, label, img, [role=button], [tabindex]) { -webkit-app-region: no-drag; }"
    );
  }
  if (isMac) {
    // Place pour les feux tricolores
    css.push(
      ".titlebar { padding-left: 84px !important; }",
      ".settings .sNav { padding-top: 44px !important; }"
    );
  }
  if (isWin) {
    // Place pour les boutons réduire / agrandir / fermer (titleBarOverlay de 36 px)
    css.push(
      ".tbR { right: 150px !important; }",
      ".sTop { padding-right: 150px !important; }"
    );
  }
  return css.join("\n");
}

/* ------------------------------------------------------------------ */
/* Permissions (micro, caméra, écran, notifications, presse-papiers)   */
/* ------------------------------------------------------------------ */

function setupPermissions() {
  const ses = session.defaultSession;

  ses.setPermissionRequestHandler((wc, permission, callback, details) => {
    const origin = originOf(details.requestingUrl || (wc && wc.getURL()) || "");
    if (origin !== APP_ORIGIN || !ALLOWED_PERMISSIONS.has(permission)) return callback(false);

    if (permission === "media" && isMac) {
      const types = details.mediaTypes || [];
      const asks = [];
      if (types.includes("audio")) asks.push(systemPreferences.askForMediaAccess("microphone"));
      if (types.includes("video")) asks.push(systemPreferences.askForMediaAccess("camera"));
      Promise.all(asks)
        .then((res) => callback(res.every(Boolean)))
        .catch(() => callback(false));
      return;
    }
    callback(true);
  });

  ses.setPermissionCheckHandler((wc, permission, requestingOrigin) =>
    originOf(requestingOrigin) === APP_ORIGIN && ALLOWED_PERMISSIONS.has(permission));

  // Partage d'écran (navigator.mediaDevices.getDisplayMedia) :
  // sélecteur du système quand il existe (macOS 15+), sinon l'écran principal.
  ses.setDisplayMediaRequestHandler((request, callback) => {
    const origin = originOf(request.securityOrigin || (request.frame && request.frame.url) || "");
    if (origin !== APP_ORIGIN) return callback({});
    desktopCapturer.getSources({ types: ["screen", "window"] })
      .then((sources) => {
        const pick = sources.find((s) => s.id.startsWith("screen:")) || sources[0];
        callback(pick ? { video: pick } : {});
      })
      .catch(() => callback({}));
  }, { useSystemPicker: true });
}

/* ------------------------------------------------------------------ */
/* Correcteur orthographique + menu contextuel                         */
/* ------------------------------------------------------------------ */

function setupSpellcheck() {
  if (isMac) return; // macOS utilise le correcteur du système
  const ses = session.defaultSession;
  const avail = ses.availableSpellCheckerLanguages || [];
  const fr = ["fr", "fr-FR"].find((l) => avail.includes(l));
  const langs = [fr, avail.includes("en-US") ? "en-US" : null].filter(Boolean);
  if (langs.length) {
    try { ses.setSpellCheckerLanguages(langs); } catch { /* ignoré */ }
  }
}

function popupContextMenu(p) {
  if (!win || win.isDestroyed()) return;
  const wc = win.webContents;
  const items = [];
  const sep = () => {
    if (items.length && items[items.length - 1].type !== "separator") items.push({ type: "separator" });
  };

  if (p.misspelledWord) {
    for (const s of (p.dictionarySuggestions || []).slice(0, 5)) {
      items.push({ label: s, click: () => wc.replaceMisspelling(s) });
    }
    items.push({
      label: "Ajouter au dictionnaire",
      click: () => wc.session.addWordToSpellCheckerDictionary(p.misspelledWord)
    });
    sep();
  }

  if (p.isEditable) {
    items.push(
      { role: "undo", label: "Annuler" },
      { role: "redo", label: "Rétablir" },
      { type: "separator" },
      { role: "cut", label: "Couper", enabled: p.editFlags.canCut },
      { role: "copy", label: "Copier", enabled: p.editFlags.canCopy },
      { role: "paste", label: "Coller", enabled: p.editFlags.canPaste },
      { role: "selectAll", label: "Tout sélectionner" }
    );
  } else if (p.selectionText && p.selectionText.trim()) {
    items.push({ role: "copy", label: "Copier" });
  }

  if (p.linkURL && /^https?:/i.test(p.linkURL)) {
    sep();
    items.push(
      { label: "Ouvrir le lien dans le navigateur", click: () => shell.openExternal(p.linkURL) },
      { label: "Copier l'adresse du lien", click: () => clipboard.writeText(p.linkURL) }
    );
  }

  if (p.mediaType === "image" && p.srcURL) {
    sep();
    items.push({ label: "Copier l'image", click: () => wc.copyImageAt(p.x, p.y) });
    if (/^https?:/i.test(p.srcURL)) {
      items.push({ label: "Ouvrir l'image dans le navigateur", click: () => shell.openExternal(p.srcURL) });
    }
  }

  while (items.length && items[items.length - 1].type === "separator") items.pop();
  if (items.length) Menu.buildFromTemplate(items).popup({ window: win });
}

/* ------------------------------------------------------------------ */
/* Menu de l'application                                               */
/* ------------------------------------------------------------------ */

function buildMenu() {
  const template = [
    ...(isMac ? [{ role: "appMenu" }] : []),
    { role: "editMenu" },
    {
      label: "Affichage",
      submenu: [
        { role: "reload", label: "Recharger" },
        { role: "forceReload", label: "Forcer le rechargement" },
        { role: "toggleDevTools", label: "Outils de développement" },
        { type: "separator" },
        { role: "resetZoom", label: "Taille réelle" },
        { role: "zoomIn", label: "Zoom avant" },
        { role: "zoomOut", label: "Zoom arrière" },
        { type: "separator" },
        { role: "togglefullscreen", label: "Plein écran" }
      ]
    },
    { role: "windowMenu" }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

/* ------------------------------------------------------------------ */
/* Fenêtre principale                                                  */
/* ------------------------------------------------------------------ */

function createWindow() {
  const st = readState();
  const opts = {
    width: st.width || 1280,
    height: st.height || 820,
    minWidth: 420,
    minHeight: 560,
    show: false,
    title: "Lapid",
    autoHideMenuBar: !isMac,
    backgroundColor: useGlass ? "#00000000" : "#070709",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: true,
      backgroundThrottling: false // garde le vocal et le realtime actifs en arrière-plan
    }
  };

  if (Number.isFinite(st.x) && Number.isFinite(st.y) &&
      onScreen({ x: st.x, y: st.y, width: opts.width, height: opts.height })) {
    opts.x = st.x;
    opts.y = st.y;
  }

  if (isMac) {
    Object.assign(opts, {
      titleBarStyle: "hidden",
      trafficLightPosition: { x: 14, y: 11 },
      vibrancy: "under-window",
      visualEffectState: "active"
    });
  } else if (isWin) {
    Object.assign(opts, {
      titleBarStyle: "hidden",
      titleBarOverlay: { color: "#00000000", symbolColor: "#ececf1", height: 36 }
    });
    if (winGlass) opts.backgroundMaterial = "acrylic";
  }

  win = new BrowserWindow(opts);
  if (st.maximized) win.maximize();

  win.once("ready-to-show", () => win.show());
  setTimeout(() => {
    if (win && !win.isDestroyed() && !win.isVisible()) win.show();
  }, 4000);

  const wc = win.webContents;

  wc.on("dom-ready", () => {
    if (originOf(wc.getURL()) === APP_ORIGIN) wc.insertCSS(desktopCSS()).catch(() => {});
  });

  wc.setWindowOpenHandler(({ url }) => {
    if (isWebLink(url)) shell.openExternal(url);
    return { action: "deny" };
  });

  wc.on("will-navigate", (e, url) => {
    if (isInternal(url)) return;
    e.preventDefault();
    if (isWebLink(url)) shell.openExternal(url);
  });

  wc.on("did-fail-load", (e, code, desc, url, isMainFrame) => {
    if (!isMainFrame || code === -3) return; // -3 = navigation annulée
    if (url && url.startsWith(OFFLINE_URL)) return;
    win.loadFile(OFFLINE_FILE, { query: { url: APP_URL, err: String(desc || code) } });
  });

  wc.on("context-menu", (e, params) => popupContextMenu(params));

  let saveTimer = null;
  const saveSoon = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(writeState, 400);
  };
  win.on("resize", saveSoon);
  win.on("move", saveSoon);
  win.on("focus", () => win.flashFrame(false));

  win.on("close", (e) => {
    writeState();
    if (isMac && !quitting) {
      e.preventDefault();
      win.hide();
    }
  });
  win.on("closed", () => { win = null; });

  win.loadURL(APP_URL);
}

/* ------------------------------------------------------------------ */
/* Cycle de vie                                                        */
/* ------------------------------------------------------------------ */

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  if (isWin) app.setAppUserModelId("tc.gt.lapid");

  app.on("second-instance", () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  });

  // Badge de messages non lus envoyé par index.html via window.lapidDesktop.setBadge(n)
  ipcMain.on("lapid:badge", (e, n) => {
    if (originOf(e.senderFrame && e.senderFrame.url) !== APP_ORIGIN) return;
    const count = Math.max(0, Math.min(9999, parseInt(n, 10) || 0));
    if (isMac || isLinux) app.setBadgeCount(count);
    if (win && !win.isDestroyed() && count > 0 && !win.isFocused()) win.flashFrame(true);
  });

  app.whenReady().then(() => {
    nativeTheme.themeSource = "dark";
    setupPermissions();
    setupSpellcheck();
    buildMenu();
    createWindow();
  });

  app.on("before-quit", () => { quitting = true; });

  app.on("activate", () => {
    if (win) win.show();
    else if (app.isReady()) createWindow();
  });

  app.on("window-all-closed", () => {
    if (!isMac) app.quit();
  });
}
