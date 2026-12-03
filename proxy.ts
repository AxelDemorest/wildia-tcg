import createIntlMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "@/i18n/routing";
import { isMaintenanceMode } from "@/lib/env";
import { maintenanceRewritePath } from "@/lib/maintenance/rewrite";
import { updateSession } from "@/lib/supabase/middleware";

const intlMiddleware = createIntlMiddleware(routing);

export default async function proxy(request: NextRequest) {
  if (isMaintenanceMode()) {
    const target = maintenanceRewritePath(
      request.nextUrl.pathname,
      request.cookies.get("NEXT_LOCALE")?.value,
    );
    if (target) {
      const url = request.nextUrl.clone();
      url.pathname = target;
      url.search = "";
      return NextResponse.rewrite(url, {
        status: 503,
        headers: { "Retry-After": "3600" },
      });
    }

    // The maintenance screen must render even when Supabase is the thing being worked on.
    const intlResponse = intlMiddleware(request);
    intlResponse.headers.set("x-pathname", request.nextUrl.pathname);
    return intlResponse;
  }

  const intlResponse = intlMiddleware(request);
  intlResponse.headers.set("x-pathname", request.nextUrl.pathname);
  return updateSession(request, intlResponse);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
