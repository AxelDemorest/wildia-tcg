import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { runComingSoonGate } from "@/lib/coming-soon/gate";
import { getPublicEnv } from "@/lib/env";
import { servedPathname } from "@/lib/i18n/served-path";
import { runAcceptanceGate } from "@/lib/legal/acceptance-gate";
import { readAcceptedVersion } from "@/lib/supabase/accepted-version";
import { createServiceClient } from "@/lib/supabase/admin";
import { isComingSoon } from "@/lib/supabase/site-settings";
import { readTeamRole } from "@/lib/supabase/team-role";

/** A redirect that still carries the session refreshed on `response`. */
function redirectWithSession(to: string, request: NextRequest, response: NextResponse) {
  const redirect = NextResponse.redirect(new URL(to, request.url));
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  return redirect;
}

/**
 * Refreshes the session, then runs the gates that depend on who is asking:
 * - coming-soon mode (site_settings) sends every request but a super administrateur's to the
 *   coming-soon page, whatever its method;
 * - a signed-in player who has not accepted the current CGU and privacy version is held on the
 *   acceptance screen. Only page reads are held: a POST (a Server Action) goes on, as a redirect
 *   would replay it on the screen. Visitors are never held.
 */
export async function updateSession(
  request: NextRequest,
  response: NextResponse,
  localeCookie: string | undefined,
) {
  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY } = getPublicEnv();

  const supabase = createServerClient(NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // A path next-intl redirects (no locale: `/`, `/boosters`) has no rewrite, so it is judged as
  // typed; only a rewritten path is judged where it really lands.
  const pathname = servedPathname(
    response.headers.get("x-middleware-rewrite"),
    request.url,
    request.nextUrl.pathname,
  );

  const comingSoonAt = await runComingSoonGate(
    { pathname, localeCookie, userId: user?.id ?? null },
    {
      isComingSoon,
      readTeamRole: (userId) => readTeamRole(createServiceClient(), userId),
      logError: (error) =>
        console.error("Reading the team role failed; coming-soon mode applies.", error),
    },
  );
  if (comingSoonAt) return redirectWithSession(comingSoonAt, request, response);

  const isPageRead = request.method === "GET" || request.method === "HEAD";
  // A redirect of the locale middleware (`/` to `/fr`) is not a page: the next request is held.
  if (!user || !isPageRead || response.headers.has("location")) return response;

  const heldAt = await runAcceptanceGate(
    { pathname, search: request.nextUrl.search, userId: user.id },
    {
      readAcceptedVersion: (userId) => readAcceptedVersion(supabase, userId),
      logError: (error) => console.error("Reading the accepted version failed.", error),
    },
  );
  return heldAt ? redirectWithSession(heldAt, request, response) : response;
}
