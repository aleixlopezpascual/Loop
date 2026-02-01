import { createClient } from "@supabase/supabase-js";

const isTestEnv = import.meta.env.MODE === "test" || process.env.NODE_ENV === "test";

const supabaseUrl =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined) ??
  (isTestEnv ? "http://localhost" : "");
const supabaseKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? (isTestEnv ? "test" : "");

const isValidSupabaseUrl = isTestEnv || /^https?:\/\//.test(supabaseUrl);

export const supabaseConfigError = (() => {
  if (isTestEnv) return "";
  if (!supabaseUrl) return "Supabase URL is missing. Set VITE_SUPABASE_URL.";
  if (!isValidSupabaseUrl) return "Supabase URL must start with http:// or https://.";
  if (!supabaseKey) return "Supabase anon key is missing. Set VITE_SUPABASE_ANON_KEY.";
  return "";
})();

export const isSupabaseConfigured = Boolean(
  supabaseUrl && supabaseKey && supabaseUrl !== "" && !supabaseConfigError
);

export const supabase =
  isSupabaseConfigured || isTestEnv ? createClient(supabaseUrl, supabaseKey) : null;
