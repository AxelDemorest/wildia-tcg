# Signalements de cartes — file équipe

Vocabulaire : `GLOSSARY.md` (**Signalement (carte)**, **Motif de signalement**, **État du signalement**, **Note interne (signalement)**).

Un joueur connecté envoie un signalement depuis la fiche d’une carte du catalogue. L’équipe les voit dans l’espace administration, `/{locale}/admin/reports` : la liste, puis une fiche, puis **Marquer comme traité** (`status = resolved`, note interne facultative). Tout membre équipe y a accès. Le rejet reste en SQL. Rien n’écrit dans `work.json`, rien ne crée d’issue Linear, rien n’envoie d’e-mail ni de webhook.

## États

| Base       | Glossaire | Sens                                                     |
| ---------- | --------- | -------------------------------------------------------- |
| `open`     | ouvert    | Encore dans la file. Au plus un par joueur et par carte. |
| `resolved` | traité    | Examiné ou corrigé.                                      |
| `rejected` | rejeté    | Sans fondement ou abus.                                  |

Les codes de motif (`image_framing`, `wrong_animal`, `false_description`, `other`) sont stables. Les libellés affichés au joueur viennent de l’i18n, pas de la base. `locale` est la langue de l’interface au moment de l’envoi (`fr` ou `en`).

## File des signalements ouverts

```sql
select
  id,
  created_at,
  card_id,
  card_slug,
  card_name,
  user_id,
  player_name,
  reasons,
  comment,
  locale
from public.card_reports_open_queue
order by created_at;
```

La vue ne contient que les signalements **ouverts**. Elle n’expose ni l’état (tous sont ouverts) ni la **note interne**. `card_name` est le nom français de la carte, sinon l’anglais. `player_name` est le pseudo (`profiles.display_name`), nul si le joueur n’en a pas.

Un client joueur ou visiteur ne peut pas lire cette vue (`42501`).

## Clôture

Corriger le contenu par les outils d’import habituels, puis clôturer la ligne. `updated_at` est posé par la base.

Traité, avec une note interne :

```sql
update public.card_reports
set status = 'resolved',
    internal_note = 'Illustration recadrée'
where id = '<id de la file>';
```

Rejeté, sans note :

```sql
update public.card_reports
set status = 'rejected',
    internal_note = null
where id = '<id de la file>';
```

La note interne reste dans `card_reports`. Aucune policy ne la donne à un joueur : il ne peut pas lire ses signalements, ni ceux des autres. Après **traité** ou **rejeté**, le même joueur peut envoyer un nouveau signalement sur la même carte.
