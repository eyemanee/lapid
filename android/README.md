# Lapid pour Android

Application **100 % native** : Kotlin et Jetpack Compose. Aucune WebView, `index.html` n'est pas embarqué.

- `Core.kt` : réseau Supabase, session, coffre chiffré par l'Android Keystore
- `Crypto.kt` : chiffrement de bout en bout, compatible avec le site
- `Realtime.kt` : temps réel Supabase
- `State.kt` : données, messages, serveurs, amis, boutique
- `Rtc.kt` : appels privés, salons vocaux, caméra et partage d'écran (WebRTC natif, compatible avec le site)
- `Services.kt` : notifications push, service d'appel, réponse depuis la notification
- `Ui.kt`, `HomeUi.kt`, `ChatUi.kt`, `CallUi.kt`, `MeUi.kt`, `MainActivity.kt` : interface

## Obtenir l'APK

Onglet **Actions → Android → Run workflow**, puis télécharger l'artifact `lapid-android`.

## Notifications push

`android/app/google-services.json` est déjà dans le dépôt. Il faut aussi, une seule fois :
Firebase → Paramètres du projet → Comptes de service → **Générer une nouvelle clé privée**, puis coller le fichier JSON complet dans Supabase → Edge Functions → Secrets, sous le nom `FCM_SERVICE_ACCOUNT`. Ne le mettez jamais dans le dépôt.

## Limites

- Sans serveur TURN, un appel peut échouer entre deux réseaux stricts.
- Le panneau admin, l'éditeur de rôles et la création d'embeds restent sur le site.
- L'app est en français.
