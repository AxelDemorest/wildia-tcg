# TCG — vocabulaire métier

Jeu de collection de cartes d’animaux : ouverture de packs en monnaie virtuelle, farming et profil joueur.

## Identité et accès

**Compte joueur** :
Identité persistée qui peut ouvrir une session : profil, collection et économie lui sont rattachés. Distinct du visiteur qui parcourt le site sans être connecté.
_Avoid_: Account, user, utilisateur Auth

**Inscription** :
Création d’un compte joueur (e-mail et mot de passe, Google ou Discord selon le choix du visiteur).
_Avoid_: Sign-up, register, onboarding (quand on parle uniquement de l’auth)

**Tutoriel** :
Parcours guidé, en petites fenêtres, qui présente les zones du jeu. Il se lance depuis l’en-tête et démarre tout seul juste après l’**Inscription**. Le joueur passe d’une zone à l’autre avec Suivant, ou le quitte avec Passer.
_Avoid_: Onboarding, tour, walkthrough

**Connexion** :
Établissement d’une session sur un compte joueur déjà existé, par la même famille de méthodes que l’inscription.
_Avoid_: Login (comme nom métier), sign-in

**Joueur connecté** :
Visiteur qui a une session active sur un compte joueur.
_Avoid_: Utilisateur authentifié, logged-in user

**Écran d’acceptation** :
Étape unique après la première connexion d’un compte joueur créé par Google ou Discord, ou quand les CGU ou la politique de confidentialité du jeu changent de version : le joueur y accepte les deux textes avant de jouer. S’il refuse, il peut se déconnecter ou supprimer son compte tout de suite.
_Avoid_: Consentement, opt-in, onboarding

**Version acceptée** :
Version des CGU et de la politique de confidentialité du jeu que le titulaire d’un compte joueur a acceptée, conservée avec son compte ; elle n’est visible que de lui et du serveur. Quand une nouvelle version entre en vigueur, l’écran d’acceptation revient une fois.
_Avoid_: Consentement, opt-in, onboarding

## Administration (équipe Wildia)

**Équipe Wildia** :
Personnes chargées d’exploiter et de modérer le jeu côté éditeur ; elles peuvent être dotées d’un accès dédié, distinct du parcours joueur ordinaire.
_Avoid_: Staff (libellé UI), admins (générique)

**Espace administration** :
Interface réservée aux membres équipe : tableau de bord et outils d’exploitation, visuellement et structurellement séparés du site joueur.
_Avoid_: Back-office (sans précision), panel, dashboard (comme nom métier)

**Membre équipe** :
Compte joueur auquel un **rôle d’équipe** a été attribué ; il utilise la même connexion que n’importe quel joueur, mais peut ouvrir l’espace administration.
_Avoid_: Utilisateur admin, compte staff, employé Auth

**Rôle d’équipe** :
Niveau de droit d’un membre dans l’espace administration : **super administrateur** (gestion des rôles et accès complets), **modérateur** (consultation étendue, sans gestion des rôles), **lecteur** (consultation seule). L’accès n’est jamais automatique selon le domaine d’e-mail ; il est toujours accordé explicitement.
_Avoid_: Role, permission (sans qualification), RBAC (jargon)

**Registre des comptes inscrits** :
Vue équipe qui recense tous les comptes joueur créés par **inscription**, en consultation seule dans le premier lot (identité affichée, dates, visibilité publique du profil).
_Avoid_: Liste utilisateurs, user list, annuaire joueurs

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

**Point de focus** :
Endroit de l’illustration, en pourcentage de la photo, que le recadrage de la face de carte garde visible. 50 / 50 centre l’image. Seul le super administrateur le place, depuis l’espace administration.
_Avoid_: crop, object-position, ancre

**Classeur** :
Inventaire des cartes qu’un joueur possède : une ligne par espèce avec sa quantité ; l’écran de tri du classeur et la vitrine en monde classeur s’appuient sur le même inventaire (une représentation par espèce en 3D).
_Avoid_: Collection (comme nom d’écran), binder

## Profil joueur

**Profil joueur** :
Identité affichée d’un compte (nom, bio, vitrine) ; peut être rendu visible aux autres ou gardé privé par le titulaire. La bannière de profil est en pause : elle n’est plus proposée ni affichée.
_Avoid_: Page user, profil compte

**Pseudo** :
Nom public qu’un joueur choisit lui-même (1 à 40 caractères), unique sans tenir compte de la casse, jamais tiré de son e-mail ; « Joueur » et « Player » sont réservés. Un joueur qui en a un peut le changer mais pas le vider. Un joueur sans pseudo est affiché « Joueur » (« Player » en anglais) et un bandeau, sur tout le site, l’invite à en choisir un.
_Avoid_: Nom d’utilisateur, display name

**Visibilité du classeur (autres joueurs)** :
Un visiteur ne peut parcourir le classeur d’un autre joueur (y compris en vitrine 3D) que si le profil de ce titulaire est **public** ; le titulaire accède toujours à son propre classeur, même profil privé.
_Avoid_: Partage collection, toggle classeur

**Carte vitrine** :
Espèce choisie par le titulaire pour représenter son profil ; dans le monde classeur, elle est toujours incluse dans les espèces affichées si le titulaire la possède encore, même au-delà du plafond d’affichage, et y est mise en avant visuellement.
_Avoid_: Featured card, carte du profil

**Monde classeur** :
Vitrine 3D partagée (même décor pour tous) où flottent les espèces du classeur, disposées en anneaux selon la rareté ; au plus **80** espèces y sont montrées, les plus rares en priorité (carte vitrine réservée), avec indication du total et renvoi vers le classeur 2D. Classeur vide : décor sans cartes et message invitant le titulaire à ouvrir des boosters. Accessible depuis le profil (`Voir le monde classeur`), y compris pour un visiteur non connecté si le profil est public.
_Avoid_: Binder world, galerie 3D, scène WebGL

## Parrainage

**Code de parrainage** :
Identifiant opaque et stable d’un **Compte joueur**, généré à la création du compte, non modifiable, destiné à être copié et saisi à l’**Inscription** d’un autre compte. Visible seulement du titulaire sur son **Profil joueur**, avec le texte d’avantage pour le **Parrain** et le **Filleul**. Distinct de tout code lié au **Concours**.
_Avoid_: Referral code, invite code, code d’invitation, affiliate

**Parrain** :
Compte joueur dont le **Code de parrainage** a été utilisé lors de l’**Inscription** d’un autre compte.
_Avoid_: Referrer, sponsor, inviter

**Filleul** :
Compte joueur qui a saisi un **Code de parrainage** valide à son **Inscription**.
_Avoid_: Parrainé, referred, invitee, referral

**Parrainage** :
Lien créé entre un **Parrain** et un **Filleul** à la création du compte du filleul, lorsqu’un code valide a été consommé. Un compte n’a au plus un parrainage en tant que filleul ; l’auto-parrainage est exclu. Les **Pièces** dues au parrain et au filleul ne sont versées au **Journal des pièces** qu’après la première **Ouverture** réussie du filleul.
_Avoid_: Referral, affiliation, invitation

## Code avantage

**Code avantage** :
Code choisi par le **super administrateur**, distinct du **code de parrainage**, qu’un joueur saisit dans son **profil joueur** ou à l’**inscription**. Il donne soit un nombre de **pièces**, soit une ou plusieurs **cartes**. Il est à usage unique (une seule activation en tout) ou non (une activation par **compte joueur**). Un code inactif ne s’active plus ; les avantages déjà donnés restent.
_Avoid_: Code promo, coupon, gift code, code cadeau

**Activation d’un code avantage** :
Moment où un joueur saisit un **code avantage** encore valable et reçoit tout de suite l’avantage configuré. Les pièces entrent au **journal des pièces** ; les cartes entrent au **classeur**. Un même compte n’active pas deux fois le même code.
_Avoid_: Redeem, claim, encaissement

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

**Farm** :
Gain continu de **Pièces** par chaque espèce du **Classeur**, une seule fois par espèce même en plusieurs copies. Il s’accumule jusqu’à 4 heures d’absence, puis s’arrête jusqu’à la prochaine visite.
_Avoid_: Farming de doublons, farm hors ligne illimité

**Journal des pièces** :
Liste, en ajout seul, de tous les mouvements de pièces d’un compte (farm, achat de booster, ajout de pièces, récompenses de **Parrainage**) ; le solde d’un joueur est la somme de son journal. Le joueur lit ses propres lignes.
_Avoid_: Ledger (libellé métier), historique (réservé aux paramètres), transactions

**Multiplicateur global du farm** :
Facteur appliqué aux pièces que rapportent toutes les espèces de tous les joueurs, réglé par le super administrateur entre 0 et 5. Il vaut au prochain calcul des pièces de chaque joueur, pour le temps farmé depuis son calcul précédent, plafonné à 4 heures.
_Avoid_: Bonus de farm, boost, taux global

**Débit de collection** :
Pièces par heure que les espèces du **Classeur** d’un joueur produiraient au facteur 1, hors **Multiplicateur global du farm** et hors **Facteur de palier**. Une espèce compte une seule fois, même en plusieurs copies.
_Avoid_: Pièces gagnées par heure, farm effectif, taux réel, revenu horaire

**Palier de farm** :
Rang économique défini par un seuil de **Débit de collection**, avec un nom français et un nom anglais. Un joueur détient, à tout instant, tous les paliers dont le seuil est inférieur ou égal à son débit actuel, y compris ceux qu’il a sautés. Un palier n’est pas conservé s’il a déjà été atteint par le passé. Sous le premier seuil, le joueur n’a aucun palier.
_Avoid_: Niveau, rang, titre, rank, palier à vie, haut fait

**Facteur de palier** :
Facteur propre à un **Compte joueur**, appliqué au **Farm** avec le **Multiplicateur global du farm**. Il vaut 1 tant que le joueur n’a aucun palier, puis celui du plus haut **Palier de farm** détenu. Les facteurs des paliers inférieurs ne se cumulent pas.
_Avoid_: Multiplicateur de farm, taxe, malus, nerf

**Tag de palier** :
Nom d’un **Palier de farm** que le titulaire choisit d’afficher à côté de son **Pseudo**, parmi les paliers qu’il détient à cet instant ; au plus un, ou aucun. Tant qu’il n’a rien choisi, aucun tag n’apparaît. Gagner un palier plus haut ne change pas le tag déjà choisi. Le nom suit la langue de l’interface du spectateur. Dès que ce palier n’est plus détenu, le tag disparaît, sans repli vers un autre palier. Dans le **Salon joueur**, le tag est figé sur l’entrée à son écriture, dans la langue du salon : il ne suit plus les changements ultérieurs.
_Avoid_: Badge, titre, flair, label (comme nom métier)

## Boosters

**Définition de booster** :
Modèle de pack : prix en pièces, nombre de cartes tirées par ouverture, chances par rareté (la chance porte sur la rareté, puis une carte de cette rareté est tirée au hasard) et plafond optionnel de cartes par rareté dans un pack.
_Avoid_: SKU, template (en conversation métier)

**Ouverture** :
Action payante qui tire les cartes d’un pack et les ajoute à la collection du joueur, sans stocker de pack non ouvert. Un compte en fait au plus **10** par jour civil (heure de Paris).
_Avoid_: Achat de pack (quand on parle du paiement différé)

**Quota quotidien d’ouvertures** :
Plafond de 10 **Ouvertures** par **Compte joueur** et par jour civil, heure de Paris. Au-delà, la boutique refuse l’ouverture jusqu’au lendemain.
_Avoid_: Limite de farm, cooldown boutique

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
Intervalle de temps global de vingt minutes auquel la vitrine de chaque joueur peut être renouvelée.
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

## Magasin

**Magasin** :
Espace modulaire où les joueurs achètent et vendent des cartes entre eux en pièces ; distinct de la boutique boosters et de la boutique premium.
_Avoid_: Shop (trop vague), marketplace (libellé UI)

**Annonce** :
Offre de vente d’un seul exemplaire d’une espèce, publiée par un joueur avec un prix en pièces et une date de publication ; visible sur l’onglet Achats du magasin.
_Avoid_: Listing, offre (réservé à l’offre boutique)

**Exemplaire mis en vente** :
Copie d’une espèce que le vendeur a engagée dans une annonce : elle reste à lui dans le classeur mais ne participe plus au farm jusqu’à vente ou retrait de l’annonce.
_Avoid_: Réservation (technique), locked

**Transaction (magasin)** :
Transfert d’un exemplaire et des pièces entre vendeur et acheteur à la suite d’un achat direct au prix affiché ou de l’acceptation d’une offre de négociation ; enregistré dans le journal des pièces des deux comptes et conservé comme fait accompli pour un futur historique des ventes et achats.
_Avoid_: Échange (réservé au futur échange carte-contre-carte), vente (seul), achat (seul)

**Offre de négociation** :
Proposition d’un montant en pièces par un acheteur sur une annonce en attente de décision du vendeur ; au plus une offre en attente par annonce et par acheteur.
_Avoid_: Contre-offre (libellé UI si besoin), bid

**Échange** (futur) :
Échange de cartes entre joueurs hors simple paiement en pièces sur une annonce ; pas confondu avec une transaction (magasin).
_Avoid_: Trade (libellé UI), swap

## Administration (équipe Wildia)

**Équipe Wildia** :
Personnes chargées d’exploiter et de modérer le jeu côté éditeur ; elles peuvent être dotées d’un accès dédié, distinct du parcours joueur ordinaire.
_Avoid_: Staff (libellé UI), admins (générique)

**Espace administration** :
Interface réservée aux membres équipe : tableau de bord et outils d’exploitation, visuellement et structurellement séparés du site joueur.
_Avoid_: Back-office (sans précision), panel, dashboard (comme nom métier)

**Membre équipe** :
Compte joueur auquel un **rôle d’équipe** a été attribué ; il utilise la même connexion que n’importe quel joueur, mais peut ouvrir l’espace administration.
_Avoid_: Utilisateur admin, compte staff, employé Auth

**Rôle d’équipe** :
Niveau de droit d’un membre dans l’espace administration : **super administrateur** (gestion des rôles et accès complets), **modérateur** (consultation étendue, sans gestion des rôles), **lecteur** (consultation seule). L’accès n’est jamais automatique selon le domaine d’e-mail ; il est toujours accordé explicitement.
_Avoid_: Role, permission (sans qualification), RBAC (jargon)

**Registre des comptes inscrits** :
Vue équipe qui recense tous les comptes joueur créés par **inscription** (identité affichée, dates, visibilité publique du profil). En consultation seule, sauf pour le **super administrateur**, qui peut y faire un **ajout de pièces** à chaque compte.
_Avoid_: Liste utilisateurs, user list, annuaire joueurs

**Ajout de pièces** :
Crédit d’un nombre entier de pièces à un compte joueur par le **super administrateur**, depuis le registre des comptes inscrits, avec un motif facultatif. Il entre au **journal des pièces** du compte ; l’auteur et le motif sont gardés à part, jamais montrés au joueur. Pas de retrait.
_Avoid_: Ajustement (sans précision), don, cadeau

**Paramètres du jeu** :
Réglages qui valent pour tous les joueurs (multiplicateur global du farm, **paliers de farm**, nombre d’emplacements de chaque offre boutique, et pour chaque **définition de booster** : actif ou non, prix, nombre de cartes, poids dans l’offre boutique, chances par rareté, plafond de cartes par rareté) et que seul le **super administrateur** change depuis l’espace administration ; chaque changement s’applique tout de suite. Il reste toujours au moins un booster actif avec un poids boutique positif.
_Avoid_: Config, settings (libellé métier), réglages admin

**Mode coming soon** :
État du site où visiteurs et joueurs ne voient que la page d’attente (avec le concours d’ouverture), les pages légales et la connexion. Hors de ce mode, `/{locale}/coming-soon` redirige vers l’accueil. La page d’attente n’est jamais destinée à l’indexation. Seul le **super administrateur** voit le site, avec un bandeau qui le rappelle ; il active ou désactive le mode depuis les **paramètres du jeu** (carte « Site »), et le changement entre à l’**historique des paramètres**.
_Avoid_: Maintenance (écran distinct, réglé par variable d’env), pré-lancement, site fermé (sans précision)

**Historique des paramètres** :
Trace de chaque changement d’un paramètre du jeu (qui, quand, valeur avant et après), du plus récent au plus ancien ; une ligne peut être **restaurée** après confirmation, ce qui remet sa valeur « Avant » et ajoute elle-même une ligne.
_Avoid_: Logs, audit (sans précision), journal (réservé au ledger des pièces)

## Salon

**Salon joueur** :
Fil de messages public de l’accueil, un par langue d’interface (`fr` et `en`) : tout visiteur le lit, seul un joueur connecté y écrit. Un message garde le pseudo, l’avatar et le **Tag de palier** que son auteur avait à l’envoi, et un joueur en envoie au plus 10 par minute.
_Avoid_: Chat (pour le fil lui-même), forum, messagerie privée

**Annonce de tirage mythique** :
Entrée du salon écrite par l’ouverture d’un booster, dans le salon de la langue de l’interface du joueur, pour chaque espèce mythique tirée (« ×N » si elle est sortie N fois dans le même tirage). Elle ne se crée pas à la main, ne compte pas dans la limite de messages et garde le pseudo, l’avatar et le **Tag de palier** du joueur au moment du tirage.
_Avoid_: Notification, message système

**Rétention du salon** :
Durée de conservation du fil du salon : 24 heures. Passé ce délai, une entrée (message ou annonce) n’est plus lisible par personne sauf le serveur, et une purge horaire la supprime définitivement.
_Avoid_: Archivage, historique du salon

## Pages légales et concours

**Page légale** :
Liste des documents juridiques du site (mentions légales, politique de confidentialité, CGU, cookies, crédits et attributions, confidentialité du concours, transparence des tirages), lisibles par tout visiteur en français et en anglais, le texte français faisant foi. Chaque document affiche sa date d’effet ; tout changement est une nouvelle version.
_Avoid_: Footer légal, CGU (pour l’ensemble), disclaimer

**Transparence des tirages** :
Texte fixe sur la boutique boosters (fenêtre boutique, emplacements, épuisement, pièces) complété, pour chaque définition de booster active, de son prix en pièces, du nombre de cartes par ouverture, des chances par rareté, des plafonds de cartes par rareté s’ils sont posés, et de sa part des emplacements boutique ; ces valeurs sont toujours égales aux paramètres du jeu en vigueur.
_Avoid_: Taux de drop, loot table

**Politique de confidentialité concours** :
Ce qui est fait de l’adresse e-mail d’un participant au concours, qui n’a pas de compte joueur ; distincte de la politique de confidentialité du jeu.
_Avoid_: Privacy du concours, RGPD concours

**Concours** :
Jeu promotionnel où un visiteur participe avec sa seule adresse e-mail, sans compte joueur ; chaque concours a sa propre liste de participants. Une même connexion ne participe qu’une fois : l’adresse IP n’est pas gardée, seulement une empreinte, le temps de la participation. Un super administrateur choisit un code avantage, puis désigne le gagnant au hasard parmi les inscrits de ce concours, une seule fois. L’e-mail envoyé à l’adresse inscrite contient ce code (depuis contact@wildiatcg.com) en production ou en local quand l’envoi est activé.
_Avoid_: Giveaway, tirage (réservé aux boosters)
