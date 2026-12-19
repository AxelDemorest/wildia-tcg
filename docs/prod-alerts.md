# Alertes d'erreurs de prod

Toutes les 15 minutes, `.github/workflows/prod-error-alerts.yml` lit les logs de prod de Supabase (projet FaunaTCG) écrits depuis le dernier passage. S'il y trouve des erreurs anormales, il poste un message sur le salon Discord des PR : la fenêtre lue (en heure de Paris), le type d'erreur, son nombre sur la fenêtre et un lien vers l'explorateur de logs. Supabase n'envoie lui-même aucune alerte sur les logs (CYR-138).

## Mise en place

1. **Token Supabase** (un membre du projet) : _Account → Access Tokens_, un token limité au projet de prod avec la seule permission `analytics_logs_read`. Il ne peut que lire les logs.
2. **Secret GitHub** (propriétaire du repo seulement) : _Settings → Secrets and variables → Actions → New repository secret_, nom `SUPABASE_LOGS_TOKEN`.
3. Rien d'autre : `DISCORD_WEBHOOK_URL` et `DISCORD_OWNERS_ROLE_ID` sont ceux de `discord-pr.yml`.

GitHub ne lit une planification que sur `main` : les alertes démarrent à la mise en prod qui y amène le workflow. _Actions → Prod error alerts → Run workflow_ lance un passage tout de suite.

Si les logs ne peuvent plus être lus (token expiré ou révoqué), le run échoue et Discord reçoit « Alertes de prod en panne », au plus une fois par heure.

## Ce qui déclenche une alerte

Les règles sont dans `lib/ops/prod-error-alerts.ts` et testées dans `lib/ops/prod-error-alerts.test.ts`.

- **Postgres** : toute erreur (`ERROR`, `FATAL`, `PANIC`), sauf celles que le jeu produit exprès :
  - refus métier de nos fonctions (`P0001`) : `insufficient_balance`, `window_closed`, `slot_exhausted`, `booster_unavailable`, refus du salon (`empty`, `too_long`, `invalid_chars`, `rate_limited`), `unknown_code`, et la garde des identités (`identity refused: …`) ;
  - contraintes qu'une saisie de joueur peut heurter (`23505`, `23514`) : participation au concours en double, pseudo pris, vide, réservé ou trop long, signalement déjà ouvert ;
  - `25P02` (suite d'une autre erreur, signalée elle-même) et `57014` « due to user request » (un délai d'exécution dépassé alerte).
- **API** : toute réponse 5xx ; sur `/rest/v1`, les 401, 403 et 404 (clé refusée, policy qui échoue, fonction ou table absente après un déploiement) ; sur `/storage/v1`, les 403. Les autres 4xx sont une erreur du joueur (mot de passe, limite d'e-mails, fichier trop gros), ou leur cause est une erreur Postgres déjà triée (400 et 409 de `/rest/v1`).

Une erreur attendue qui alerte quand même : l'ajouter à `EXPECTED_REFUSALS` ou `EXPECTED_CONSTRAINTS` avec un test, par une PR.

## Rejouer une fenêtre

Sans webhook, le script affiche le message au lieu de le poster ; `WINDOW_START` et `WINDOW_END` lui font lire une fenêtre passée sans rien enregistrer. Avec un token qui lit les logs (`~/.supabase/access-token` après `supabase login`) :

```bash
SUPABASE_LOGS_TOKEN=… SUPABASE_PROJECT_REF=wtubpivbsqtqqojveozq \
WINDOW_START=2026-12-19T15:00:00Z WINDOW_END=2026-12-19T15:15:00Z \
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/ops/prod-error-alerts.mts
```

Sur la panne du 19/12/2026, cette fenêtre donne 57 erreurs `42501 permission denied for table team_members` et 57 réponses 403 sur `/rest/v1/profiles` et `/rest/v1/user_cards`.

L'API des logs refuse les rafales (`ThrottlerException: Too Many Requests` après une dizaine de requêtes rapprochées) et une fenêtre de plus de 24 h.
