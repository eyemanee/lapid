# Changelog Lapid

## v10 — 2026-12-23

Premier gros batch de fonctionnalités (module v10 en fin de `index.html`, aucun Supabase Storage) :

- **Sondages** `/poll Question | A | B` (2–9 options), encodés dans le contenu chiffré E2E, votes via les réactions numéro, un vote par personne, pourcentages en direct.
- **Serveur TURN personnel** dans Paramètres → Voix et audio : URL(s), utilisateur, mot de passe (stockés sur l'appareil), fusionnés dans les serveurs ICE de PeerJS, bouton « Tester le relais TURN » (candidat relais réel). Aucun identifiant TURN codé en dur.
- **Images** : coller / glisser-déposer plusieurs images, compression locale (2048 px max, WebP/JPEG, GIF/SVG inchangés), envoi séquentiel ImgBB avec progression.
- **Commandes slash** : `/poll`, `/roll`, `/shrug`, `/tableflip`, `/unflip`, `/me`, `/spoiler`, `/remind`, `/help`.
- **Recherche rapide floue** Ctrl/⌘+K : serveurs, salons texte et vocaux, MP, actions ; insensible aux accents, navigation clavier.
- **Favoris** locaux par message, panneau dédié, retour à la conversation.
- **Export** Markdown/JSON de la conversation visible (déchiffrée localement).
- **Apparence** : 8 couleurs d'accent, densité confortable/compacte, taille du texte en curseur.
- **Bouton Copier** sur les blocs de code.
- **Raccourcis clavier** (`?`) et **mode zen** (Échap pour sortir).
- **Messages programmés** (1 min / 5 min / 1 h / libre), file locale annulable — Lapid doit rester ouvert.
- Tests : `node tests/v10-pure.test.js` (logique pure) + `node --check` sur tous les scripts inline.
