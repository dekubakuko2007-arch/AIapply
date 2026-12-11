import { createBrowserClient } from "@supabase/ssr";
let browserClient: ReturnType<typeof createBrowserClient> | null = null;
export function getSupabaseBrowserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  if (typeof window === "undefined") return createBrowserClient(url, key);
  if (!browserClient) browserClient = createBrowserClient(url, key);
  return browserClient;
}
