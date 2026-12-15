export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return false;
  if (
    url.includes("your-project-ref") ||
    anonKey.includes("your-supabase-anon-key")
  ) {
    return false;
  }
  return url.startsWith("http://") || url.startsWith("https://");
}

export function isLocalBackendEnabled(): boolean {
  return process.env.OFFSCRIPT_DATA_BACKEND === "local";
}

export function getDataBackendMode(): "supabase" | "local" | "unconfigured" {
  if (isLocalBackendEnabled()) return "local";
  if (isSupabaseConfigured()) return "supabase";
  return "unconfigured";
}

export function getAllowedEmailDomains(): string[] {
  const raw = process.env.ALLOWED_EMAIL_DOMAINS ?? "nitj.ac.in";
  return raw
    .split(",")
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);
}
