import { supabase } from "../supabase.js";
import { usuariosSupabase } from "../Usuariossupabase.js";
let proEnCurso = false;
let proCompraId = null;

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
    proCompraId = null;
    navigate("metodoPago");
  });
}

export async function continuarConMercadoPago() {
  if (!contextoCompra || proEnCurso) return;
  proEnCurso = true;
  const boton = document.getElementById("continuarPago");
  const aviso = document.getElementById("avisoMetodo");
  if (boton) boton.disabled = true;
  if (aviso) aviso.textContent = "Preparando tu pago…";
  try {
    const { data: { session }, error: authError } = await usuariosSupabase.auth.getSession();
    if (authError || !session?.access_token) throw new Error("Iniciá sesión nuevamente.");
    proCompraId ||= crypto.randomUUID();
    const { data, error } = await supabase.functions.invoke("create-ticket-payment", {
      body: {
        buyer_token: session.access_token,
        purchase_id: proCompraId,
        event_id: contextoCompra.eventId,
        tickets: contextoCompra.tickets.map(({tipo,cantidad})=>({tipo,cantidad}))
      }
    });
    if (error || !data?.init_point) {
      let message = "No se pudo iniciar el pago. Revisá la conexión y reintentá.";
      if (error?.context) {
        try { const detail = await error.context.json(); if (detail.error) message=detail.error; } catch {}
      }
      throw new Error(message);
    }
    window.location.assign(data.init_point);
  } catch (error) {
    if (aviso) aviso.textContent = error.message || "No se pudo iniciar el pago.";
  } finally {
    proEnCurso = false;
    if (boton) boton.disabled = false;
  }
}
