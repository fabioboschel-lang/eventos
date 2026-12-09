import { autenticacion } from "./autenticacion/autenticacionhtml.js";
import { inicializarGoogle } from "./autenticacion/google.js";
import { aplicarApariencia, cargarDatos, vistaEventoHTML } from "./vista-evento/vista.js";
import { resolverApariencia } from "./vista-evento/apariencia.js";
import { inicializarCompra } from "./BDC/LOGICbdc.js";
import { obtenerEventoID } from "./eventoID.js";
import { obtenerEvento } from "./eventosDB.js";
import { consultarSocioStyle } from "./sociostyle.js";
import { obtenerTickets, mostrarTickets } from "./BDC/ticketsDB.js";

export async function Evento(app, signal) {
  app.innerHTML = `
    <main class="evento-pagina">
      <p id="eventoLoading" class="evento-loading" role="status">Cargando evento…</p>
      ${vistaEventoHTML(autenticacion)}
      <div id="eventoError" class="evento-error" hidden>
        <p role="alert"></p>
        <button type="button" id="eventoReintentar" hidden>Volver a intentar</button>
      </div>
    </main>
  `;

  const loading = app.querySelector("#eventoLoading");
  const container = app.querySelector("#eventoContainer");
  const estado = app.querySelector("#eventoError");
  const reintentar = estado.querySelector("button");
  const eventId = obtenerEventoID();
  reintentar.addEventListener("click", () => Evento(app, signal));

  function mostrarError(mensaje, permiteReintentar = false) {
    loading.hidden = true;
    estado.querySelector("p").textContent = mensaje;
    reintentar.hidden = !permiteReintentar;
    estado.hidden = false;
  }

  if (!eventId) {
    mostrarError("El enlace del evento está incompleto.");
    return;
  }

  try {
    const [evento, estilo, tickets] = await Promise.all([
      obtenerEvento(eventId),
      consultarSocioStyle(eventId),
      obtenerTickets(eventId)
    ]);
    if (signal?.aborted) return;

    if (!evento) {
      mostrarError("No se encontró este evento.");
      return;
    }

    cargarDatos(container, evento);
    aplicarApariencia(container, resolverApariencia(estilo));
    const seleccion = mostrarTickets(container, eventId, tickets);
    inicializarCompra(container, evento, eventId, seleccion);
    inicializarGoogle(container);
    loading.hidden = true;
    container.hidden = false;
  } catch {
    if (!signal?.aborted) {
      mostrarError("No pudimos cargar el evento. Revisá tu conexión e intentá de nuevo.", true);
    }
  }
}
