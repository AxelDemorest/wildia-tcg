# Rate limiting (Sprint 6)

## Stratégie actuelle

Compteurs **en mémoire** (`lib/rate-limit/check.ts`), fenêtre fixe par clé. Utilisé depuis le serveur Next (Server Actions) avec l’IP lue dans `x-forwarded-for` / `x-real-ip`.

| Route / action                                               | Clé                           | Limite                               |
| ------------------------------------------------------------ | ----------------------------- | ------------------------------------ |
| `signIn` / `signUp` / `signInWithProvider` (Google, Discord) | `auth:{ip}`                   | 20 / minute                          |
| `signUp` (une adresse)                                       | `signup:{adresse normalisée}` | 1 / minute                           |
| `resendConfirmation`                                         | `auth:{ip}`                   | 20 / minute (partagée avec `signIn`) |
| `openShopSlot`                                               | `open_booster:{userId}`       | 12 / minute                          |
| `submitCardReport`                                           | `card_report:{userId}`        | 20 / 24 h                            |
| `redeemAdvantageCodeAction` (profil)                         | `advantage_code:{userId}`     | 20 / minute                          |
| `send_salon_message` (salon joueur)                          | l’auteur (`auth.uid()`)       | 10 / minute, **appliquée en base**   |

En cas de dépassement :

- Auth : message i18n `Auth.errorRateLimited` (pas de redirect), y compris sur le formulaire OAuth (Google et Discord) : le départ est refusé avant la construction de l’URL d’autorisation (`runOAuthStart`).
- Booster : `{ ok: false, error: "rate_limited" }` sans appeler la RPC (pas de double dépense).
- Signalement de carte : `{ ok: false, error: "rate_limited" }` sans insert. Le compteur n’avance que lorsqu’une ligne serait écrite (carte existante, pas de signalement déjà ouvert). Une carte absente ou un doublon ouvert ne consomme pas la fenêtre.
- Salon : la fonction SQL `send_salon_message` compte les messages texte de l’auteur de la dernière minute (les annonces de tirages mythiques n’y comptent pas) et refuse le 11ᵉ avec l’erreur `rate_limited` ; l’action la traduit en `{ ok: false, error: "rate_limited" }`. La limite n’existe qu’en SQL, pas dans le compteur en mémoire : le navigateur peut appeler la fonction directement par l’API REST avec sa propre session, et une limite côté Next ne le verrait pas. Un verrou par auteur (`pg_advisory_xact_lock`) empêche une rafale de la dépasser.

La route `GET /{locale}/auth/confirm` n’a pas de limite de l’app : les limites `token_verifications` de Supabase Auth comptent l’IP du serveur Next, l’appel partant du serveur, et ne sont pas une limite par visiteur ; un `token_hash` inconnu ou rejoué n’ouvre rien (`otp_expired`).

Le renvoi du lien de confirmation n’a pas de limite par adresse dans l’app : seule `auth:{ip}` s’applique, plus la limite de Supabase Auth par compte (`max_frequency` : 1 s en local, 60 s en prod). Une erreur de Supabase (429 `over_email_send_rate_limit`) est journalisée et avalée : l’écran répond comme après un envoi, pour ne pas dire que l’adresse a un compte. Dans l’écran d’inscription, la limite par adresse (`signup:…`) refuse avec `rate_limited` sans rien supprimer ni créer ; l’adresse est normalisée (espaces retirés, minuscules).

Dans l’inscription par e-mail, la vérification du Code de parrainage saisi (`referral_code_known`, qui n’alimente que le message « code non reconnu ») n’a pas de compteur propre : elle n’est demandée qu’après `auth:{ip}`, donc dans les mêmes 20 / minute et par IP. C’est un oracle d’existence des codes, accepté à ce débit.

Le callback OAuth (`/{locale}/auth/callback`) n’a pas de limite côté app : seul le départ est limité (`auth:{ip}`) ; les limites de Supabase Auth s’appliquent à l’échange du code, mais elles comptent l’IP du serveur Next (l’appel part du serveur), pas celle du visiteur ; une requête sans le cookie du vérificateur n’atteint jamais Supabase.

## Production multi-instances

Sur Vercel, chaque instance a son propre heap : les limites ne sont pas globales. Pour un MVP solo / preview, c’est acceptable. Avant go-live boutique :

- Migrer vers **Vercel KV** ou **Upstash Redis** avec la même API `checkRateLimit`.
- Option : middleware Edge sur `/api/*` pour les futurs webhooks Stripe (Sprint 8).

## Tests

`npm test` inclut `lib/rate-limit/check.test.ts` (compteur unitaire, sans HTTP).
