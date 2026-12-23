import createIntlMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "@/i18n/routing";
import { isMaintenanceMode } from "@/lib/env";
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

  // Coming-soon mode is read from the database and lets a super administrateur through: it runs
  // once the session tells who is asking.
  return updateSession(request, intlResponse, localeCookie);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|api/site-stats$|.*\\.(?:svg|png|jpg|jpeg|gif|webp|xml|txt|[mM][pP]3)$).*)",
  ],
};
