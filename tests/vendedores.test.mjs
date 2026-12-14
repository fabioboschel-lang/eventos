import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { leerRutaEvento } from "../eventoID.js";
import { resolverEnlace, retornoGoogle, restaurarRetorno, iniciarIntento } from "../BDC/contextoVenta.js";
import { iniciarPago } from "../BDC/pago.js";

const almacen = new Map();
globalThis.sessionStorage = {
  setItem: (k, v) => almacen.set(k, v),
  getItem: k => almacen.get(k) ?? null,
  removeItem: k => almacen.delete(k)
};
const a = "a".repeat(48);
const b = "b".repeat(48);
const compra = {
  userId: "comprador-prueba",
  eventId: "42",
  tickets: [{ tipo: "General", cantidad: 3, subtotal: 30000 }],
  total: 30000
};
const auth = {
  async getSession() {
    const user = { id: compra.userId, email: "prueba@example.test" };
    return { data: { session: { access_token: "jwt-simulado", user } } };
  }
};
const card = {
  token: "token-tarjeta-simulado",
  paymentMethodId: "visa",
  identificationType: "DNI",
  identificationNumber: "documento-simulado"
};

const rpc = {
  async rpc(nombre, params) {
    assert.equal(nombre, "vendedores_resolver");
    return { data: params.p_evento === "42" && [a, b].includes(params.p_token) };
  }
};

beforeEach(async () => {
  almacen.clear();
  await resolverEnlace(rpc, "42", "");
  (await iniciarIntento(compra, "pro")).terminar(false);
  (await iniciarIntento(compra, "api")).terminar(false);
});

test("parser compatible con enlaces anteriores, ID bigint y query sólo en el hash", () => {
  for (const hash of ["#evento/42", "#/evento/42", "#/evento/42/", "#/evento/042?x=1"]) {
    assert.deepEqual(leerRutaEvento(hash), { id: "42", vendedor: null });
  }
  assert.deepEqual(leerRutaEvento(`#/evento/9223372036854775807?x=1&v=${a}`),
    { id: "9223372036854775807", vendedor: a });
  for (const hash of ["", "#/evento/abc", "#/evento/-1", "#/evento/0", "#/evento/42/43",
    "#/evento/9223372036854775808", "#/evento/42%3Fv=abc"]) {
    assert.equal(leerRutaEvento(hash).id, null);
  }
  assert.equal(leerRutaEvento(`#/evento/42?v=${a}&v=${b}`).vendedor, "");
});

test("el último enlace validado sobrevive a OAuth PKCE y recargas sin aparecer en el redirectTo", async () => {
  await resolverEnlace(rpc, "42", a);
  await resolverEnlace(rpc, "42", b);
  const id = crypto.randomUUID();
  const origen = new URL(`https://checkout.test/eventos/?compra=${id}&code=secreto#/evento/42?v=${b}`);
  assert.equal(retornoGoogle(origen), `https://checkout.test/eventos/?compra=${id}#/evento/42`);
  const recarga = await import("../BDC/contextoVenta.js?recarga");
  const destino = new URL("https://checkout.test/eventos/?code=pkce");
  recarga.restaurarRetorno(destino);
  assert.equal(destino.hash, "#/evento/42");
  assert.equal(destino.searchParams.get("compra"), id);
  await recarga.resolverEnlace(rpc, "42", null);
  assert.equal((await recarga.iniciarIntento(compra, "pro")).campos.vendedor_token, b);
  const repetido = new URL("https://checkout.test/?code=otro");
  recarga.restaurarRetorno(repetido);
  assert.equal(repetido.hash, "");
});

test("no guarda un token vencido ni extiende el plazo al navegar", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: 1000000 });
  await resolverEnlace(rpc, "42", a);
  t.mock.timers.tick(29 * 60 * 1000);
  await resolverEnlace(rpc, "42", null);
  t.mock.timers.tick(60 * 1000);
  assert.equal((await iniciarIntento(compra, "pro")).campos.vendedor_token, undefined);
});

test("un cambio de cuenta interrumpe el pago antes de invocar al proveedor", async () => {
  await assert.rejects(iniciarPago(null, auth, { ...compra, userId: "otro" }), /sesión cambió/);
  await assert.rejects(iniciarPago(null, auth, { ...compra, userId: "otro" }, card), /sesión cambió/);
});

for (const metodo of ["api", "pro"]) {
  const tarjeta = metodo === "api" ? card : null;
  const exito = metodo === "api" ? { status: "approved" } : { init_point: "https://checkout.test/preferencia" };
  const id = metodo === "api" ? "idempotency_key" : "purchase_id";
  const ejecutar = async (llamadas, resultado, cesta = compra) => iniciarPago({
    functions: {
      async invoke(nombre, { body }) {
        assert.equal(nombre, tarjeta ? "create-checkout-api-payment" : "create-ticket-payment");
        llamadas.push(body);
        return resultado;
      }
    }
  }, auth, cesta, tarjeta);

  test(`${metodo} · compra directa y atribuida, sin enviar precios ni identidad del vendedor`, async () => {
    const llamadas = [];
    await ejecutar(llamadas, { data: exito });
    assert.equal("vendedor_token" in llamadas[0], false);
    await resolverEnlace(rpc, "42", a);
    await ejecutar(llamadas, { data: exito });
    const body = llamadas[1];
    assert.equal(body.vendedor_token, a);
    assert.equal(body.event_id, "42");
    assert.equal(body[id], body.intento_id);
    assert.notEqual(body[id], llamadas[0][id]);
    assert.equal(body.buyer_token, "jwt-simulado");
    assert.deepEqual(body.tickets, [{ tipo: "General", cantidad: 3 }]);
    for (const clave of ["monto", "total", "comision", "vendedor_id", "status", "application_fee", "marketplace_fee"]) {
      assert.equal(clave in body, false);
    }
    await ejecutar(llamadas, { data: exito });
    assert.equal("vendedor_token" in llamadas[2], false);
  });

  test(`${metodo} · enlace inválido, suspendido, ajeno o RPC sin conexión deja la compra directa`, async () => {
    for (const [base, token] of [[rpc, ""], [rpc, "invalido"], [rpc, "c".repeat(48)],
      [{ rpc: () => ({ data: true, error: {} }) }, a], [{ rpc: () => Promise.reject(new Error()) }, a]]) {
      await resolverEnlace(rpc, "42", a);
      await resolverEnlace(base, "42", token);
      const llamadas = [];
      await ejecutar(llamadas, { data: exito });
      assert.equal("vendedor_token" in llamadas[0], false);
    }
    await resolverEnlace(rpc, "42", a);
    await resolverEnlace(rpc, "43", a);
    const llamadas = [];
    await ejecutar(llamadas, { data: exito }, { ...compra, eventId: "43" });
    assert.equal("vendedor_token" in llamadas[0], false);
    await ejecutar(llamadas, { data: exito });
    assert.equal(llamadas[1].vendedor_token, a);
  });

  test(`${metodo} · el UUID sobrevive a recarga y se propone el último enlace si la reserva no existe`, async () => {
    const llamadas = [];
    await resolverEnlace(rpc, "42", a);
    await assert.rejects(ejecutar(llamadas, { error: new Error("timeout") }));
    await resolverEnlace(rpc, "42", b);
    const recarga = await import(`../BDC/contextoVenta.js?metodo=${metodo}`);
    const reintento = await recarga.iniciarIntento(compra, metodo);
    assert.equal(reintento.campos.intento_id, llamadas[0][id]);
    assert.equal(reintento.campos.vendedor_token, b);
    const otro = await recarga.iniciarIntento({ ...compra, userId: "otro" }, metodo);
    assert.notEqual(otro.campos.intento_id, llamadas[0][id]);
    const valores = JSON.stringify(Array.from(almacen.entries()));
    for (const privado of [compra.userId, "jwt-simulado", "prueba@example.test", card.token, card.identificationNumber]) {
      assert.ok(!valores.includes(privado));
    }
    await ejecutar(llamadas, { data: exito });
    assert.deepEqual(llamadas[1], { ...llamadas[0], vendedor_token: b });
    await ejecutar(llamadas, { data: exito });
    assert.equal(llamadas[2].vendedor_token, undefined);
  });

  test(`${metodo} · un enlace inválido después de un error de reserva elimina la atribución`, async () => {
    const llamadas = [];
    await resolverEnlace(rpc, "42", a);
    await assert.rejects(ejecutar(llamadas, { error: { context: Response.json({}, { status: 409 }) } }));
    await resolverEnlace(rpc, "42", "invalido");
    await ejecutar(llamadas, { data: exito });
    assert.equal(llamadas[1][id], llamadas[0][id]);
    assert.equal(llamadas[1].vendedor_token, undefined);
  });

  test(`${metodo} · rechazo o reserva vencida permite nuevo intento`, async () => {
    const llamadas = [];
    await resolverEnlace(rpc, "42", a);
    await assert.rejects(ejecutar(llamadas, { error: { context: Response.json({ status: "expired" }, { status: 409 }) } }));
    await assert.rejects(ejecutar(llamadas, { data: { status: "rejected" } }));
    await ejecutar(llamadas, { data: exito });
    assert.equal(new Set(llamadas.map(c => c[id])).size, 3);
    assert.ok(llamadas.every(c => c.vendedor_token === a));
  });
}
