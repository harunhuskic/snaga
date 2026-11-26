import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";

const networkTimeout = 15000;

export const cloudFetch: typeof fetch = (input, init) => {
  const caller =
    init?.signal ?? (input instanceof Request ? input.signal : undefined);
  const timeout = AbortSignal.timeout(networkTimeout);
  const signal = caller ? AbortSignal.any([caller, timeout]) : timeout;
  // The deadline also covers reading a response body after its headers arrive.
  return fetch(input, { ...init, signal });
};
let client: SupabaseClient | undefined;
export function getCloudClient(): SupabaseClient | null {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (!url || !key) return null;
  client ??= createClient(url, key, { global: { fetch: cloudFetch } });
  return client;
}
