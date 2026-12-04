import { Evento } from "./evento.js";
import { MetodoPago } from "./metodoPago.js";
import { Tarjeta } from "./tarjeta.js";
import { supabase } from "./supabase.js";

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

function iniciarApp() {
  navigate("evento");
}

iniciarApp();
