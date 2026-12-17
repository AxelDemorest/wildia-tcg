import { redirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { safeReturnTo } from "@/lib/auth/return-to";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string | string[]; returnTo?: string | string[] }>;
};

/** French slug alias for `/login` (legacy links and bookmarks). */
export default async function ConnexionRedirectPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { next, returnTo: returnToParam } = await searchParams;
  const raw = typeof returnToParam === "string" ? returnToParam : typeof next === "string" ? next : undefined;
  const returnTo = safeReturnTo(raw, locale);
  const query =
    returnTo === `/${locale}` ? "" : `?returnTo=${encodeURIComponent(returnTo)}`;
  redirect(`/${locale}/login${query}`);
}