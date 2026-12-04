import createIntlMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "@/i18n/routing";
import { comingSoonRedirectPath } from "@/lib/coming-soon/gate";
import { isComingSoonMode, isMaintenanceMode } from "@/lib/env";
import { servedPathname } from "@/lib/i18n/served-path";
import { maintenanceRewritePath } from "@/lib/maintenance/rewrite";
import { updateSession } from "@/lib/supabase/middleware";

const intlMiddleware = createIntlMiddleware(routing);

export default async function proxy(request: NextRequest) {
  const localeCookie = request.cookies.get("NEXT_LOCALE")?.value;

  if (isMaintenanceMode()) {
    const target = maintenanceRewritePath(request.nextUrl.pathname, localeCookie);
    if (target) {
      const url = request.nextUrl.clone();
      url.pathname = target;
      url.search = "";
      // Keep 200: a 503 rewrite is replaced by Vercel's platform error page.
      return NextResponse.rewrite(url);
    }

    // The maintenance screen must render even when Supabase is the thing being worked on.
    const intlResponse = intlMiddleware(request);
    intlResponse.headers.set("x-pathname", request.nextUrl.pathname);
    return intlResponse;
  }

  const intlResponse = intlMiddleware(request);
  intlResponse.headers.set("x-pathname", request.nextUrl.pathname);

  if (isComingSoonMode()) {
    // A path next-intl redirects (no locale: `/`, `/boosters`) has no rewrite, so it is judged as
    // typed and sent to coming-soon straight away, as before; only a rewritten path is judged
    // where it really lands.
    const servedPath = servedPathname(
      intlResponse.headers.get("x-middleware-rewrite"),
      request.url,
      request.nextUrl.pathname,
    );
    const target = comingSoonRedirectPath(servedPath, localeCookie);
    if (target) {
      const url = request.nextUrl.clone();
      url.pathname = target;
      url.search = "";
      return NextResponse.redirect(url);
    }
  }

  return updateSession(request, intlResponse);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
