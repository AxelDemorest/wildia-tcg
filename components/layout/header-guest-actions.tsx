import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { headerControlClass } from "@/components/layout/header-dropdown";
import { Link } from "@/i18n/navigation";
import { MOCK_AVATAR_PATH } from "@/lib/profiles/mock-avatar";

export async function HeaderGuestActions() {
  const t = await getTranslations("Home");

  return (
    <>
      <Link
        href="/login"
        className="hidden text-sm font-medium text-muted transition hover:text-white sm:inline"
      >
        {t("login")}
      </Link>
      <Link
        href="/signup"
        className="hidden h-9 items-center rounded-md bg-white/[0.04] px-4 text-sm font-semibold text-foreground transition hover:bg-white/[0.06] sm:inline-flex"
      >
        {t("signup")}
      </Link>
      <Link
        href="/login"
        className={headerControlClass}
        aria-label={t("login")}
      >
        <Image src={MOCK_AVATAR_PATH} alt="" fill sizes="36px" className="object-cover" priority />
      </Link>
    </>
  );
}
