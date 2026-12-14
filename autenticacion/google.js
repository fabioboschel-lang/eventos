import { usuariosSupabase } from "../Usuariossupabase.js";
import { retornoGoogle } from "../BDC/contextoVenta.js";

export function inicializarGoogle() {
  const boton = document.getElementById("googleBtn");
  if (!boton) return;

  boton.addEventListener("click", async () => {
    boton.disabled = true;
    try {
      const { error } = await usuariosSupabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: retornoGoogle(new URL(window.location.href)) }
      });
      if (error) throw error;
    } catch {
      boton.disabled = false;
      alert("No se pudo iniciar sesión.");
    }
  });
}
