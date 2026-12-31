import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import {
  imageRemotePatterns,
  isLocalSupabaseUrl,
  normalizeSupabaseUrl,
} from "./lib/images/remote-patterns.ts";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

// Local Supabase (`npx supabase start`) serves card art from 127.0.0.1, which next/image
// rejects unless the host is listed and local IPs are allowed. Only applies to that URL.
const supabaseUrl = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
const isLocalSupabase = isLocalSupabaseUrl(supabaseUrl);

const nextConfig: NextConfig = {
  experimental: {
    agentUpgrade: "security",
    // Card-art originals travel as Server Action bodies (20 MB); multipart adds a little overhead.
    serverActions: {
      bodySizeLimit: "21mb",
    },
  },
  // Local Supabase and some bookmarks use 127.0.0.1 while `next dev` binds as localhost.
  // Without this, Server Actions (login, etc.) silently no-op from 127.0.0.1.
  allowedDevOrigins: ["127.0.0.1"],
  images: {
    remotePatterns: imageRemotePatterns(supabaseUrl),
    dangerouslyAllowLocalIP: isLocalSupabase,
  },
  turbopack: {
    rules: {
      // `import text from "./file.md?raw"` gives the file content as a string.
      "*.md": { condition: { query: "?raw" }, type: "raw" },
    },
  },
  webpack: (config) => {
    // Legal pages import Markdown with `?raw`. Webpack is required for production
    // builds on Hostinger, whose glibc cannot load Turbopack's native bindings.
    config.module.rules.push({
      test: /\.md$/,
      resourceQuery: /raw/,
      type: "asset/source",
    });
    return config;
  },
};

export default withNextIntl(nextConfig);
