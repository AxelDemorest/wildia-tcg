import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { ReferralSection } from "@/components/profile/referral-section";
import { PLAYER_ID_RE } from "@/lib/profiles/hub";
import { getUser } from "@/server/auth/require-user";
import { getOwnReferralCode } from "@/server/referral/queries";

type Props = { params: Promise<{ locale: string; id: string }> };

export default async function PlayerReferralPage({ params }: Props) {
  const { locale, id } = await params;
  setRequestLocale(locale);

  if (!PLAYER_ID_RE.test(id)) notFound();

  const viewer = await getUser();
  if (viewer?.id !== id) notFound();

  const code = await getOwnReferralCode(id);

  return <ReferralSection code={code} />;
}
