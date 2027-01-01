# Pruebas de punta a punta

Playwright contra la tienda real (`next start`), con una base descartable y sin servicios externos.

```bash
npm run test:e2e      # build + todas las pruebas (Chromium)
npm run test:e2e:ui   # modo interactivo (hace falta un build previo: npx next build)
```

Vitest no mira `e2e/`, y Playwright solo toma los `*.spec.ts` y `*.setup.ts` de esta carpeta.

## Base de datos

Las pruebas vacían la base y la vuelven a sembrar. Nunca corren contra la base compartida:

- **CI:** el Postgres descartable del job (`DATABASE_URL` en localhost).
- **Local:** siempre el esquema `pruebas` de `DIRECT_URL` (el mismo de los tests de
  integración; no correr las dos cosas a la vez), aunque la URL diga localhost: `public` sin
  esquema solo se usa con el Postgres del job de GitHub Actions (`CI` y `GITHUB_ACTIONS`). `e2e/apoyo/entorno.ts` rechaza además los
  parámetros `host`, `hostaddr` y `options` en la cadena de conexión.

El setup global (`e2e/setup-global.ts`) aplica las migraciones, vacía las tablas y carga el seed
de `e2e/apoyo/datos.ts`:

| Dato          | Detalle                                                                                                           |
| ------------- | ----------------------------------------------------------------------------------------------------------------- |
| Admin         | `USUARIOS.admin` (email verificado, rol admin)                                                                    |
| Comprador     | `USUARIOS.comprador` (email verificado)                                                                           |
| Productos     | `PRODUCTOS.sticker` (físico y digital, con stock), `pinAgotado` (físico sin stock), `printDigital` (solo digital) |
| Zonas         | Tucumán, NOA y Resto del país, con tarifas de Andreani y Correo Argentino                                         |
| Tienda        | Datos bancarios de prueba (transferencia) y email de avisos                                                       |
| Datos legales | La fila inicial, igual a la de la migración                                                                       |

Las contraseñas del seed son de prueba y solo existen en esa base.

## El servidor de las pruebas

`playwright.config.ts` levanta `next start` en el puerto 3100 con el entorno de
`e2e/apoyo/entorno.ts`: `E2E=1`, secretos de prueba, y vacías las claves de Resend, Mercado Pago,
Storage y Google (aunque estén en el `.env`). Con `E2E=1` (que nunca se activa en Vercel):

- **Mercado Pago:** pasarela falsa (`infra/e2e/pasarela-falsa.ts`). Crear el cobro devuelve un
  link a `mercadopago.e2e.invalid`, que la prueba intercepta. El pago aprobado se simula con el
  webhook firmado.
- **Emails:** no sale ninguno; cada uno queda como JSON en `e2e/.salida/emails`.

## Ayudas (`e2e/apoyo/`)

| Archivo            | Qué da                                                                                                                                                      |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fixtures.ts`      | `test` y `expect`. Fixtures: `baseLimpia` (vuelve a sembrar y borra los emails antes de la prueba) y `consultarBase` (SQL contra la base de las pruebas)    |
| `sesion.ts`        | `SESION.admin` / `SESION.comprador` para `test.use({ storageState })`, e `ingresarComo(page, rol)`                                                          |
| `datos.ts`         | `USUARIOS`, `PRODUCTOS`, `ZONAS`, `CATEGORIAS`, `BANCO`                                                                                                     |
| `emails.ts`        | `esperarEmail({ para, asunto })`, `leerEmails()`, `borrarEmails()`                                                                                          |
| `mercadopago.ts`   | `interceptarPagoMercadoPago(page)` (frena en el checkout y da el id de la order) y `aprobarPagoMercadoPago(request, orderId)`                               |
| `base-e2e.ts`      | `reiniciarBaseE2E()` y `consultarBase(sql, parámetros)`. El seed en sí está en `base.ts` y corre con tsx (`sembrar.ts`), porque el cliente de Prisma es ESM |
| `accesibilidad.ts` | `revisarAccesibilidad(page, nombre)`: axe con las reglas WCAG 2.1 A y AA, sin desactivar ninguna                                                            |

```ts
import { expect, test } from "./apoyo/fixtures";
import { interceptarPagoMercadoPago, aprobarPagoMercadoPago } from "./apoyo/mercadopago";
import { esperarEmail } from "./apoyo/emails";
import { SESION } from "./apoyo/sesion";

test.use({ storageState: SESION.comprador });

test("compra con Mercado Pago", async ({ page, request, baseLimpia }) => {
  // ... agregar al carrito y completar el checkout ...
  const pago = interceptarPagoMercadoPago(page);
  await page.getByRole("button", { name: /pagar/i }).click();
  const { orderId, volver } = await pago;
  await aprobarPagoMercadoPago(request, orderId);
  await page.goto(`${volver}?pago=aprobado`);
  await esperarEmail({ para: "comprador.e2e@example.com", asunto: /pedido/i });
});
```

`apoyo.spec.ts` comprueba que estas ayudas anden (seed, emails y webhook firmado).

`accesibilidad.spec.ts` pasa axe por las páginas de la tienda y del panel, en celular y en compu.
Para sumar una página, agregala a la lista que corresponda (`PUBLICAS`, `DEL_COMPRADOR` o
`DEL_PANEL`) con un `listo` que venga de los datos, no del HTML fijo: así no se miden los esqueletos.

Lo que axe no puede decidir solo (por ejemplo, el contraste de un texto tapado en parte) no hace
fallar la prueba, pero hay que mirarlo a mano. Sale en la consola como
`axe sin decidir · página · [regla] selector: motivo`, y queda en el log del job aunque todo pase. En
el reporte también está, como anotación de cada prueba, pero el CI solo sube el reporte si algo falla.

Axe encuentra solo una parte de los problemas: el foco, el orden de lectura y el uso
con teclado hay que probarlos aparte.

Las pruebas corren de a una (comparten la base). Si una falla, en `e2e/.salida/` quedan el
reporte HTML, la traza, la captura y el video; en CI se suben como artefacto `e2e-reporte`.
