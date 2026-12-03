## Qu’est-ce qu’un cookie ?

Un cookie est un petit fichier que votre navigateur garde quand vous visitez un site. {{publisher.name}} n’en utilise que pour faire fonctionner le jeu.

## Les cookies que nous utilisons

Tous sont strictement nécessaires : ils ne demandent donc pas votre consentement.

- **Connexion** : les cookies de session de Supabase, notre service d’authentification, vous gardent connecté à votre compte joueur. Ils s’appellent `sb-…-auth-token` (parfois découpé en `sb-…-auth-token.0`, `sb-…-auth-token.1`) et durent au plus 400 jours.
- **Vérification de connexion** : des cookies de vérification (PKCE), dont le nom se termine par `-code-verifier` (par exemple `sb-…-auth-token-code-verifier`), sont posés quand vous lancez une inscription par e-mail ou une connexion avec Google ou Discord ; ils servent à finir cette connexion en toute sécurité. Ils sont normalement supprimés une fois la connexion terminée ; à défaut, ils disparaissent au bout de 400 jours au plus.
- **Langue** : le cookie `NEXT_LOCALE` retient la langue choisie, français ou anglais. C’est un cookie de session : il disparaît quand vous fermez votre navigateur.

## Ce que nous n’utilisons pas

Nous ne mesurons pas l’audience du site et nous n’affichons pas de publicité. Aucun cookie de mesure ou de marketing n’est posé, c’est pourquoi le site n’affiche pas de bannière de consentement.

## Les supprimer

Vous pouvez supprimer ces cookies depuis les réglages de votre navigateur. Le jeu ne pourra alors plus vous garder connecté : vous devrez vous reconnecter, et le site reviendra à la langue de votre navigateur (le français par défaut).

## Nous contacter

Une question sur les cookies ou sur vos données ? Écrivez-nous à {{publisher.rgpdEmail}}.
