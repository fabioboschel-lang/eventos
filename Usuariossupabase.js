import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm";
import { compradores } from "./config.js";

export const usuariosSupabase = createClient(compradores.url, compradores.clave, {
  auth: {
    flowType: "pkce",
    persistSession: true,
    detectSessionInUrl: true
  }
});

export const authInicializada = new Promise((resolve) => {
  const { data: { subscription } } = usuariosSupabase.auth.onAuthStateChange((event, session) => {
    if (event === "INITIAL_SESSION") {
      subscription.unsubscribe();
      resolve(session);
    }
  });
});
