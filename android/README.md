# Lapid pour Android

Application Android native de Lapid (Kotlin). L'interface est exactement celle de Lapid : `index.html` et le dossier `assets/` du dépôt sont copiés dans l'APK à chaque compilation. Le reste est natif :

- **Notifications push** (Firebase Cloud Messaging) : messages privés, demandes de message, demandes d'ami et appels. Le texte des messages n'apparaît jamais, puisqu'il est chiffré de bout en bout.
- **Écran d'appel entrant** plein écran, même téléphone verrouillé : sonnerie `assets/sounds/lapid-ring.mp3`, avatar entouré d'ondes orange, boutons Refuser et Accepter. Refuser prévient l'appelant sans ouvrir l'app.
- **Appel en cours** : notification avec chrono et bouton Raccrocher. Le micro continue de marcher quand l'app passe en arrière-plan (appels privés et salons vocaux).
- **Appels manqués**, icône adaptative au logo Lapid (icône thématique sur Android 13+), écran de démarrage sombre, police Bricolage Grotesque sur les écrans natifs.
- Micro, caméra et envoi d'images avec les autorisations Android, liens externes ouverts dans le navigateur, bouton retour qui ferme d'abord les fenêtres de Lapid.

## Obtenir l'APK

Onglet **Actions → Android → Run workflow**, puis télécharger l'artifact.

## Activer les notifications push (une seule fois)

Sans cette étape, l'app fonctionne mais ne reçoit rien quand elle est fermée.

1. Sur https://console.firebase.google.com, créer un projet puis **Ajouter une app Android** avec le nom de package `tc.gt.lapid`.
2. Télécharger `google-services.json` et l'ajouter dans `android/app/`.
3. Dans Firebase : Paramètres du projet → Comptes de service → **Générer une nouvelle clé privée**. Copier tout le fichier JSON dans Supabase → Edge Functions → Secrets, sous le nom `FCM_SERVICE_ACCOUNT`. Ce fichier est secret : ne le mettez jamais dans le dépôt.
4. Relancer le workflow Android et réinstaller l'APK.

La partie serveur est déjà en place dans Supabase : fonction `lapid-push`, tables `lapid_push_tokens`, `lapid_push_outbox` et `lapid_call_invites`, déclencheurs sur les messages privés et les demandes d'ami.

## Limites

- **Partage d'écran** indisponible : la WebView Android ne le permet pas. La caméra fonctionne.
- Les **messages de serveur** ne déclenchent pas de notification push, seulement les messages privés, les amis et les appels.
- Une nouvelle version de `index.html` demande d'installer le nouvel APK.
