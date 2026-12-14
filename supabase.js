import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm";
import { ventas } from "./config.js";

export const supabase = createClient(ventas.url, ventas.clave, {
  // Los callbacks de Google corresponden únicamente al Auth de compradores.
  auth: { detectSessionInUrl: false, persistSession: false, autoRefreshToken: false }
});
