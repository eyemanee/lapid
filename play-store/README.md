# Publier Lapid sur Google Play

Suis les étapes dans l'ordre. Tout ce qu'il faut copier se trouve dans ce dossier.

| Fichier | Contenu |
|---|---|
| [fiche.md](fiche.md) | Titre, descriptions et notes de version, en français et en anglais |
| [declarations.md](declarations.md) | Réponses aux formulaires de la Play Console |
| [test-ferme.md](test-ferme.md) | Organisation des 14 jours de test et message aux testeurs |
| [images/](images) | Icône, bannière et captures |
| [cle.sh](cle.sh) | Création de la clé de signature |

## 1. Ouvrir le compte développeur

1. Va sur <https://play.google.com/console/signup>. Google demande des frais uniques de 25 $ et une vérification d'identité.
2. Il faut avoir 18 ans. Si tu es mineur, un parent doit ouvrir le compte à son nom et le gérer.
3. Choisis le type de compte :
   - **Personnel** : le plus simple, mais Google impose un test fermé de 14 jours avec 12 testeurs.
   - **Organisation** : pas de test obligatoire, mais il faut une structure officielle et un numéro D-U-N-S.
4. Prépare une adresse e-mail de contact pour Lapid. Elle sera **publique** sur la fiche : n'utilise pas ton adresse personnelle.

## 2. Créer la clé de signature

1. Ouvre <https://shell.cloud.google.com> (gratuit, rien à installer) et colle :

   ```bash
   curl -fsSL https://raw.githubusercontent.com/eyemanee/lapid/main/play-store/cle.sh | bash
   ```

2. Ajoute les deux valeurs affichées dans les [secrets GitHub](https://github.com/eyemanee/lapid/settings/secrets/actions) avec **New repository secret** :
   - `LAPID_KEYSTORE_PASSWORD`
   - `LAPID_KEYSTORE_BASE64`
3. Télécharge la clé et garde-la avec son mot de passe dans un endroit privé :

   ```bash
   cloudshell download lapid-upload.jks
   ```

N'envoie jamais cette clé ni ce mot de passe à quelqu'un, même à un assistant.

## 3. Produire le fichier à envoyer

1. [Clique ici pour créer le workflow](https://github.com/eyemanee/lapid/new/main?filename=.github/workflows/play.yml&value=name%3A%20Play%20Store%0Aon%3A%20workflow_dispatch%0Apermissions%3A%0A%20%20contents%3A%20read%0Ajobs%3A%0A%20%20bundle%3A%0A%20%20%20%20runs-on%3A%20ubuntu-latest%0A%20%20%20%20env%3A%0A%20%20%20%20%20%20LAPID_KEYSTORE_FILE%3A%20/tmp/lapid.jks%0A%20%20%20%20%20%20LAPID_KEYSTORE_PASSWORD%3A%20%24%7B%7B%20secrets.LAPID_KEYSTORE_PASSWORD%20%7D%7D%0A%20%20%20%20%20%20LAPID_KEY_PASSWORD%3A%20%24%7B%7B%20secrets.LAPID_KEYSTORE_PASSWORD%20%7D%7D%0A%20%20%20%20%20%20LAPID_KEY_ALIAS%3A%20lapid%0A%20%20%20%20steps%3A%0A%20%20%20%20%20%20-%20uses%3A%20actions/checkout%40v4%0A%20%20%20%20%20%20-%20uses%3A%20actions/setup-java%40v4%0A%20%20%20%20%20%20%20%20with%3A%0A%20%20%20%20%20%20%20%20%20%20distribution%3A%20temurin%0A%20%20%20%20%20%20%20%20%20%20java-version%3A%20%2717%27%0A%20%20%20%20%20%20-%20uses%3A%20gradle/actions/setup-gradle%40v4%0A%20%20%20%20%20%20%20%20with%3A%0A%20%20%20%20%20%20%20%20%20%20gradle-version%3A%20%278.9%27%0A%20%20%20%20%20%20-%20name%3A%20Cle%20de%20signature%0A%20%20%20%20%20%20%20%20env%3A%0A%20%20%20%20%20%20%20%20%20%20CLE%3A%20%24%7B%7B%20secrets.LAPID_KEYSTORE_BASE64%20%7D%7D%0A%20%20%20%20%20%20%20%20run%3A%20%7C%0A%20%20%20%20%20%20%20%20%20%20printf%20%25s%20%22%24CLE%22%20%7C%20tr%20-d%20%27%5B%3Aspace%3A%5D%27%20%7C%20base64%20-d%20%3E%20/tmp/lapid.jks%0A%20%20%20%20%20%20%20%20%20%20keytool%20-list%20-keystore%20/tmp/lapid.jks%20-storepass%3Aenv%20LAPID_KEYSTORE_PASSWORD%20-alias%20lapid%0A%20%20%20%20%20%20-%20run%3A%20gradle%20-p%20android%20bundleRelease%20assembleRelease%20--no-daemon%0A%20%20%20%20%20%20-%20uses%3A%20actions/upload-artifact%40v4%0A%20%20%20%20%20%20%20%20with%3A%0A%20%20%20%20%20%20%20%20%20%20name%3A%20lapid-play%0A%20%20%20%20%20%20%20%20%20%20path%3A%20%7C%0A%20%20%20%20%20%20%20%20%20%20%20%20android/app/build/outputs/bundle/release/%2A.aab%0A%20%20%20%20%20%20%20%20%20%20%20%20android/app/build/outputs/apk/release/%2A.apk%0A), puis sur **Commit changes**. Le fichier est déjà rempli.
2. Onglet [Actions](https://github.com/eyemanee/lapid/actions) → **Play Store** → **Run workflow**.
3. Télécharge `lapid-play` en bas de la page du résultat et décompresse-le :
   - `app-release.aab` : le fichier à envoyer à Google Play.
   - `app-release.apk` : la version à distribuer hors du Play Store. Avec cette clé stable, ses mises à jour s'installent sans désinstaller.

Chaque lancement augmente tout seul le numéro de version. Relance toujours ce même workflow pour une mise à jour.

La version du Play Store et celle de l'APK direct n'ont pas la même signature finale : on ne peut pas passer de l'une à l'autre sans désinstaller.

## 4. Créer l'application

Dans la Play Console, **Créer une application** :

- Nom : `Lapid`
- Langue par défaut : français (France)
- Type : application, gratuite. Une app gratuite ne peut plus devenir payante ensuite.
- Catégorie : **Communication**

Accepte la signature d'application par Google Play quand on te la propose.

## 5. Remplir la fiche et les formulaires

1. Copie les textes de [fiche.md](fiche.md) et ajoute la traduction anglaise.
2. Ajoute les images du dossier [images/](images).
3. Remplis **Contenu de l'application** avec [declarations.md](declarations.md).

## 6. Tester, puis publier

1. Commence par le **test interne** : envoie `app-release.aab`, installe l'app sur ton téléphone et vérifie inscription, messages, appel, notifications et suppression d'un compte d'essai.
2. Passe au **test fermé** avec [test-ferme.md](test-ferme.md).
3. Après 14 jours complets avec au moins 12 testeurs inscrits, demande l'accès à la production depuis le tableau de bord.
4. Une fois l'accès accordé, crée la version de production et choisis les pays.

## Avant d'envoyer : à vérifier

- [ ] Les pages publiques s'ouvrent : [confidentialité](https://eyemanee.github.io/lapid/site/legal.html#privacy), [suppression](https://eyemanee.github.io/lapid/site/delete-account.html), [protection des mineurs](https://eyemanee.github.io/lapid/site/child-safety.html).
- [ ] Les captures correspondent à l'app. Celles du dossier sont des **reproductions de l'interface, avec des données d'exemple**. Remplace-les par de vraies captures dès que possible : Google refuse les images trompeuses.
- [ ] Aucune mission ne récompense une vue YouTube : YouTube l'interdit.
- [ ] Le compte de démonstration fonctionne et n'a pas de double authentification.
- [ ] Une personne lit les signalements chaque jour.
- [ ] Les textes légaux ont été relus. Ils décrivent le fonctionnement réel de Lapid, mais ne remplacent pas un avis juridique.

## Adresses à utiliser dans la Play Console

Utilise celles de `eyemanee.github.io`. Le site `lapid.gt.tc` affiche d'abord une vérification JavaScript qui peut bloquer les robots de Google.

- Règles de confidentialité : `https://eyemanee.github.io/lapid/site/legal.html#privacy`
- Suppression du compte : `https://eyemanee.github.io/lapid/site/delete-account.html`
- Protection des mineurs : `https://eyemanee.github.io/lapid/site/child-safety.html`
- Site web : `https://lapid.gt.tc`

## Règles officielles

- [Niveau d'API ciblé](https://support.google.com/googleplay/android-developer/answer/11926878)
- [Suppression de compte](https://support.google.com/googleplay/android-developer/answer/13327111)
- [Services au premier plan et appels plein écran](https://support.google.com/googleplay/android-developer/answer/13392821)
- [Sécurité des données](https://support.google.com/googleplay/android-developer/answer/10787469)
