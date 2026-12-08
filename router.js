import { Evento } from "./evento.js";
import { MetodoPago } from "./metodoPago.js";
import { Tarjeta } from "./tarjeta.js";
import { obtenerEventoID } from "./eventoID.js";
import { obtenerContextoCompra } from "./BDC/LOGICbdc.js";

const app = document.getElementById("app");
const routes = { evento: Evento, metodoPago: MetodoPago, tarjeta: Tarjeta };
let controller;
let rutaActiva;
let eventoActivo;

function render() {
  const eventId = obtenerEventoID();
  const compra = obtenerContextoCompra();
  const destino = history.state?.checkoutRoute;
  const route = Object.hasOwn(routes, destino) && compra?.eventId === eventId
    ? destino : "evento";

  if (route === "evento" && destino) {
    history.replaceState(null, "");
  }

  if (route === rutaActiva && eventId === eventoActivo) return;
  controller?.abort();
  controller = new AbortController();
  rutaActiva = route;
  eventoActivo = eventId;
  routes[route](app, controller.signal);
  window.scrollTo(0, 0);
}

export function navigate(route) {
  if (!Object.hasOwn(routes, route) || route === rutaActiva) return;

  history.pushState({ checkoutRoute: route === "evento" ? null : route }, "");
  render();
}

export function volver(route) {
  if (history.state?.checkoutRoute) {
    history.back();
  } else {
    navigate(route);
  }
}

window.addEventListener("popstate", render);
window.addEventListener("hashchange", render);
render();
