import { obtenerContextoCompra } from "./BDC/LOGICbdc.js";
import { navigate } from "./router.js";
import { supabase } from "./supabase.js";
import { usuariosSupabase, authInicializada } from "./Usuariossupabase.js";

const MERCADO_PAGO_PUBLIC_KEY = "APP_USR-c92cedc2-0108-40f5-8368-c5a92bc6a41d";

let cardFormInstance = null;
let procesandoPago = false;

function cargarSDKMercadoPago() {
  if (window.MercadoPago) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const existente = document.querySelector('script[data-mercadopago-sdk="true"]');

    if (existente) {
      existente.addEventListener("load", resolve, { once: true });
      existente.addEventListener("error", reject, { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = "https://sdk.mercadopago.com/js/v2";
    script.async = true;
    script.dataset.mercadopagoSdk = "true";
    script.onload = resolve;
    script.onerror = () => reject(new Error("No se pudo cargar MercadoPago.js."));
    document.head.appendChild(script);
  });
}

function mostrarMensaje(elemento, mensaje, tipo = "error") {
  elemento.textContent = mensaje;
  elemento.dataset.tipo = tipo;
}

export async function Tarjeta(app) {
  const compra = obtenerContextoCompra();

  if (!compra || !Array.isArray(compra.tickets) || !compra.tickets.length) {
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
    <div class="tarjeta-resumen-fila">
      <span>${ticket.tipo} · ${ticket.cantidad} ${ticket.cantidad === 1 ? "entrada" : "entradas"}</span>
      <strong>${formatoMoneda(ticket.subtotal)}</strong>
    </div>
  `).join("");

  app.innerHTML = `
    <main class="tarjeta-page">
      <section class="tarjeta-panel">
        <button class="tarjeta-volver" id="volverMetodo" type="button">← Volver a métodos de pago</button>

        <header class="tarjeta-header">
          <p class="tarjeta-eyebrow">PAGO CON TARJETA</p>
          <h1>Datos de tu tarjeta</h1>
          <p>Ingresá los datos para completar la compra.</p>
        </header>

        <section class="tarjeta-resumen">
          <h2>Resumen</h2>
          ${filas}
          <div class="tarjeta-total">
            <span>Total</span>
            <strong>${formatoMoneda(compra.total)}</strong>
          </div>
        </section>

        <form id="form-checkout" class="tarjeta-form">
          <label for="form-checkout__cardholderName">Nombre del titular</label>
          <input type="text" id="form-checkout__cardholderName" autocomplete="cc-name" required />

          <label for="form-checkout__cardNumber">Número de tarjeta</label>
          <div class="tarjeta-campo-iframe" id="form-checkout__cardNumber"></div>

          <div class="tarjeta-dos-columnas">
            <div>
              <label for="form-checkout__expirationDate">Vencimiento</label>
              <div class="tarjeta-campo-iframe" id="form-checkout__expirationDate"></div>
            </div>
            <div>
              <label for="form-checkout__securityCode">Código de seguridad</label>
              <div class="tarjeta-campo-iframe" id="form-checkout__securityCode"></div>
            </div>
          </div>

          <label for="form-checkout__issuer">Banco/emisor</label>
          <select id="form-checkout__issuer" autocomplete="off">
            <option value="">Seleccioná el emisor</option>
          </select>

          <label for="form-checkout__installments">Cuotas</label>
          <select id="form-checkout__installments" required>
            <option value="">Seleccioná las cuotas</option>
          </select>

          <label for="form-checkout__identificationType">Tipo de documento</label>
          <select id="form-checkout__identificationType" required>
            <option value="">Seleccioná el tipo</option>
          </select>

          <label for="form-checkout__identificationNumber">Número de documento</label>
          <input type="text" id="form-checkout__identificationNumber" inputmode="numeric" autocomplete="off" required />

          <label for="form-checkout__cardholderEmail">Correo electrónico</label>
          <input type="email" id="form-checkout__cardholderEmail" autocomplete="email" readonly />

          <p class="tarjeta-seguridad">Los datos de la tarjeta se ingresan en campos seguros de Mercado Pago. Passflow no recibe ni almacena el número de tarjeta ni el código de seguridad.</p>
          <p class="tarjeta-mensaje" id="tarjetaMensaje" role="status" aria-live="polite"></p>

          <button class="tarjeta-submit" id="tarjetaSubmit" type="submit" disabled>
            Cargando formulario seguro…
          </button>
        </form>
      </section>
    </main>
  `;

  const mensaje = document.getElementById("tarjetaMensaje");
  const submit = document.getElementById("tarjetaSubmit");

  document.getElementById("volverMetodo").addEventListener("click", () => {
    if (cardFormInstance) {
      try { cardFormInstance.unmount(); } catch (_) {}
      cardFormInstance = null;
    }
    navigate("metodoPago");
  });

  try {
    await authInicializada;

    const { data: sessionData, error: sessionError } =
      await usuariosSupabase.auth.getSession();

    if (sessionError) throw sessionError;

    const session = sessionData?.session;
    const buyerId = compra.userId;
    const buyerEmail = session?.user?.email;

    if (!buyerId || !buyerEmail) {
      throw new Error("No se pudo obtener la identidad y el correo de la sesión. Volvé al evento e iniciá sesión nuevamente.");
    }

    document.getElementById("form-checkout__cardholderEmail").value = buyerEmail;

    await cargarSDKMercadoPago();

    const mp = new window.MercadoPago(MERCADO_PAGO_PUBLIC_KEY, {
      locale: "es-AR"
    });

    cardFormInstance = mp.cardForm({
      amount: String(compra.total),
      iframe: true,
      form: {
        id: "form-checkout",
        cardNumber: {
          id: "form-checkout__cardNumber",
          placeholder: "Número de tarjeta"
        },
        expirationDate: {
          id: "form-checkout__expirationDate",
          placeholder: "MM/YY"
        },
        securityCode: {
          id: "form-checkout__securityCode",
          placeholder: "CVV"
        },
        cardholderName: {
          id: "form-checkout__cardholderName",
          placeholder: "Nombre como figura en la tarjeta"
        },
        issuer: {
          id: "form-checkout__issuer",
          placeholder: "Banco emisor"
        },
        installments: {
          id: "form-checkout__installments",
          placeholder: "Cuotas"
        },
        identificationType: {
          id: "form-checkout__identificationType",
          placeholder: "Tipo de documento"
        },
        identificationNumber: {
          id: "form-checkout__identificationNumber",
          placeholder: "Número de documento"
        },
        cardholderEmail: {
          id: "form-checkout__cardholderEmail",
          placeholder: "Correo electrónico"
        }
      },
      callbacks: {
        onFormMounted: (error) => {
          if (error) {
            console.error("Error montando CardForm:", error);
            mostrarMensaje(mensaje, "No se pudo inicializar el formulario de tarjeta. Recargá la página e intentá nuevamente.");
            submit.disabled = true;
            return;
          }

          submit.disabled = false;
          submit.textContent = "Pagar";
        },

        onSubmit: async (event) => {
          event.preventDefault();

          if (procesandoPago) return;

          const {
            token,
            issuerId,
            paymentMethodId,
            installments,
            identificationType,
            identificationNumber
          } = cardFormInstance.getCardFormData();

          if (!token || !paymentMethodId || !identificationType || !identificationNumber) {
            mostrarMensaje(mensaje, "Revisá los datos de la tarjeta y del titular.");
            return;
          }

          procesandoPago = true;
          submit.disabled = true;
          submit.textContent = "Procesando pago…";
          mostrarMensaje(mensaje, "Estamos procesando el pago de forma segura.", "info");

          const payload = {
            buyer_id: buyerId,
            buyer_email: buyerEmail,
            event_id: Number(compra.eventId),
            tickets: compra.tickets.map((ticket) => ({
              tipo: ticket.tipo,
              cantidad: ticket.cantidad
            })),
            card_token: token,
            payment_method_id: paymentMethodId,
            issuer_id: issuerId || undefined,
            installments: Number(installments),
            payer_identification: {
              type: identificationType,
              number: identificationNumber
            },
            idempotency_key: crypto.randomUUID()
          };

          try {
            const { data, error } = await supabase.functions.invoke(
              "create-checkout-api-payment",
              { body: payload }
            );

            if (error) {
              let detalle = data?.error;

              if (!detalle && error.context) {
                try {
                  const respuesta = await error.context.json();
                  detalle = respuesta?.error;
                } catch (_) {}
              }

              throw new Error(detalle || error.message || "No se pudo procesar el pago.");
            }

            if (data?.status === "approved") {
              mostrarMensaje(mensaje, "Pago aprobado. Estamos confirmando tus entradas.", "success");
              submit.textContent = "Pago aprobado";
              return;
            }

            if (data?.status === "pending" || data?.status === "in_process") {
              mostrarMensaje(mensaje, "El pago quedó pendiente de aprobación. Te informaremos cuando se confirme.", "info");
              submit.textContent = "Pago pendiente";
              return;
            }

            throw new Error("Mercado Pago no confirmó la aprobación del pago. Estado recibido: " + String(data?.status || "desconocido"));
          } catch (error) {
            console.error("Error procesando pago con tarjeta:", error);
            mostrarMensaje(mensaje, error.message || "Ocurrió un error al procesar el pago.");
            procesandoPago = false;
            submit.disabled = false;
            submit.textContent = "Reintentar pago";
          }
        }
      }
    });
  } catch (error) {
    console.error("Error inicializando el pago con tarjeta:", error);
    mostrarMensaje(mensaje, error.message || "No se pudo inicializar el formulario de pago.");
    submit.disabled = true;
    submit.textContent = "Formulario no disponible";
  }
}
