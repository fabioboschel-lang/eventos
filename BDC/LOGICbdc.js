import { supabase } from "../supabase.js";
import { usuariosSupabase } from "../Usuariossupabase.js";
import { navigate } from "../router.js";

let contextoCompra = null;

export function obtenerContextoCompra() {
  return contextoCompra;
}

export function inicializarCompra(container, evento, eventId, seleccion) {
  const comprarBtn = container.querySelector("#comprarBtn");
  const estado = container.querySelector("#bdcEstado");
  const autenticacion = container.querySelector("#autenticacion");

  const pendiente = contextoCompra;
  if (pendiente?.eventId === eventId && pendiente.operacion) {
    pendiente.operacion.then(() => {
      if (container.isConnected && pendiente.resultado) {
        seleccion.limpiar();
        estado.textContent = pendiente.resultado.mensaje;
      }
    });
  }

  comprarBtn.addEventListener("click", async () => {
    if (comprarBtn.disabled) return;
    if (contextoCompra?.operacion) {
      estado.textContent = "Hay una solicitud de pago en curso. Esperá a que termine.";
      return;
    }

    comprarBtn.disabled = true;
    comprarBtn.setAttribute("aria-busy", "true");
    estado.textContent = "Verificando sesión…";
    try {
      const { data, error } = await usuariosSupabase.auth.getSession();
      if (error) throw error;
      if (!container.isConnected || !seleccion.cantidades.size) return;

      estado.textContent = "";
      const userId = data?.session?.user?.id;
      if (!userId) {
        autenticacion.hidden = false;
        autenticacion.querySelector("#googleBtn").focus();
        return;
      }

      const tickets = Array.from(seleccion.cantidades.values(), ({ tipo, cantidad, valor }) => ({
        tipo, cantidad, subtotal: valor * cantidad
      }));
      if (!tickets.length) return;
      contextoCompra = {
        evento, eventId, userId, tickets, clave: seleccion.clave,
        total: tickets.reduce((total, ticket) => total + ticket.subtotal, 0)
      };
      navigate("metodoPago");
    } catch {
      estado.textContent = "No pudimos verificar tu sesión. Volvé a intentar.";
    } finally {
      comprarBtn.removeAttribute("aria-busy");
      comprarBtn.disabled = seleccion.cantidades.size === 0;
    }
  });
}

export async function continuarConMercadoPago(compra) {
  const { data, error } = await supabase.functions.invoke("create-ticket-payment", {
    body: {
      user_id: compra.userId,
      socio_id: compra.evento["ID usuario"],
      event_id: compra.eventId,
      tickets: compra.tickets,
      total: compra.total
    }
  });

  if (error || !data?.init_point) {
    throw new Error("No pudimos abrir Mercado Pago. Volvé a intentar.");
  }

  const destino = new URL(data.init_point);
  if (destino.protocol !== "https:" ||
      !/(^|\.)mercadopago\.(com(?:\.ar|\.br|\.co|\.mx|\.pe|\.uy|\.ve)?|cl)$/i.test(destino.hostname)) {
    throw new Error("Mercado Pago devolvió un enlace inválido.");
  }

  return destino.href;
}
