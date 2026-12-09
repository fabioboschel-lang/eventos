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
  void mostrarResultadoCheckoutPro(eventId);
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

async function mostrarResultadoCheckoutPro(eventId) {
  const id = new URLSearchParams(window.location.search).get("compra");
  if (!id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return;
  const container = document.getElementById("eventoContainer");
  if (!container || container.querySelector("#checkoutProResultado")) return;
  const panel = document.createElement("section");
  panel.id = "checkoutProResultado";
  panel.style.cssText = "padding:16px;margin:16px 0;border:1px solid #aaa;border-radius:12px";
  const title = document.createElement("h2");
  title.textContent = "Tu compra";
  const status = document.createElement("p");
  status.setAttribute("role","status");
  const codes = document.createElement("div");
  const refresh = document.createElement("button");
  refresh.type = "button";
  refresh.textContent = "Actualizar estado";
  panel.append(title,status,codes,refresh);
  container.prepend(panel);
  let busy = false;
  async function consultar() {
    if (busy || !panel.isConnected) return;
    busy = true;
    refresh.disabled = true;
    status.textContent = "Consultando tu compra…";
    codes.replaceChildren();
    try {
      const {data:{session},error:authError} = await usuariosSupabase.auth.getSession();
      if (authError || !session?.access_token) {
        status.textContent = "Iniciá sesión con la cuenta que realizó la compra.";
        const login = document.getElementById("autenticacion");
        if(login) login.style.display="block";
        return;
      }
      const {data,error} = await supabase.functions.invoke("create-ticket-payment",{body:{action:"status",purchase_id:id,buyer_token:session.access_token}});
      if(error || !data || String(data.eventid)!==String(eventId)) throw new Error("No se pudo consultar esta compra.");
      if(data.status === "paid") {
        status.textContent = "Pago confirmado. Tus entradas:";
        if(!Array.isArray(data.tickets) || !data.tickets.length) {
          status.textContent = "Pago confirmado. No se encontraron entradas disponibles.";
          return;
        }
        const {default:QRCode} = await import("https://esm.sh/qrcode@1.5.4");
        for(const ticket of data.tickets) {
          const card=document.createElement("article");
          card.style.cssText="margin:12px 0;text-align:center";
          const label=document.createElement("p");
          label.textContent=ticket.tipo || "Entrada";
          card.append(label);
          if(ticket.used_at) {
            const used=document.createElement("p");
            used.textContent="Entrada utilizada";
            card.append(used);
          } else {
            const img=document.createElement("img");
            img.alt="Código QR de tu entrada";
            img.width=240;img.height=240;
            img.src=await QRCode.toDataURL(ticket.qr_token,{width:240,margin:4,errorCorrectionLevel:"M"});
            card.append(img);
          }
          codes.append(card);
        }
      } else if (["failed","cancelled","refunded","charged_back"].includes(data.status)) {
        status.textContent="La compra no tiene entradas habilitadas.";
      } else {
        status.textContent="Pago pendiente de confirmación. Si ya pagaste, actualizá el estado en unos segundos.";
      }
    } catch {
      status.textContent="No se pudo consultar la compra o mostrar los QR. Reintentá.";
    } finally {
      busy=false;
      refresh.disabled=false;
    }
  }
  refresh.addEventListener("click",()=>void consultar());
  await consultar();
}
