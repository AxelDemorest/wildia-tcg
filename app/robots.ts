import type { MetadataRoute } from "next";
import { robotsDisallowPaths } from "@/lib/seo/robots-rules";
import { PRODUCTION_SITE_URL, siteUrl } from "@/lib/seo/site";

export default function robots(): MetadataRoute.Robots {
  const origin = siteUrl();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: robotsDisallowPaths(),
    },
    sitemap: `${origin}/sitemap.xml`,
    host: origin === PRODUCTION_SITE_URL ? PRODUCTION_SITE_URL : origin,
  };
}
