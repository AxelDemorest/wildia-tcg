"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Surface } from "@/components/ui/surface";
import { isDeleteConfirmed } from "@/lib/account/delete-confirmation";
import { deleteOwnAccount, type DeleteAccountActionState } from "@/server/actions/account";

type Props = { locale: string };

const initial: DeleteAccountActionState = {};

/** The danger zone of the profile settings: deletes the player's account once they typed the word. */
export function DeleteAccountSection({ locale }: Props) {
  const t = useTranslations("AccountDeletion");
  const [state, action, pending] = useActionState(deleteOwnAccount, initial);
  const [typed, setTyped] = useState("");

  return (
    <Surface className="border-red-400/30 p-6">
      <section aria-labelledby="delete-account-title">
        <h2 id="delete-account-title" className="text-lg font-bold text-red-300">
          {t("title")}
        </h2>
        <p className="mt-1 text-sm text-muted">{t("warning")}</p>
        <form action={action} className="mt-4 space-y-3">
          <input type="hidden" name="locale" value={locale} />
          <div>
            <label htmlFor="deleteConfirmation" className="block text-sm font-medium text-white/85">
              {t("label")}
            </label>
            <input
              id="deleteConfirmation"
              name="confirmation"
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              autoComplete="off"
              className="mt-1.5 w-full rounded-md border border-border bg-background px-3 py-2.5 text-sm text-white focus:border-red-400/60 focus:outline-none focus:ring-2 focus:ring-red-400/30"
            />
          </div>
          {state.error && (
            <p className="text-sm text-red-300" role="alert">
              {t(`error.${state.error}`)}
            </p>
          )}
          <Button
            type="submit"
            variant="danger"
            disabled={pending || !isDeleteConfirmed(locale, typed)}
          >
            {pending ? t("pending") : t("submit")}
          </Button>
        </form>
      </section>
    </Surface>
  );
}
