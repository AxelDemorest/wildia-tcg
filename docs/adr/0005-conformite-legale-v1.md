# Conformité légale v1 : pack juridique versionné dans le dépôt, rédigé en interne

Le pack juridique vit dans le dépôt, en Markdown, sous `/legal/*` pour les deux langues. Le texte français fait foi ; la version anglaise en est le miroir. Chaque document statique affiche sa date d’effet ; une mise à jour est une nouvelle version avec une nouvelle date d’effet, sans CMS. Seule la version courante est montrée : l’historique reste dans celui du dépôt. Le pack compte sept documents : mentions légales, politique de confidentialité (jeu), CGU, politique cookies, crédits et attributions (nommé ainsi parce que « crédits » est un terme à éviter pour les pièces dans le glossaire), politique de confidentialité concours, et la page de transparence des tirages.

**Transparence des tirages** : page hybride. Le texte fixe, daté, décrit la fenêtre boutique, les emplacements, l’épuisement et les pièces ; la rotation toutes les 1200 s vient de l’ADR 0001. Une section dynamique, non versionnée, est lue à la même source que les définitions de booster actives : chances par rareté, prix en pièces, nombre de cartes par ouverture et part de chaque type de booster dans les emplacements boutique (décidé le 2026-11-28). Le texte fixe n’énonce aucun chiffre que le super administrateur peut changer dans les paramètres du jeu (nombre d’emplacements, prix, cartes par ouverture, chances, poids boutique, multiplicateurs) : la page ne peut donc pas diverger du jeu. Aucun secret serveur n’est exposé.

**Inscription** : une seule case obligatoire (acceptation des CGU et de la politique de confidentialité), vérifiée côté serveur ; sans elle, le compte joueur est refusé. L’âge minimal (16 ans) est affiché à côté de la case à titre d’information : il n’est ni demandé ni vérifié et ne bloque rien (décidé le 2026-11-29).

**Suppression du compte** : en libre-service depuis les paramètres du profil, immédiate et irréversible, avec une confirmation forte. Les pièces, le classeur et l’historique d’ouvertures sont perdus sans compensation.

**Cookies** : pas de bandeau de consentement tant que seuls des cookies strictement nécessaires sont utilisés, soit la session de connexion et la langue choisie. Toute mesure d’audience ou tout traceur marketing rouvre cette décision.

**Confidentialité** : elle ne décrit que les traitements réellement en production (aucun signalement de carte tant que l’epic CYR-68 n’est pas livré). Supabase et Vercel y figurent comme sous-traitants.

**Rédaction** : la v1 est écrite en interne, sans relecture par un cabinet d’avocats. Une révision juridique est obligatoire avant la boutique premium (paiement réel) ; les CGV, le droit de rétractation et la facturation sont hors périmètre de la v1.

**Jalons** (révisés le 2026-11-28), énoncés comme des conditions et non comme l’état actuel de la production :

- concours seul (page « bientôt disponible ») : politique de confidentialité concours, mention sur le formulaire du concours et mentions légales, requises sur tout site publié, indépendamment du jeu ;
- jeu avec ouverture des comptes joueur : pack complet obligatoire avant la mise en production.

**Décisions du 2026-11-28** :

1. La connexion Google et Discord est en service (epic CYR-72) : la politique de confidentialité et les CGU couvrent l’e-mail avec mot de passe ainsi que Google et Discord.
2. Tout compte créé par Google ou Discord passe par l’écran d’acceptation (même case) après sa première connexion, avant de pouvoir jouer ; la case de la page d’inscription ne gouverne que le formulaire e-mail.
3. La version acceptée est conservée avec le compte joueur, lisible par son titulaire et par le serveur seulement. Ce n’est pas un champ du profil public : les colonnes d’un profil public sont lisibles par tous, raison pour laquelle l’ADR 0004 a rejeté une colonne de rôle à cet endroit. La table est laissée au ticket d’implémentation (CYR-103).
4. Seules les CGU et la politique de confidentialité du jeu portent la version qui ramène l’écran, comme une version unique pour le couple : toute nouvelle date d’effet de l’un ou de l’autre affiche l’écran une fois à la connexion. Pas d’envoi d’e-mails en masse. Les comptes créés avant la fonctionnalité le voient une fois.
5. Sur l’écran d’acceptation, un joueur qui refuse peut se déconnecter ou supprimer son compte immédiatement (même suppression que celle des paramètres).

**Décisions du 2026-11-29** :

1. L’âge minimal de 16 ans est une information : il figure à côté de la case (hors de son libellé) et dans les CGU, qui précisent qu’il n’est pas vérifié. La case porte seulement l’acceptation des CGU et de la politique de confidentialité ; aucune condition d’âge ne bloque l’inscription ni l’écran d’acceptation.
2. Une acceptation ne survit pas à la reprise d’un compte non confirmé : quand une identité Google ou Discord est ajoutée à un compte dont l’adresse n’est pas confirmée, la version acceptée de ce compte est supprimée, et son titulaire réel voit l’écran d’acceptation.

**Considered options** : CMS pour les documents (rejeté — une mise à jour est une nouvelle version dans le dépôt, relue comme le code) ; relecture par un cabinet d’avocats pour la v1 (rejeté — rédaction en interne, relecture obligatoire avant la boutique premium) ; bandeau de cookies (rejeté — inutile tant que seuls des cookies strictement nécessaires sont utilisés) ; envoi d’e-mails en masse à chaque nouvelle version (rejeté — l’écran d’acceptation à la connexion suffit).

**Consequences** : pages `/legal/*` dans les deux langues, avec date d’effet sur chaque document statique ; une page de transparence qui lit les définitions de booster actives, donc toujours égale aux paramètres du jeu ; une case d’inscription contrôlée côté serveur et un écran d’acceptation pour les comptes Google et Discord ; une table de versions acceptées, lisible par son titulaire seul, écrite par le serveur seul (CYR-103) ; une suppression de compte en libre-service ; une nouvelle décision avant d’ajouter une mesure d’audience ou un traceur marketing. Tension avec l’ADR 0004 : la suppression d’un compte supprime son rôle d’équipe, et l’ADR 0004 demande de garder au moins un super administrateur ; la suppression en libre-service pourrait retirer le dernier. Le garde-fou (CYR-105) : `delete_player_account` refuse la suppression du dernier super administrateur (`last_super_admin`) sous un verrou de `team_members`, de sorte que deux suppressions simultanées ne retirent jamais les deux derniers.

**Reste ouvert** : aucun règlement de concours n’est prévu.
