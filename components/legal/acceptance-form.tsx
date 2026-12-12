"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { AcceptTermsBox, useTermsBlocksSubmit } from "@/components/legal/accept-terms-box";
import { Button } from "@/components/ui/button";
import { acceptTerms, type AcceptTermsActionState } from "@/server/actions/acceptance";

type Props = {
  locale: string;
  /** Where to go once accepted, an internal path (`safeReturnTo`). */
  returnTo: string;
};

const initial: AcceptTermsActionState = {};

/** The form of the acceptance screen: the shared box and the button that records the version. */
export function AcceptanceForm({ locale, returnTo }: Props) {
  const t = useTranslations("Auth.acceptance");
  const [state, action, pending] = useActionState(acceptTerms, initial);
  const [accepted, setAccepted] = useState(false);
  const termsBlockSubmit = useTermsBlocksSubmit(accepted);

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="returnTo" value={returnTo} />
      <AcceptTermsBox accepted={accepted} onAcceptedChange={setAccepted} />
      {state.error && (
        <p className="text-sm text-red-300" role="alert">
          {t(`error.${state.error}`)}
        </p>
      )}
      <Button type="submit" disabled={pending} aria-disabled={termsBlockSubmit || undefined}>
        {t("submit")}
      </Button>
    </form>
  );
}
