# Passflow · Venta pública de entradas

Proyecto estático de `eventos`. La rama local `desarrollo-de-promotores` parte de `main` en `af55d4e1d485e0d82f94a0bd7dc29c1626b6e182`. El código incluye la integración de Vendedores de la especificación de SOCIO.APP. No se realizaron publicaciones.

## Pruebas locales

Se usaron Node.js 24.22.3, Playwright 1.56.1 y el SDK de Supabase 2.120.0. Desde la raíz, ejecutar lo siguiente con Node.js 22 o posterior y Chromium instalado.

```sh
npm ci
CHROMIUM=/usr/bin/chromium npm test
```

Para usar el navegador de Playwright, ejecutar `npx playwright install chromium` y luego `npm test` sin definir `CHROMIUM`. También se pueden ejecutar `npm run test:unit` y `npm run test:browser` por separado. Las pruebas sirven los archivos de la app desde disco e interceptan la red. Los clientes de Supabase son reales. Auth, la RPC, las funciones de pago, el proveedor, CardForm y el generador de QR se simulan localmente.

- Las pruebas unitarias cubren la ruta con y sin query, bigint, la separación por evento y cuenta, las credenciales inválidas, la vigencia, el último enlace, el retorno de Google y los reintentos.
- Chromium recorre ambos métodos, incluye compras directas y atribuidas, verifica el desafío PKCE, la recuperación sin fragmento, la visualización de centavos, una respuesta 503 seguida del mismo UUID, la compra pendiente y tres QR únicamente después de recibir el estado pagado. Comprueba el ancho en 320, 360, 390, 768 y 1366 px.
- Para verificar la reserva real en PostgreSQL y la confirmación firmada, ejecutar también las pruebas integradas de `SOCIO.APP/pruebas automatizadas` con los tres proyectos como carpetas hermanas.

## Configurar una prueba controlada

1. En `config.js` ajustar las ramas de desarrollo de `ventas` y `compradores` con URL y clave publicable de los proyectos aislados. Por defecto apuntan a servicios locales separados en los puertos 54321 y 55321. Usar en `MERCADO_PAGO_PUBLIC_KEY` la clave pública de prueba de la aplicación de tarjetas. El sitio usa los valores públicos anteriores solo en `https://ventas.passflow.space` y en la ruta `/eventos/` de `https://fabioboschel-lang.github.io`. No incluir secretos de OAuth, claves de firma ni claves de servicio en este repositorio.
2. Servir la carpeta desde `python3 -m http.server 4174 --bind 127.0.0.1` y abrir `http://127.0.0.1:4174/#/evento/42` con el ID de un evento de prueba. Para el retorno real de Mercado Pago usar un origen de pruebas HTTPS.
3. En el proyecto de compradores autorizar como redirección la URL base del checkout de prueba y sus rutas de retorno. Google debe tener el callback de Auth de ese mismo proyecto. El sitio restaura el fragmento de la pestaña incluso si el callback llega únicamente con `?code`. El comprador inicia su propia sesión, separada de la del organizador y del vendedor.
4. En el backend de ventas configurar el mismo Auth de compradores en `BUYERS_SUPABASE_URL` y `BUYERS_SUPABASE_PUBLISHABLE_KEY`, la URL HTTPS del checkout en `MP_VENTAS_URL` y cualquier origen adicional exacto en `MP_VENTAS_ORIGINS`. Seguir `SOCIO.APP/supabase/functions/README.md` para credenciales de prueba, CORS, migraciones y orden de activación. Las cuatro funciones nuevas dependen de esas migraciones. Habilitar primero los webhooks compatibles y este cliente que ya envía el JWT de comprador en ambos métodos. Renovar clientes anteriores antes de requerirlo en la función de tarjetas.
5. Confirmar compras directas con ambos métodos y después las atribuidas una vez habilitada la opción del servidor. El portal comparte el enlace al mismo sitio y evento. La activación en producción, cualquier cambio de DNS y los cambios en la rama publicada requieren autorización independiente.

## Reglas de atribución y cobro

- `#/evento/42` conserva el flujo normal. En `#/evento/42?v=TOKEN` la query está dentro del fragmento. El enrutador retira el token de la URL y verifica el par evento y token con `vendedores_resolver(p_evento, p_token)`. Solo recibe un booleano. Los enlaces nuevos usan `#/v/A7k92Bx` y resuelven el evento mediante `vendedores_evento(p_token)`. Se distinguen mayúsculas y minúsculas. Los enlaces anteriores de 48 caracteres hexadecimales siguen siendo válidos.
- `BDC/contextoVenta.js` guarda el último enlace validado por evento en `sessionStorage` durante **30 minutos** desde la visita. El plazo se puede ajustar en `DURACION_MS`. La recarga y el login no lo renuevan. Un parámetro explícito inválido, repetido o imposible de verificar descarta la atribución de ese evento y permite comprar directamente. Con almacenamiento bloqueado el contexto solo dura mientras viva la página.
- Cada carrito, cuenta, evento y método reutiliza su UUID ante un error incierto. El cliente envía el enlace vigente al reintentar. Si la orden ya existe, la reserva del servidor conserva la atribución y las condiciones congeladas, aunque cambie el enlace o la comisión. Una respuesta de aceptación consume el contexto de la compra. Si el rechazo es definitivo, el próximo intento recibe otro UUID. No se almacenan datos de tarjeta ni credenciales de compra en el contexto de atribución.
- Checkout Pro usa `create-ticket-payment` y Checkout API usa `create-checkout-api-payment`. Ambos incluyen `buyer_token`, `intento_id`, `event_id`, tipos, cantidades y el `vendedor_token` opcional. El servidor valida identidad, precio, disponibilidad y vendedor. Los totales mostrados usan centavos enteros. El cliente conserva los identificadores de compatibilidad `purchase_id` o `idempotency_key` y la configuración previa de CardForm.
- El navegador nunca confirma ventas. La vuelta de Pro y el enlace de estado de tarjeta usan `?compra=UUID#/evento/42`. La acción `status` de `create-ticket-payment` consulta la orden con la sesión de su comprador. Solo se presentan los QR con estado `paid` confirmado por el backend. La pantalla permite actualizar un pago demorado sin iniciar otro cobro.

## Desactivación sin pérdida de historial

Cambiar `vendedoresHabilitados` a `false` en `config.js` para dejar de proponer atribuciones en el cliente y poner `VENDEDORES_ATRIBUCION=false` en las funciones de creación para deshabilitarlas en el servidor. Mantener la consulta de estado, los webhooks de ambos métodos y el historial hasta conciliar todas las operaciones. No borrar órdenes, entradas ni migraciones.
