import { obtenerEventoID } from "./eventoID.js";
import { supabase } from "./supabase.js";

export async function obtenerSocioID() {
  const eventoID = obtenerEventoID();

  if (!eventoID) {
    console.error("No se pudo obtener el ID del evento.");
    return null;
  }

  const { data, error } = await supabase
    .from("Eventos")
    .select('"ID usuario"')
    .eq("id", eventoID)
    .maybeSingle();

  if (error) {
    console.error("Error obteniendo el socio del evento:", error);
    return null;
  }

  if (!data || !data["ID usuario"]) {
    console.error("No se encontró el socio asociado al evento.");
    return null;
  }

  return data["ID usuario"];
}
