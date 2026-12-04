import { supabase } from "../supabase.js";

import {
  obtenerCantidadesSeleccionadas
} from "./ticketsDB.js";

import { navigate } from "../router.js";

let contextoCompra = null;

function construirCompra(evento, eventId, userId) {
  const cantidadesSeleccionadas = obtenerCantidadesSeleccionadas();
  const tickets = [];
  let total = 0;

  for (const [tipo, datos] of Object.entries(cantidadesSeleccionadas)) {
    const cantidad = Number(datos.cantidad);
    const valor = Number(datos.valor);

    if (
      !Number.isFinite(cantidad) ||
      !Number.isFinite(valor) ||
      cantidad <= 0
    ) {
      continue;
    }

    const subtotal = valor * cantidad;
    tickets.push({ tipo, cantidad, subtotal });
    total += subtotal;
  }

  return {
    evento,
    eventId,
    userId,
    tickets,
    total
  };
}

export function obtenerContextoCompra() {
  return contextoCompra;
}

export function inicializarCompra(evento, eventId, userId) {
  const comprarBtn = document.getElementById("comprarBtn");

  if (!comprarBtn) {
    console.error("No existe el elemento comprarBtn.");
    return;
  }

  comprarBtn.addEventListener("click", () => {
    if (!userId) {
      const autenticacion = document.getElementById("autenticacion");

      if (autenticacion) {
        autenticacion.style.display = "block";
      }

      return;
    }

    const compra = construirCompra(evento, eventId, userId);

    if (!compra.tickets.length) {
      console.error("No se seleccionaron entradas.");
      return;
    }

    contextoCompra = compra;
    navigate("metodoPago");
  });
}

export async function continuarConMercadoPago() {
  if (!contextoCompra) {
    console.error("No existe un contexto de compra.");
    return;
  }

  const {
    evento,
    eventId,
    userId,
    tickets,
    total
  } = contextoCompra;

  try {
    const { data, error } = await supabase.functions.invoke(
      "create-ticket-payment",
      {
        body: {
          user_id: userId,
          socio_id: evento["ID usuario"],
          event_id: eventId,
          tickets,
          total
        }
      }
    );

    if (error) {
      console.error("Error creando preferencia:", error);

      if (error.context) {
        try {
          const details = await error.context.json();
          console.error("Respuesta de Mercado Pago:", details);
        } catch (e) {
          console.error("No se pudo leer el detalle del error:", e);
        }
      }

      return;
    }

    console.log("Preferencia creada:", data);

    if (data && data.init_point) {
      window.location.href = data.init_point;
    } else {
      console.error("Mercado Pago no devolvió init_point.");
    }
  } catch (error) {
    console.error("Error inesperado creando preferencia:", error);
  }
}
