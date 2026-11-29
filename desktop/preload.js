"use strict";

/*
 * Pont sécurisé entre index.html et Electron (contextIsolation + sandbox).
 * index.html détecte window.lapidDesktop pour activer les options bureau
 * (classe .desktop, platform-<os>, « Réfraction liquide », badge).
 */

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("lapidDesktop", {
  platform: process.platform,
  setBadge: (n) => ipcRenderer.send("lapid:badge", Number(n) || 0)
});

// Barre de titre masquée (macOS / Windows) : dans les zones de déplacement,
// tout élément au curseur « pointer » ou « text » reste cliquable.
if (process.platform === "darwin" || process.platform === "win32") {
  const ZONES = ".sideHead *, .topbar *, .auth *";
  let queued = false;

  const fix = () => {
    queued = false;
    for (const el of document.querySelectorAll(ZONES)) {
      const cursor = getComputedStyle(el).cursor;
      if (cursor === "pointer" || cursor === "text") {
        el.style.setProperty("-webkit-app-region", "no-drag");
      }
    }
  };

  const schedule = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(fix);
  };

  window.addEventListener("DOMContentLoaded", () => {
    schedule();
    new MutationObserver(schedule).observe(document.documentElement, {
      childList: true,
      subtree: true
    });
  });
}
