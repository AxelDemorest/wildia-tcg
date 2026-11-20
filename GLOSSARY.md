# TCG — vocabulaire métier

Jeu de collection de cartes d’animaux : ouverture de packs en monnaie virtuelle, farming et profil joueur.

## Identité et accès

**Compte joueur** :
Identité persistée qui peut ouvrir une session : profil, collection et économie lui sont rattachés. Distinct du visiteur qui parcourt le site sans être connecté.
_Avoid_: Account, user, utilisateur Auth

**Inscription** :
Création d’un compte joueur (e-mail et mot de passe, Google ou Discord selon le choix du visiteur).
_Avoid_: Sign-up, register, onboarding (quand on parle uniquement de l’auth)

**Connexion** :
Établissement d’une session sur un compte joueur déjà existé, par la même famille de méthodes que l’inscription.
_Avoid_: Login (comme nom métier), sign-in

**Joueur connecté** :
Visiteur qui a une session active sur un compte joueur.
_Avoid_: Utilisateur authentifié, logged-in user

## Cartes et collection

**Catalogue (cartes)** :
L’encyclopédie des espèces jouables : toutes les cartes du jeu, consultables et filtrables, indépendamment de ce qu’un joueur possède.
_Avoid_: Catalogue (sans précision), bibliothèque

**Carte** :
Une espèce représentée dans le jeu, avec rareté, illustration et stats.
_Avoid_: Token, asset

**Dos de carte** :
Face générique affichée tant qu’une carte n’est pas retournée pendant une révélation, sans indice de rareté ni d’espèce.
_Avoid_: Card back (libellé UI)

**Face de carte** :
Côté visible d’une carte retournée : nom de l’espèce, illustration en aperçu, rareté, statut UICN et, dans le classeur, quantité possédée. Même silhouette et même esprit que le dos de carte ; sa couleur et sa brillance trahissent la rareté. C’est la seule représentation d’une carte sur le site, quelle que soit sa taille.
_Avoid_: Recto, card front, vignette (quand on parle de la carte elle-même)

**Classeur** :
Inventaire des cartes qu’un joueur possède : une ligne par espèce avec sa quantité ; l’onglet classeur du **profil joueur**, la **vitrine (profil)** et le **monde classeur** s’appuient sur le même inventaire (une représentation par espèce en 3D).
_Avoid_: Collection (comme nom d’écran), binder

## Profil joueur

**Profil joueur** :
Hub d’identité et de collection d’un **compte joueur** : identité (avatar, pseudo, bio, bannière, date d’inscription), statistiques du classeur, **vitrine (profil)**, classeur complet et accès aux paramètres ; routes sous `players/{id}` (`collection`, `stats`, `showcase`, `settings`). La racine `players/{id}` n’agrège pas les autres onglets : elle affiche uniquement l’identité (bio et métadonnées), sans récapitulatif de collection ni vitrine. Peut être rendu visible aux autres ou gardé privé par le titulaire.
_Avoid_: Page user, profil compte

**Visibilité du classeur (autres joueurs)** :
Un visiteur ne peut parcourir le **classeur** ni la **vitrine (profil)** d’un autre joueur, ni entrer dans son **monde classeur**, que si le profil de ce titulaire est **public** ; le titulaire accède toujours à l’ensemble de son profil, même profil privé.
_Avoid_: Partage collection, toggle classeur

**Vitrine (profil)** :
Jusqu’à **six** espèces que le titulaire met en avant sur son profil, dans l’ordre qu’il choisit ; chaque emplacement ne peut référencer qu’une carte qu’il possède encore. Affichée sur l’onglet vitrine du profil ; les emplacements remplis sont aussi garantis dans le **monde classeur** (s’ils ne sont pas déjà parmi les espèces sélectionnées par rareté), avec mise en avant visuelle.
_Avoid_: Featured card, carte du profil, showcase

**Monde classeur** :
Expérience 3D partagée (même décor pour tous) où flottent les espèces du classeur, disposées en anneaux selon la rareté ; au plus **80** espèces y sont montrées, les plus rares en priorité, avec les emplacements remplis de la **vitrine (profil)** réservés si le titulaire les possède encore. Indication du total et renvoi vers `players/{id}/collection`. Classeur vide : décor sans cartes et message invitant le titulaire à ouvrir des boosters. Accessible depuis le profil (bouton dédié), y compris pour un visiteur non connecté si le profil est public.
_Avoid_: Binder world, galerie 3D, scène WebGL

## Signalement et qualité des cartes

**Signalement (carte)** :
Retour d’un joueur connecté vers l’équipe sur une carte du catalogue ; au plus un signalement **ouvert** par joueur et par carte. Le joueur ne suit pas le traitement après envoi.
_Avoid_: Report, flag, ticket

**Motif de signalement** :
Catégorie indiquée par le joueur (image mal cadrée, mauvais animal, description fausse, autre) ; plusieurs motifs peuvent être cochés pour un même envoi. Si « autre » est choisi, un texte libre est requis.
_Avoid_: Flag (pipeline d’import), raison, category

**État du signalement** :
Où en est le traitement côté équipe : **ouvert**, **traité** (examiné ou corrigé) ou **rejeté** (sans fondement ou abus). Seule l’équipe fait évoluer l’état.
_Avoid_: Status, workflow

**Note interne (signalement)** :
Commentaire optionnel de l’équipe à la clôture ; invisible pour les joueurs.
_Avoid_: Résolution, feedback joueur

## Économie virtuelle

**Pièces** :
Monnaie gagnée en jeu (farming, bonus) et dépensée pour ouvrir des boosters.
_Avoid_: Crédits, gems, gold

## Boosters

**Définition de booster** :
Modèle de pack : prix en pièces, nombre de cartes tirées par ouverture, et répartition de probabilité entre les raretés du jeu (paramétrage produit, non figé dans le glossaire).
_Avoid_: SKU, template (en conversation métier)

**Ouverture** :
Action payante qui tire les cartes d’un pack et les ajoute à la collection du joueur, sans stocker de pack non ouvert.
_Avoid_: Achat de pack (quand on parle du paiement différé)

**Révélation** :
Étape après l’ouverture où le joueur retourne puis écarte les cartes tirées une par une, d’abord en dos de carte ; les cartes sont déjà en collection même s’il quitte avant la fin, puis un récapitulatif d’ouverture clôt l’expérience.
_Avoid_: Reveal, unboxing

**Ordre de révélation** :
Empilement des cartes à révéler, de la rareté la plus basse à la plus haute parmi celles du tirage ; à rareté égale, l’ordre du tirage est conservé.
_Avoid_: Ordre de tirage (côté serveur), tri du pack

**Récapitulatif d’ouverture** :
Écran de fin listant les cartes obtenues lors de cette ouverture, regroupées par espèce avec quantités ; le joueur le quitte explicitement pour revenir à l’écran d’où il est parti.
_Avoid_: Loot screen, résumé de drop

## Boutique boosters

**Boutique boosters** :
Espace où le joueur voit les packs proposés contre des pièces et peut les ouvrir.
_Avoid_: Catalogue, shop (trop vague)

**Fenêtre boutique** :
Intervalle de temps global (ex. trois minutes) auquel la vitrine de chaque joueur peut être renouvelée.
_Avoid_: Rotation (seul), saison

**Offre boutique** :
Les packs visibles pour un joueur pendant une fenêtre donnée : une liste d’emplacements, chacun affichant un type de booster. Générée côté serveur pour ce joueur et cette fenêtre, puis inchangée jusqu’au prochain reset (sauf emplacements épuisés).
_Avoid_: Drop, loot table (côté joueur)

**Emplacement boutique** :
Une case dans l’offre ; à chaque renouvellement, chaque emplacement reçoit un type de booster tiré selon les probabilités de la boutique. Le joueur peut l’ouvrir **au plus une fois** pendant la fenêtre : après ouverture, l’emplacement est épuisé.
_Avoid_: Slot (dans l’UI seulement si besoin)

**Boutique premium** (futur) :
Achats en monnaie réelle, séparés de la boutique boosters et du catalogue cartes.
_Avoid_: IAP shop, store

## Salon joueur

**Salon (site)** :
Fil de discussion global affiché sur le site, séparé par langue d’interface (`fr`, `en`) : chaque salon ne montre que les entrées de sa langue.
_Avoid_: Chat global, channel Discord

**Fil du salon** :
Chronologie unique des entrées du salon, du plus ancien au plus récent affiché, mêlant messages texte et annonces de tirage mythique selon l’horodatage.
_Avoid_: Timeline, feed

**Message du salon** :
Texte envoyé par un joueur connecté dans un salon donné ; identité affichée via pseudo et avatar figés à l’envoi.
_Avoid_: Chat message, post

**Annonce de tirage mythique (salon)** :
Entrée automatique du fil lorsqu’une ouverture de booster ajoute une carte de rareté mythique à la collection du joueur ; mise en avant visuelle dédiée dans le fil.
_Avoid_: System message, notification pull

**Rétention du salon** :
Les entrées du fil sont conservées vingt-quatre heures après leur création puis retirées ; rien n’est archivé au-delà.
_Avoid_: TTL technique, purge cron