import { CardFocusEditor } from "@/components/admin/card-focus-editor";
import { CardImageReplaceForm } from "@/components/admin/card-image-replace-form";
import { CardRenameForm } from "@/components/admin/card-rename-form";
import type { AdminCatalogCard } from "@/lib/cards/types";

type Labels = {
  pick: string;
  save: string;
  reset: string;
  saved: string;
  error: string;
  noImage: string;
  renameTitle: string;
  nameFr: string;
  nameEn: string;
  rename: string;
  renamed: string;
  replaceTitle: string;
  replaceHelp: string;
  file: string;
  replace: string;
  replaced: string;
  invalidType: string;
  tooLarge: string;
};

type Props = {
  card: AdminCatalogCard;
  labels: Labels;
};

/** The selected card: focal point, replacement photo, and display names. */
export function CardArtEditor({ card, labels }: Props) {
  return (
    <article className="flex flex-col gap-6 rounded-xl border border-admin-line bg-white p-4">
      <header>
        <h2 className="text-lg font-semibold text-admin-ink">{card.name}</h2>
        {card.scientific_name && <p className="italic text-admin-muted">{card.scientific_name}</p>}
      </header>

      {card.image_path ? (
        <CardFocusEditor
          key={`${card.id}-${card.image_path}`}
          card={card}
          labels={{
            save: labels.save,
            reset: labels.reset,
            saved: labels.saved,
            error: labels.error,
          }}
          pickLabel={labels.pick}
        />
      ) : (
        <p className="text-sm text-admin-muted">{labels.noImage}</p>
      )}

      <section className="flex flex-col gap-2 border-t border-admin-line pt-4">
        <h3 className="text-sm font-semibold text-admin-ink">{labels.replaceTitle}</h3>
        <p className="text-sm text-admin-muted">{labels.replaceHelp}</p>
        <CardImageReplaceForm
          cardId={card.id}
          labels={{
            file: labels.file,
            replace: labels.replace,
            replaced: labels.replaced,
            error: labels.error,
            invalidType: labels.invalidType,
            tooLarge: labels.tooLarge,
          }}
        />
      </section>

      <section className="flex flex-col gap-2 border-t border-admin-line pt-4">
        <h3 className="text-sm font-semibold text-admin-ink">{labels.renameTitle}</h3>
        <CardRenameForm
          key={`${card.id}-${card.nameFr}-${card.nameEn}`}
          cardId={card.id}
          nameFr={card.nameFr}
          nameEn={card.nameEn}
          labels={{
            nameFr: labels.nameFr,
            nameEn: labels.nameEn,
            save: labels.rename,
            saved: labels.renamed,
            error: labels.error,
          }}
        />
      </section>
    </article>
  );
}
