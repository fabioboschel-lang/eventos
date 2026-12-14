// Los enlaces públicos usan la query del fragmento, no location.search
// (reservada para el retorno de OAuth y Checkout Pro).
export function leerRutaEvento(hash = window.location.hash) {
  const ruta = /^#\/?evento\/(\d{1,19})\/?(?:\?(.*))?$/.exec(hash);
  if (!ruta || BigInt(ruta[1]) < 1n || BigInt(ruta[1]) > 9223372036854775807n) {
    return { id: null, vendedor: null };
  }

  const tokens = new URLSearchParams(ruta[2]).getAll("v");
  return {
    id: String(BigInt(ruta[1])),
    // null = visita normal, "" = enlace explícito ambiguo o vacío.
    vendedor: tokens.length > 1 ? "" : tokens[0] ?? null
  };
}

export function obtenerEventoID() {
  return leerRutaEvento().id;
}
