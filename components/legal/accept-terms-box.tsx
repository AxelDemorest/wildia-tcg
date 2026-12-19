import { useId, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

const linkClass = "font-semibold text-brand hover:underline";

const noSubscription = () => () => {};

/**
 * Whether a form that holds the box shows its button as unavailable (`aria-disabled`): once the
 * page runs in the browser and the box is not ticked. The button stays clickable: a click submits,
 * the box's `required` stops it, and the box then says why. Before hydration (no JavaScript) the
 * button looks normal and the browser's own message for `required` shows.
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
 * information, outside the label, so it is no condition of the box. Nothing more shows by default:
 * only a submit with the box unticked brings the line « Cochez la case pour continuer. », in place
 * of the browser's own message, and puts the focus on the box.
 */
export function AcceptTermsBox({ accepted, onAcceptedChange }: Props) {
  const t = useTranslations("Auth");
  const hintId = useId();
  const [triedWithout, setTriedWithout] = useState(false);
  const showHint = triedWithout && !accepted;

  return (
    <div className="flex w-full flex-col items-start gap-1.5 text-left text-sm">
      <label className="flex items-start gap-2">
        <input
          type="checkbox"
          name="acceptTerms"
          required
          checked={accepted}
          onChange={(event) => onAcceptedChange(event.target.checked)}
          onInvalid={(event) => {
            event.preventDefault();
            event.currentTarget.focus();
            setTriedWithout(true);
          }}
          aria-describedby={showHint ? hintId : undefined}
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
      <p id={hintId} className="text-amber-200/90 empty:hidden" aria-live="polite">
        {showHint ? t("acceptTermsHint") : null}
      </p>
    </div>
  );
}
