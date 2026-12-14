const { before, after, test } = require("node:test");
const { chromium } = require("playwright");
const { readFileSync } = require("node:fs");
const { createHash } = require("node:crypto");
const assert = require("node:assert/strict");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const sdkFile = path.join(path.dirname(require.resolve("@supabase/supabase-js")), "umd/supabase.js");
const sdk = readFileSync(sdkFile, "utf8") + "\nexport const createClient = supabase.createClient;";
const user = { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", email: "prueba@example.test" };
const session = {
  access_token: "a.b.c", refresh_token: "test", expires_at: Math.floor(Date.now() / 1000) + 3600,
  expires_in: 3600, token_type: "bearer", user
};
const token = "a".repeat(48);
const origin = "https://evento.test/";
const success = "https://pago.test/ok";
const ticket = "General <b>Platea</b>";
const cardform = `window.MercadoPago = class {
  cardForm({callbacks,amount}) {
    window.importeCardForm = amount;
    const form=document.getElementById('form-checkout');
    document.getElementById('form-checkout__identificationType').add(new Option('DNI','DNI'));
    form.addEventListener('submit', callbacks.onSubmit);
    callbacks.onFormMounted(null);
    return {
      unmount() {},
      getCardFormData() {return {token:"mock",paymentMethodId:"visa",identificationType:"DNI",identificationNumber:"mock"}}
    };
  }
};`;
let browser;
before(async () => {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM, headless: true });
});
after(async () => { await browser?.close(); });

async function checkout(page, method, attributed, procesando) {
  const errores = [], orders = [], rpc = [], auth = [];
  let reto, consultas = 0;
  page.on("pageerror", e => errores.push(e.name));
  // No se permite tráfico de red. Los dos proyectos de Supabase, Google y
  // Mercado Pago responden exclusivamente desde este adaptador de prueba.
  await page.route("**/*", async route => {
    const req = route.request();
    const url = new URL(req.url());
    const headers = { "access-control-allow-origin": "*" };
    const json = (data, status = 200) => route.fulfill({ status, json: data, headers });
    const js = body => route.fulfill({ contentType: "application/javascript", body, headers });
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: {
      ...headers, "access-control-allow-methods": "POST,GET,OPTIONS", "access-control-allow-headers": "*"
    } });
    if (url.origin === new URL(origin).origin) {
      const file = path.resolve(root, "." + (url.pathname === "/" ? "/index.html" : url.pathname));
      if (!file.startsWith(root + path.sep)) return route.abort();
      return route.fulfill({ path: file });
    }
    if (url.href === success) return route.fulfill({ contentType: "text/html", body: "<main>test</main>" });
    if (url.hostname === "cdn.jsdelivr.net" && url.pathname.includes("@supabase/supabase-js@2.120.0")) return js(sdk);
    if (url.hostname === "sdk.mercadopago.com") return js(cardform);
    if (url.href === "https://esm.sh/qrcode@1.5.4") {
      return js('export default { toDataURL: async () => "data:image/gif;base64,R0lGODlhAQABAAAAACw=" };');
    }
    if (url.origin === "http://127.0.0.1:54321" || url.origin === "http://localhost:55321") {
      const comprador = url.pathname.startsWith("/auth/v1/");
      if (comprador !== (url.hostname === "localhost")) return json({}, 403);
      if (url.pathname === "/rest/v1/rpc/vendedores_resolver") {
        const body = req.postDataJSON();
        rpc.push(body);
        return json(body.p_token === token && body.p_evento === "42");
      }
      if (url.pathname === "/rest/v1/sociostyle") {
        return json([{ eventid: 42, planilla: "moderna", tipografia: "Arial", "color de fondo": "white" }]);
      }
      if (url.pathname === "/rest/v1/Eventos") return json([{
        id: 42, nombre: "Evento de prueba", fecha: "2030-01-01T00:00:00Z",
        imagen: "data:image/gif;base64,R0lGODlhAQABAAAAACw=", ubicacion: "Ciudad", descripcion: "Local"
      }]);
      if (url.pathname === "/rest/v1/ticketsdate") {
        return json([{ id: 1, eventid: 42, nombre: ticket, precio: 10000.15, limite: 100, orden: 1 }]);
      }
      if (url.pathname === "/auth/v1/authorize") {
        auth.push(url.searchParams.get("redirect_to"));
        reto = url.searchParams.get("code_challenge");
        return route.fulfill({
          contentType: "text/html",
          body: '<script>location.replace("https://evento.test/?code=fake")</script>'
        });
      }
      if (url.pathname === "/auth/v1/token") {
        const verificador = req.postDataJSON().code_verifier;
        if (createHash("sha256").update(verificador).digest("base64url") !== reto) return json({}, 400);
        return json(session);
      }
      if (url.pathname === "/auth/v1/user") return json(user);
      if (url.pathname.startsWith("/functions/v1/create-")) {
        const body = req.postDataJSON();
        if (body.action === "status") {
          if (body.buyer_token !== session.access_token || body.purchase_id !== orders[0].intento_id) return json({}, 403);
          if (++consultas === 1) return json({ eventid: 42, status: "pending" });
          const tickets = Array.from({ length: 3 }, (_, i) => ({ tipo: ticket, qr_token: "qr" + i }));
          return json({ eventid: 42, status: "paid", tickets });
        }
        orders.push(body);
        if (orders.length === 1) return json({ error: "Error transitorio" }, 503);
        if (procesando) return json({ status: "pending", purchase_id: body.intento_id });
        return json(method === "api" ? { status: "approved", purchase_id: body.intento_id } : { init_point: success });
      }
    }
    errores.push("Ruta inesperada " + url.pathname);
    return route.abort();
  });
  const click = id => page.locator(id).click();
  const revisarAncho = async () => {
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  };
  await page.goto(origin + "#/evento/42" + (attributed ? "?v=" + token : ""));
  await click(".bdc-cantidad-mas");
  await click("#comprarBtn");
  await click("#googleBtn");
  await page.waitForSelector("#eventoContainer", { state: "visible" });
  await page.waitForURL(origin + "#/evento/42");
  assert.deepEqual(auth, [origin + "#/evento/42"]);
  await revisarAncho();
  for (let i = 0; i < 3; i++) await click(".bdc-cantidad-mas");
  await click("#comprarBtn");
  await page.waitForSelector("#continuarPago");
  assert.equal(await page.locator("[data-ticket]").textContent(), ticket);
  assert.match(await page.locator(".metodo-pago-total").innerText(), /30\.000,45/);
  await revisarAncho();
  if (method === "api") {
    await click("#opcionTarjeta");
    await click("#continuarPago");
    await page.waitForSelector("#tarjetaSubmit");
    await page.getByLabel("Nombre del titular").fill("Prueba");
    await page.getByLabel("Tipo de documento").selectOption("DNI");
    await page.getByLabel("Número de documento").fill("11111111");
    assert.equal(await page.evaluate(() => window.importeCardForm), "30000.45");
    assert.equal(await page.locator("[data-ticket]").textContent(), ticket);
    await revisarAncho();
    await click("#tarjetaSubmit");
    await page.waitForFunction(() => document.querySelector("#tarjetaSubmit").innerText === "Reintentar pago");
    await click("#tarjetaSubmit");
    await page.waitForFunction(() => document.querySelector("#tarjetaSubmit").innerText === "Pago aprobado");
    await page.getByRole("link", { name: "Ver estado y entradas" }).click();
  } else {
    await click("#continuarPago");
    await page.waitForFunction(() => document.querySelector("#avisoMetodo").innerText === "Error transitorio");
    await click("#continuarPago");
    const retorno = origin + "?compra=" + orders[0].intento_id + "#/evento/42";
    if (procesando) {
      await page.waitForURL(retorno);
    } else {
      await page.waitForURL(success);
      await page.goto(retorno);
    }
  }
  await page.getByText(/Pago pendiente de confirmación/).waitFor();
  const codigos = page.getByAltText("Código QR de tu entrada");
  assert.equal(await codigos.count(), 0);
  await page.getByRole("button", { name: "Actualizar estado" }).click();
  await codigos.nth(2).waitFor();
  assert.equal(await codigos.count(), 3);
  await revisarAncho();
  assert.equal(orders.length, 2);
  assert.deepEqual(orders[0], orders[1]);
  assert.equal(rpc.length, attributed ? 1 : 0);
  assert.equal(orders[0].vendedor_token, attributed ? token : undefined);
  assert.equal(orders[0].tickets[0].cantidad, 3);
  assert.equal(orders[0].buyer_token, session.access_token);
  assert.equal(orders[0].intento_id, orders[0][method === "api" ? "idempotency_key" : "purchase_id"]);
  assert.deepEqual(errores, []);
}

for (const [width, method, attributed, procesando] of [
  [320, "api", true], [360, "pro", true], [390, "api", false], [768, "pro", false], [1366, "api", true], [320, "pro", true, true]
]) {
  test(`${width} px · ${method}${procesando ? " en proceso" : ""} · compra ${attributed ? "atribuida" : "directa"}, PKCE, reintento y QR`, async () => {
    const page = await browser.newPage({ viewport: { width, height: 820 }, serviceWorkers: "block" });
    page.setDefaultTimeout(8000);
    try {
      await checkout(page, method, attributed, procesando);
    } finally {
      await page.close();
    }
  });
}
