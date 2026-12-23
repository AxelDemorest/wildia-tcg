# Administration — premier super administrateur, paramètres du jeu et ajout de pièces

Le rôle d’équipe d’un compte vit dans `public.team_members` (voir `docs/adr/0004-admin-team-members-server-data.md`). La table n’est accessible qu’au service role : aucun écran ni appel client ne peut y écrire. Le premier **super administrateur** est donc créé en SQL, une seule fois par base. Aucune ligne n’est semée par les migrations et aucun UUID n’est écrit en dur : le compte est retrouvé par son e-mail.

Les rôles ne s’accordent jamais selon le domaine d’e-mail : chaque accès est donné explicitement, compte par compte.

## Où l’exécuter

- **Supabase hébergé** : éditeur SQL du projet Supabase (il tourne avec les droits du propriétaire de la base).
- **Local** : l’éditeur SQL du Studio local, ou un fichier avec `npx supabase db query --local -f <fichier>.sql`. Ne pas passer le SQL en argument entre guillemets : le shell remplace chaque `$$` par un numéro de processus et casse le bloc. `db query -f` n’accepte qu’une instruction par fichier : le bloc `do` va seul dans son propre fichier.

Le compte doit déjà exister : la personne s’inscrit d’abord comme n’importe quel joueur et a ouvert le lien de confirmation (une réinscription de l’adresse supprime un compte non confirmé, et avec lui son rôle d’équipe).

## Donner le rôle `super_admin`

Remplacer l’adresse (et le rôle si besoin). Le bloc s’arrête avec une erreur explicite si aucun compte, ou plusieurs comptes, ont cet e-mail, et donne le rôle choisi même si le compte en avait déjà un autre.

Les trois rôles : `super_admin` (seul rôle destiné à changer les rôles), `moderator` et `viewer`.

```sql
do $$
declare
  v_email text := 'prenom.nom@example.com';
  v_role public.team_role := 'super_admin';
  v_user_id uuid;
begin
  select id into strict v_user_id from auth.users where lower(email) = lower(v_email);

  insert into public.team_members (user_id, role)
  values (v_user_id, v_role)
  on conflict (user_id) do update set role = excluded.role;
exception
  when no_data_found then
    raise exception 'Aucun compte avec l’e-mail %', v_email;
  when too_many_rows then
    raise exception 'Plusieurs comptes ont l’e-mail %', v_email;
end
$$;
```

## Vérifier

Exécuter la requête de vérification dans son propre fichier (`-f`) ou dans l’éditeur SQL du Studio.

```sql
select u.email, t.role, t.created_at
from public.team_members t
join auth.users u on u.id = t.user_id
order by t.created_at;
```

## Changer ou retirer un rôle

Dans le MVP il n’y a pas d’interface : pour changer un rôle, relancer le bloc ci-dessus avec le même e-mail et un autre `v_role`. Retirer l’accès se fait avec :

```sql
delete from public.team_members
where user_id = (select id from auth.users where lower(email) = lower('prenom.nom@example.com'));
```

Exécuter ce `delete` seul dans son propre fichier (`-f`) ou dans l’éditeur SQL du Studio.

Supprimer un compte supprime aussi son rôle (suppression en cascade). Le garde-fou existe pour la suppression en libre-service (CYR-105) : `delete_player_account` refuse la suppression du dernier super administrateur (`last_super_admin`, message affiché au joueur) et verrouille `team_members`, si bien que deux suppressions simultanées des deux derniers ne passent pas toutes les deux. Un `delete` en SQL, comme celui ci-dessus, ne passe pas par ce garde-fou : garder au moins un super administrateur reste à la charge de qui l’exécute.

## Paramètres du jeu

La page « Paramètres » (`/{locale}/admin/settings`) règle le mode coming soon, deux paramètres d’`economy_config`, les six paliers de farm et les définitions de booster, qui ne se changeaient qu’en SQL ou par variable d’env. Elle est réservée au **super administrateur** : un modérateur ou un lecteur n’a pas l’entrée dans la navigation, et l’URL le renvoie vers l’accueil admin, sans page d’erreur.

| Paramètre              | Clé                       | Bornes                        | Prise d’effet                                                                                                                          |
| ---------------------- | ------------------------- | ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Multiplicateur du farm | `farm_global_multiplier`  | 0 à 5, deux décimales au plus | Au prochain calcul de chaque joueur (`sync_user_economy`), sur le temps farmé depuis son dernier calcul, plafonné à 3 h (voir `docs/economy.md`) |
| Emplacements par offre | `booster_shop_slot_count` | Entier de 1 à 12              | Aux offres boutique créées ensuite ; une offre déjà créée garde ses emplacements jusqu’à la fin de sa fenêtre boutique                 |
| Palier de farm (seuil, facteur, noms FR/EN) | `farm_paliers` | Seuil entier > 0 et strictement croissant ; facteur 0–1, deux décimales au plus, ≤ facteur du palier précédent | Paliers, facteur et tags relus tout de suite ; le nouveau facteur vaut au prochain `sync_user_economy`, temps déjà écoulé compris, plafond 3 h |

- Chaque carte a son bouton « Enregistrer ». Une valeur hors bornes est refusée par le serveur avec un message sous le champ, et rien n’est écrit. Le navigateur ne contrôle rien lui-même (formulaire `noValidate`).
- Enregistrer la valeur déjà en place n’écrit rien et n’ajoute pas de ligne ; la carte affiche quand même « Enregistré ».
- Aucun cache à invalider : `economy_config` est relue à chaque calcul du farm et à chaque création d’offre.
- Les bornes de l’interface sont plus étroites que le garde-fou SQL de la boutique (emplacements arrondis et bornés entre 0 et 20) : une valeur posée en SQL hors des bornes de la page reste lue par le jeu, mais ne peut pas être restaurée depuis la page.

### Mode coming soon

La carte « Site » active ou désactive le mode coming soon (`public.site_settings.coming_soon`, CYR-133). Il remplace la variable d’env `COMING_SOON_MODE`, qui n’est plus lue : elle se supprime des variables Vercel.

- Actif : le proxy renvoie visiteurs, joueurs, modérateurs et lecteurs vers `/{locale}/coming-soon`, quelle que soit la méthode (une Server Action aussi). Restent ouverts : la page coming soon, les pages légales (`/{locale}/legal/…`), les routes d’auth (`/{locale}/auth/…`) et la connexion (`/{locale}/login`). L’inscription reste fermée.
- Inactif : `/{locale}/coming-soon` redirige vers `/{locale}`, pour tout le monde.
- Le **super administrateur** voit le site, avec le bandeau « Mode coming soon actif » en haut de chaque page du site et un lien « Gérer » vers cette page. Il se connecte par `/{locale}/login`, ou par Google ou Discord.
- « Fermer le site » ou « Ouvrir le site » ouvre une boîte de confirmation. Le changement ajoute une ligne à l’historique (« Mode coming soon », Avant et Après « Oui » / « Non »), qui se restaure comme les autres.
- Prise d’effet : chaque instance serveur garde le mode lu pendant 10 s (`COMING_SOON_TTL_MS`, `lib/supabase/site-settings.ts`), donc un changement atteint tout le site en 10 s au plus. Une lecture en échec garde le dernier mode lu, ou ferme le site si l’instance n’en a encore lu aucun. Un rôle qui ne peut pas être lu laisse le site fermé à ce compte.
- La migration `20261218100000_site_settings.sql` crée le mode **actif** : la prod reste fermée au `npm run db:migrate`. `supabase/seed.sql` le désactive sur les bases locales (`supabase start` sur une base vide, `supabase db reset`). Une base locale déjà en place qui reçoit la migration par `supabase migration up` est fermée jusqu’à `update public.site_settings set coming_soon = false;`.
- En SQL d’exploitation, la même requête change le mode sans ligne d’historique : préférer la page, qui trace le changement.
- `MAINTENANCE_MODE` reste une variable d’env : l’écran de maintenance doit s’afficher même quand Supabase est en panne.

### Boosters

La section « Boosters » a une carte par définition de booster (`booster_definitions`, dans l’ordre `sort_order`), un booster inactif compris pour pouvoir le réactiver. La carte est titrée par le nom court du booster (`Boosters.pack.<slug>.short`) ; un booster ajouté en base sans ce message affiche son slug, dans sa carte, dans l’historique et dans la boîte de restauration. Le nom, le slug et l’ordre ne se changent pas depuis la page.

| Valeur                                  | Bornes                                               | Prise d’effet                                                                                                                                 |
| --------------------------------------- | ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Actif (interrupteur)                    | Oui / Non                                            | Aux offres créées ensuite ; un emplacement déjà tiré ne s’ouvre plus (voir plus bas)                                                          |
| Prix                                    | Entier de 1 à 100 000 pièces                         | À la prochaine ouverture, qui débite le nouveau prix ; une vitrine déjà affichée montre l’ancien jusqu’à son rechargement (`docs/economy.md`) |
| Cartes par booster                      | Entier de 1 à 10                                     | À la prochaine ouverture                                                                                                                      |
| Poids boutique                          | Entier de 0 à 1 000 ; à 0, le booster n’est pas tiré | Aux offres créées ensuite                                                                                                                     |
| Chances par rareté (Commune à Mythique) | Nombre de 0 à 1 000 (décimales avec point ou virgule, 4 chiffres max après la virgule), au moins une au-dessus de 0 ; la chance porte sur la rareté, puis une carte de cette rareté est tirée au hasard | À la prochaine ouverture |
| Plafond par rareté | Entier de 0 à 10, ou vide (illimité). Les plafonds des raretés à chance positive doivent suffire à remplir le booster | À la prochaine ouverture |

- Un seul « Enregistrer » par carte, l’interrupteur compris : un clic sur « Actif » ne s’enregistre pas seul. Le navigateur envoie toute la carte et ne contrôle rien lui-même ; le serveur refuse toute valeur hors bornes (prix, cartes et poids boutique : entiers en chiffres ; chances : nombre décimal autorisé, pas « 1e3 »), et signale toutes les valeurs refusées à la fois, chacune sous son champ (une chance refusée : un message sous la grille des chances), sans rien écrire.
- Les valeurs inchangées n’écrivent rien : seules les valeurs changées ont leur ligne d’historique, toutes écrites ou aucune.
- Les chances sont relatives et portent sur la rareté, pas sur chaque carte : chaque rareté affiche sa part du total des chances (« 55 % », une décimale au plus), et la carte affiche ce total (« Total des chances : 100 »). Le plafond optionnel (colonne « Max », vide = illimité) limite le nombre de cartes de cette rareté dans un booster. Sous le poids boutique, la part des emplacements (« 70 % des emplacements ») est calculée sur les boosters actifs de poids positif seulement, comme le tirage de l’offre : un booster inactif ou de poids 0 affiche 0 % et sort du total des autres. Ces nombres viennent des valeurs enregistrées : ils changent après « Enregistrer », pas pendant la saisie.
- Trois règles sont vérifiées en SQL par `admin_set_booster_definition`, sur l’état des boosters après le changement et sous un verrou de toute la table `booster_definitions` (deux désactivations simultanées des deux derniers boosters disponibles ne passent pas toutes les deux). Il reste toujours au moins un booster actif avec un poids boutique positif, sinon l’offre boutique serait vide : « Au moins un booster doit rester actif, avec un poids boutique supérieur à 0. », dans la carte. Chaque booster garde au moins une chance positive, même inactif : « Au moins une chance doit être supérieure à 0. », sous les chances. Les plafonds des raretés à chance positive doivent permettre de remplir le booster : « Les plafonds des raretés à chance positive doivent permettre de remplir le booster. ». Un changement refusé n’écrit rien.
- Désactiver un booster ou mettre son poids à 0 l’écarte des offres créées ensuite. Les emplacements déjà tirés dans l’offre en cours d’un joueur restent affichés avec « Ouvrir » jusqu’à la fin de leur fenêtre boutique (1200 s au plus). Après une désactivation, ils ne s’ouvrent plus : « Ce booster n’est plus disponible. » (`booster_unavailable`), sans rien débiter, jusqu’à la fenêtre suivante ou une réactivation. Une ouverture en cours au moment du changement se termine d’abord (verrou `FOR SHARE` d’`open_booster_shop_slot`). Les joueurs ne voient pas un booster inactif (RLS). La page ne le rappelle pas.
- Les chances publiées aux joueurs (page « Transparence des tirages », CYR-104) lisent les mêmes définitions, à chaque visite, et calculent les parts avec le même code (`rarityTotal`, `slotShares`) : rien n’est à recopier quand elles changent ici. Seule différence d’affichage : une chance positive sous 0,05 % y est écrite « < 0,1 % » au lieu de « 0 % ».

### Historique des paramètres

Chaque valeur changée ajoute une ligne à `public.admin_setting_changes`, dans la même transaction que la mise à jour : la fonction `admin_set_economy_config` (`admin_set_booster_definition` pour un booster, `admin_set_coming_soon` pour le mode coming soon, `admin_set_farm_palier` pour un palier) lit l’ancienne valeur sous verrou (de la ligne d’`economy_config`, de toute la table `booster_definitions`, de la ligne de `site_settings`, de toute la table `farm_paliers`), change la valeur et écrit la ligne. Deux changements simultanés s’appliquent l’un après l’autre (le dernier l’emporte), et chaque ligne garde la valeur que le précédent avait laissée.

- Une ligne : `scope` / `target` / `field` nomment le paramètre (`('economy_config', 'farm_global_multiplier', null)`, `('booster_definition', 'premium', 'cost_coins')` pour le prix du booster Premium, affiché « Premium · prix », `('site_settings', 'coming_soon', null)`, affiché « Mode coming soon », ou `('farm_palier', '1', 'factor')`, affiché « Palier 1 · facteur »), `old_value` et `new_value` sont des scalaires JSON (un booléen reste un booléen), plus l’auteur, la date et `restored_from`.
- Les champs d’un booster : `cost_coins` (« Premium · prix »), `slots` (« · cartes »), `shop_weight` (« · poids boutique »), `is_active` (« · actif », Avant et Après « Oui » / « Non »), `rarity_weights.<rareté>` (« Standard · chances Rare ») et `rarity_max.<rareté>` (« Standard · max Rare », Avant et Après « Illimité » quand la clé est absente). Un « Enregistrer » qui change plusieurs valeurs écrit ses lignes dans cet ordre, à la même date, celle aussi de `updated_at` du booster. Une rareté absente de `rarity_weights` (les boosters semés n’ont pas de clé `mythic`) vaut 0 : sa première ligne a un Avant de 0, et la clé n’est ajoutée qu’une fois la chance changée. Une rareté absente de `rarity_max` n’a pas de plafond.
- La page affiche les 20 derniers changements, du plus récent au plus ancien (ordre des identifiants), sans pagination : date à l’heure de Paris, auteur, paramètre, Avant, Après. L’auteur est son nom affiché, « Membre équipe » sans nom, « Compte supprimé » quand son compte a été supprimé (la ligne reste, sans auteur). Jamais l’e-mail.
- Les lignes ne sont jamais purgées. Il n’y a pas de trigger « ajout seulement » : il bloquerait la mise à `null` de l’auteur quand son compte est supprimé, et les tests effacent leurs propres lignes.

### Restaurer

« Restaurer » sur une ligne remet sa valeur « Avant », après une boîte de confirmation (« Annuler » ou Échap la ferment, un clic à côté non). La restauration est elle-même une ligne de l’historique : même paramètre, pastille « Restauration », Avant = la valeur au moment de la restauration, Après = la valeur remise, `restored_from` = la ligne restaurée. Une ligne de restauration se restaure aussi.

- Le navigateur n’envoie que l’identifiant de la ligne : le serveur relit le paramètre et la valeur à remettre.
- La valeur remise passe par les mêmes bornes qu’une saisie : une valeur « Avant » hors bornes (posée en SQL) est refusée, avec le message du champ, dans la boîte de confirmation qui reste ouverte.
- Une ligne de booster remet sa seule valeur : les autres valeurs du booster, ses autres chances comprises, restent comme elles sont. Les deux règles des boosters s’appliquent aussi : restaurer une valeur qui viderait l’offre boutique, ou qui laisserait les six chances à 0, est refusé avec le même message qu’un enregistrement, dans la boîte qui reste ouverte, et rien n’est écrit.
- Une ligne d’un booster supprimé depuis n’a pas de bouton « Restaurer ».
- Restaurer une valeur égale à la valeur en place n’écrit rien et ferme la boîte.

## Ajout de pièces

Le **super administrateur** ajoute des pièces à n’importe quel compte, le sien compris, depuis le registre des comptes inscrits (`/{locale}/admin/accounts`) : bouton à icône seule (« + pièce », libellé « Ajouter des pièces » en info-bulle) au bout de chaque ligne, puis une boîte de confirmation avec le montant et un motif facultatif. Le modérateur et le lecteur n’ont pas le bouton, et l’action refuse tout autre rôle ; pour eux, le sous-titre du registre dit toujours « consultation seule ».

- Montant : entier de 1 à 9 999 999 999 (la limite de la colonne `amount` du journal des pièces), écrit en chiffres seulement. Motif : 200 caractères au plus, espaces en bord retirés (un emoji compte pour un caractère) ; vide ou blanc, l’ajout n’a pas de motif. Le navigateur ne contrôle rien lui-même : le serveur refuse une valeur hors bornes avec un message sous son champ (les deux champs à la fois s’il le faut), la boîte reste ouverte avec ce qui a été saisi, et rien n’est écrit.
- `admin_grant_coins` écrit dans une seule transaction une ligne d’`admin_coin_grants` (compte, montant, motif, auteur, date) et une ligne `admin_adjust` positive dans `currency_ledger`, dont `reference_id` pointe vers la première. La ligne du journal, que le joueur lit, ne porte ni l’auteur ni le motif (`metadata` vide, voir `docs/adr/0004-admin-team-members-server-data.md`). Le joueur voit son nouveau solde au prochain affichage, sans notification.
- Après l’ajout, la boîte se ferme et une notification apparaît en bas à droite de l’écran : « 500 pièces ajoutées à {nom}. » (montant écrit pour la langue, nom affiché du compte, à défaut son e-mail). Elle disparaît seule après 5 secondes, un nouvel ajout la remplace, et la ligne n’affiche rien. C’est une région `role="status"` toujours présente dans l’espace administration (`AdminNotifications`, `components/admin/admin-notifications.tsx`), que les lecteurs d’écran annoncent. Le registre rafraîchit la page (`refresh()` de l’action) : la colonne « Solde » de la ligne affiche le nouveau solde, et la notification reste.
- Un compte supprimé entre l’affichage du registre et la confirmation est refusé par la fonction SQL : « Ce compte n’existe plus. », dans la boîte, sans rien écrire. Tout autre échec : « L’ajout a échoué. Réessayez dans un instant. », dans la boîte aussi.
- « Ajouter » est désactivé pendant l’envoi : un double clic n’ajoute qu’une fois. Il n’y a pas de jeton d’idempotence : deux confirmations font deux ajouts.
- Ajout seulement, pas de retrait depuis l’application. Pas de limite par compte ni par auteur, et rien dans l’historique des paramètres.
- Les ajouts reçus par un compte sont supprimés avec lui (comme son journal) ; un ajout reste quand le compte de son auteur est supprimé, sans auteur.

### Solde dans le registre

Tous les membres équipe (super administrateur, modérateur, lecteur) lisent dans le registre une colonne « Solde » (en « Balance »), juste après « Profil » : la pièce du jeu et le montant écrit pour la langue (fr « 1 250 », en « 1,250 »). C’est le **solde au dernier calcul** : la somme du journal des pièces du compte (`currency_ledger`, ajouts de pièces et achats de boosters compris), 0 sans mouvement. Le registre le lit sans rien écrire (il n’appelle jamais `sync_user_economy`) : le farm n’est compté qu’à la visite du joueur, donc ce solde peut être plus bas que celui que le joueur verra à sa prochaine visite. L’en-tête de la colonne le rappelle en info-bulle.

### Consulter les ajouts passés

Il n’y a pas d’écran pour les ajouts passés : ils se lisent en SQL. Exécuter la requête dans son propre fichier (`-f`) ou dans l’éditeur SQL (voir « Où l’exécuter »). Du plus récent au plus ancien, date à l’heure de Paris :

```sql
select g.created_at at time zone 'Europe/Paris' as date_paris,
       target.email as compte,
       g.amount::bigint as montant,
       g.reason as motif,
       author.email as auteur
from public.admin_coin_grants g
join auth.users target on target.id = g.user_id
left join auth.users author on author.id = g.author_id
order by g.created_at desc;
```

Un auteur vide : son compte a été supprimé. Pour un seul compte, ajouter `where lower(target.email) = lower('prenom.nom@example.com')` avant `order by`.

## Concours d'ouverture

La page « Concours d'ouverture » (`/{locale}/admin/contest`) est réservée au **super administrateur**. Avant le tirage, il choisit un code avantage actif (un code à usage unique déjà utilisé n’apparaît pas). Le bouton « Tirer au sort » désigne ensuite un inscrit au hasard, une seule fois pour le concours en cours, et le mail contient ce code. Un second clic ne change pas le gagnant.

L’e-mail part depuis `contact@wildiatcg.com`, avec le SMTP de l’hébergeur (distinct du SMTP d’authentification Supabase) :

- `SMTP_HOST`
- `SMTP_PORT` (465 pour TLS implicite, sinon STARTTLS ; en local vers Mailpit : `54325`)
- `SMTP_USER`
- `SMTP_PASSWORD`

En **production** (`VERCEL_ENV=production` sur Vercel), l’envoi est tenté dès que ces quatre variables sont là. En **local**, ajoute aussi `CONTEST_WINNER_MAIL=true` dans `.env.local` et redémarre le serveur de dev ; Mailpit (`127.0.0.1:54325`, interface http://127.0.0.1:54324) convient pour un essai. Sur un aperçu Vercel, le gagnant s’affiche sans mail tant que ce n’est pas la prod.

Sans SMTP complet, le gagnant est quand même désigné et la page le dit. Un clic suivant réessaie l’envoi.

## Codes avantage

La page « Codes avantage » (`/{locale}/admin/advantage-codes`) est réservée au **super administrateur**. Un modérateur ou un lecteur n’a pas l’entrée, et l’URL le renvoie vers l’accueil admin.

Un **code avantage** donne soit un nombre de pièces, soit une ou plusieurs cartes (une quantité par espèce, de 1 à 99, au plus 10 espèces). Pas les deux. Le code fait de 3 à 32 caractères : lettres, chiffres et tirets, sans tiret au début ni à la fin, sans tenir compte de la casse.

- **Usage unique** : une seule activation au total. Supprimer le compte qui l’a activé ne libère pas le code. Un compte dont l’adresse n’a jamais été confirmée, supprimé puis réinscrit, libère le code : l’avantage part avec ce compte.
- **Une fois par joueur** : chaque compte peut l’activer une fois.

Le joueur active le code dans les paramètres de son profil, ou le saisit à l’inscription (e-mail ou Google / Discord), à côté du code de parrainage. L’avantage est donné tout de suite : une ligne `advantage_code` au journal des pièces, ou les cartes dans le classeur. Un code inconnu, inactif ou épuisé ne refuse pas l’inscription ; le joueur est prévenu que le code n’a pas été utilisé. Désactiver un code empêche les activations suivantes et ne retire rien de déjà donné.

## Illustrations : purge ciblée (CYR-143)

Renommer une carte, remplacer son image ou placer son point de focus (`/{locale}/admin/cards`) purge seulement la fiche de cette carte, dans toutes les langues (`cardPagePaths(slug)`, `lib/cards/card-page-paths.ts`), puis appelle `refresh()`. Aucune autre page n’est purgée. Le slug vient de l’écriture (`renameCard`, `replaceCardImage`, `setCardImageFocus` le renvoient). Un changement fait hors de l’application (script, SQL) apparaît au plus une heure plus tard ; une carte retirée de cette façon reste servie jusque-là.
