# Boutique boosters à fenêtre globale et offre par joueur

La boutique boosters remplace la liste statique de packs : une horloge globale de 1200 s délimite des fenêtres identiques pour tous. À chaque fenêtre, chaque joueur reçoit une offre persistée de N emplacements ; chaque emplacement est un tirage pondéré indépendant sur les définitions de booster actives. Un emplacement ne peut être ouvert qu’une fois par fenêtre (épuisement par index, pas par type). L’ouverture est refusée si l’index n’appartient pas à l’offre courante, est déjà épuisé, ou si le solde est insuffisant — le client ne choisit jamais un `booster_id` hors vitrine.

**Considered options** : vitrine identique pour tous (rejeté — variété par joueur) ; achats illimités sur les mêmes packs (rejeté — épuisement par emplacement) ; packs stockés avant ouverture (hors scope).

**Consequences** : schéma pour config boutique + offres par `(user_id, window_index)` ; `open_booster` prend un index d’emplacement ; UI avec compte à rebours et état épuisé sans rechargement complet. Les poids de rareté *dans* chaque définition de booster restent un réglage produit séparé (Q26).

**Raretés dans les packs** : recalibrées par `20261215120000_booster_rarity_weights.sql` (`lib/boosters/product-rarity-weights.ts`) — chances croissantes avec le palier, mythique quasi nulle sur les premiers boosters ; **relic** : épique+ uniquement. Les poids boutique (`shop_weight`, 550 / 250 / 100 / 20 / 5 / 1) ne règlent que le type de booster par emplacement.