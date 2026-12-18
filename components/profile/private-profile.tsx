import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/ui/page-header";
import { Link } from "@/i18n/navigation";

/** The page of a profile that is not public: no data of the profile, only a message and a way back. */
export async function PrivateProfile() {
  const t = await getTranslations("Profile.privatePage");

  return (
    <>
      <meta name="robots" content="noindex" />
      <PageHeader title={t("title")} subtitle={t("body")}>
        <Link href="/" className="text-sm font-semibold text-brand hover:underline">
          {t("back")}
        </Link>
      </PageHeader>
    </>
  );
}
