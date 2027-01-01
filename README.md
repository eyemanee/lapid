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

## Notes

- **Clés secrètes** : aucune dans le dépôt. Elles sont dans Supabase → *Edge Functions → Secrets* et lues par la fonction `lapid-tools`, réservée aux comptes connectés. La clé `sb_publishable_…` est publique par conception : c'est la sécurité par ligne (RLS) qui protège les données.
- **Relais d'appels (TURN)**, pour la 4G et les réseaux stricts : ajouter dans ces secrets `TURN_URLS`, `TURN_USERNAME` et `TURN_PASSWORD` (ExpressTURN, Metered, coturn…), ou `CF_TURN_KEY_ID` et `CF_TURN_TOKEN` (Cloudflare). Le site et l'app l'utilisent ensuite sans mise à jour.
- **Images et GIF** : secrets `IMGBB_API_KEY` et `GIPHY_KEY`.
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
