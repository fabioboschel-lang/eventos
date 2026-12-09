import { supabase } from "../supabase.js";

export { formatearImporte, guardarSeleccion, mostrarTickets } from "../vista-evento/entradas.js";

export async function obtenerTickets(eventId) {
  try {
    const { data, error } = await supabase
      .from("ticketsdate")
      .select("id, eventid, nombre, precio, limite, orden")
      .eq("eventid", eventId)
      .order("orden", { ascending: true })
      .order("id", { ascending: true });

    return error ? null : (data ?? []);
  } catch {
    return null;
  }
}
