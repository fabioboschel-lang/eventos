import { supabase } from "./supabase.js";

export async function obtenerEvento(id) {
  const { data, error } = await supabase
    .from("Eventos")
    .select('id, nombre, imagen, descripcion, ubicacion, fecha, "ID usuario"')
    .eq("id", id)
    .maybeSingle();

  if (error) throw error;
  return data;
}
