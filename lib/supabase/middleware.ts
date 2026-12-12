import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getPublicEnv } from "@/lib/env";
import { servedPathname } from "@/lib/i18n/served-path";
import { readAcceptedVersion } from "@/lib/supabase/accepted-version";
import { runAcceptanceGate } from "@/lib/legal/acceptance-gate";

/**
 * Refreshes the session, then holds a signed-in player who has not accepted the current CGU and
 * privacy version on the acceptance screen. Only page reads are held: a POST (a Server Action)
 * goes on, as a redirect would replay it on the screen. Visitors are never held.
 */
export async function updateSession(request: NextRequest, response: NextResponse) {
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

  const isPageRead = request.method === "GET" || request.method === "HEAD";
  // A redirect of the locale middleware (`/` to `/fr`) is not a page: the next request is held.
  if (!user || !isPageRead || response.headers.has("location")) return response;

  const heldAt = await runAcceptanceGate(
    {
      pathname: servedPathname(
        response.headers.get("x-middleware-rewrite"),
        request.url,
        request.nextUrl.pathname,
      ),
      search: request.nextUrl.search,
      userId: user.id,
    },
    {
      readAcceptedVersion: (userId) => readAcceptedVersion(supabase, userId),
      logError: (error) => console.error("Reading the accepted version failed.", error),
    },
  );
  if (!heldAt) return response;

  const redirect = NextResponse.redirect(new URL(heldAt, request.url));
  // The refreshed session must reach the browser on this response too.
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  return redirect;
}
