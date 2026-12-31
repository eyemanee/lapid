# E-mails de Lapid avec Sender

Supabase crée les codes et les envoie par Sender. Le mot de passe SMTP se colle uniquement dans Supabase : jamais dans ce dépôt, qui est public.

Suis les étapes dans l'ordre. L'étape 5 vient en dernier : si elle est activée avant que les e-mails partent, plus personne ne peut créer de compte.

## 1. Valider le domaine aymane.one

Dans Sender : **Account settings > Domains**, puis clique sur le lien reçu par e-mail pour prouver que le domaine est à toi.

Chez x10hosting, dans la zone DNS de `aymane.one` :

| Action | Type | Nom | Valeur |
|---|---|---|---|
| Modifier la ligne existante | TXT | `@` | `v=spf1 a mx ip4:198.91.81.14 include:sendersrv.com ~all` |
| Ajouter | CNAME | `sender._domainkey` | `dkim.sendersrv.com` |
| Ajouter | TXT | `_dmarc` | `v=DMARC1; p=none;` |

Il ne doit rester qu'une seule ligne commençant par `v=spf1`. Si Sender affiche d'autres valeurs, ce sont les siennes qui comptent. Clique ensuite sur la vérification des enregistrements et attends les coches vertes.

## 2. Créer l'accès SMTP

Dans Sender : **Transactional emails > Setup instructions > SMTP > Add SMTP user**. Le mot de passe n'est affiché qu'une fois.

## 3. Brancher Supabase

**Authentication > Emails > SMTP Settings**, active **Enable custom SMTP** :

| Champ | Valeur |
|---|---|
| Sender email | `lapid@aymane.one` |
| Sender name | `Lapid` |
| Host | `smtp.sender.net` |
| Port | `587` |
| Username et password | ceux de l'étape 2 |

Dans **Authentication > URL Configuration**, vérifie aussi que **Site URL** est l'adresse exacte de l'application (`https://lapid.gt.tc/app`) et qu'elle figure dans **Redirect URLs**. Le bouton de changement d'adresse en a besoin.

## 4. Coller les modèles

Mets d'abord en ligne la dernière version de `index.html` : l'ancienne n'a pas de case pour taper le code.

**Authentication > Emails > Templates** :

| Modèle | Objet | Contenu |
|---|---|---|
| Confirm signup | `Ton code Lapid · Your Lapid code` | [confirm-signup.html](confirm-signup.html) |
| Reset password | `Nouveau mot de passe Lapid · Reset your password` | [reset-password.html](reset-password.html) |
| Change email address | `Confirme ta nouvelle adresse · Confirm your new address` | [change-email.html](change-email.html) |

Teste ensuite « Mot de passe oublié ? » avec un compte à toi.

## 5. Rendre la vérification obligatoire

Quand le test marche : **Authentication > Sign In / Providers > Email**, active **Confirm email**.

Les comptes déjà créés ne sont pas bloqués.

## En cas de problème

- **Aucun e-mail :** regarde les indésirables, puis **Transactional emails > Logs** dans Sender.
- **Limite atteinte :** Supabase démarre à 30 e-mails par heure avec un SMTP personnel. Réglage dans **Authentication > Rate Limits**.
- **Mot de passe SMTP perdu ou publié :** supprime l'utilisateur SMTP dans Sender et recrées-en un.
