import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

const host = typeof window === "undefined" ? "" : window.location.hostname;
const hostedPreview = host.endsWith(".vercel.app") && host !== "pakierniaux.vercel.app";
export const supabase = !hostedPreview && supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;
