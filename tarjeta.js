import { obtenerContextoCompra } from "./BDC/LOGICbdc.js";
import { navigate, volver } from "./router.js";
import { supabase } from "./supabase.js";
import { usuariosSupabase } from "./Usuariossupabase.js";
import { formatearImporte, guardarSeleccion } from "./BDC/ticketsDB.js";

const MERCADO_PAGO_PUBLIC_KEY = "APP_USR-c92cedc2-0108-40f5-8368-c5a92bc6a41d";

let sdkPromise;

function cargarSDKMercadoPago() {
  if (window.MercadoPago) return Promise.resolve();

  if (!sdkPromise) {
    sdkPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://sdk.mercadopago.com/js/v2";
      script.async = true;

      const fallo = () => {
        clearTimeout(timeout);
        script.remove();
        reject(new Error("No pudimos cargar el formulario seguro."));
      };
      const timeout = setTimeout(fallo, 12000);
      script.addEventListener("error", fallo, { once: true });
      script.addEventListener("load", () => {
        if (!window.MercadoPago) {
          fallo();
          return;
        }
        clearTimeout(timeout);
        resolve();
      }, { once: true });
      document.head.appendChild(script);
    }).catch((error) => {
      sdkPromise = null;
      throw error;
    });
  }

  return sdkPromise;
}

function mostrarMensaje(elemento, mensaje, tipo = "error") {
  elemento.textContent = mensaje;
  elemento.dataset.tipo = tipo;
}

export async function Tarjeta(app, signal) {
  const compra = obtenerContextoCompra();

  if (!compra || !Array.isArray(compra.tickets) || !compra.tickets.length) {
    navigate("evento");
    return;
  }

  if (compra.operacion || compra.resultado) {
    volver("metodoPago");
    return;
  }

  app.innerHTML = `
    <main class="tarjeta-page">
      <section class="tarjeta-panel">
        <button class="tarjeta-volver" id="volverMetodo" type="button">← Volver a métodos de pago</button>

        <header class="tarjeta-header">
          <h1>Datos de tu tarjeta</h1>
        </header>

        <section class="tarjeta-resumen">
          <h2>Resumen</h2>
          <div id="tarjetaResumen"></div>
          <div class="tarjeta-total">
            <span>Total</span>
            <strong>${formatearImporte(compra.total)}</strong>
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

  const resumen = app.querySelector("#tarjetaResumen");
  for (const ticket of compra.tickets) {
    const fila = document.createElement("div");
    fila.className = "tarjeta-resumen-fila";
    const nombre = document.createElement("span");
    nombre.textContent = `${ticket.tipo} · ${ticket.cantidad} ${ticket.cantidad === 1 ? "entrada" : "entradas"}`;
    const subtotal = document.createElement("strong");
    subtotal.textContent = formatearImporte(ticket.subtotal);
    fila.append(nombre, subtotal);
    resumen.append(fila);
  }

  const mensaje = document.getElementById("tarjetaMensaje");
  const submit = document.getElementById("tarjetaSubmit");

  const regreso = app.querySelector("#volverMetodo");
  let cardFormInstance;
  regreso.addEventListener("click", () => volver("metodoPago"));
  signal?.addEventListener("abort", () => {
    try {
      cardFormInstance?.unmount();
    } catch {
      // El SDK puede haber desmontado el formulario al iniciar otra navegación.
    }
  }, { once: true });

  try {
    const { data: sessionData, error: sessionError } =
      await usuariosSupabase.auth.getSession();

    if (signal?.aborted) return;
    if (sessionError) throw sessionError;

    const session = sessionData?.session;
    const buyerId = compra.userId;
    const buyerEmail = session?.user?.email;

    if (!buyerId || buyerId !== session?.user?.id || !buyerEmail) {
      throw new Error("No se pudo obtener la identidad y el correo de la sesión. Volvé al evento e iniciá sesión nuevamente.");
    }

    document.getElementById("form-checkout__cardholderEmail").value = buyerEmail;

    await cargarSDKMercadoPago();
    if (signal?.aborted) return;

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
          if (signal?.aborted) return;
          if (error) {
            mostrarMensaje(mensaje, "No pudimos preparar la tarjeta. Volvé a métodos de pago e intentá de nuevo.");
            submit.disabled = true;
            submit.textContent = "Formulario no disponible";
            return;
          }

          submit.disabled = false;
          submit.textContent = "Pagar";
        },

        onSubmit: async (event) => {
          event.preventDefault();

          if (signal?.aborted || !cardFormInstance || submit.disabled || compra.operacion || compra.resultado) return;

          let datosTarjeta;
          try {
            datosTarjeta = cardFormInstance.getCardFormData();
          } catch {
            mostrarMensaje(mensaje, "No pudimos leer los datos de la tarjeta. Revisá el formulario.");
            return;
          }

          const {
            token,
            paymentMethodId,
            identificationType,
            identificationNumber
          } = datosTarjeta;

          if (!token || !paymentMethodId || !identificationType || !identificationNumber) {
            mostrarMensaje(mensaje, "Revisá los datos de la tarjeta y del titular.");
            return;
          }

          submit.disabled = true;
          regreso.disabled = true;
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
            installments: 1,
            payer_identification: {
              type: identificationType,
              number: identificationNumber
            },
            idempotency_key: crypto.randomUUID()
          };

          compra.operacion = supabase.functions.invoke("create-checkout-api-payment", { body: payload })
            .then(({ data, error }) => {
              if (error) throw error;

              if (data?.status === "rejected" || data?.status === "cancelled") {
                if (!signal?.aborted) {
                  mostrarMensaje(mensaje, "El pago fue rechazado. Revisá los datos de la tarjeta.");
                  submit.disabled = false;
                  submit.textContent = "Reintentar pago";
                }
                return;
              }

              if (data?.status === "approved") {
                compra.resultado = {
                  mensaje: "Pago aprobado. Estamos confirmando tus entradas.",
                  tipo: "success",
                  boton: "Pago aprobado"
                };
              } else if (data?.status === "pending" || data?.status === "in_process") {
                compra.resultado = {
                  mensaje: "El pago quedó pendiente de aprobación. Te informaremos cuando se confirme.",
                  tipo: "info",
                  boton: "Pago pendiente"
                };
              } else {
                throw new Error("El pago no fue aprobado.");
              }

              guardarSeleccion(compra.clave, new Map());
              if (!signal?.aborted) {
                mostrarMensaje(mensaje, compra.resultado.mensaje, compra.resultado.tipo);
                submit.textContent = compra.resultado.boton;
              }
            })
            .catch(() => {
              compra.resultado = {
                mensaje: "No pudimos verificar el estado del pago. Revisá tus movimientos de Mercado Pago antes de intentar otra compra.",
                tipo: "error",
                boton: "Estado sin confirmar"
              };
              guardarSeleccion(compra.clave, new Map());
              if (!signal?.aborted) {
                mostrarMensaje(mensaje, compra.resultado.mensaje, compra.resultado.tipo);
                submit.textContent = compra.resultado.boton;
              }
            })
            .finally(() => {
              compra.operacion = null;
              regreso.disabled = false;
            });
          await compra.operacion;
        }
      }
    });
  } catch {
    if (signal?.aborted) return;
    mostrarMensaje(mensaje, "Formulario de pago no disponible. Volvé a métodos de pago e intentá de nuevo.");
    submit.disabled = true;
    submit.textContent = "Formulario no disponible";
  }
}
