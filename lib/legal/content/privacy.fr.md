## Qui est responsable de vos données

L’éditeur du site, {{publisher.name}}, dont le siège est situé {{publisher.address}}, est responsable du traitement des données personnelles décrit ici. Cette politique concerne le jeu et votre compte joueur. Si vous avez seulement participé au concours avec votre adresse e-mail, lisez plutôt la [politique de confidentialité concours](/fr/legal/contest-privacy).

Elle forme, avec les [conditions générales d’utilisation](/fr/legal/terms), une seule version : quand l’un des deux textes change, l’écran d’acceptation vous est montré de nouveau à votre prochaine connexion.

## Les données que nous collectons

Seules les données utiles au jeu sont collectées.

- **Votre compte joueur** : si vous vous inscrivez par e-mail, votre adresse e-mail et votre mot de passe, que nous ne gardons que sous forme d’empreinte chiffrée. Si vous choisissez Google ou Discord, l’identité que ce fournisseur nous renvoie : à la création du compte, nous reprenons une seule fois votre adresse e-mail, votre nom et votre avatar, et nous ne les mettons pas à jour ensuite.
- **Votre profil joueur** : votre nom affiché, votre bio, votre bannière, l’adresse de votre avatar, votre langue et le choix de rendre votre profil public ou privé. Un profil est public tant que vous ne le passez pas en privé. Votre bannière est un fichier stocké dans un espace de stockage lisible par tous.
- **Vos données de jeu** : votre classeur, les cartes de la vitrine de votre profil, votre journal des pièces (chaque mouvement de pièces, en ajout seul), l’enregistrement de chaque ouverture de booster (les cartes obtenues et la graine du tirage) et les emplacements de votre boutique boosters.
- **Votre parrainage** : si vous saisissez le code de parrainage d’un autre joueur à votre inscription, nous gardons le lien entre vous (le filleul) et ce joueur (le parrain). Le code que vous saisissez n’est utilisé que pour créer ce lien ; sans code, ou avec un code inconnu, aucun lien n’est créé. À la première ouverture de booster du filleul, nous notons la date du versement des pièces du parrainage, inscrites au journal des pièces du filleul et à celui du parrain.
- **Vos codes avantage** : si vous saisissez un code avantage à l’inscription ou dans votre profil, nous gardons l’activation (quel code, quand). L’avantage est ajouté tout de suite : des pièces au journal des pièces, ou des cartes dans votre classeur. Un code inconnu, inactif ou déjà épuisé n’est pas enregistré.
- **Vos messages du salon** : les messages que vous envoyez dans le salon du site, avec votre nom affiché et votre avatar du jour, et l’annonce d’une carte mythique obtenue à l’ouverture d’un booster (la carte, votre nom affiché et votre avatar). Le salon est public : tout visiteur le lit. Il ne garde que les dernières 24 heures : au-delà, messages et annonces sont masqués, puis supprimés de la base.
- **Les traces techniques** : voir plus bas.

Nous ne mesurons pas l’audience du site, nous n’affichons pas de publicité et nous ne posons aucun traceur de marketing.

## Pourquoi nous les utilisons

- **Créer et faire fonctionner votre compte joueur et le jeu** : vous connecter, afficher votre profil joueur, calculer vos pièces, ouvrir des boosters et ranger vos cartes dans votre classeur. Ce traitement repose sur l’exécution du contrat que vous acceptez en vous inscrivant (les conditions générales d’utilisation).
- **Tenir le parrainage** : garder le lien entre un parrain et son filleul, pour appliquer le parrainage que vous avez choisi en saisissant un code. Ce traitement repose sur l’exécution du contrat.
- **Faire vivre le salon** : afficher les messages et les annonces du salon aux visiteurs, pendant 24 heures. Ce traitement repose sur l’exécution du contrat.
- **Protéger le site** : limiter les tentatives répétées de connexion ou d’ouverture, détecter les erreurs et les abus. Ce traitement repose sur notre intérêt légitime à garder le service sûr et disponible.

## Ce que voient les autres joueurs

Si votre profil est public, tout visiteur voit votre nom affiché, votre tag de palier s’il est choisi, votre bio, votre bannière, vos cartes de vitrine et votre classeur. Votre adresse e-mail n’est jamais montrée aux autres joueurs. Votre parrainage n’est montré à personne : ni le parrain à son filleul, ni l’inverse, ni aux autres visiteurs ; un parrain voit seulement combien de ses filleuls attendent leur récompense et combien l’ont reçue, sans savoir qui ils sont. Si vous passez votre profil en privé, ces éléments ne sont plus visibles que de vous.

L’avatar repris de Google ou de Discord s’affiche dans l’en-tête du site : votre navigateur le charge par l’intermédiaire de notre site, grâce à un service de redimensionnement d’images (`/_next/image`).

## Qui y a accès

L’équipe de {{publisher.name}} y a accès, selon son rôle d’équipe :

- un super administrateur et un modérateur voient votre adresse e-mail dans le registre des comptes inscrits ; un lecteur ne la voit que masquée ;
- quand un super administrateur ajoute des pièces à un compte joueur, nous gardons le motif saisi et l’auteur de l’ajout.

Nous faisons appel à des sous-traitants, qui traitent vos données pour notre compte et selon nos instructions :

- **Supabase** : authentification et base de données, où sont gardées toutes les données ci-dessus ;
- **Vercel** : hébergement du site et de ses traces techniques ;
- **Prestataire d’e-mails** : {{publisher.emailProvider}}, pour l’envoi des e-mails nécessaires au jeu, comme le lien de confirmation de votre inscription.

Google et Discord ne sont pas nos sous-traitants. Ce sont des fournisseurs d’identité que vous choisissez : ils appliquent leurs propres politiques de confidentialité à votre connexion chez eux.

## Transferts hors de l’Union européenne

Vos données sont hébergées dans les régions suivantes : {{publisher.dataRegion}}. Supabase et Vercel sont des sociétés américaines, et certains de leurs traitements peuvent avoir lieu hors de l’Union européenne. Dans ce cas, le transfert relève du cadre prévu par le règlement général sur la protection des données (RGPD) pour les transferts hors de l’Union européenne ; vous pouvez consulter la documentation de ces prestataires pour le détail de leurs engagements.

## Traces techniques et limitation des abus

Pour limiter les abus, nous comptons les tentatives de connexion, d’inscription et d’ouverture de booster. Ces compteurs vivent en mémoire quelques instants et ne sont jamais enregistrés. Pour les tentatives de connexion et d’inscription, ils utilisent votre adresse IP ; l’inscription est aussi limitée par adresse e-mail (normalisée), et l’ouverture de booster par compte.

Quand une erreur se produit, le serveur écrit une ligne dans les traces techniques de Vercel ; certaines mentionnent l’identifiant de votre compte joueur. Elles servent uniquement à la sécurité et au dépannage. Durée de conservation : {{publisher.logRetention}}.

## Combien de temps nous les gardons

Nous gardons les données de votre compte joueur tant que votre compte existe. Quand vous le supprimez, elles sont supprimées avec lui : profil, classeur, cartes de vitrine, journal des pièces, enregistrements d’ouvertures, emplacements de boutique, messages du salon encore gardés, lien de parrainage et activations de codes avantage. Si vous étiez le parrain d’un joueur, son lien reste, sans votre identité. La suppression est immédiate et irréversible. Vous la faites vous-même depuis les paramètres de votre profil, ou depuis l’écran d’acceptation si vous refusez les textes.

La version acceptée des textes est gardée avec votre compte ; seuls vous et le serveur peuvent la lire.

## Vos droits

Vous pouvez demander l’accès à vos données, leur rectification, leur suppression, leur portabilité ou la limitation de leur traitement, et vous opposer à un traitement fondé sur notre intérêt légitime. Vous pouvez modifier votre profil et supprimer votre compte vous-même dans les paramètres de votre profil. Pour toute autre demande, écrivez-nous à {{publisher.rgpdEmail}}.

Vous pouvez aussi introduire une réclamation auprès de la CNIL.

## Les cookies

Le jeu n’utilise que des cookies strictement nécessaires, détaillés dans la [politique cookies](/fr/legal/cookies).
