# Tienda Noah — Documento de diseño

**Fecha:** 2026-12-04 · **Estado:** borrador para aprobar

Basado en el relevamiento de requisitos con la clienta.

Las decisiones marcadas con **(criterio propio)** surgieron en la planificación, sin un pedido explícito. Se pueden cambiar sin consultar a Noah.

---

## 1. Qué es y por qué

Tienda online a medida para **Noah's space**, la marca de una artista de Tucumán que vende su merch: stickers, pins, llaveros, prints, versiones digitales de sus diseños y un **mail club** mensual (una carta con temática del mes, stickers y prints).

**Por qué a medida y no Tiendanube o Shopify:**
- La programamos nosotros.
- No paga comisiones ni planes de plataforma.
- La misma base sirve para la tienda de otro cliente, Mateo (`tienda-mateo`), cambiando solo la configuración.

**Qué es el éxito:**
- Noah maneja su tienda sola desde un panel: productos, precios, stock, pedidos, mail club y newsletter. El desarrollador no tiene que intervenir.
- Un cliente compra en pocos pasos, con o sin cuenta, por Mercado Pago o transferencia.
- Noah se entera de cada pedido al instante.

## 2. Objetivos, no-objetivos y anti-objetivos

**Objetivos (v1)**
- Catálogo con categorías, filtros y búsqueda.
- Productos con formato físico y/o digital, cada uno con su precio.
- Carrito y checkout con compra como invitado. Cuentas opcionales con email y contraseña, o con Google.
- Pagos con Mercado Pago (Checkout Pro, confirmado por webhook) y transferencia con comprobante obligatorio.
- Envíos con Andreani y Correo Argentino por tabla de zonas: cada zona tiene una tarifa por empresa y quien compra elige con cuál se lo mandan.
- Mail club mensual como producto de compra única, con banner propio en la portada.
- Descargas digitales seguras.
- Panel de administración completo para la dueña de la tienda.
- Avisos de pedidos: email, push y WhatsApp.
- Newsletter propio.
- Reseñas moderadas.
- GA4 y Meta Pixel con consentimiento de cookies.

**No-objetivos (v1)**
- Suscripciones o pagos recurrentes: el mail club se compra mes a mes.
- Cuotas.
- Integración con las APIs de Andreani o de Correo Argentino: se hace cuando la tienda ya esté vendiendo.
- Otros transportistas además de Andreani y Correo Argentino, envíos internacionales, otros idiomas u otras monedas.
- Facturación, CUIT o razón social: Noah no declara en ARCA.
- Variantes de producto (talles, colores).
- Estadísticas y segmentación del newsletter.
- Avisos de "volvió el stock".
- TikTok Pixel y Clarity.

**Anti-objetivos (sería un fracaso aunque funcione)**
- Que Noah dependa del desarrollador para cambiar un precio, un producto o el mail club del mes.
- Que la lógica de negocio quede pegada a Next.js y no se pueda reutilizar en la tienda de Mateo.
- Que un fallo de un servicio externo (WhatsApp, analítica, email) bloquee la creación o el cobro de un pedido.
- Mandar datos personales de los clientes a servicios de terceros que no los necesitan, como CallMeBot.
- Vender stock que no existe.
- Que se vea como una plantilla genérica: tiene que transmitir el estilo de Noah.

## 3. Restricciones

- **Gasto cero por ahora:**
  - Desarrollo y demos en Vercel Hobby. Ese plan prohíbe el uso comercial, así que el hosting de producción se decide antes de abrir.
  - Supabase gratis:
    - Hasta 2 proyectos activos por cuenta.
    - Se pausa tras 7 días sin actividad (un cron diario lo evita).
    - Sin backups automáticos (hay que programar dumps).
  - Resend gratis: 100 emails por día y 3.000 por mes de transaccionales; marketing ilimitado hasta 1.000 contactos.
- **Dominio propio:** hace falta antes de abrir (Resend lo exige para enviar). El nombre está pendiente.
- **Solo Argentina,** en español y en pesos (ARS).
- **Despacho semanal** desde Tucumán, paquetes tamaño carta.
- **Repositorio:**
  - Ramas `main` y `DEV`. Cada cambio va en su propia rama desde `DEV`, con su PR a `DEV`.

## 4. Enfoques considerados

### 4.1 Multi-cliente

| Enfoque | Qué es | Trade-off |
|---|---|---|
| A. Plantilla por cliente | Un repo por tienda, copiado de una base | Simple. Las mejoras se copian a mano entre repos |
| B. Paquete compartido | El núcleo en un paquete versionado; cada tienda lo importa | Mejoras compartidas. Más infraestructura desde el día uno |
| C. Multi-tenant | Una sola app y una sola base para todas las tiendas | Lo más eficiente a escala. Excesivo para dos clientes; un error afecta a todos |

**Elegido: A pensado para pasar a B.** Arrancamos con un repo por tienda, pero con el núcleo (`core/`) separado de la configuración del cliente (`cliente/`). Cuando arranque la tienda de Mateo, `core/` se extrae a un paquete compartido.

### 4.2 Stack

| Enfoque | Trade-off |
|---|---|
| Next.js full-stack + `core/` en TypeScript puro | Un solo deploy, entra en Vercel gratis. La lógica queda portable |
| Next.js (front) + NestJS (API) | Separación clásica, el stack que el usuario ya conoce (LIMS). Dos deploys; NestJS no entra en Vercel gratis |
| Next.js con la lógica dentro de las rutas | Lo más rápido al principio. Ata la lógica a Next y rompe el paso a B |

**Elegido: solo Next.js con `core/` aparte.** NestJS podría alojar `core/` más adelante sin reescribirlo.

### 4.3 Cálculo de envíos

| Enfoque | Trade-off |
|---|---|
| Tabla de zonas que carga Noah | Sin cuenta de empresa ni API. Noah actualiza los precios a mano |
| API de Andreani | Precio exacto y etiquetas. Exige ser cliente con ejecutivo comercial |
| Precio fijo único | Lo más simple. Pierde plata en envíos lejanos o cobra de más en los cercanos |

**Elegido: tabla de zonas,** con una tarifa por empresa (Andreani y Correo Argentino) en cada zona, detrás de una interfaz de transportista para enchufar una API después.

## 5. Arquitectura

```
tienda-noah/
├─ app/            Next.js (App Router): tienda pública, cuenta, panel /admin, rutas de API (webhooks, cron)
├─ core/           Lógica de negocio en TypeScript puro. No importa nada de Next ni de React.
│  ├─ catalogo/    productos, formatos, categorías, búsqueda
│  ├─ carrito/     cálculo de totales
│  ├─ pedidos/     creación, estados, reservas de stock, vencimientos
│  ├─ pagos/       interfaz MedioDePago + Mercado Pago + Transferencia
│  ├─ envios/      interfaz Transportista + tarifas por zona y empresa
│  ├─ digitales/   links de descarga firmados
│  ├─ notificaciones/  interfaz Notificador + email, push y CallMeBot
│  ├─ newsletter/  suscriptores, doble confirmación, envíos
│  ├─ resenas/
│  └─ puertos/     interfaces de repositorio, almacenamiento, email y analítica (se implementan fuera de core)
├─ infra/          Implementaciones: Prisma, Supabase Storage, Resend, Mercado Pago SDK, CallMeBot, Web Push
├─ cliente/        Config de esta tienda: marca, colores, tipografías, textos, módulos activos, datos de contacto
├─ prisma/         schema.prisma y migraciones
└─ docs/
```

**Reglas:**
- `core/` depende solo de interfaces (puertos). `infra/` las implementa, y `app/` arma las piezas y expone la interfaz.
- Todo lo que cambia entre clientes vive en `cliente/`: nombre, colores, textos y módulos activos (mail club, digitales, reseñas, newsletter, WhatsApp). El código no tiene nombres de cliente fijos.
- Las operaciones de escritura se hacen con Server Actions o rutas de API que llaman a casos de uso de `core/`.

**Servicios:**

| Uso | Servicio |
|---|---|
| Base de datos | Supabase Postgres + Prisma |
| Archivos | Supabase Storage. Bucket público `imagenes`: fotos y banners, por URL pública que arma el backend. Bucket privado `privado`: archivos digitales y comprobantes, solo con links firmados. El redimensionado lo hace `next/image`, porque las transformaciones de Supabase no están en el plan gratis |
| Login | Auth.js: credenciales con hash de contraseña, y Google |
| Pagos | Mercado Pago Checkout Pro + webhook |
| Emails | Resend: transaccionales, newsletter y audiencias |
| Push | Web Push (VAPID) con el panel como PWA |
| WhatsApp | CallMeBot (GET a `api.callmebot.com/whatsapp.php`), API key en variable de entorno |
| Analítica | GA4 + Meta Pixel en el navegador; Conversions API + Measurement Protocol desde el servidor |
| Tareas programadas | Vercel Cron una vez por día (`/api/cron/todas`, protegido con `CRON_SECRET`): vencimientos, recordatorios y entregas automáticas; después, newsletter programado y ping a Supabase. Como Hobby no permite correr más seguido, las reservas también se vencen de forma perezosa antes de leer el catálogo o crear un pedido; además corre Supabase Cron (pg_cron + pg_net) cada 15 minutos contra el despliegue de Vercel, con `CRON_SECRET` en Supabase Vault (`npm run cron:programar`) **(decisión del proyecto)** |

## 6. Modelo de datos (contrato compartido)

Esta es la forma de los datos que usan **tanto el frontend (datos de prueba) como el backend**. Los nombres son orientativos; el backend los formaliza en `schema.prisma` y en tipos de `core/`.

- **Usuario:** id, email (único), nombre, hash de contraseña (opcional), cuentas OAuth, rol (`cliente` | `admin` | `desarrollador`), email verificado.
- **Categoria:** id, nombre, slug, orden, visible.
- **Producto:** id, slug, nombre, descripción, categoría, imágenes (con orden), visible, destacado, orden, tipo (`normal` | `mail_club`), fechas.
  - **FormatoFisico** (opcional): precio, stock (entero; el mail club no tiene límite), peso o tamaño (para el envío).
  - **FormatoDigital** (opcional): precio, archivos (en el bucket privado).
- **EdicionMailClub:** es un Producto de tipo `mail_club` con mes, temática, texto del banner, imagen del banner, fecha de corte (día 20 del mes, configurable) y un indicador `activa`, que significa **publicada** (decisión del proyecto). Una edición sale a la venta solo si está publicada **y** le corresponde por fecha según el día de corte. Puede haber varias publicadas a la vez: así Noah carga la edición del mes siguiente con tiempo y la deja oculta hasta que esté lista. Tiene formato físico y digital, cada uno con su precio.
- **ZonaEnvio:** id, nombre, provincias (y opcionalmente códigos postales), activa y orden, con una **TarifaEnvio** por empresa (Andreani, Correo Argentino): precio y plazo estimado. Una empresa sin tarifa en la zona no se ofrece ahí. Solo cotizan las zonas activas. El código postal gana sobre la provincia, y si dos zonas empatan gana la de menor orden. Una zona sin provincias ni códigos no cubre nada (no hay comodín) **(criterio propio)**.
- **Pedido:**
  - id y número legible (por ejemplo `NS-0001`).
  - Usuario (opcional), email y nombre del comprador, teléfono, dirección (si hay físicos).
  - Ítems (producto, formato, cantidad, precio unitario congelado).
  - Subtotal, costo de envío, total, zona y empresa de envío (la que eligió el comprador; Noah la puede cambiar al despachar).
  - Medio de pago (`mercadopago` | `transferencia`) y estado.
  - Fecha de vencimiento de la reserva, comprobante (archivo), número de seguimiento.
  - Token del link de seguimiento y fechas.
- **Reserva de stock:** se maneja con el estado del pedido y su vencimiento; el stock se descuenta al reservar y se devuelve al cancelar.
- **Descarga:** pedido, archivo, cantidad de descargas. Los links firmados vencen.
- **Resena:** producto, usuario, pedido, puntaje (1 a 5), texto, estado (`pendiente` | `aprobada` | `rechazada`).
- **Suscriptor:** email, estado (`pendiente` | `confirmado` | `baja`), tokens, id en Resend.
- **Newsletter:** asunto, contenido (bloques), estado (`borrador` | `programado` | `enviado`), fecha.
- **SuscripcionPush:** usuario admin, endpoint, claves.
- **ConfigTienda** (editable por Noah): alias, CBU y titular de la cuenta para transferencias, email y teléfono para avisos, días de despacho, día de corte del mail club (20).

### Estados del pedido

```
Mercado Pago:   pendiente_pago ──(webhook aprobado)──▶ pagado
Transferencia:  pendiente_pago ──(sube comprobante)──▶ en_revision ──(Noah confirma)──▶ pagado
pagado ──▶ despachado (con nº de seguimiento) ──▶ entregado
Solo digitales: pagado ──▶ entregado (automático al pagar)
Cualquier estado previo a pagado ──▶ cancelado (vencimiento, rechazo o a mano)
```

## 7. Flujos clave

### 7.1 Compra
1. El cliente arma el carrito. Un ítem físico solo se puede agregar si hay stock; si el stock es 0, se muestra **"Agotado"** y el botón se deshabilita.
2. **Checkout:**
   - Email y nombre. Puede iniciar sesión, pero no es obligatorio.
   - Si hay ítems físicos: dirección y provincia. El costo de envío sale de la tabla de zonas: un único precio por pedido según la zona y la empresa, sin importar la cantidad, porque todo entra en un sobre tamaño carta **(criterio propio)**.
   - Si la zona tiene tarifa de las dos empresas, el comprador elige con cuál se lo mandan; arranca marcada la más barata. El servidor valida la empresa y toma el precio de su propia cotización.
   - Si son todos digitales: sin envío.
3. Elige el medio de pago. Se crea el pedido en `pendiente_pago` y **se descuenta el stock** (reserva).
4. **Mercado Pago:**
   - Redirige a Checkout Pro.
   - El webhook aprobado pasa el pedido a `pagado`.
   - Si el pago no se aprueba en 30 minutos, el pedido se cancela y se devuelve el stock **(criterio propio)**.
   - Checkout Pro se integra con la API de Orders, porque Mercado Pago marca la de Preferencias como vía vieja. Para que ese plazo funcione, la order excluye los pagos en efectivo (Rapipago, Pago Fácil), que tardan días en acreditarse **(criterio propio)**. Además usa captura automática (el pago se aprueba o se rechaza en el momento) y vence junto con la reserva **(criterio propio)**.
   - El webhook verifica la firma `x-signature` y consulta la order a la API; nunca usa el cuerpo del aviso. Un pago pendiente, rechazado o devuelto no cambia el pedido. Un pago aprobado por otro monto o moneda no lo da por pagado: queda marcado para que Noah lo revise **(criterio propio)**.
   - Si un webhook aprobado llega para un pedido ya cancelado, se reactiva cuando hay stock; si no, se marca para que Noah lo resuelva (reembolso o producción a pedido) **(criterio propio)**.
5. **Transferencia:**
   - Pantalla y email con **alias y CBU**, titular, total y número de pedido.
   - Reserva de **48 horas**.
   - **Subir el comprobante es obligatorio** (imagen o PDF, hasta 5 MB, bucket privado), desde el link del pedido o desde la cuenta. Al subirlo, el pedido pasa a `en_revision` y Noah recibe aviso.
   - El navegador sube el comprobante directo a Storage con una URL firmada que arma el servidor, porque Vercel no acepta cuerpos de más de 4,5 MB. Después el servidor lo lee, valida el tipo por contenido (no por extensión) y el tamaño, y recién ahí cambia el pedido; si el archivo no sirve, lo borra **(criterio propio)**. Noah lo ve con un link firmado de 5 minutos.
   - A las 24 horas sin comprobante, el cliente recibe un recordatorio **(decisión del proyecto)**. Supabase Cron corre cada 15 minutos, así que el aviso sale a las 24 horas (más 15 minutos como mucho). Mientras solo existía el cron diario el umbral fue de 12 horas. El umbral es la constante `PLAZOS.recordatorioTransferenciaMs` en `core/pedidos/reglas.ts`.
   - A las 48 horas sin comprobante, el pedido se cancela y se devuelve el stock.
   - Si el comprobante se subió a tiempo, el pedido **no se cancela solo**: espera a que Noah confirme o rechace **(criterio propio)**.
   - Noah confirma (pasa a `pagado`) o rechaza con un motivo (vuelve a `pendiente_pago`).
   - **Rechazo (decisión del proyecto):** el motivo es obligatorio. El pedido vuelve a `pendiente_pago` dentro del mismo plazo de 48 h desde la compra, sin extenderlo; el stock sigue reservado. El comprobante rechazado queda guardado en el historial y el comprador puede subir otro. Le llega el email "No pudimos confirmar tu pago" (`pago_no_confirmado`) con el motivo, los datos para transferir y el link al pedido. Si no paga a tiempo, el vencimiento automático lo cancela como a cualquier reserva. Cada comprobante rechazado abre otra ronda de emails de comprobante (`emails_pedido.ronda`), así el segundo comprobante también recibe su "Recibimos tu comprobante".
6. **Al pasar a `pagado`:**
   - Email de confirmación al cliente.
   - Se habilitan las descargas digitales.
   - Evento de compra al servidor de GA4 y Meta.

### 7.2 Despacho
1. Noah marca el pedido como `despachado` y carga el número de seguimiento (y, si hace falta, cambia la empresa). El cliente recibe un email con la empresa, el número y la página de esa empresa donde seguirlo (andreani.com o correoargentino.com.ar); el link directo se suma cuando esté confirmado el formato de cada empresa.
2. Para pasar a `entregado`, Noah lo marca a mano o se marca solo a los 15 días del despacho **(criterio propio)**. Con el pedido entregado, el cliente puede dejar una reseña.

### 7.3 Cuentas
- Auth.js estable (`next-auth` 4) con sesión en cookie JWT **(criterio propio)**. El ingreso con contraseña es una acción de servidor que emite la misma cookie que Auth.js.
- Contraseñas con bcrypt. El error de ingreso no dice si el email existe. Hay un límite de intentos por email y por IP, guardado en la base **(criterio propio)**.
- **Google se vincula por email (criterio propio):** si el email verificado de Google coincide con una cuenta existente, entra a esa cuenta. Si esa cuenta no tenía el email verificado, se le borra la contraseña, porque pudo crearla otra persona con ese email. Después, la cuenta de Google se reconoce por su id, aunque cambie el email.
- El rol admin no se obtiene desde la web. Lo asigna un script, por email (`ADMIN_EMAILS`), solo a cuentas con el email verificado.
- Recuperación de contraseña y verificación de email: pendientes, necesitan Resend.
- Un pedido de invitado se vincula a la cuenta cuando el usuario se registra o verifica ese mismo email.
- El link de seguimiento (`/pedido/[token]`) funciona sin cuenta.

### 7.4 Avisos a Noah
- Cada pedido nuevo y cada comprobante subido generan avisos por tres canales: email a la dirección configurada, push al panel y WhatsApp por CallMeBot.
- El WhatsApp lleva solo número de pedido, total y medio de pago.
- Los avisos se mandan **después** de guardar el pedido. Si alguno falla, se registra el error y se sigue.

### 7.4 b Emails al comprador
- Pedido recibido (con los datos bancarios si es transferencia), comprobante recibido, recordatorio de transferencia, pago confirmado, cancelado por vencimiento y despachado.
- **Cola con marca por pedido y tipo (criterio propio):** cada email sale una sola vez aunque el webhook llegue repetido. Se manda en el momento, después de guardar el cambio, y si falla el cron lo reintenta hasta 5 veces. Nunca frena ni revierte un pago o un cambio de estado.
- Las plantillas están separadas de la lógica, en `emails/plantillas.ts`.

### 7.5 Descargas digitales
- Links firmados de Supabase Storage que vencen a las 24 horas **(criterio propio)**.
- Se generan cada vez que el cliente entra a la cuenta o al link del pedido. El email de pago confirmado no lleva los links, porque vencerían: lleva el link al pedido, donde se generan.
- Los archivos van en el bucket privado, carpeta `digitales/<productoId>/`. Hasta que exista el panel, se cargan con `npm run digital:archivos`.
- Al pagarse un pedido se registra una descarga por cada archivo de sus productos digitales. Si eso falla, se registra al abrir el pedido.
- **No hay límite de descargas (criterio propio):** el link vence a las 24 horas y el token del pedido ya funciona como secreto. Un límite solo agregaría reclamos.
- **Un formato digital sin archivo no se vende (criterio propio):** no aparece en la ficha ni en el carrito, así un pedido no queda "entregado" sin nada para bajar. Si igual se pagó uno sin archivo, el pedido lo muestra como descarga pendiente.

### 7.6 Mail club
- Es un producto de tipo `mail_club` con stock ilimitado. Se vende como mucho una edición a la vez: la publicada que corresponde por fecha, que se muestra en el banner de la portada.
- Noah crea la edición del mes desde el panel.
- **Fecha de corte: día 20** (respuesta de Noah). Lo que se compra hasta el 20 entra en la carta de ese mes; lo que se compra después, en la del mes siguiente. El día de corte se guarda en `ConfigTienda` para poder cambiarlo.
- **Al pasar el corte (criterio propio):** la edición del mes se cierra sola. Si Noah ya publicó la del mes siguiente, esa pasa a estar a la venta y se muestra en el banner. Si no la cargó o no la publicó, el banner muestra "La próxima edición abre pronto" con la suscripción al newsletter. El banner y la ficha muestran "Comprá hasta el 20 para recibir la carta de [mes]".
- **Versión física y digital** (respuesta de Noah), igual que los demás productos, cada una con su precio.
- **Pendiente de Noah:** día de despacho (lo está averiguando), si la temática se anuncia o es sorpresa, y cuándo se entrega la versión digital (al comprar o el día del despacho).

### 7.7 Newsletter
- **Alta:** formulario → email de confirmación (doble opt-in) → `confirmado` → se sincroniza con la audiencia de Resend.
- **Envío:**
  - Editor de bloques simples: texto, imagen, producto, edición de mail club.
  - Plantilla con la marca, vista previa y envío de prueba.
  - Enviar ahora o programar, vía broadcast de Resend.
- Baja con un clic en todos los envíos.

### 7.8 Analítica
- **Banner de cookies:** GA4 y Meta Pixel se cargan solo si el visitante acepta.
- **Eventos en el navegador:** `view_item`, `add_to_cart`, `begin_checkout` y suscripción al newsletter.
- **Evento `purchase`:** desde el servidor al pasar a `pagado`, por Conversions API y Measurement Protocol, con un id de evento compartido para no contarlo dos veces.

## 8. Panel de administración

**Acceso:** rol `admin`. El panel se puede instalar como PWA para recibir los avisos push.

**Secciones:**
- **Inicio:** comprobantes por revisar, pedidos pagados para despachar, transferencias que vencen en las próximas 24 horas, pagos de Mercado Pago para revisar (monto distinto al total, o pago aprobado sobre un pedido cancelado que ya no tenía stock) y productos con stock bajo. **Stock bajo (decisión del proyecto):** 3 unidades o menos, configurable en `ConfigTienda.umbralStockBajo` (un solo número, 3 por defecto).
- **Pedidos:**
  - Lista con filtros por estado, búsqueda por número, email o nombre, y paginación (20 por página).
  - Detalle con ítems, envío, comprobante (link firmado de 5 minutos) e historial de estados.
  - Acciones: confirmar o rechazar transferencia, despachar con número de seguimiento, marcar entregado, cancelar. Rechazar y cancelar piden un motivo, que le llega al comprador por email.
  - **Cancelar a mano (decisión del proyecto):** solo antes del pago (`pendiente_pago` o `en_revision`). Libera el stock y manda el email de cancelado con el motivo. Por ahora no hay devoluciones de pedidos pagados.
  - **Marcar entregado a mano (decisión del proyecto):** para pedidos despachados, además del automático a los 15 días.
  - **Pago de Mercado Pago revisado (decisión del proyecto):** cuando Noah resuelve un pago marcado para revisar, lo marca revisado con una nota opcional. Se le saca la marca (deja de contar en el inicio) y queda un evento en el historial con autor y nota, sin cambiar el estado. Si el mismo pago vuelve a notificarse, no se marca de nuevo.
  - **Comprobantes rechazados (decisión del proyecto):** el detalle los lista con su motivo, fecha y un link firmado de 5 minutos; el link se renueva con la misma acción que el del comprobante actual.
  - **Historial con auditoría (criterio propio):** cada cambio de estado queda en `eventos_pedido`, en la misma transacción que el cambio, con quién lo hizo (comprador, Mercado Pago, automático o el admin con su email) y cuándo.
- **Productos:** alta, edición, fotos (arrastrar para ordenar), formatos, precio, stock, visible, destacado y orden.
- **Categorías.**
- **Mail club:** ediciones (cargar, publicar u ocultar) y banner.
- **Zonas de envío** (Panel > Zonas): provincias o códigos postales de cada zona, y el precio y el plazo de cada empresa.
- **Newsletter:** suscriptores, envíos y programados.
- **Reseñas:** aprobar o rechazar.
- **Configuración:** alias, CBU, titular, email y teléfono de avisos.

El rol `desarrollador` además ve integraciones y módulos. Los colores y textos de marca viven en `cliente/`, en el código.

## 9. Diseño visual

- **Estilo:** clásico, tonos naturales y cálidos (verde musgo como base), sin colores muy oscuros.
- **Referencias:**
  - enteoria.mitiendanube.com: cómo organiza los productos.
  - Snaily Mail Club: presentación de la artista y del mail club.
- **Proceso:** el diseño visual se trabaja aparte, con maquetas en `docs/visual/`.
  1. Maquetas para que Noah apruebe.
  2. Sistema de diseño (tokens y componentes) en el código, dentro de `app/` y con los valores de marca en `cliente/`.

## 10. Organización del trabajo

| Área | Qué hace | Qué entrega |
|---|---|---|
| **Planificación** | Product Owner y Scrum Master: decide el alcance, prioriza el backlog, planifica los sprints y mantiene ClickUp, este documento y el documento de respaldo | Diseño aprobado, backlog y sprints |
| **Frontend** | Maquetas, sistema de diseño, pantallas con datos de prueba que siguen el modelo de la sección 6 | Rama propia y PR a `DEV` |
| **Backend** | `core/`, `infra/`, Prisma, pagos, envíos, emails, panel funcional | Rama propia y PR a `DEV` |

- Cada área trabaja en su propia rama desde `DEV` y no toca carpetas de la otra. El frontend es dueño de los componentes y estilos; el backend, de `core/`, `infra/` y `prisma/`.
- Cualquier decisión nueva vuelve a planificación, que la anota acá y en el documento de respaldo.
- El proyecto Next.js se crea desde el backend en el sprint 1. El frontend empieza con maquetas, que no necesitan el proyecto.

### Seguimiento con Scrum en ClickUp

- **Ubicación:** espacio "Tiendas", carpeta "Tienda Noah". Hay una lista "Backlog" y una lista por sprint, por ejemplo "Sprint 1 (07/12 – 13/12)".
- **Sprints:** de una semana, de lunes a domingo.
- **Estados:**
  - por hacer
  - en progreso
  - en revisión (PR abierto)
  - bloqueado (espera una decisión o un dato externo)
  - hecho (PR mergeado)
- **Nombres:** cada tarea empieza con su epic entre corchetes, por ejemplo `[Pagos] ...`.
- **Etiquetas:** `visual`, `backend`, `planificación`, `noah`, `legal`.
- Cada tarea de código se cierra con un PR a `DEV`. El PR menciona la tarea de ClickUp.

## 11. Lo que queda en manos de quien construya

- Librería de componentes y estilos (Tailwind u otra), librería de formularios y validación (por ejemplo Zod), editor de bloques del newsletter, y librería de búsqueda (alcanza con la búsqueda de Postgres).
- Estructura interna de cada módulo de `core/` y estrategia de tests (se espera TDD en `core/`).
- Formato exacto del número de pedido y de los slugs.
- Cómo se programa el backup de la base.

## 12. Pendientes

- **De Noah:**
  - Mail club: día de despacho, temática anunciada o sorpresa, y cuándo se entrega la versión digital.
  - Si puede abrir cuenta en Andreani con DNI.
- **De ustedes:** nombre de dominio y hosting de producción (antes de abrir).
- **Textos legales:** términos y condiciones, política de privacidad, política de cambios y devoluciones (brief 6.3). Hacen falta antes de abrir.
- **Zonas de envío y precios reales:** los carga Noah en Panel > Zonas, con los cotizadores de Andreani y de Correo Argentino.
