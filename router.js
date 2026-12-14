import { Evento } from "./evento.js";
import { MetodoPago } from "./metodoPago.js";
import { Tarjeta } from "./tarjeta.js";
import { supabase } from "./supabase.js";

import { leerRutaEvento } from "./eventoID.js";
import { resolverEnlace, restaurarRetorno } from "./BDC/contextoVenta.js";

const app = document.getElementById("app");

const routes = {
  evento: Evento,
  metodoPago: MetodoPago,
  tarjeta: Tarjeta
};

export function navigate(route) {
  const screen = routes[route];

  if (!screen) {
    console.error("Ruta inexistente:", route);
    return;
  }

  screen(app);
}

export { supabase };

async function iniciarApp() {
  const url = new URL(window.location.href);
  restaurarRetorno(url);
  const corto = /^#\/v\/([A-Za-z0-9]{7})$/.exec(url.hash);
  if (corto) {
    try {
      const { data, error } = await supabase.rpc("vendedores_evento", { p_token: corto[1] });
      if (error) throw error;
      if (!data) {
        app.textContent = "Este enlace ya no está disponible. Pedí uno nuevo al vendedor.";
        return;
      }
      url.hash = `/evento/${data}?v=${corto[1]}`;
    } catch {
      app.textContent = "No se pudo consultar el enlace. Volvé a cargar la página.";
      return;
    }
  }
  const { id, vendedor } = leerRutaEvento(url.hash);
  if (id && vendedor !== null) url.hash = `/evento/${id}`;
  if (url.href !== window.location.href) history.replaceState(history.state, "", url);
  if (id && vendedor !== null) await resolverEnlace(supabase, id, vendedor);
  navigate("evento");
}

// Un enlace abierto en la misma pestaña también debe reiniciar el carrito
// y la pantalla de pago para no mezclar eventos.
window.addEventListener("hashchange", () => window.location.reload());
void iniciarApp();
