import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !key) {
  throw new Error(
    "Env Supabase belum lengkap: cek NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY di .env.local"
  );
}

// Klien UTAMA (dengan sesi tersimpan di browser untuk AuthGuard & Admin CRUD)
export const supabase = createClient(url, key, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

// Klien PUBLIK (stateless/anon, tanpa menyentuh storage sesi browser)
export const supabasePublic = createClient(url, key, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});