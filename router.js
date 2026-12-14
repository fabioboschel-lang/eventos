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
