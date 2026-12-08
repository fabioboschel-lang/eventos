import { usuariosSupabase } from "../Usuariossupabase.js";

export function inicializarGoogle(container) {
  const googleBtn = container.querySelector("#googleBtn");
  const estado = container.querySelector("#autenticacionEstado");

  googleBtn.addEventListener("click", async () => {
    googleBtn.disabled = true;
    estado.textContent = "Abriendo Google…";

    try {
      const redirectTo = window.location.origin + window.location.pathname + window.location.hash;
      const { error } = await usuariosSupabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo }
      });

      if (error) throw error;
    } catch {
      estado.textContent = "No pudimos abrir Google. Volvé a intentar.";
      googleBtn.disabled = false;
    }
  });
}
