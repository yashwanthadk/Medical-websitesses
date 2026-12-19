import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null = null;
let cachedConfigKey = '';

function isValidSupabaseUrl(raw: string | undefined): raw is string {
  if (!raw) return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.hostname === 'localhost';
  } catch {
    return false;
  }
}

function isSafePublishableKey(raw: string | undefined): raw is string {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('MY_')) return false;
  // Never allow secret/service-role keys in the browser client
  if (trimmed.startsWith('sb_secret_')) return false;
  return true;
}

function readBuildTimeEnv(): { url: string | null; key: string | null } {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined;
  if (isValidSupabaseUrl(url) && isSafePublishableKey(key)) {
    return { url: url.trim(), key: key.trim() };
  }
  return { url: null, key: null };
}

export function configureSupabase(
  url: string | null | undefined,
  publishableKey: string | null | undefined,
): SupabaseClient | null {
  if (!isValidSupabaseUrl(url ?? undefined) || !isSafePublishableKey(publishableKey ?? undefined)) {
    return getSupabaseClient();
  }
  const cleanUrl = (url as string).trim();
  const cleanKey = (publishableKey as string).trim();
  const nextConfigKey = `${cleanUrl}::${cleanKey.slice(0, 12)}`;
  if (cachedClient && cachedConfigKey === nextConfigKey) {
    return cachedClient;
  }
  cachedClient = createClient(cleanUrl, cleanKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  cachedConfigKey = nextConfigKey;
  return cachedClient;
}

export function getSupabaseClient(): SupabaseClient | null {
  if (cachedClient) return cachedClient;
  const env = readBuildTimeEnv();
  if (env.url && env.key) {
    return configureSupabase(env.url, env.key);
  }
  return null;
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseClient() !== null;
}
