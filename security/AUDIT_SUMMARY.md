# Audit de sécurité Lapid (V1) — 15 décembre 2026

Méthode : skill vibe-check. Audit du code et de la base Supabase.
Le scan en direct (`scripts/check.py`) n'a PAS été lancé : il faut l'exécuter contre lapid.gt.tc.

## Corrigé dans la base (migrations `lapid_v1_discriminator_security` et `lapid_v1_security_fix_caller`)

| Problème | Gravité | Correction |
|---|---|---|
| 29 fonctions SECURITY DEFINER appelables sans être connecté (rôle anon) | Haute | EXECUTE retiré à `public` et `anon` sur toutes les fonctions ; droits par défaut révoqués |
| Fonctions de trigger appelables via l'API | Moyenne | EXECUTE retiré à tous les rôles client |
| Politiques RLS ouvertes au rôle `public` (12) | Moyenne | Restreintes à `authenticated` |
| Tables accessibles au rôle anon | Moyenne | Tous les droits retirés à `anon` |
| Aucun anti-spam sur les messages | Moyenne | Max 8 messages / 5 s et 60 / min par compte ; 15 réactions / 10 s ; 30 demandes d'ami / h |
| Le client pouvait choisir `user_id` / `created_at` d'un message, ou les changer en modifiant | Moyenne | Auteur forcé = utilisateur connecté, date forcée par le serveur, champs figés à la modification |
| Taille des messages illimitée | Basse | 32 000 caractères max, liens 2 048 max |
| Profils : liens `javascript:` possibles, champs sans limite | Moyenne | Avatar https/data:image uniquement, bannières `javascript:` refusées, limites bio/pseudo/pronoms |
| search_path modifiable (3 fonctions) | Basse | Figé à `public, pg_temp` |

Tests faits dans une transaction annulée : suffixe non modifiable par le client, pseudo avec `#` refusé, avatar `javascript:` refusé, 9e message en 5 s refusé, accès anonyme aux tables et fonctions refusé.

## Suffixe #0000
- Colonne `profiles.discriminator`, tirée au hasard par la base à l'inscription, unique avec le nom.
- Non modifiable depuis l'app. Si le nom change et que `nom#tag` est pris, un nouveau tag est tiré.
- Ajout d'ami : `nom#1234` ou `nom` seul.

## À faire par le propriétaire (non faisable depuis le code)
1. Supabase → Authentication → activer **Leaked password protection**.
2. Hébergeur : ajouter les en-têtes `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, puis une CSP en `Report-Only`.
3. Clé ImgBB publique dans le dépôt : la régénérer si abus.
4. Lancer `python3 scripts/check.py https://lapid.gt.tc/app` et `gitleaks detect`.

## Restant connu
- 55 alertes « fonction SECURITY DEFINER appelable par un utilisateur connecté » : normal, ce sont les RPC de l'app ; chacune vérifie auth.uid(), les droits admin ou les permissions.
- Permissions vocales, TTS, @everyone, fichiers : vérifiées seulement côté app (contenu chiffré / pair-à-pair).
- Réactions et rôles non chiffrés.
