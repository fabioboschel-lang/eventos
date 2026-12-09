import { supabase } from "./supabase.js";
import { consultarApariencia } from "./vista-evento/sociostyle.js";

export async function consultarSocioStyle(eventId) {
  try {
    const { estilo } = await consultarApariencia(supabase, eventId);
    return estilo;
  } catch {
    return null;
  }
}
