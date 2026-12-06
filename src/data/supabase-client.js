// Fabrique du client Supabase, partagée par le portail et par les applis (même origine = même session).
// Chargement à la demande : le mode démonstration ne télécharge rien.

const SUPABASE_ESM = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
let cached = null;

function fetchWithTimeout(timeoutMs) {
  return (url, options = {}) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    return fetch(url, { ...options, signal: options.signal ?? ctrl.signal }).finally(() => clearTimeout(timer));
  };
}

export async function createSupabase(config) {
  if (cached) return cached;
  const { createClient } = await import(SUPABASE_ESM);
  cached = createClient(config.SUPABASE_URL, config.SUPABASE_ANON_KEY, {
    global: { fetch: fetchWithTimeout(config.REQUEST_TIMEOUT_MS) },
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  return cached;
}
