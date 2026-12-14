import { usuariosSupabase } from "./Usuariossupabase.js";

export async function obtenerUsuarioID() {
  const { data, error } = await usuariosSupabase.auth.getSession();
  return error ? null : data?.session?.user?.id ?? null;
}
