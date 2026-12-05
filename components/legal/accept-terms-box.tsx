import { useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

const linkClass = "font-semibold text-brand hover:underline";

const noSubscription = () => () => {};

/**
 * Whether a form that holds the box must keep its button disabled: once the page runs in the
 * browser and the box is not ticked. Before that (server render, no JavaScript) the button stays
 * enabled and the box's `required` stops the submit, so the form still works without JavaScript.
 */
export function useTermsBlocksSubmit(accepted: boolean): boolean {
  const hydrated = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
  return hydrated && !accepted;
}

type Props = {
  accepted: boolean;
  onAcceptedChange: (accepted: boolean) => void;
};

/**
 * The box that states the player accepts the CGU and the privacy policy, with both texts one click
 * away in a new tab so the form keeps its state. The age of the game is a plain line beside it: for
 * information, outside the label, so it is no condition of the box. While it is not ticked, a line
 * says so: the form's button stays disabled until then (`useTermsBlocksSubmit`).
 */
export function AcceptTermsBox({ accepted, onAcceptedChange }: Props) {
  const t = useTranslations("Auth");

  return (
    <div className="flex flex-col gap-1.5 text-sm">
      <label className="flex items-start gap-2">
        <input
          type="checkbox"
          name="acceptTerms"
          required
          checked={accepted}
          onChange={(event) => onAcceptedChange(event.target.checked)}
          className="mt-0.5 size-4 shrink-0 rounded border-border accent-[var(--brand)]"
        />
        <span>
          {t.rich("acceptTerms", {
            terms: (chunks) => (
              <Link
                href="/legal/terms"
                target="_blank"
                rel="noopener noreferrer"
                className={linkClass}
              >
                {chunks}
              </Link>
            ),
            privacy: (chunks) => (
              <Link
                href="/legal/privacy"
                target="_blank"
                rel="noopener noreferrer"
                className={linkClass}
              >
                {chunks}
              </Link>
            ),
          })}
        </span>
      </label>
      <p className="text-muted">{t("acceptTermsAge")}</p>
      {!accepted && <p className="text-amber-200/90">{t("acceptTermsHint")}</p>}
    </div>
  );
}
