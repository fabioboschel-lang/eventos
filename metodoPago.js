import {
  obtenerContextoCompra,
  continuarConMercadoPago
} from "./BDC/LOGICbdc.js";

import { navigate, volver } from "./router.js";
import { formatearImporte } from "./BDC/ticketsDB.js";

export function MetodoPago(app) {
  const compra = obtenerContextoCompra();

  if (!compra || !compra.tickets.length) {
    navigate("evento");
    return;
  }

  app.innerHTML = `
    <main class="metodo-pago-page">
      <section class="metodo-pago-panel">
        <button class="metodo-pago-back" id="volverEvento" type="button">
          ← Volver al evento
        </button>

        <header class="metodo-pago-header">
          <h1>Elegí tu método de pago</h1>
        </header>

        <section class="metodo-pago-resumen">
          <h2>Resumen de compra</h2>
          <div id="metodoResumen"></div>
          <div class="metodo-pago-total">
            <span>Total</span>
            <strong>${formatearImporte(compra.total)}</strong>
          </div>
        </section>

        <section class="metodo-pago-opciones" aria-label="Métodos de pago">
          <button class="metodo-pago-opcion seleccionado" id="opcionMercadoPago" type="button" aria-pressed="true">
            <span class="metodo-pago-radio"></span>
            <span class="metodo-pago-opcion-texto">
              <strong>Mercado Pago</strong>
              <small>Pagá desde tu cuenta de Mercado Pago.</small>
            </span>
          </button>

          <button class="metodo-pago-opcion" id="opcionTarjeta" type="button" aria-pressed="false">
            <span class="metodo-pago-radio"></span>
            <span class="metodo-pago-opcion-texto">
              <strong>Tarjeta de crédito o débito</strong>
              <small>Pago con tarjeta desde esta página.</small>
            </span>
          </button>
        </section>

        <p class="metodo-pago-aviso" id="avisoMetodo" aria-live="polite"></p>

        <button class="metodo-pago-continuar" id="continuarPago" type="button">
          Continuar
        </button>
      </section>
    </main>
  `;

  const resumen = app.querySelector("#metodoResumen");
  for (const ticket of compra.tickets) {
    const fila = document.createElement("div");
    fila.className = "metodo-pago-ticket";
    fila.innerHTML = "<div><strong></strong><span></span></div><strong></strong>";
    fila.querySelector("div strong").textContent = ticket.tipo;
    fila.querySelector("span").textContent =
      `${ticket.cantidad} ${ticket.cantidad === 1 ? "entrada" : "entradas"}`;
    fila.lastElementChild.textContent = formatearImporte(ticket.subtotal);
    resumen.append(fila);
  }

  const mercadoPago = document.getElementById("opcionMercadoPago");
  const tarjeta = document.getElementById("opcionTarjeta");
  const continuar = document.getElementById("continuarPago");
  const aviso = document.getElementById("avisoMetodo");

  const regreso = app.querySelector("#volverEvento");
  let metodoSeleccionado = "mercado_pago";

  function mostrarEstado() {
    const procesando = Boolean(compra.operacion);
    const bloqueado = procesando || Boolean(compra.resultado);
    mercadoPago.disabled = tarjeta.disabled = continuar.disabled = bloqueado;
    regreso.disabled = procesando;
    continuar.textContent = procesando ? "Procesando…" : "Continuar";
    if (compra.resultado) aviso.textContent = compra.resultado.mensaje;
  }

  if (compra.operacion) {
    aviso.textContent = "Estamos procesando tu solicitud de pago…";
    compra.operacion.finally(() => {
      if (aviso.isConnected) {
        aviso.textContent = "";
        mostrarEstado();
      }
    });
  }

  mostrarEstado();

  const seleccionar = (metodo) => {
    metodoSeleccionado = metodo;
    const esMercadoPago = metodo === "mercado_pago";

    mercadoPago.classList.toggle("seleccionado", esMercadoPago);
    tarjeta.classList.toggle("seleccionado", !esMercadoPago);
    mercadoPago.setAttribute("aria-pressed", String(esMercadoPago));
    tarjeta.setAttribute("aria-pressed", String(!esMercadoPago));

    aviso.textContent = "";
    continuar.disabled = false;
    continuar.textContent = "Continuar";
  };

  mercadoPago.addEventListener("click", () => seleccionar("mercado_pago"));
  tarjeta.addEventListener("click", () => seleccionar("tarjeta"));
  continuar.addEventListener("click", async () => {
    if (compra.operacion || compra.resultado) return;
    if (metodoSeleccionado === "tarjeta") {
      navigate("tarjeta");
      return;
    }

    aviso.textContent = "Abriendo Mercado Pago…";
    compra.operacion = continuarConMercadoPago(compra)
      .then((destino) => {
        if (aviso.isConnected) window.location.assign(destino);
      })
      .catch(() => {
        aviso.textContent = "No pudimos abrir Mercado Pago. Volvé a intentar.";
      })
      .finally(() => {
        compra.operacion = null;
        mostrarEstado();
      });
    mostrarEstado();
    await compra.operacion;
  });

  regreso.addEventListener("click", () => volver("evento"));
}
