# Tienda Noah

Tienda online a medida (Next.js App Router + TypeScript). El diseño completo está en
`docs/superpowers/specs/2026-12-04-tienda-noah-design.md`.

## Estructura

| Carpeta    | Qué tiene                                                                  |
| ---------- | -------------------------------------------------------------------------- |
| `app/`     | Next.js: tienda pública, cuenta, panel `/admin`, rutas de API              |
| `core/`    | Lógica de negocio en TypeScript puro, detrás de puertos                    |
| `infra/`   | Implementaciones de los puertos (Prisma, Storage, Resend, Mercado Pago...) |
| `cliente/` | Configuración de esta tienda (marca, módulos, textos)                      |
| `prisma/`  | Esquema y migraciones                                                      |

## Comandos

Requiere Node 24.

```bash
npm install
cp .env.example .env   # y completar valores
npm run dev            # http://localhost:3000
npm test               # tests de core (Vitest, sin base)
npm run test:integracion  # tests de infra/ contra el esquema `pruebas` de la base
npm run lint           # ESLint (incluye las reglas de dependencias de core/)
npm run typecheck      # TypeScript
npm run format         # Prettier
```

## CI

GitHub Actions (`.github/workflows/ci.yml`) corre en cada PR a `DEV` o `main` y en cada push a `DEV`:
`npm ci`, lint, typecheck, formato, tests de core e infra y `next build`. No usa secretos.
Los tests de integración no corren en CI porque necesitan la base: se corren a mano con `npm run test:integracion`.

## Base de datos

Supabase Postgres + Prisma 7 (`prisma/schema.prisma`, configuración en `prisma.config.ts`).
El cliente se genera en `generated/prisma` (fuera de git) con `npm install` o `npx prisma generate`,
y la app lo usa desde `infra/prisma/cliente.ts`.

```bash
npm run db:migrate   # crea y aplica migraciones en desarrollo
npm run db:deploy    # aplica migraciones pendientes (producción)
npm run db:seed      # carga datos de ejemplo
npm run db:studio    # explorador de datos
```

- Todas las tablas tienen RLS activo y sin políticas: la Data API de Supabase no ve nada; la app entra solo por Prisma.
- Reglas que Prisma no expresa (stock y montos no negativos, puntaje 1 a 5, día de corte del mail club entre 1 y 28) están como CHECK en SQL dentro de las migraciones.

## Leer el catálogo desde las pantallas

Del lado del servidor (Server Components o Server Actions):

```ts
import { catalogo } from "@/infra/catalogo";

const categorias = await catalogo.listarCategorias();
const productos = await catalogo.listarProductos({
  categoriaSlug: "stickers",
  orden: "precio_asc",
});
const producto = await catalogo.verProducto("sticker-ejemplo"); // null si no se puede mostrar
const mailClub = await catalogo.verMailClub(); // edición a la venta, mes de entrega y día de corte
```

Los precios vienen en centavos. Cada producto trae `disponibilidad`, `agotado` y `precioDesde`.
Las imágenes vienen como `{ url, alt, orden }` y el banner del mail club como `urlBanner`, listos para `<Image>` de `next/image`.

## Envíos y checkout

```ts
import { checkout, PROVINCIAS } from "@/infra/checkout";

// En el checkout, antes de crear el pedido:
const envio = await checkout.cotizarEnvio(["fisico", "digital"], { provincia, codigoPostal });
// Solo digitales → { ok: true, requiereEnvio: false, costo: 0 }
// Sin zona → { ok: false, error: "sin_envio", mensaje } (el checkout no puede seguir)

// Al confirmar (vuelve a cotizar y guarda costo y zona en el pedido):
const resultado = await checkout.crearPedido(datos);
```

Reglas de la tabla de zonas (`core/envios/zonas.ts`):

- Un solo precio por pedido, el de la zona.
- Solo cuentan las zonas activas.
- El código postal (4 dígitos o CPA) gana sobre la provincia. Si dos zonas empatan, gana la de menor `orden`.
- Una zona sin provincias ni códigos no cubre nada (no hay comodín): "Resto del país" lista sus provincias.
- La provincia se compara sin tildes ni mayúsculas, y reconoce "CABA", "Capital Federal" y "Provincia de Buenos Aires". `PROVINCIAS` tiene las 24 jurisdicciones para el selector.

## Pagos con Mercado Pago

Checkout Pro con la **API de Orders** (la de Preferencias queda como vía vieja) y webhook.
Core: `core/pagos/` (puerto `PasarelaMercadoPago`, casos de uso `iniciarPagoMercadoPago` y
`procesarNotificacionPago`). Infra: `infra/mercadopago/` con el SDK oficial.

- **Pagar:** después de `checkout.crearPedido(...)` con `medioPago: "mercadopago"`, `checkout.pagarConMercadoPago(pedidoId)` crea la order y devuelve su `checkout_url`.
  - La order lleva los ítems y el envío como un ítem más (la suma es el total del pedido) y `external_reference` = id del pedido.
  - Manda nombre y apellido del comprador y el resumen de tarjeta con el nombre de la tienda (`statement_descriptor`, desde `cliente/`), como pide el checklist de calidad de Mercado Pago.
  - Excluye efectivo (`not_allowed_types: ticket, atm`), usa `capture_mode: automatic` (aprobado o rechazado en el momento) y su `expiration_time` termina con la reserva de 30 minutos.
  - Al volver, Mercado Pago redirige a `/pedido/<token>?pago=aprobado|pendiente|rechazado` (la página es del chat Visual; ver `infra/rutas.ts`).
- **Webhook:** `POST /api/webhooks/mercadopago`. La API de Orders no acepta una URL de notificación por order: vale la que se configura en la aplicación de Mercado Pago (una por aplicación y modo). Por eso producción y `DEV` usan **aplicaciones distintas**, cada una con su URL, su access token y su clave secreta (ver los pasos).
  - Verifica `x-signature` con `MP_WEBHOOK_SECRET` (validador del SDK; prueba el `data.id` tal cual y en minúsculas); lo que no valida → 401.
  - Solo procesa `type=order` y consulta la order a la API: el cuerpo del aviso no se usa.
  - Aprobada por el total → `registrarPagoAprobado` (idempotente; reactiva un pedido vencido si hay stock o lo marca para revisión).
  - Pendiente, rechazada o devuelta → el pedido no cambia.
  - Aprobada por otro monto o moneda → no se da por pagada y queda con `requiereRevision`.
  - Responde 500 solo cuando conviene que Mercado Pago reintente (conflicto o error).
- En local, Mercado Pago no puede llamar a `localhost`: el webhook se prueba contra el despliegue.

### Pasos en Mercado Pago (los hace Agustín)

1. En [Mercado Pago Developers](https://www.mercadopago.com.ar/developers/panel/app), **Crear aplicación**: Checkout Pro, tipo de API **API de Orders**, nombre `tienda-noah-pruebas`.
2. En la aplicación → **Cuentas de prueba**: crear un usuario **vendedor** y uno **comprador** (Argentina). Guardá sus datos; no los pegues en el chat ni en el repo.
3. Entrar al panel **con el usuario vendedor de prueba**, crear ahí una aplicación igual (Checkout Pro, API de Orders) y copiar su **Access Token** de producción (con un usuario de prueba son credenciales de prueba) a `MP_ACCESS_TOKEN`.
4. En esa aplicación → **Webhooks → Configurar notificaciones**:
   - En **Producción** (para Mercado Pago, las credenciales del vendedor de prueba son de producción), URL: `https://tienda-noah-swart.vercel.app/api/webhooks/mercadopago`.
   - Evento: **Order (Mercado Pago)**.
   - Guardar y copiar la **Clave secreta**: va a `MP_WEBHOOK_SECRET`.
5. Cargar `MP_ACCESS_TOKEN` y `MP_WEBHOOK_SECRET` en el `.env` local y en Vercel (**Production**) y hacer Redeploy de `main`.
6. **Para `DEV`:** con el mismo usuario vendedor de prueba, crear otra aplicación igual (por ejemplo `tienda-noah-dev`). En su **Webhooks → Producción**, URL: `https://<URL de la rama DEV>/api/webhooks/mercadopago?x-vercel-protection-bypass=<secreto de Protection Bypass for Automation>` (el parámetro deja pasar el aviso por la protección de las previsualizaciones; no cambia la firma). Su access token y su clave secreta van a `MP_ACCESS_TOKEN` y `MP_WEBHOOK_SECRET` en Vercel, entorno **Preview**, limitadas a la rama `DEV`.
7. Para pagar en las pruebas: entrar a Checkout Pro **con el usuario comprador de prueba** y usar las [tarjetas de prueba](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/integration-test-introduction) (titular `APRO` para aprobado, `OTHE` para rechazado).

## Pago por transferencia

`infra/transferencia.ts` (solo servidor) es la entrada para la pantalla del link del pedido:

- `transferencia.ver(token)`: alias, CBU, titular, total, número y vencimiento de la reserva (48 h). Los datos bancarios salen de `ConfigTienda` (el seed carga unos de ejemplo, claramente falsos; los reales los carga la dueña y nunca van en el repo).
- Comprobante (imagen JPG/PNG/WebP/HEIC o PDF, hasta 5 MB), en dos pasos porque Vercel corta los cuerpos de más de 4,5 MB:
  1. `transferencia.prepararComprobante(token)` da una URL firmada; el navegador sube el archivo directo al bucket `privado`, carpeta `comprobantes/<pedidoId>/`.
  2. `transferencia.confirmarComprobante(token, ruta)` lee el principio del archivo, valida el **tipo por contenido** (no por extensión) y el tamaño, y pasa el pedido a `en_revision`. Si no sirve, o el pedido ya venció, borra el archivo.
- Solo hace falta el token del link del pedido; no hace falta cuenta.
- `transferencia.linkComprobante(pedidoId)`: link firmado de 5 minutos para el panel (lo tiene que llamar un admin).

## Cuentas (login)

Auth.js (`next-auth` 4, la versión estable) con sesión en una cookie JWT cifrada con `AUTH_SECRET`.

- **Email y contraseña:** `app/acciones/cuenta.ts` (`registrarse`, `ingresar`, `salir`, `sesionActual`; contrato en `app/acciones/tipos.ts`).
  - Hash con bcrypt (costo 12). Contraseña de 8 caracteres a 72 bytes.
  - El error de ingreso es el mismo si el email no existe o si la contraseña está mal.
  - Límite de intentos (tabla `intentos_ingreso`): 5 fallidos por email o 20 por IP en 15 minutos, y 5 registros por IP por hora.
- **Google:** desde el navegador, `signIn("google")` de `next-auth/react`. Si el email de Google coincide con una cuenta existente, entra a esa cuenta. Si esa cuenta no tenía el email verificado, se le borra la contraseña, porque pudo crearla otra persona con ese email.
- **Roles:** `cliente`, `admin` y `desarrollador`. El admin nunca se obtiene desde la web: `npm run admin:asignar` (o el seed) se lo da a los emails de `ADMIN_EMAILS` que ya tengan cuenta y hayan entrado con Google.
- **Panel:** `requerirAdmin()` de `infra/sesion.ts`, en páginas y acciones del panel. Sin sesión redirige a `/ingresar` y sin rol admin responde 404. El rol se lee de la base en cada llamada.
- **Recuperar contraseña y confirmar email:** `pedirRecuperacionContrasenia`, `restablecerContrasenia`, `pedirVerificacionEmail` y `confirmarEmail` (lógica en `core/cuentas/tokens.ts`).
  - El link va por email, con Resend, y es de un solo uso.
  - El de recuperación dura 1 hora y lleva a `/recuperar/<token>`. El de confirmación dura 24 horas y lleva a `/verificar-email/<token>`.
  - En la tabla `tokens_verificacion` se guarda solo el SHA-256 del token. Un link nuevo anula el anterior del mismo tipo.
  - Pedir recuperación responde igual exista o no la cuenta. Hay límite de 3 pedidos por hora por email y 10 por IP.
  - Cambiar la contraseña con el link también confirma el email.
  - Las sesiones abiertas en otros dispositivos siguen hasta que vencen: con sesión JWT no hay cómo cerrarlas desde el servidor.
  - Las plantillas están en `emails/plantillas-cuenta.ts`.

### Google OAuth (lo hace Agustín, una vez)

1. En [Google Cloud Console](https://console.cloud.google.com/), creá un proyecto (por ejemplo "Tienda Noah").
2. **Google Auth Platform → Branding** (pantalla de consentimiento):
   - tipo **Externo**;
   - nombre "Noah's space" y email de soporte;
   - alcances: los básicos (`openid`, `email`, `profile`), que no necesitan verificación de Google.
3. En **Audience**, pasala a **En producción** para que entre cualquier cuenta de Google. En modo prueba solo entran los usuarios de prueba que agregues.
4. **Clients → Crear cliente → Aplicación web**:
   - **Orígenes de JavaScript autorizados:** `http://localhost:3000`, `https://tienda-noah-swart.vercel.app` y `https://<URL de la rama DEV>`.
   - **URIs de redireccionamiento autorizados:** `http://localhost:3000/api/auth/callback/google`, `https://tienda-noah-swart.vercel.app/api/auth/callback/google` y el de la rama `DEV`: `https://<URL de la rama DEV>/api/auth/callback/google`.
5. Copiá el ID de cliente en `AUTH_GOOGLE_ID` y el secreto en `AUTH_GOOGLE_SECRET`, en el `.env` y en Vercel (Production y Preview).
6. Generá `AUTH_SECRET` (comando en `.env.example`): uno para el `.env` y otro para Vercel.

En los deploys de preview, Google no anda porque su URL no está registrada; email y contraseña sí.

### Dar el rol admin

1. Noah entra una vez a la tienda con Google.
2. Agustín pone su email en `ADMIN_EMAILS` del `.env` y corre `npm run admin:asignar` (o `npm run admin:asignar -- email@ejemplo.com`).

## Productos digitales (archivos y descargas)

- **Archivos:** cada formato digital tiene uno o más archivos en el bucket `privado`, carpeta `digitales/<productoId>/`. Los comprobantes van en otra carpeta, `comprobantes/`.
- **Sin archivo no se vende:** un formato digital sin archivo no aparece en la ficha ni se puede agregar al carrito. Un producto que solo es digital y no tiene archivo no se muestra.
- **Descargas:** cuando el pedido se paga, se registra una descarga por cada archivo de los productos comprados en digital (tabla `descargas`). `verPedido(token)` trae los links en `pedido.descargas`:
  - son links firmados de Supabase que vencen a las 24 horas;
  - se arman de nuevo cada vez que se abre el pedido;
  - el archivo se baja con su nombre;
  - no hay límite de descargas: el token del pedido ya es el secreto.
- **El email con los links** queda para la tarea de emails (Resend).

### Cargar archivos por consola

Desde el panel se cargan con las acciones de catálogo (ver [Panel de catálogo](#panel-de-catálogo-admin)). El script sigue sirviendo para cargas por consola:

```bash
npm run digital:archivos -- subir print-arbol ./print-arbol.png "Print Árbol.png"
npm run digital:archivos -- listar print-arbol
npm run digital:archivos -- quitar <id del archivo>
```

- El tipo se toma del contenido del archivo: PNG, JPG, WebP, PDF o ZIP, de hasta 50 MB. El tercer argumento es el nombre con el que se descarga.
- Un archivo que ya está en algún pedido no se puede quitar, porque esos clientes lo siguen descargando.
- Usa `DIRECT_URL`, `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` del `.env`.

## Emails al comprador (Resend)

| Email                        | Cuándo sale                                                                                                                                      |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pedido_recibido`            | Al crear el pedido. Si es transferencia, lleva alias, CBU, titular y vencimiento                                                                 |
| `comprobante_recibido`       | Al subir el comprobante                                                                                                                          |
| `recordatorio_transferencia` | A las 24 h sin comprobante (cron)                                                                                                                |
| `pago_confirmado`            | Al pagarse (Mercado Pago o transferencia confirmada). Con digitales, manda a descargar desde `/pedido/<token>`, donde se arman los links de 24 h |
| `pago_no_confirmado`         | Al rechazar el comprobante desde el panel. Lleva el motivo y los datos para transferir: el comprador puede subir otro dentro del plazo           |
| `pedido_cancelado`           | Al vencer la reserva o al cancelar desde el panel (con el motivo que escribió Noah)                                                              |
| `pedido_despachado`          | Al despachar desde el panel, con el número de seguimiento                                                                                        |

- **Lógica:** `core/emails`. El puerto `EnviadorEmails` sirve también para los emails de cuenta (recuperar contraseña, verificar email).
- **Adaptadores:** `infra/emails/enviadores.ts` tiene el de Resend (API con `fetch`) y el de log, que se usa si falta `RESEND_API_KEY`.
- **Plantillas:** todo el texto y el HTML están en `emails/plantillas.ts`. Para cambiar el diseño se reemplaza ese archivo, sin tocar la lógica.
- **Nunca frena un pedido:** el email se manda después de guardar el cambio, y un error de envío no revierte nada.
- **Sin duplicados:** la tabla `emails_pedido` tiene un registro por pedido, tipo y ronda, así que aunque el webhook llegue dos veces sale un solo email. La ronda solo cambia en los emails de comprobante: cada comprobante rechazado abre una nueva. Además se usa el `Idempotency-Key` de Resend.
- **Reintentos:** si falla, queda pendiente y el cron (`/api/cron/emails`, incluido en `todas`) lo reintenta hasta 5 veces. Los errores que no se arreglan solos no se reintentan, por ejemplo un 403 por remitente de prueba o una dirección inválida. Antes de cada envío se chequea que el email siga correspondiendo: no se recuerda una transferencia que ya tiene comprobante.
- **Sin dominio propio:** con `onboarding@resend.dev`, Resend solo entrega al email del dueño de la cuenta. Para mandarles a los clientes hay que verificar un dominio en resend.com/domains y cambiar `EMAIL_REMITENTE`.

## Avisos a Noah

Emails a `ConfigTienda.emailAvisos`. Si no hay email cargado, no avisa ni falla.

| Aviso                 | Cuándo                                                                                        |
| --------------------- | --------------------------------------------------------------------------------------------- |
| `aviso_pedido_pagado` | Entra un pago: Mercado Pago aprobado o transferencia confirmada                               |
| `aviso_comprobante`   | Un comprador sube el comprobante (uno por comprobante)                                        |
| `aviso_pago_revisar`  | Un pago de Mercado Pago queda para revisar (monto distinto, o pago tardío sin stock)          |
| `aviso_stock_bajo`    | Un pedido deja algún producto en el umbral de stock bajo o menos (solo el que lo hace cruzar) |

- **Cola:** usan la misma de los emails al comprador (`emails_pedido`), con reintentos e idempotencia: un aviso no sale dos veces. Antes de mandar se chequea que siga correspondiendo.
- **Contenido:** número de pedido, comprador, total y link al pedido en `/panel`, sin datos de pago. Las plantillas están en `emails/plantillas-avisos.ts`.
- **Canales:** el puerto `CanalAvisos` (`core/pedidos/puertos.ts`) permite sumar WhatsApp o push. `variosCanales` los junta.

## Panel de pedidos (admin)

Acciones en `app/acciones/panel/pedidos.ts`; el contrato está en `app/acciones/tipos.ts`.

- **Lectura:** resumen del inicio, lista con filtros y búsqueda, detalle con historial, link al comprobante y links a los comprobantes rechazados.
- **Cambios:** confirmar o rechazar transferencia, cancelar (solo antes del pago), marcar entregado y marcar revisado un pago de Mercado Pago marcado para revisar (con nota opcional, sin cambiar el estado). Rechazar vuelve el pedido a pendiente de pago dentro del plazo original, con el stock reservado.
- **Despacho:** `despacharPedido(id, numeroSeguimiento, empresa?)`, solo para pedidos pagados con productos físicos.
  - El pedido pasa a despachado ("En camino") y el comprador recibe el email con el número.
  - `empresa` se indica solo si no es Andreani.
  - Se marca entregado solo a los 15 días contados desde el despacho (`despachadoEn`), o antes desde el panel.
  - Las descargas de un pedido mixto se registran al pagarse y no cambian.
- **Stock bajo:** el umbral es `ConfigTienda.umbralStockBajo` (3 por defecto).
- **Permisos:** cada acción lee el rol de la base. Sin sesión de admin devuelve `no_autorizado` y no hace nada. Las páginas del panel igual tienen que llamar a `requerirAdmin()`.
- **Lógica:** `core/pedidos/panel.ts` (consultas) y `core/pedidos/vista-panel.ts` (lo que ve Noah). Los casos de uso son los mismos que usan Mercado Pago y el cron (`core/pedidos/casos-de-uso.ts`): confirmar una transferencia registra las descargas y manda el email de pago igual que un pago aprobado.
- **Historial:** tabla `eventos_pedido`. Cada cambio de estado guarda quién lo hizo y cuándo, en la misma transacción.

## Zonas de envío (admin)

Acciones en `app/acciones/panel/zonas.ts`; el contrato está en `app/acciones/tipos.ts`. Es la misma tabla `zonas_envio` que usa el cotizador del checkout.

- **Operaciones:** listar, crear, editar, pausar o reactivar, borrar (solo si ningún pedido la usó) y ordenar.
- **Provincias:** las 24 oficiales. Una provincia puede estar en dos zonas: gana la de más arriba.
- **Códigos postales:** sueltos (`4000`, o el CPA `T4000ABC`) o rangos (`4000-4199`).
  - Ganan sobre la provincia.
  - Un mismo código no puede estar en dos zonas activas: el error dice qué código y con qué zona choca.
- **Aviso:** la lista trae `provinciasSinZona`, las provincias sin ninguna zona activa.
- **Auditoría:** va a `cambios_configuracion`, con el detalle empezando por "Zonas de envío:". No hizo falta tabla nueva.
- **Lógica:** `core/envios/panel-zonas.ts`. Los rangos los entiende `zonaPara` en `core/envios/zonas.ts`.

## Mail club en el panel (admin)

Acciones en `app/acciones/panel/mail-club.ts`; el contrato está en `app/acciones/tipos.ts`.

- **Qué es una edición:** un producto de tipo `mail_club` con su `EdicionMailClub`, en papel (sin límite de stock), digital o los dos.
- **Operaciones:** listar, ver, crear (queda oculta), editar, publicar y despublicar.
  - Una edición por mes. No se crea en un mes que ya cerró.
  - Con pedidos no se le cambia el mes ni se le saca un formato.
- **Venta:** la carta de un mes se vende desde el día después del corte del mes anterior hasta el corte (`ConfigTienda.diaCorteMailClub`, 20 por defecto).
  - Pueden estar publicadas varias a la vez: la tienda vende la que le toca por fecha (`edicionVigente`).
- **Estados:** a la venta, publicada (abre más adelante), oculta o cerrada, con las unidades vendidas en pedidos pagos.
- **Auditoría:** va a `cambios_configuracion`, con el prefijo "Mail club:".
- **Banner:** se sube directo al bucket `imagenes` en tres pasos y se valida al guardar la edición; el anterior se borra.
- **Pendiente:** la carga del archivo del formato digital de una edición.

## Configuración de la tienda (admin)

Acciones en `app/acciones/panel/configuracion.ts`; el contrato está en `app/acciones/tipos.ts`. Los datos viven en `ConfigTienda`, una sola fila.

- **Transferencias:**
  - Alias, CBU o CVU y titular van los tres o ninguno. Sin ellos, la tienda no ofrece transferencia.
  - El CBU se valida con sus dos dígitos verificadores (algoritmo del BCRA). El banco es opcional.
- **Stock bajo y mail club:** el umbral de stock bajo (0 a 999) y el día de corte del mail club (1 a 28).
- **Avisos a Noah:** email (si está cargado) y WhatsApp, con su interruptor y su número. Todavía no se manda ningún aviso: los usa la tarea de avisos.
- **Roles:** se muestra quiénes son admin. Para asignar el rol se sigue usando `npm run admin:asignar`.
- **Auditoría:** la tabla `cambios_configuracion` guarda quién cambió qué y cuándo.
  - El CBU queda solo con sus últimos 4 dígitos.
  - Alias, titular y banco no se escriben: solo consta que cambiaron.
- **Email de respuesta:** sigue en la variable `EMAIL_RESPONDER_A`, porque va atado al dominio configurado en Resend.
- **Lógica:** `core/configuracion`.

## Panel de catálogo (admin)

Acciones en `app/acciones/panel/catalogo.ts`; el contrato está en `app/acciones/tipos.ts`.

- **Productos:**
  - lista con filtro por categoría, búsqueda y estado (publicado, oculto o archivado);
  - crear y editar nombre, slug, descripción, categoría, destacado y los formatos físico (precio y stock) y digital (precio);
  - publicar, ocultar y reordenar.
  - El slug se genera del nombre si no se escribe (`print-cafe`, `print-cafe-2` si está tomado).
- **Borrar o archivar:** sin pedidos se borra, con sus fotos y archivos. Con pedidos solo se archiva: queda oculto y fuera de la lista, y se puede restaurar.
- **Fotos:** van al bucket público `imagenes`, con subida directa del navegador por URL firmada.
  - Se aceptan JPG, PNG o WebP de hasta 5 MB, como mucho 10 por producto. El tipo se valida por el contenido.
  - No se generan tamaños, porque la tienda usa `next/image`. La primera foto es la portada.
- **Archivos digitales:** van al bucket privado (`digitales/<productoId>/`) con las mismas reglas que el script. Un archivo que ya está en pedidos no se quita.
- **Categorías:** crear, editar (con el interruptor de visible), reordenar y borrar (solo vacías).
- **Mail club:** sus productos no aparecen ni se pueden tocar desde acá; tienen su propio panel.
- **Auditoría:** la tabla `cambios_catalogo` guarda quién cambió qué y cuándo, con el email del admin.
- **Lógica:** `core/catalogo/panel.ts` (casos de uso), `panel-reglas.ts` (validaciones, slug, fotos) y `panel-vista.ts` (lo que ve Noah).

## Tareas programadas (crons)

`GET /api/cron/<tarea>` con `Authorization: Bearer <CRON_SECRET>`. Tareas: `vencer-reservas`,
`recordatorios`, `entregas` y `todas` (en ese orden). Se pueden correr varias veces sin efectos dobles.

```bash
curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/todas
```

- **Vercel Cron** (`vercel.json`): `/api/cron/todas` una vez por día, a las 06:00 de Argentina (el máximo del plan Hobby).
- **Vencimiento perezoso:** antes de leer el catálogo (como mucho una vez por minuto) y siempre antes de crear un pedido, se vencen las reservas. Así el stock de un pedido de Mercado Pago sin pagar vuelve a la venta a los 30 minutos aunque el cron no haya corrido.
- **Supabase Cron** (pg_cron + pg_net): `/api/cron/todas` cada 15 minutos desde la base, con `CRON_SECRET` guardado en Supabase Vault. Se programa con `npm run cron:programar -- https://<dominio>` (ver [Despliegue](#despliegue-en-vercel)); `npm run cron:programar -- --quitar` lo saca. El código está en `infra/cron/programar-supabase.ts`: el secreto sale del `.env` local y nunca entra al repo.
- **Recordatorio de transferencia:** sale a las **24 h** sin comprobante (`PLAZOS.recordatorioTransferenciaMs` en `core/pedidos/reglas.ts`). Con Supabase Cron cada 15 minutos llega como mucho 15 minutos después; si Supabase Cron se quitara, el cron diario solo no alcanza para avisar antes de la cancelación de las 48 h.
- Los avisos a clientes pasan por el puerto `NotificadorClientes`. Por ahora la implementación solo registra en el log (sin datos personales), hasta integrar Resend.

## Imágenes y archivos (Supabase Storage)

| Bucket     | Acceso                                     | Qué guarda                                         |
| ---------- | ------------------------------------------ | -------------------------------------------------- |
| `imagenes` | Público (por URL)                          | Fotos de productos y banners del mail club         |
| `privado`  | Privado (links firmados desde el servidor) | Archivos digitales y comprobantes de transferencia |

- `npm run storage:preparar` crea o actualiza los buckets (usa `DIRECT_URL`, no necesita claves de Supabase).
- No hay políticas sobre `storage.objects`: desde el navegador nadie lista ni sube archivos por su cuenta. Las subidas las hace el servidor con `SUPABASE_SERVICE_ROLE_KEY` (`infra/storage/supabase.ts`) o el navegador con una URL firmada que arma el servidor para **un** archivo y una ruta.
- Las URLs públicas se arman en `infra/storage/urls.ts` con `SUPABASE_URL`.
- El redimensionado lo hace `next/image` (`remotePatterns` en `next.config.ts`, solo para el bucket `imagenes`): las transformaciones de imagen de Supabase no están en el plan gratis.

## Tests de integración

`npm run test:integracion` aplica las migraciones a un esquema aparte (`pruebas`) de la base
de desarrollo y corre ahí los tests de `infra/`. Vacían ese esquema antes de cada test y nunca tocan `public`.

## Variables de entorno

| Variable                                | Dónde                         | Para qué                                                                                                                                                                                   |
| --------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `DATABASE_URL`                          | `.env` y Vercel (obligatoria) | Conexión de la app: pooler de Supabase en **modo transacción** (puerto 6543, `?pgbouncer=true`)                                                                                            |
| `DIRECT_URL`                            | Solo `.env` local             | Migraciones, seed y scripts: pooler en modo sesión (puerto 5432)                                                                                                                           |
| `SUPABASE_URL`                          | `.env` y Vercel (obligatoria) | URLs públicas de las imágenes. No es secreta                                                                                                                                               |
| `SUPABASE_SERVICE_ROLE_KEY`             | `.env` y Vercel (obligatoria) | Clave secreta de Supabase (`sb_secret_...`, de Project Settings → API Keys → Secret keys; no la legacy de service_role): subidas a Storage y links firmados. Saltea RLS: **solo servidor** |
| `AUTH_SECRET`                           | `.env` y Vercel (obligatoria) | Firma y cifra la cookie de sesión. Distinto en local y en Vercel                                                                                                                           |
| `NEXTAUTH_URL`                          | Solo `.env` local             | `http://localhost:3000`. En Vercel no va (ni en Production ni en Preview): Auth.js usa el dominio con el que se entra                                                                      |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | `.env` y Vercel               | Cliente OAuth de Google. Sin ellas no aparece el ingreso con Google                                                                                                                        |
| `ADMIN_EMAILS`                          | Solo `.env` local             | Emails a los que `npm run admin:asignar` les da el rol admin                                                                                                                               |
| `RESEND_API_KEY`                        | `.env` y Vercel               | Emails al comprador. Sin ella los emails solo van al log                                                                                                                                   |
| `EMAIL_REMITENTE`                       | `.env` y Vercel               | Sin dominio propio: `Noah's space <onboarding@resend.dev>` (solo entrega al dueño de la cuenta de Resend)                                                                                  |
| `EMAIL_RESPONDER_A`                     | `.env` y Vercel (opcional)    | Adonde llegan las respuestas de los clientes                                                                                                                                               |
| `CRON_SECRET`                           | `.env` y Vercel (obligatoria) | Protege `/api/cron/*`. **El mismo valor** en los dos lados (Supabase Cron lo lee de Vault)                                                                                                 |
| `DB_POOL_MAX`                           | Opcional                      | Conexiones por instancia hacia el pooler. Por defecto 3                                                                                                                                    |
| `URL_PUBLICA`                           | Solo `.env` local             | URL del sitio para los links de los emails y las URLs de Mercado Pago. En Vercel no hace falta: Production usa el dominio de producción y Preview la URL de la rama                        |
| `MP_ACCESS_TOKEN`                       | `.env` y Vercel (obligatoria) | Access token de Mercado Pago (de prueba mientras tanto). Solo servidor                                                                                                                     |
| `MP_WEBHOOK_SECRET`                     | `.env` y Vercel (obligatoria) | Clave secreta de webhooks de Mercado Pago: verifica la firma de los avisos                                                                                                                 |

## Despliegue en Vercel

Plan Hobby. El build no necesita la base ni secretos (el cliente de Prisma se crea en el primer
uso) y **no aplica migraciones**.

- **Producción: rama `main`.** Dominio de producción (hoy `https://tienda-noah-swart.vercel.app`). Vercel Cron corre solo acá, y es la URL que llama Supabase Cron.
- **Prueba: rama `DEV`**, en su URL fija de rama (`https://tienda-noah-git-dev-<equipo>.vercel.app`), con las variables del entorno **Preview** limitadas a `DEV`. Tiene la protección de acceso de Vercel: para entrar hay que tener sesión en Vercel.
- **URLs absolutas** (links de los emails, URLs de retorno de Mercado Pago): `urlPublica()` en `infra/rutas.ts` usa la URL de la rama en Preview y el dominio de producción en Production. No hace falta cargar `URL_PUBLICA` en Vercel; si se carga, manda en ese entorno.
- **Ingreso con Google:** en Vercel, Auth.js arma la URL de vuelta con el dominio con el que se entró, así que no hace falta `NEXTAUTH_URL` en ningún entorno de Vercel. Sí hay que dar de alta en Google la URL de vuelta de cada entorno.
- **Crons en `DEV`:** no corren (Vercel Cron es solo de producción y Supabase Cron llama a producción). Las reservas igual vencen solas al leer el catálogo o crear un pedido; los recordatorios, los reintentos de emails y las entregas automáticas se prueban llamando a `/api/cron/<tarea>` a mano.
- Región de las funciones: `gru1` (São Paulo, al lado de la base en `sa-east-1`), fijada en `vercel.json`.
- La app se conecta por el pooler en modo transacción (6543): es el que corresponde para funciones serverless, que abren y cierran conexiones todo el tiempo. Cada instancia usa como mucho `DB_POOL_MAX` conexiones.

### Pasos (los hace Agustín)

1. **Settings → Environments → Production → Branch Tracking** (en la interfaz vieja, **Settings → Git → Production Branch**): rama `main`.
2. **Settings → Environment Variables**, entorno **Production**: `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `RESEND_API_KEY`, `EMAIL_REMITENTE`, `EMAIL_RESPONDER_A`, `CRON_SECRET`, `MP_ACCESS_TOKEN` y `MP_WEBHOOK_SECRET` (`DIRECT_URL` no hace falta).
3. Entorno **Preview**, limitadas a la rama `DEV` (**Preview → Select Custom Branch → DEV**): las mismas doce. `MP_ACCESS_TOKEN` y `MP_WEBHOOK_SECRET` son las de la aplicación de Mercado Pago de `DEV` (ver [Pagos con Mercado Pago](#pagos-con-mercado-pago)). No cargar `URL_PUBLICA` ni `NEXTAUTH_URL`.
4. **Settings → Deployment Protection → Protection Bypass for Automation:** generar el secreto (va en la URL del webhook de Mercado Pago de `DEV`). Dejar activado **Settings → Environment Variables → Automatically expose System Environment Variables** (lo usa `urlPublica()`).
5. **Google Cloud → Credenciales → el cliente OAuth:** en **URI de redireccionamiento autorizados**, sumar `https://<URL de la rama DEV>/api/auth/callback/google` (además del de producción).
6. Redeploy de `main` y de `DEV` para que tomen las variables.
7. Si cambia el dominio de producción, volver a programar Supabase Cron con la URL nueva.

### Cada vez que haya migraciones nuevas

Antes de mergear a `DEV` un PR con migraciones, aplicarlas desde una máquina con el `.env`:

```bash
npm run db:deploy
```

### Programar Supabase Cron (una vez, con la URL)

```bash
npm run cron:programar -- https://<proyecto>.vercel.app
```

Activa pg_cron y pg_net, guarda `CRON_SECRET` en Vault y programa el trabajo `tienda-cron-todas`
cada 15 minutos. Se puede volver a correr (por ejemplo si cambia la URL o el secreto).
Las respuestas quedan unas horas en `net._http_response` para revisar errores.
