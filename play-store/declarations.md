# Réponses aux formulaires de la Play Console

Ces réponses décrivent le code de Lapid au 25 décembre 2026. Refais le point à chaque nouvelle fonction. Tu restes responsable de ce que tu déclares, et le nom des rubriques peut changer un peu.

## Accès à l'application

Indique qu'une partie de l'app demande une connexion, puis donne à Google un compte de démonstration :

1. Crée deux comptes Lapid réservés à cet usage, amis entre eux, sans double authentification.
2. Mets-les dans un serveur avec quelques messages.
3. Saisis les identifiants du premier **directement dans la Play Console**, jamais dans ce dépôt.

Instructions à coller :

```
Log in with the email and password provided. No verification code is needed.
Chats are in the first tab, friends in the second, profile and settings in the last one ("Toi" / "You").
To report or block: open a profile, or long-press a message to report it.
To delete an account: last tab, "Delete my account".
The interface language can be changed on the login screen.
```

## Annonces

**Non**, l'application ne contient pas d'annonces.

Si un jour une quête montre une vidéo payée par un annonceur, la réponse devient **Oui**.

## Public cible

- Tranches d'âge : **16-17 ans** et **18 ans et plus**. Les conditions de Lapid fixent le minimum à 15 ans. Ne coche aucune tranche en dessous de 13 ans.
- L'app peut-elle attirer des enfants sans les viser ? **Non**.

## Classification du contenu

Catégorie du questionnaire : **réseau social ou communication**.

| Question | Réponse |
|---|---|
| Les utilisateurs peuvent communiquer ou échanger du contenu | Oui |
| Le contenu des utilisateurs est public | Non pour les messages. Les profils sont visibles par tous les inscrits |
| Blocage d'utilisateurs | Oui |
| Signalement d'utilisateurs et de contenus | Oui |
| Modération | Oui, après signalement |
| Partage de la position | Non |
| Achat de biens numériques | Non, les orbes ne s'achètent pas |
| Jeux d'argent, violence, sexe ou drogue fournis par l'app | Non |

## Sécurité des données

- L'app collecte ou partage des données : **Oui**
- Données chiffrées pendant le transfert : **Oui**
- Création de compte : **e-mail et mot de passe**
- Adresse de suppression du compte : `https://eyemanee.github.io/lapid/site/delete-account.html`
- Suppression d'une partie des données sans supprimer le compte : **Oui**, messages et profil se modifient dans l'app

| Type de données | Collecté | Partagé | Obligatoire | Finalité | Pourquoi |
|---|---|---|---|---|---|
| Nom | Oui | Non | Oui | Fonctionnement, gestion du compte | Pseudo |
| Adresse e-mail | Oui | Non | Oui | Gestion du compte, sécurité | Connexion |
| Identifiants utilisateur | Oui | Non | Oui | Fonctionnement, gestion du compte | Compte et nom#1234 |
| Photos | Oui | Oui | Non | Fonctionnement | Images et avatars hébergés par ImgBB |
| Fichiers audio | Oui | Non | Non | Fonctionnement | Sons ajoutés à la soundboard |
| Autres messages dans l'application | Oui | Non | Non | Sécurité et prévention des abus | Texte envoyé en clair quand on signale un message |
| Interactions avec l'app | Oui | Non | Oui | Fonctionnement | Quêtes, réactions, dernière connexion |
| Autres contenus créés par l'utilisateur | Oui | Non | Non | Fonctionnement | Bio, statut, noms de serveurs, détails d'un signalement |
| Identifiants de l'appareil ou autres | Oui | Non | Oui | Fonctionnement | Jeton de notification Firebase |

**Pourquoi le reste n'apparaît pas.** Google ne demande pas de déclarer ce qui est chiffré de bout en bout et illisible par toi. C'est le cas du texte des messages et des fichiers joints. Le son et l'image des appels passent directement entre les participants et ne sont pas enregistrés.

**À répondre Non :** position, contacts, SMS, données de santé, données bancaires, historique web, données de plantage. Lapid ne contient ni outil publicitaire ni outil d'analyse d'audience.

Les photos sont marquées « partagées » par prudence : ImgBB est un service indépendant et toute personne qui possède le lien peut ouvrir l'image.

## Services au premier plan

Google demande une description et une **vidéo** pour chaque type. Filme ton écran avec un ami d'accord, en trois clips courts mis en ligne sur YouTube en « non répertorié ».

### Microphone (`FOREGROUND_SERVICE_MICROPHONE`)

Usage : appels vocaux ou vidéo.

```
The user starts or answers a voice call, or joins a voice channel. The service keeps the microphone active when the user switches to another app or turns the screen off. A permanent notification shows the ongoing call and lets the user hang up. If the system stops or delays this task, the other participants can no longer hear the user and the call is broken. The service stops as soon as the call ends.
```

Clip : ouvrir une discussion → appuyer sur le téléphone → l'ami répond → revenir à l'écran d'accueil → montrer la notification → raccrocher.

### Caméra (`FOREGROUND_SERVICE_CAMERA`)

Usage : appels vidéo.

```
During a call, the user taps the camera button to send live video. The service keeps the video running if the user briefly leaves the app. A permanent notification shows the ongoing call. If the system stops this task, the user's video freezes for the other participants. The camera is never used outside a call.
```

Clip : pendant un appel → appuyer sur la caméra → montrer l'image → quitter l'app un instant → revenir → couper la caméra.

### Projection (`FOREGROUND_SERVICE_MEDIA_PROJECTION`)

Usage : partage d'écran.

```
During a call, the user taps the screen sharing button and accepts the Android system prompt. The service captures the screen and sends it live to the call participants while the user shows another app. If the system stops this task, screen sharing ends immediately. Nothing is recorded or stored. The user can stop sharing at any time.
```

Clip : pendant un appel → appuyer sur le partage → accepter la demande d'Android → ouvrir une autre app → revenir et arrêter.

## Notifications plein écran (`USE_FULL_SCREEN_INTENT`)

- Fonction principale : **passer et recevoir des appels**
- Demande d'accord automatique : **Oui**

```
Lapid is a messaging and calling app. The full-screen intent is only used to show an incoming call, with Accept and Decline buttons, including when the phone is locked.
```

## Contenu généré par les utilisateurs

Si Google pose la question :

```
Users accept the terms of use when they create an account. The terms define and prohibit objectionable content. Messages and profiles can be reported from their menu, and users can be blocked. Reports reach a moderation queue in the app's admin panel, where the team can ban accounts. Server owners can also moderate their own servers.
```

## Protection des mineurs

Cette déclaration vise surtout les réseaux sociaux et les apps de rencontre. Si la Console te la demande :

- Règles publiées : `https://eyemanee.github.io/lapid/site/child-safety.html`
- Signalement dans l'app : **Oui**
- Contact : ton nom et l'adresse e-mail de Lapid

Cette page t'engage à supprimer ces contenus et à les transmettre aux autorités. Relis-la, et retire-la du site si tu ne peux pas tenir cet engagement.

## Autres rubriques

| Rubrique | Réponse |
|---|---|
| Application gouvernementale | Non |
| Fonctionnalités financières | Aucune |
| Santé | Aucune |
| Application d'actualités | Non |
| Identifiant publicitaire | Non |
