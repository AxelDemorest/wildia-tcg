"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Surface } from "@/components/ui/surface";
import { savePalierTag, type PalierTagActionState } from "@/server/actions/palier-tag";

type Props = {
  locale: string;
  held: { id: number; name: string }[];
  chosenPalierId: number | null;
};

const initial: PalierTagActionState = { ok: false };

export function PalierTagForm({ locale, held, chosenPalierId }: Props) {
  const t = useTranslations("Profile.palierTag");
  const [state, action, pending] = useActionState(savePalierTag, initial);

  return (
    <Surface className="p-6">
      <h3 className="text-sm font-medium text-white/85">{t("title")}</h3>
      {held.length === 0 ? (
        <p className="mt-2 text-sm text-muted">{t("none")}</p>
      ) : (
        <form action={action} className="mt-4 space-y-4">
          <input type="hidden" name="locale" value={locale} />
          <fieldset className="space-y-2">
            <legend className="sr-only">{t("title")}</legend>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="palierId"
                value=""
                defaultChecked={chosenPalierId === null}
                className="accent-[var(--brand)]"
              />
              {t("noTag")}
            </label>
            {held.map((palier) => (
              <label key={palier.id} className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="palierId"
                  value={palier.id}
                  defaultChecked={chosenPalierId === palier.id}
                  className="accent-[var(--brand)]"
                />
                {palier.name}
              </label>
            ))}
          </fieldset>
          {state.message && !state.ok && (
            <p className="text-sm text-red-300" role="alert">
              {t(`error.${state.message}`)}
            </p>
          )}
          {state.ok && <p className="text-sm text-secondary">{t("saved")}</p>}
          <Button type="submit" disabled={pending}>
            {pending ? t("saving") : t("save")}
          </Button>
        </form>
      )}
    </Surface>
  );
}
