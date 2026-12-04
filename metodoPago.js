import {
  obtenerContextoCompra,
  continuarConMercadoPago
} from "./BDC/LOGICbdc.js";

import { navigate } from "./router.js";

export function MetodoPago(app) {
  const compra = obtenerContextoCompra();

  if (!compra || !compra.tickets.length) {
    navigate("evento");
    return;
  }

  const formatoMoneda = (valor) =>
    new Intl.NumberFormat("es-AR", {
      style: "currency",
      currency: "ARS",
      maximumFractionDigits: 0
    }).format(valor);

  const filas = compra.tickets.map((ticket) => `
    <div class="metodo-pago-ticket">
      <div>
        <strong>${ticket.tipo}</strong>
        <span>${ticket.cantidad} ${ticket.cantidad === 1 ? "entrada" : "entradas"}</span>
      </div>
      <strong>${formatoMoneda(ticket.subtotal)}</strong>
    </div>
  `).join("");

  app.innerHTML = `
    <main class="metodo-pago-page">
      <section class="metodo-pago-panel">
        <button class="metodo-pago-back" id="volverEvento" type="button">
          ← Volver al evento
        </button>

        <header class="metodo-pago-header">
          <p class="metodo-pago-eyebrow">ÚLTIMO PASO</p>
          <h1>Elegí tu método de pago</h1>
          <p>Seleccioná cómo querés pagar tus entradas.</p>
        </header>

        <section class="metodo-pago-resumen">
          <h2>Resumen de compra</h2>
          ${filas}
          <div class="metodo-pago-total">
            <span>Total</span>
            <strong>${formatoMoneda(compra.total)}</strong>
          </div>
        </section>

        <section class="metodo-pago-opciones" aria-label="Métodos de pago">
          <button class="metodo-pago-opcion seleccionado" id="opcionMercadoPago" type="button" aria-pressed="true">
            <span class="metodo-pago-radio"></span>
            <span class="metodo-pago-opcion-texto">
              <strong>Mercado Pago</strong>
              <small>Pagá desde tu cuenta de Mercado Pago.</small>
            </span>
            <span class="metodo-pago-marca">MP</span>
          </button>

          <button class="metodo-pago-opcion" id="opcionTarjeta" type="button" aria-pressed="false">
            <span class="metodo-pago-radio"></span>
            <span class="metodo-pago-opcion-texto">
              <strong>Tarjeta de crédito o débito</strong>
              <small>Pago con tarjeta desde esta página.</small>
            </span>
            <span class="metodo-pago-tarjetas">VISA · MC</span>
          </button>
        </section>

        <p class="metodo-pago-aviso" id="avisoMetodo" aria-live="polite"></p>

        <button class="metodo-pago-continuar" id="continuarPago" type="button">
          Continuar
        </button>
      </section>
    </main>
  `;

  const mercadoPago = document.getElementById("opcionMercadoPago");
  const tarjeta = document.getElementById("opcionTarjeta");
  const continuar = document.getElementById("continuarPago");
  const aviso = document.getElementById("avisoMetodo");

  let metodoSeleccionado = "mercado_pago";

  const seleccionar = (metodo) => {
    metodoSeleccionado = metodo;
    const esMercadoPago = metodo === "mercado_pago";

    mercadoPago.classList.toggle("seleccionado", esMercadoPago);
    tarjeta.classList.toggle("seleccionado", !esMercadoPago);
    mercadoPago.setAttribute("aria-pressed", String(esMercadoPago));
    tarjeta.setAttribute("aria-pressed", String(!esMercadoPago));

    aviso.textContent = esMercadoPago
      ? ""
      : "El pago con tarjeta todavía no está disponible.";
    continuar.disabled = !esMercadoPago;
    continuar.textContent = esMercadoPago ? "Continuar" : "Próximamente";
  };

  mercadoPago.addEventListener("click", () => seleccionar("mercado_pago"));
  tarjeta.addEventListener("click", () => seleccionar("tarjeta"));
  continuar.addEventListener("click", () => {
    if (metodoSeleccionado === "mercado_pago") {
      continuarConMercadoPago();
    }
  });

  document.getElementById("volverEvento").addEventListener("click", () => {
    navigate("evento");
  });
}
