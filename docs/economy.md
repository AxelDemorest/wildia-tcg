# Économie in-game (Sprint 4)

## Solde

Le solde affiché est **toujours** `SUM(currency_ledger.amount)` pour l’utilisateur. Il n’existe pas de colonne `balance` modifiable.

À la création du compte, `handle_new_user` crédite **300 pièces** une fois (ligne `signup_bonus` au journal), soit l’équivalent de **deux boosters standard** au prix semé (150 pièces chacun). Ce crédit s’ajoute à toute activation d’un **code avantage** à l’inscription.

## Farm lazy

À chaque affichage du solde (header, etc.), le serveur appelle la RPC `sync_user_economy` :

1. Verrouille la ligne `profiles` (`FOR UPDATE`).
2. Calcule `Δt` = secondes depuis `last_economy_sync_at`.
3. Agrège le débit « par seconde » :  
   `Σ cards.farm_rate_base` pour chaque espèce possédée (`quantity > 0`). Les copies en double ne farment pas.
4. Plafonne le temps farmé : `farm_seconds = min(Δt, 3 h)`. Passé 3 h d’absence, les cartes ne farment plus ; le surplus est perdu.
5. Crédit farm :  
   **`accrued = floor(rate × farm_seconds × farm_global_multiplier × palier_factor)`**  
   (`farm_global_multiplier` dans `economy_config`, défaut `1`, réglable par le super administrateur entre 0 et 5, deux décimales au plus, sur la page Paramètres de l’espace administration : voir `docs/admin.md`). Le **facteur de palier** est celui du plus haut **palier de farm** détenu, lu sur le **débit de collection** (pièces/heure au facteur 1, hors multiplicateur global). Sous le premier seuil, le facteur vaut 1. Voir l’ADR 0008.
6. Si `accrued > 0`, insert ledger `farm_accrual` + metadata (`delta_seconds`, `farm_seconds`, `farm_rate_per_sec`, `multiplier`, `palier_factor`).
7. Met `last_economy_sync_at = now()`.

Pas de cron par joueur : le farm offline est rattrapé au prochain sync, dans la limite de 3 h. Le seul cron est la purge horaire du salon (`pg_cron`, CYR-110), qui ne touche ni pièces ni farm.

Le multiplicateur et le facteur de palier sont lus à chaque sync et s’appliquent au temps farmé depuis la dernière synchronisation du joueur, plafonné à 3 h : un changement vaut donc aussi pour le temps d’avant le changement, dans cette limite. Changer le multiplicateur global ne déplace aucun palier.

## Paliers de farm

Le débit de collection débloque les paliers dont le seuil est atteint, y compris en en sautant. Table semée (seuils en pièces/heure, facteurs, noms FR / EN) : 250 / 0,95 Naturaliste / Naturalist ; 550 / 0,90 Zoologiste / Zoologist ; 1 000 / 0,83 Écologue / Ecologist ; 1 600 / 0,75 Vigie / Lookout ; 2 400 / 0,66 Guide / Guide ; 3 300 / 0,56 Biologiste / Biologist. Le super administrateur retune seuil, facteur et noms sur la page Paramètres, sans ajouter ni retirer de palier. Un joueur peut choisir au plus un palier détenu comme **tag de palier** ; perdre ce palier efface le tag, sans repli.

## Progression rareté

`farm_rate_base` est en pièces par seconde et par espèce possédée, le même pour toutes les cartes d’une rareté (`lib/cards/farm-rate.ts`). Colonne `numeric(14, 6)`. Une espèce farme une seule fois, quelle que soit la quantité.

| Rareté    | Pièces / heure / espèce | `farm_rate_base` |
| --------- | ----------------------: | ---------------: |
| common    |                    4,17 |         0.001158 |
| uncommon  |                    6,25 |         0.001736 |
| rare      |                    9,38 |         0.002606 |
| epic      |                   14,58 |         0.004050 |
| legendary |                   22,92 |         0.006367 |
| mythic    |                   35,42 |         0.009839 |

## Mouvements ledger

| Type               | Sens                                                                                                                                                                                          |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `farm_accrual`     | + farm                                                                                                                                                                                        |
| `booster_purchase` | − achat booster (Sprint 5)                                                                                                                                                                    |
| `stripe_purchase`  | + achat réel (Sprint 8)                                                                                                                                                                       |
| `admin_adjust`     | + ajout de pièces par le super administrateur (`admin_grant_coins`, voir `docs/admin.md`) ; `reference_id` = la ligne d’`admin_coin_grants`, `metadata` vide                                  |
| `referral_reward`  | + récompense de **Parrainage** (CYR-125, voir plus bas) : 150 au filleul, 100 au parrain ; `reference_id` = la ligne de `referrals` (jamais l’identifiant de l’autre compte), `metadata` vide |
| `advantage_code`   | + **activation d’un code avantage** qui donne des pièces ; `reference_id` = la ligne d’`advantage_code_redemptions`, `metadata` vide                                                          |
| `signup_bonus`     | + **300 pièces** à l’inscription, une fois par compte ; `metadata` vide                                                                                                                       |

Le ledger est **append-only** (triggers bloquent UPDATE/DELETE). Seule exception : la suppression d’un compte efface ses lignes, en cascade.

## Récompenses du Parrainage (ADR 0006)

- La première **Ouverture** réussie d’un filleul règle son Parrainage, dans la transaction de l’ouverture (`private.open_booster_for`, donc par `open_booster_shop_slot` comme par `open_booster_pack`) et après son débit : `referrals.rewarded_at` est posé s’il est encore vide, puis une ligne `referral_reward` de +150 pour le filleul et une de +100 pour le parrain. Le solde que renvoie l’ouverture compte les 150.
- Une seule fois par Parrainage : les ouvertures suivantes ne versent rien. Un parrain reçoit 100 pour chacun de ses filleuls, sans plafond en v1.
- Une ouverture refusée (`insufficient_balance` ou un autre refus) ne verse rien ; une ligne de récompense qui ne peut pas s’écrire fait échouer l’ouverture.
- Parrain supprimé avant le versement (`referrer_id` vide) : seul le filleul est payé.
- Montants fixes, constantes de la fonction (`c_referee_reward`, `c_referrer_reward`) : ils ne se règlent pas dans les Paramètres du jeu. Le filleul paie sa première ouverture sans le bonus.

## Boutique boosters

- `booster_shop_slot_count` (`economy_config`) : nombre d’emplacements de l’offre boutique, arrondi et borné entre 0 et 20 par le SQL, 8 par défaut. Le super administrateur le règle entre 1 et 12 (entier) sur la page Paramètres ; il vaut pour les offres créées ensuite, une offre déjà créée garde ses emplacements jusqu’à la fin de sa fenêtre boutique.
- Poids de tirage des types (`booster_definitions.shop_weight`) : `standard` 70, `premium` 30 à l’installation. Les poids sont relatifs : un `premium` apparaît dans environ 3 emplacements sur 10. Seuls les boosters actifs de poids positif sont tirés.
- Le super administrateur règle chaque définition de booster sur la page Paramètres (voir `docs/admin.md`) : actif ou non, prix (entier de 1 à 100 000 pièces), cartes par booster (1 à 10), poids boutique (0 à 1 000) et chances par rareté (0 à 1 000 chacune, au moins une positive). Il reste toujours au moins un booster actif de poids positif : l’offre n’est jamais vide à cause d’un réglage. Le poids et l’activation valent pour les offres créées ensuite ; le prix, le nombre de cartes et les chances, pour la prochaine ouverture.
- Ouvrir un emplacement débite le prix **courant** du booster (pas celui du moment où l’offre a été tirée) et l’emplacement reste **épuisé** jusqu’à la fin de la fenêtre.
- Quota quotidien : **10 ouvertures** par compte et par jour civil **Europe/Paris**. La 11ᵉ est refusée (`daily_open_limit`), sans débiter ni épuiser l’emplacement. Le compteur lit `draw_logs` du jour. L’offre boutique renvoie `openings_remaining`.
- Fenêtre boutique : **1200 s** (20 min), horloge globale.
- Refus, sans rien débiter : `window_closed`, `slot_not_found`, `slot_exhausted`, `booster_unavailable` (définition désactivée, y compris après le tirage de l’offre : l’emplacement reste affiché jusqu’à la fin de sa fenêtre), `insufficient_balance`, `daily_open_limit`.
- `open_booster_pack` n’est plus appelable par un joueur : la vitrine est la seule entrée, et la fonction reste pour le serveur (service role).
- Annonces de tirages mythiques (CYR-109) : `open_booster_shop_slot` et `open_booster_pack` reçoivent `p_salon_locale` (`fr` ou `en`, `null` par défaut). Avec une langue, l’ouverture écrit dans la même transaction une annonce `mythic_pull` dans le salon de cette langue **par espèce mythique distincte** du tirage ; `pull_count` dit combien de fois elle est sortie (le bloc affiche « ×N » ; le farm affiché est celui d’une seule copie, les doublons ne farmant pas). Sans langue, aucune annonce ; une langue inconnue est refusée (`invalid_locale`) avant tout débit. Legendary et epic ne sont pas annoncées.
- Les poids de rareté _dans_ chaque définition (`rarity_weights`, migration `20261215120000_booster_rarity_weights.sql`, source `lib/boosters/product-rarity-weights.ts`) sont relatifs (décimales autorisées en admin) ; le **relic** ne tire que **épique et au-dessus** (commune / peu commune / rare à 0). Une clé absente vaut 0.

### Parcours manuel : fenêtre, ouverture, reset, offre persistante

Chaque étape est couverte par des tests automatisés.

| Étape             | Ce qu’on vérifie                                                          | Tests                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ----------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fenêtre           | Le compte à rebours suit l’horloge de la base et repart du serveur        | `e2e/booster-shop.spec.ts` : « the timer counts down to the end of the window, as the database sees it », « coming back with the browser's Back button reloads the offer: the timer is fresh » ; `tests/integration/booster-shop.integration.test.ts` : « is measured on the database clock, in 1200 s windows ending on a boundary »                                                                                                                                                                     |
| Ouverture         | Ouvrir un emplacement, révéler les cartes, les retrouver dans le classeur | `e2e/open-booster.spec.ts` : « a player opens one emplacement of their shop offer, reveals the cards and finds them in their binder »                                                                                                                                                                                                                                                                                                                                                                     |
| Reset             | À la nouvelle fenêtre, nouvelle offre sans emplacement épuisé             | `e2e/booster-shop.spec.ts` : « a new window brings a new offer, with no emplacement exhausted », « at the end of the window the page reloads the offer and the timer restarts from the server » ; `tests/integration/booster-shop.integration.test.ts` : « gives a new offre in the next fenêtre boutique and purges the player's past ones » ; `tests/integration/booster-shop-open.integration.test.ts` : « flags only the opened emplacement as exhausted, and a new window offre has none exhausted » |
| Offre persistante | Dans la même fenêtre, l’offre et les emplacements épuisés sont conservés  | `e2e/open-booster.spec.ts` : « find the emplacement still exhausted when coming back in the same window » ; `tests/integration/booster-shop.integration.test.ts` : « stores one row per emplacement for the fenêtre boutique, and a second read returns the same offre »                                                                                                                                                                                                                                  |

## Sécurité

- `sync_user_economy` : uniquement pour `auth.uid() = p_user_id` (ou service role).
- `profiles.last_economy_sync_at` n’est pas modifiable par le joueur (droits par colonne) : la reculer créditerait le temps écoulé depuis cette date.
- Écritures ledger hors farm : Server Actions + service role (Sprint 5+). Les récompenses de Parrainage ne sont écrites que par `private.open_booster_for`, qu’aucun rôle de l’API n’exécute. Un ajout de pièces passe par `admin_grant_coins`, exécutable par le service role seul, après que `grantCoins` a relu la session et vérifié le rôle `super_admin` ; l’auteur et le motif restent dans `admin_coin_grants`, que le joueur ne lit pas (voir `docs/security.md`).
