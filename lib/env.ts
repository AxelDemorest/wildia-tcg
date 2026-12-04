import { z } from "zod";

const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
});

const envFlag = (value: string | undefined) => value === "true" || value === "1";

const serverEnvSchema = publicEnvSchema.extend({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  ENABLE_DEV_GRANTS: z.string().optional().transform(envFlag),
  MAINTENANCE_MODE: z.string().optional().transform(envFlag),
  COMING_SOON_MODE: z.string().optional().transform(envFlag),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

export function getPublicEnv(): PublicEnv {
  return publicEnvSchema.parse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });
}

/** Validates server env at call time (not at import). */
export function getServerEnv() {
  return serverEnvSchema.parse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    ENABLE_DEV_GRANTS: process.env.ENABLE_DEV_GRANTS,
    MAINTENANCE_MODE: process.env.MAINTENANCE_MODE,
    COMING_SOON_MODE: process.env.COMING_SOON_MODE,
  });
}

export function isDevGrantsEnabled(): boolean {
  return getServerEnv().ENABLE_DEV_GRANTS === true;
}

/**
 * Reads the flag directly so the maintenance screen still renders when the rest of the
 * server env (Supabase keys) cannot be parsed.
 */
export function isMaintenanceMode(): boolean {
  return envFlag(process.env.MAINTENANCE_MODE);
}

/** Same direct read as maintenance: the gate must work even if other server env fails to parse. */
export function isComingSoonMode(): boolean {
  return envFlag(process.env.COMING_SOON_MODE);
}
