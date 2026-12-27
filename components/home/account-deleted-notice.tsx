"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { ACCOUNT_DELETED_NOTICE } from "@/lib/account/delete-account";

/**
 * Tells a player who has just deleted their account that it is done. The home page is served
 * from cache, so the browser reads `?notice=` in the address: keep it under a `Suspense`.
 */
export function AccountDeletedNotice() {
  const t = useTranslations("AccountDeletion");
  const notice = useSearchParams().get("notice");
  if (notice !== ACCOUNT_DELETED_NOTICE) return null;

  return (
    <p className="rounded-xl bg-white/[0.04] px-4 py-3 text-sm text-foreground" role="status">
      {t("deletedNotice")}
    </p>
  );
}
