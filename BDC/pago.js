import { iniciarIntento } from "./contextoVenta.js";

const terminales = new Set(["failed", "expired", "rejected", "cancelled", "refunded", "charged_back"]);

export async function iniciarPago(backend, auth, compra, tarjeta = null) {
  const { data: sesion, error: errorAuth } = await auth.getSession();
  const usuario = sesion?.session?.user;
  if (errorAuth || !sesion?.session?.access_token || usuario?.id !== compra.userId) {
    throw new Error("La sesión cambió. Volvé al evento e iniciá sesión.");
  }

  const intento = await iniciarIntento(compra, tarjeta ? "api" : "pro");
  const body = {
    ...intento.campos,
    buyer_token: sesion.session.access_token,
    event_id: compra.eventId,
    tickets: compra.tickets.map(({ tipo, cantidad }) => ({ tipo, cantidad }))
  };
  if (tarjeta) {
    Object.assign(body, {
      idempotency_key: body.intento_id,
      buyer_id: usuario.id,
      buyer_email: usuario.email,
      card_token: tarjeta.token,
      payment_method_id: tarjeta.paymentMethodId,
      installments: 1,
      payer_identification: {
        type: tarjeta.identificationType,
        number: tarjeta.identificationNumber
      }
    });
  } else {
    body.purchase_id = body.intento_id;
  }

  const funcion = tarjeta ? "create-checkout-api-payment" : "create-ticket-payment";
  const { data, error } = await backend.functions.invoke(funcion, { body });
  let resultado = data;
  if (error?.context) {
    try { resultado = await error.context.json(); } catch {}
  }
  if (terminales.has(resultado?.status)) {
    intento.terminar(false);
    throw new Error(resultado.error || "El pago no se completó. Podés volver a intentarlo.");
  }

  const reconocido = (!data?.purchase_id || data.purchase_id === body.intento_id) && (tarjeta
    ? ["approved", "pending", "in_process"].includes(data?.status)
    : data?.init_point || (["paid", "pending"].includes(data?.status) && data.purchase_id === body.purchase_id));
  if (error || !reconocido) {
    // La respuesta pudo haberse perdido luego de cobrar. Conservar el intento.
    throw new Error(resultado?.error || "No se pudo confirmar el pago. Revisá la conexión y reintentá.");
  }

  intento.terminar(true);
  return data;
}
