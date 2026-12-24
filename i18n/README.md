# Traduction

`en.js` est le dictionnaire anglais partagé par l'app Android (copié dans l'APK à la compilation) et par le site.
`en-web.js` contient les textes propres au site.

- `texte français|english text` : correspondance exacte.
- `~regex|remplacement` : texte avec une partie variable (`$1`, `$2`…). Pas de barre verticale dans la regex.
- Un texte absent du dictionnaire s'affiche en français.

Le site charge ces fichiers par jsDelivr à un commit précis : après une modification, changer `I18N_REF` dans `index.html`.
