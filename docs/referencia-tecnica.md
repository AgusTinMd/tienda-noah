# Referencia técnica

Cómo funciona cada módulo: reglas de negocio, dónde está la lógica (`core/`) y cómo se usa desde
la aplicación. La configuración de los servicios externos está en la
[guía de operación](operacion.md).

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
// Con físicos → { ok: true, requiereEnvio: true, nombreZona, opciones: [{ empresa, costo, plazoEstimado }] }
//   (una por empresa con tarifa en la zona, de la más barata a la más cara)
// Sin zona → { ok: false, error: "sin_envio", mensaje } (el checkout no puede seguir)

// Al confirmar con la empresa elegida (vuelve a cotizar y guarda zona, empresa y su costo):
const resultado = await checkout.crearPedido({ ...datos, empresaEnvio: "correo_argentino" });
```

Reglas de la tabla de zonas (`core/envios/zonas.ts`):

- Un precio por pedido para cada empresa de envío (Andreani y Correo Argentino), según las tarifas de la zona (tabla `tarifas_envio`). Una empresa sin tarifa en la zona no se ofrece ahí.
- El cliente elige la empresa. El servidor valida que esa empresa envíe a la zona y toma el precio de su propia cotización, nunca el que mande el navegador (`falta_empresa_envio` o `empresa_envio_no_disponible` si no).
- Las empresas están en `EMPRESAS_ENVIO` (`core/envios/tipos.ts`). Sumar otra opción, como un retiro en sucursal, es agregarla ahí y al enum `EmpresaEnvio` de la base.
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
  - Al volver, Mercado Pago redirige a `/pedido/<token>?pago=aprobado|pendiente|rechazado` (ver `infra/rutas.ts`).
- **Webhook:** `POST /api/webhooks/mercadopago`. La API de Orders no acepta una URL de notificación por order: vale la que se configura en la aplicación de Mercado Pago (una por aplicación y modo). Por eso producción y `DEV` usan **aplicaciones distintas**, cada una con su URL, su access token y su clave secreta (ver la [guía de operación](operacion.md#mercado-pago)).
  - Verifica `x-signature` con `MP_WEBHOOK_SECRET` (validador del SDK; prueba el `data.id` tal cual y en minúsculas); lo que no valida → 401.
  - Solo procesa `type=order` y consulta la order a la API: el cuerpo del aviso no se usa.
  - Aprobada por el total → `registrarPagoAprobado` (idempotente; reactiva un pedido vencido si hay stock o lo marca para revisión).
  - Pendiente, rechazada o devuelta → el pedido no cambia.
  - Aprobada por otro monto o moneda → no se da por pagada y queda con `requiereRevision`.
  - Responde 500 solo cuando conviene que Mercado Pago reintente (conflicto o error).

## Pago por transferencia

`infra/transferencia.ts` (solo servidor) es la entrada para la pantalla del link del pedido:

- `transferencia.ver(token)`: alias, CBU, titular, total, número y vencimiento de la reserva (48 h). Los datos bancarios salen de `ConfigTienda` (el seed carga unos de ejemplo, claramente falsos; los reales se cargan desde el panel y nunca van en el repositorio).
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
  - Restablecer la contraseña cierra las sesiones abiertas en otros dispositivos (ver Cierre de sesiones).
  - Las plantillas están en `emails/plantillas-cuenta.ts`.

### Cierre de sesiones

La sesión es una cookie JWT, así que el servidor no puede borrarla. Para poder invalidarla, cada
cuenta tiene una versión de sesión (`usuarios.versionSesion`) que viaja en la cookie (claim `sv`).

- `sesionActual()` compara la versión de la cookie con la de la base en cada llamada: si no
  coincide, la sesión ya no vale.
- Restablecer la contraseña con el link sube la versión, y con eso cierra todas las sesiones
  abiertas. La sesión nueva sale con la versión actual.
- La regla está en `core/cuentas/reglas.ts` (`sesionVigente`).

## Mi cuenta

Acciones en `app/acciones/mi-cuenta.ts` (lógica en `core/cuentas/mi-cuenta.ts`). Todas piden
sesión.

- **Mis pedidos:** `misPedidos()` lista los pedidos de la cuenta, del más nuevo al más viejo, con
  número, estado, total, unidades y productos. `verMiPedido(token)` muestra el detalle de un pedido
  propio.
- **Pedidos de invitado:** los pedidos hechos sin cuenta con el mismo email se vinculan a la
  cuenta, solo si el email está confirmado (cualquiera puede registrar un email ajeno). Se vinculan al ingresar (con contraseña o Google), al confirmar el email, al restablecer la contraseña y antes de listar.
- **Descargas:** `misDescargas()` junta los archivos de los pedidos pagos con productos digitales,
  con links firmados que vencen a las 24 horas.
- **Reseñas:** cada pedido trae `productosParaResenar`: los productos que ya se pueden reseñar,
  cada uno una vez, con la reseña propia (estado y puntaje) si ya se dejó.
- **Datos:** `cambiarNombreCuenta` y `cambiarContraseniaCuenta`. Cambiar la contraseña pide la
  actual (las cuentas que entran solo con Google no tienen) y tiene límite de 5 intentos cada 15
  minutos.
- **Checkout:** un pedido hecho con sesión queda asociado a la cuenta.

## Productos digitales (archivos y descargas)

- **Archivos:** cada formato digital tiene uno o más archivos en el bucket `privado`, carpeta `digitales/<productoId>/`. Los comprobantes van en otra carpeta, `comprobantes/`.
- **Sin archivo no se vende:** un formato digital sin archivo no aparece en la ficha ni se puede agregar al carrito. Un producto que solo es digital y no tiene archivo no se muestra.
- **Descargas:** cuando el pedido se paga, se registra una descarga por cada archivo de los productos comprados en digital (tabla `descargas`). `verPedido(token)` trae los links en `pedido.descargas`:
  - son links de la tienda, `/api/descargas/<id>?t=<token del pedido>&v=<vence>`, que vencen a las 24 horas y se arman de nuevo cada vez que se abre el pedido. Uno vencido lleva a `/pedido/<token>`, que da links nuevos;
  - al hacer clic, la tienda registra la descarga y redirige a un link firmado de Supabase de 5 minutos, con el nombre del archivo;
  - no hay límite de descargas: el token del pedido ya es el secreto.
- **Registro de descargas:** cada clic suma `cantidadDescargas` y la primera vez guarda `primeraDescargaEn` (art. 1116 CCyC: un digital descargado no tiene derecho de arrepentimiento). No cuentan los prefetch del navegador (`Sec-Purpose`/`Purpose: prefetch`) ni los `HEAD`. El detalle del pedido del panel lo muestra en `descargas` (archivo, producto, cantidad y primera fecha).
- **Email:** el de pago confirmado manda a descargar desde `/pedido/<token>`. Además del panel, los archivos se pueden cargar por consola (ver la [guía de operación](operacion.md#archivos-digitales-por-consola)).

## Emails al comprador (Resend)

| Email                        | Cuándo sale                                                                                                                                      |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pedido_recibido`            | Al crear el pedido. Si es transferencia, lleva alias, CBU, titular y vencimiento                                                                 |
| `comprobante_recibido`       | Al subir el comprobante                                                                                                                          |
| `recordatorio_transferencia` | A las 24 h sin comprobante (cron)                                                                                                                |
| `pago_confirmado`            | Al pagarse (Mercado Pago o transferencia confirmada). Con digitales, manda a descargar desde `/pedido/<token>`, donde se arman los links de 24 h |
| `pago_no_confirmado`         | Al rechazar el comprobante desde el panel. Lleva el motivo y los datos para transferir: el comprador puede subir otro dentro del plazo           |
| `pedido_cancelado`           | Al vencer la reserva o al cancelar desde el panel (con el motivo escrito en el panel)                                                              |
| `pedido_despachado`          | Al despachar desde el panel, con el número de seguimiento                                                                                        |

- **Lógica:** `core/emails`. El puerto `EnviadorEmails` sirve también para los emails de cuenta (recuperar contraseña, verificar email).
- **Adaptadores:** `infra/emails/enviadores.ts` tiene el de Resend (API con `fetch`) y el de log, que se usa si falta `RESEND_API_KEY`.
- **Plantillas:** todo el texto y el HTML están en `emails/plantillas.ts`. Para cambiar el diseño se reemplaza ese archivo, sin tocar la lógica.
- **Nunca frena un pedido:** el email se manda después de guardar el cambio, y un error de envío no revierte nada.
- **Sin duplicados:** la tabla `emails_pedido` tiene un registro por pedido, tipo y ronda, así que aunque el webhook llegue dos veces sale un solo email. La ronda solo cambia en los emails de comprobante: cada comprobante rechazado abre una nueva. Además se usa el `Idempotency-Key` de Resend.
- **Reintentos:** si falla, queda pendiente y el cron (`/api/cron/emails`, incluido en `todas`) lo reintenta hasta 5 veces, cada vez más espaciado: a los 15 minutos, 1 h, 4 h, 12 h y 23 h del intento anterior (`EMAILS.esperasMs` en `core/emails/reglas.ts`), unas 40 horas en total. Así una caída larga de Resend no pierde emails. Después se da por perdido y aparece en `emailsPerdidos` de `resumenPanel` (últimos 7 días). Los errores que no se arreglan solos no se reintentan, por ejemplo un 403 por remitente de prueba o una dirección inválida. Antes de cada envío se chequea que el email siga correspondiendo: no se recuerda una transferencia que ya tiene comprobante.
- **Sin dominio propio**, Resend solo entrega al dueño de la cuenta (ver la [guía de operación](operacion.md#emails-con-dominio-propio)).

## Avisos a la administración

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
  - Sin `empresa` queda la que eligió el cliente; con otra, la cambia. Los pedidos viejos sin empresa son de Andreani.
  - Los links de seguimiento por empresa van en `PLANTILLAS_SEGUIMIENTO` (`core/pedidos/seguimiento.ts`); por ahora no hay ninguno confirmado.
  - Se marca entregado solo a los 15 días contados desde el despacho (`despachadoEn`), o antes desde el panel.
  - Las descargas de un pedido mixto se registran al pagarse y no cambian.
- **Stock bajo:** el umbral es `ConfigTienda.umbralStockBajo` (3 por defecto).
- **Permisos:** cada acción lee el rol de la base. Sin sesión de admin devuelve `no_autorizado` y no hace nada. Las páginas del panel igual tienen que llamar a `requerirAdmin()`.
- **Lógica:** `core/pedidos/panel.ts` (consultas) y `core/pedidos/vista-panel.ts` (lo que muestra el panel). Los casos de uso son los mismos que usan Mercado Pago y el cron (`core/pedidos/casos-de-uso.ts`): confirmar una transferencia registra las descargas y manda el email de pago igual que un pago aprobado.
- **Historial:** tabla `eventos_pedido`. Cada cambio de estado guarda quién lo hizo y cuándo, en la misma transacción.

## Zonas de envío (admin)

Acciones en `app/acciones/panel/zonas.ts`; el contrato está en `app/acciones/tipos.ts`. Es la misma tabla `zonas_envio` que usa el cotizador del checkout.

- **Operaciones:** listar, crear, editar, pausar o reactivar, borrar (solo si ningún pedido la usó) y ordenar.
- **Tarifas:** una por empresa que envía a la zona (al menos una), con precio en centavos y plazo. Al editar, la lista de tarifas se reemplaza entera.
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
- **Archivo digital:** se carga desde el panel, con las mismas reglas que los archivos de los productos.

## Configuración de la tienda (admin)

Acciones en `app/acciones/panel/configuracion.ts`; el contrato está en `app/acciones/tipos.ts`. Los datos viven en `ConfigTienda`, una sola fila.

- **Transferencias:**
  - Alias, CBU o CVU y titular van los tres o ninguno. Sin ellos, la tienda no ofrece transferencia.
  - El CBU se valida con sus dos dígitos verificadores (algoritmo del BCRA). El banco es opcional.
- **Stock bajo y mail club:** el umbral de stock bajo (0 a 999) y el día de corte del mail club (1 a 28).
- **Avisos a la administración:** email (si está cargado) y WhatsApp, con su interruptor y su número.
- **Roles:** se muestra quiénes son admin. Para asignar el rol se sigue usando `npm run admin:asignar`.
- **Auditoría:** la tabla `cambios_configuracion` guarda quién cambió qué y cuándo.
  - El CBU queda solo con sus últimos 4 dígitos.
  - Alias, titular y banco no se escriben: solo consta que cambiaron.
- **Email de respuesta:** sigue en la variable `EMAIL_RESPONDER_A`, porque va atado al dominio configurado en Resend.
- **Lógica:** `core/configuracion`.

## Datos legales (admin)

Acciones en `app/acciones/panel/datos-legales.ts`; el contrato está en `app/acciones/tipos.ts`. Los datos viven en `datos_legales`, una sola fila (`id = 1`).

- **Qué se edita:** los 14 datos que usan las páginas de términos, privacidad, cambios y devoluciones y arrepentimiento (razón social, CUIT, localidad, email de contacto, plazos y políticas), y si la versión es preliminar.
- **Validación:** largo máximo por campo, CUIT con guiones y dígito verificador, email con formato común, sin caracteres de control. Los campos de una línea no admiten saltos de línea. Un campo vacío pasa a null y la página muestra su marcador.
- **Fecha de actualización:** no se edita. Es la del último guardado, en palabras y con el día de Argentina.
- **Sin fila:** las páginas y el panel usan los valores por defecto de `cliente/legales.ts`, los mismos que carga la migración.
- **Caché:** las páginas leen los datos en la visita (cada dato en su `<Suspense>`, con el valor por defecto mientras llega), así que `next build` no necesita la base. La lectura usa `"use cache"` con la etiqueta `datos-legales`; guardar desde el panel llama a `updateTag` y la próxima visita ya muestra lo nuevo.
- **Si la lectura falla** (la base no responde o la tabla todavía no existe), las páginas salen con los valores por defecto y ese respaldo no se cachea.
- **Auditoría:** cada guardado queda en `cambios_configuracion` con el email del admin y qué campos cambiaron, sin los valores. La fila guarda además quién editó por última vez.
- **Lógica:** `core/legales`.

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
- **Lógica:** `core/catalogo/panel.ts` (casos de uso), `panel-reglas.ts` (validaciones, slug, fotos) y `panel-vista.ts` (lo que muestra el panel).

## Newsletter

Acciones en `app/acciones/newsletter.ts` (lógica en `core/newsletter/suscripciones.ts`). Nada pide
sesión.

- **Alta con doble confirmación:** `suscribirNewsletter({ email, nombre?, origen })` responde
  igual exista o no el email y manda un link de confirmación después de responder. Sirve también
  como `action` de un `<form>`.
  - El link lleva 32 bytes al azar; en la base se guarda solo su SHA-256. Es de un solo uso y vence
    a las 48 horas. Pedir el alta de nuevo lo renueva.
  - Límite de 3 pedidos por hora por email y 10 por IP.
  - Un email ya confirmado no cambia ni recibe otro mensaje.
- **Consentimiento:** se guardan la fecha y el origen del alta (portada, checkout, cuenta o mail
  club).
- **Confirmación:** `revisarLinkNewsletter(token)` dice si el link sirve sin gastarlo (la página lo
  llama al abrirse, así un escáner de correo no lo consume) y `confirmarNewsletter(token)` confirma
  desde un botón, de forma atómica.
- **Baja con un clic:** cada email lleva un link de baja que no pide sesión y las cabeceras
  `List-Unsubscribe` y `List-Unsubscribe-Post` (RFC 8058). Gmail y Yahoo dan de baja con un
  `POST /api/newsletter/baja?token=…`; la página de baja usa `verBajaNewsletter` y
  `darDeBajaNewsletter`. El token de baja (`tokenBaja`) se guarda en texto plano, a diferencia
  del de confirmación (hash SHA-256): hace falta para armar el link en cada envío, no vence y lo
  único que permite es dar de baja esa suscripción.
- **Plantilla:** `emails/plantillas-newsletter.ts`.

## Reseñas

Lógica en `core/resenas/resenas.ts`; acciones en `app/acciones/resenas.ts` y
`app/acciones/panel/resenas.ts`, con el contrato en `app/acciones/tipos-resenas.ts`.

- **Quién reseña:** quien compró el producto, desde un pedido propio (de la cuenta, o de invitado
  con el email confirmado) entregado, o pago si el producto se compró en digital.
- **Contenido:** puntaje de 1 a 5 y texto de 10 a 1000 caracteres. Se muestra solo el primer
  nombre de la cuenta. Una reseña por producto y por persona.
- **Mi cuenta:** cada pedido muestra qué productos se pueden reseñar y el estado de la reseña
  propia (ver Mi cuenta).
- **Moderación:** entran pendientes; desde el panel se aprueban o se rechazan con un motivo. Cada
  moderación guarda quién y cuándo, y queda en `cambios_configuracion`. Al rechazar no se manda
  email.
- **Ficha del producto:** las aprobadas, con promedio y cantidad, cacheadas con un tag por
  producto que se renueva al moderar.

## Botón de arrepentimiento

Res. 424/2020. Acción `solicitarArrepentimiento` en `app/acciones/arrepentimiento.ts`; el contrato está en `app/acciones/tipos.ts`. La lógica está en `core/arrepentimiento/arrepentimiento.ts`.

- **Sin sesión**, con un límite de 5 solicitudes por hora por IP. Por email (normalizado) hay un tope de 3 por día: pasado ese tope la solicitud **se guarda igual**, con su código, pero marcada `limitada`. No sale el email al comprador ni el aviso individual a Noah; el cron `arrepentimientos` se las manda a Noah en un solo resumen, como mucho una vez por día aunque corra cada 15 minutos. El día empieza a las 9 UTC (06:00 de Argentina), la hora del cron de `vercel.json`; las que llegan después esperan al siguiente. La respuesta es la misma en los dos casos, así que no deja saber si ese email ya pidió, nadie puede llenar de emails una casilla ajena y ningún arrepentimiento se pierde.
- **El email al comprador no repite lo que se escribió** (nombre ni motivo), solo el número de pedido: cualquiera puede poner un email ajeno, y así no sirve para mandar texto o links a terceros.
- **Nunca se rechaza por el pedido:** aunque el número o el email no coincidan, o hayan pasado los 10 días, la solicitud se guarda (tabla `solicitudes_arrepentimiento`) y la evalúa Noah. Si el número y el email coinciden con un pedido, queda vinculada (`pedidoId`).
- **Código del trámite:** `ARR-` y 8 caracteres sin letras ni números que se confundan (`infra/codigo-tramite.ts`). Se muestra en pantalla y le llega por email al comprador.
- **Emails:** salen después de responder. Al comprador, el código; a Noah (`ConfigTienda.emailAvisos`), la solicitud con el estado del pedido y los días desde la compra y la entrega. Cada uno guarda cuándo salió (`emailCompradorEn`, `avisoNoahEn`); lo que falla lo reintenta el cron `arrepentimientos`, así llega dentro de las 24 h que pide la norma.
- **Plantillas:** `emails/plantillas-arrepentimiento.ts`.
- **Panel:** `app/acciones/panel/arrepentimientos.ts` (solo admin; lógica en `core/arrepentimiento/panel.ts`). Lista paginada (más nuevas primero, filtro por estado) con si coincide con un pedido, los días desde la compra y la entrega y si llegó dentro de los 10 días; detalle con historial; y cambio de estado (`pendiente`, `en_curso`, `resuelta`, `rechazada`) con una nota interna. Cada cambio deja un evento en `eventos_arrepentimiento` con el admin y la fecha.

## Tareas programadas (crons)

`GET /api/cron/<tarea>` con `Authorization: Bearer <CRON_SECRET>`. Tareas: `vencer-reservas`,
`recordatorios`, `entregas`, `emails`, `intentos`, `arrepentimientos` y `todas` (todas, en ese orden). Se pueden correr varias veces sin efectos dobles.
`intentos` borra los intentos de ingreso y registro de más de 24 h (`LIMITES_CUENTAS.retencionIntentosMs`).
`arrepentimientos` manda los emails del botón de arrepentimiento que no salieron, de solicitudes de hasta una semana, y el resumen a Noah de las limitadas (pasado el tope por email).


- **Vercel Cron** (`vercel.json`): `/api/cron/todas` una vez por día, a las 06:00 de Argentina (el máximo del plan Hobby).
- **Vencimiento perezoso:** antes de leer el catálogo (como mucho una vez por minuto) y siempre antes de crear un pedido, se vencen las reservas. Así el stock de un pedido de Mercado Pago sin pagar vuelve a la venta a los 30 minutos aunque el cron no haya corrido.
- **Supabase Cron** (pg_cron + pg_net): `/api/cron/todas` cada 15 minutos desde la base, con `CRON_SECRET` guardado en Supabase Vault. Se programa con `npm run cron:programar -- https://<dominio>` (ver la [guía de operación](operacion.md#supabase-cron)); `npm run cron:programar -- --quitar` lo saca. El código está en `infra/cron/programar-supabase.ts`: el secreto sale del `.env` local y nunca entra al repo.
- **Recordatorio de transferencia:** sale a las **24 h** sin comprobante (`PLAZOS.recordatorioTransferenciaMs` en `core/pedidos/reglas.ts`). Con Supabase Cron cada 15 minutos llega como mucho 15 minutos después; si Supabase Cron se quitara, el cron diario solo no alcanza para avisar antes de la cancelación de las 48 h.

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

