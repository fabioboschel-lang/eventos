// ticketsdate.precio es NUMERIC(12,2). Precio y cantidad vuelven a validarse
// en PostgreSQL. Nunca enviar el importe de la vista previa al servidor.
export function centavos(valor) {
  const partes = /^(\d{1,10})(?:\.(\d{1,2}))?$/.exec(String(valor));
  return partes ? BigInt(partes[1] + (partes[2] ?? "").padEnd(2, "0")) : null;
}

export function pesos(valor) {
  return `${valor / 100n}.${String(valor % 100n).padStart(2, "0")}`;
}

const ars = new Intl.NumberFormat("es-AR", {
  style: "currency", currency: "ARS", minimumFractionDigits: 0, maximumFractionDigits: 2
});
export const formatoMoneda = importe => ars.format(importe);
