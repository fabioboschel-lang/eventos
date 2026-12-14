import { vendedoresHabilitados } from "../config.js";
import { leerRutaEvento } from "../eventoID.js";

const DURACION_MS = 30 * 60 * 1000;
const TOKEN = /^(?:[0-9a-f]{48}|[A-Za-z0-9]{7})$/;
const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const memoria = new Map();
const claveEvento = id => `pf:vendedor:${id}`;

// Si el navegador bloquea sessionStorage, todavía permite comprar en la página actual.
function guardar(clave, datos) {
  const valor = { ...datos, vence: Date.now() + DURACION_MS };
  memoria.set(clave, valor);
  try { sessionStorage.setItem(clave, JSON.stringify(valor)); } catch {}
}

function borrar(clave) {
  memoria.delete(clave);
  try { sessionStorage.removeItem(clave); } catch {}
}

function leer(clave) {
  let datos = memoria.get(clave);
  if (!datos) {
    try { datos = JSON.parse(sessionStorage.getItem(clave)); } catch {}
  }
  const restante = datos?.vence - Date.now();
  if (restante > 0 && restante <= DURACION_MS) return datos;
  borrar(clave);
  return null;
}

export async function resolverEnlace(backend, id, token) {
  if (token === null) return;
  const clave = claveEvento(id);
  borrar(clave);
  if (!vendedoresHabilitados || !TOKEN.test(token)) return;

  // El RPC sólo devuelve un booleano. La orden vuelve a verificarlo en servidor.
  let timer;
  try {
    const { data, error } = await Promise.race([
      backend.rpc("vendedores_resolver", { p_evento: id, p_token: token }),
      new Promise(resolve => { timer = setTimeout(() => resolve({}), 5000); })
    ]);
    if (data === true && !error) guardar(clave, { token });
  } catch {
    // Un enlace que no se puede verificar permite continuar por la vía directa.
  } finally {
    clearTimeout(timer);
  }
}

export function retornoGoogle(actual) {
  const { id } = leerRutaEvento(actual.hash);
  if (!id) throw new Error("Evento inválido.");
  const url = new URL(actual.pathname, actual.origin);
  url.hash = `/evento/${id}`;
  const compra = actual.searchParams.get("compra");
  if (UUID.test(compra)) url.searchParams.set("compra", compra);
  guardar("pf:retorno", { hash: url.hash, compra: url.searchParams.get("compra") });
  return url.href;
}

// Algunos retornos PKCE llegan sólo con ?code. Recuperar la ruta de esta pestaña
// sin agregar el enlace de venta al redirectTo de Google.
export function restaurarRetorno(url) {
  if (!url.searchParams.has("code")) return;
  const previo = leer("pf:retorno");
  borrar("pf:retorno");
  const id = previo && leerRutaEvento(previo.hash).id;
  if (!id || (url.hash && leerRutaEvento(url.hash).id !== id)) return;
  if (!url.hash) url.hash = `/evento/${id}`;
  if (UUID.test(previo.compra)) url.searchParams.set("compra", previo.compra);
}

export async function iniciarIntento(compra, metodo) {
  // El UUID permite recuperar la reserva, si llegó a crearse antes del error.
  // Nunca persistir JWT, correo ni datos de tarjeta.
  const items = compra.tickets.map(({ tipo, cantidad, subtotal }) => [tipo, cantidad, subtotal]);
  const bytes = new TextEncoder().encode(JSON.stringify([compra.userId, compra.eventId, metodo, items]));
  const huella = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const clave = "pf:intento:" + btoa(String.fromCharCode(...huella));
  const enlace = claveEvento(compra.eventId);
  let intento = leer(clave);
  if (!UUID.test(intento?.id)) {
    intento = { id: crypto.randomUUID() };
    guardar(clave, intento);
  }

  // Si el fallo ocurrió antes de reservar, rige el último enlace válido. Una
  // orden ya existente ignora el token enviado y conserva su atribución en SQL.
  const token = leer(enlace)?.token;
  const campos = { intento_id: intento.id };
  if (vendedoresHabilitados && TOKEN.test(token)) campos.vendedor_token = token;
  return {
    campos,
    terminar(aceptado) {
      if (leer(clave)?.id === intento.id) borrar(clave);
      if (aceptado && leer(enlace)?.token === token) borrar(enlace);
    }
  };
}
