# Lapid

Messagerie et vocal façon Discord — **un seul `index.html`** (Vanilla JS + Supabase + PeerJS), effet **Liquid Glass**, et un **client de bureau Electron** pour Windows, macOS et Linux.

🌐 Web : <https://lapid.gt.tc/app>

## Structure

```
index.html                     Application web complète (à déployer sur lapid.gt.tc/app)
supabase/migration.sql         Aligne la base Supabase existante sur ce qu'attend index.html
desktop/
  main.js                      Fenêtre native, vibrancy macOS / acrylic Windows 11, permissions, menus
  preload.js                   Pont sécurisé window.lapidDesktop (plateforme, badge)
  offline.html                 Écran « hors ligne » avec reconnexion automatique
  package.json                 Scripts + configuration electron-builder
.github/workflows/desktop.yml  Builds .exe / .dmg / .AppImage via GitHub Actions
```

## Mise en route

### 1. Base de données — à faire une fois

Corrige notamment l'erreur **`column messages.conversation_id does not exist`**.

1. Supabase → **SQL Editor** → *New query*
2. Coller tout le contenu de [`supabase/migration.sql`](supabase/migration.sql) → **Run**
   (si Supabase avertit d'opérations destructives, confirmer : seules des politiques, fonctions et triggers Lapid sont recréés)
3. Recharger l'application (Ctrl/Cmd + Maj + R)

Ce que fait la migration, **sans supprimer aucune donnée** :

- ajoute `messages.channel_id`, `conversation_id`, `image_url`, `edited_at`, `server_channels.type` / `position` et `server_assets.url` ;
- rattache les anciens messages à leurs salons (via `server_id` + `channel`) et à leurs conversations privées (via `recipient_id` / `dm_key`), en recréant les salons et conversations manquants ;
- ajoute « général » et « Vocal » aux serveurs qui n'en ont pas ;
- installe un trigger de compatibilité qui remplit aussi les anciennes colonnes (`server_id`, `channel`, `recipient_id`, `dm_key`, `gif_url`) ;
- remplace les RPC par les versions attendues : `create_lapid_server(p_name)`, `join_lapid_server(p_code)`, `get_or_create_lapid_dm(p_other)`, `lapid_delete_server_channel(p_channel)` ;
- ajoute des politiques RLS `lapid_v2_*` (les politiques existantes sont conservées), active le realtime et recharge le cache de l'API.

Elle est **idempotente** (relançable sans doublons). Un éventuel `NOTICE lapid: …` signale une étape ignorée sans bloquer le reste.

> L'en-tête de `index.html` mentionne `supabase/schema.sql` : pour la base existante, c'est `supabase/migration.sql` qu'il faut exécuter.

### 2. Web

Déployer `index.html` tel quel sur `lapid.gt.tc/app` (hébergement statique).

### 3. Bureau (Electron)

Prérequis : Node.js 20+.

```bash
cd desktop
npm install
npm start          # lance Lapid
npm run dist       # installeur pour l'OS courant → desktop/dist/
```

Pour tester une copie locale de `index.html` servie en HTTP :

```bash
LAPID_URL=http://localhost:5500/index.html npm start
```

**Builds automatiques** : pousser un tag (`git tag v1.0.0 && git push --tags`) ou lancer le workflow *Desktop* depuis l'onglet **Actions** → artefacts `.exe`, `.dmg` (Apple Silicon + Intel) et `.AppImage`.

## Liquid Glass sur le bureau

| Plateforme | Rendu |
| --- | --- |
| macOS | vibrancy native `under-window` + barre de titre intégrée (feux tricolores) |
| Windows 11 22H2+ | matériau `acrylic` + boutons de fenêtre en surimpression |
| Windows 10 / Linux | fond sombre, effet Liquid Glass CSS du site |

Sur le bureau, le fond de la page devient transparent pour laisser passer le flou natif du système derrière les panneaux en verre. L'option **Réfraction liquide** (filtre SVG) n'apparaît que dans le client de bureau. Le client expose `window.lapidDesktop` (`platform`, `setBadge(n)`) pour le badge de messages non lus.

## Nouveautés v10

- **Sondages** : `/poll Question | Option A | Option B` (2 à 9 options). Le sondage voyage dans le contenu chiffré E2E ; les votes utilisent les réactions numéro (un vote par personne, résultats en direct).
- **Commandes slash** : `/roll 2d6`, `/shrug`, `/tableflip`, `/unflip`, `/me`, `/spoiler`, `/remind 10 texte`, `/help`.
- **Images** : coller ou glisser-déposer plusieurs images d'un coup, compression locale avant envoi (2048 px max, WebP/JPEG), envoi séquentiel via ImgBB. Aucun Supabase Storage.
- **Recherche rapide floue** (Ctrl/⌘+K) : serveurs, salons (texte et vocal), MP et actions, insensible aux accents.
- **Favoris** : menu ⋯ d'un message → « Ajouter aux favoris » ; panneau 🔖 dans la barre du haut, stockés sur l'appareil.
- **Export** de la conversation visible en Markdown ou JSON (contenu déchiffré localement), via Ctrl/⌘+K.
- **Apparence** : couleurs d'accent, densité confortable/compacte, taille du texte en curseur (Paramètres → Apparence).
- **Messages programmés** (bouton 🕐) : 1 min, 5 min, 1 h ou délai libre. ⚠️ Lapid doit rester ouvert, l'envoi part de l'appareil.
- **Mode zen** (Ctrl/⌘+K ou Paramètres → Apparence), **raccourcis** avec la touche `?`, bouton **Copier** sur les blocs de code.

## Notes

- **Vocal derrière un NAT strict** (4G, réseaux d'entreprise) : PeerJS n'utilise que du STUN par défaut. Configure ton propre serveur TURN dans **Paramètres → Voix et audio → Serveur TURN personnel** (URL `turn:`/`turns:`, utilisateur, mot de passe), puis « Tester le relais TURN ». Les réglages restent sur l'appareil ; Lapid ne fournit aucun identifiant TURN. Exemple avec coturn : `turn:turn.exemple.com:3478 turns:turn.exemple.com:5349`.
- **Envoi d'images** : via ImgBB (clé dans la configuration en haut de `index.html`), compression locale avant envoi. Les GIF Giphy fonctionnent déjà.
- **Icône** : ajouter `desktop/build/icon.png` (512 × 512 minimum) ; electron-builder génère `.ico` / `.icns`.
- **macOS non signé** : clic droit → *Ouvrir*, ou `xattr -cr /Applications/Lapid.app`. Si l'app est signalée « endommagée » : `codesign --force --deep -s - /Applications/Lapid.app`. Pour une signature Apple avec *hardened runtime*, ajouter l'entitlement `com.apple.security.device.audio-input`, sinon le micro restera muet.
- **Windows SmartScreen** : l'installeur non signé affiche un avertissement (*Informations complémentaires → Exécuter quand même*).

## Dépannage

| Symptôme | Solution |
| --- | --- |
| `column messages.conversation_id does not exist` (ou `channel_id`, `type`, `position`…) | Exécuter `supabase/migration.sql` |
| `Could not find the function public.create_lapid_server(p_name)` | Relancer la migration ou exécuter `notify pgrst, 'reload schema';` |
| `new row violates row-level security policy` | Vérifier que la migration s'est terminée par « migration terminée ✅ » et que l'utilisateur est connecté |
| Micro muet sur macOS | Réglages Système → Confidentialité et sécurité → Micro → autoriser Lapid |
| Fenêtre difficile à déplacer (macOS / Windows) | Attraper la barre du haut, l'en-tête de la liste des salons ou la colonne des serveurs |
