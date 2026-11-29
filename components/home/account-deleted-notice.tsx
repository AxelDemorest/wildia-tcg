import { useTranslations } from "next-intl";

/** Tells a player who has just deleted their account that it is done. */
export function AccountDeletedNotice() {
  const t = useTranslations("AccountDeletion");

  return (
    <p
      className="rounded-xl border border-white/15 bg-white/[0.04] px-4 py-3 text-sm text-foreground"
      role="status"
    >
      {t("deletedNotice")}
    </p>
  );
}
