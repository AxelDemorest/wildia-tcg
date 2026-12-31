import { AVATAR_REMOTE_PATTERNS } from "../profiles/avatar-hosts.ts";

const CARD_ART_PATH = "/storage/v1/object/public/card-art/**";

/** Strip a trailing slash so local URL matching and path joins stay stable. */
export function normalizeSupabaseUrl(supabaseUrl: string | undefined): string {
  return supabaseUrl?.replace(/\/$/, "") ?? "";
}

/** Local Supabase (`npx supabase start`) serves card art from 127.0.0.1 or localhost. */
export function isLocalSupabaseUrl(supabaseUrl: string): boolean {
  return /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(supabaseUrl);
}

/**
 * Hosts `/_next/image` may fetch. Shared by `next.config.ts` and `tests/next-config.test.ts`.
 * Kept out of `next.config.ts` so production type-checking does not import that file:
 * Hostinger replaces it with a generated wrapper before `next build`.
 */
export function imageRemotePatterns(supabaseUrl: string | undefined) {
  const normalized = normalizeSupabaseUrl(supabaseUrl);
  return [
    ...AVATAR_REMOTE_PATTERNS,
    {
      protocol: "https" as const,
      hostname: "**.supabase.co",
      pathname: CARD_ART_PATH,
    },
    ...(isLocalSupabaseUrl(normalized) ? [new URL(`${normalized}${CARD_ART_PATH}`)] : []),
  ];
}
