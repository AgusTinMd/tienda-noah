# Tienda Noah

| Inicio                                           | Producto                                          |
| ------------------------------------------------ | ------------------------------------------------- |
| ![Inicio de la tienda](docs/capturas/inicio.png) | ![Página de producto](docs/capturas/producto.png) |
| **Checkout**                                     | **Panel de administración**                       |
| ![Checkout](docs/capturas/checkout.png)          | ![Pedidos en el panel](docs/capturas/panel.png)   |

Capturas en local, con productos, cliente y pedido ficticios.

TODO: link a la demo.

Tienda online a medida para una marca de ilustración: productos físicos y digitales, una
suscripción mensual de cartas ilustradas (mail club), pagos con Mercado Pago o transferencia y un
panel de administración propio.

Está construida como una base reutilizable: todo lo que cambia entre tiendas (marca, textos,
módulos activos) vive en `cliente/`, y la lógica de negocio no depende del framework.

## Funcionalidades

- **Catálogo:** productos con formato físico (con stock) y digital, categorías, búsqueda sin
  tildes y filtros por precio.
- **Mail club:** una edición por mes, a la venta hasta el día de corte configurado.
- **Checkout:** carrito, envíos por zonas (provincia o código postal) con Andreani o Correo
  Argentino a elección del cliente, y reserva de stock con vencimiento.
- **Pagos:** Mercado Pago Checkout Pro (API de Orders, con webhook firmado) y transferencia
  bancaria con subida del comprobante.
- **Productos digitales:** archivos privados y links de descarga firmados que vencen.
- **Cuentas:** email y contraseña o Google, recuperación de contraseña, confirmación de email y
  cierre de las sesiones abiertas al restablecer la contraseña.
- **Mi cuenta:** pedidos (incluidos los hechos como invitado con el mismo email), descargas,
  reseñas pendientes de cada pedido y cambio de nombre y contraseña.
- **Reseñas:** solo de compradores, con moderación desde el panel.
- **Botón de arrepentimiento:** solicitud sin sesión con código de trámite por email (Res.
  424/2020).
- **Newsletter:** alta con doble confirmación, registro del consentimiento y baja con un clic
  (`List-Unsubscribe`).
- **Emails transaccionales:** al comprador y a la administración, con cola, reintentos e
  idempotencia.
- **Panel de administración:** pedidos, catálogo, mail club, zonas de envío y configuración, con
  registro de cada cambio.
- **Tareas programadas:** vencimiento de reservas, recordatorios, entregas y reintentos de emails.

## Stack

| Capa          | Tecnología                                                        |
| ------------- | ----------------------------------------------------------------- |
| Aplicación    | Next.js 16 (App Router, Server Actions, Cache Components) y React |
| Lenguaje      | TypeScript                                                        |
| Base de datos | PostgreSQL en Supabase, con Prisma 7                              |
| Archivos      | Supabase Storage                                                  |
| Autenticación | Auth.js (`next-auth` 4), sesión JWT                               |
| Pagos         | Mercado Pago (API de Orders)                                      |
| Emails        | Resend                                                            |
| Tests         | Vitest (unitarios y de integración contra Postgres)               |
| Despliegue    | Vercel, con Vercel Cron y Supabase Cron                           |

## Arquitectura

Arquitectura hexagonal (puertos y adaptadores):

- **`core/`** tiene la lógica de negocio en TypeScript puro: reglas, casos de uso y puertos
  (interfaces). No importa Next.js, Prisma ni ningún SDK; una regla de ESLint lo verifica.
- **`infra/`** implementa los puertos: Prisma, Supabase Storage, Resend, Mercado Pago, la sesión
  y el caché.
- **`app/`** es la capa de Next.js: páginas, Server Actions (`app/acciones/`, con su contrato de
  tipos) y rutas de API (webhooks y crons).

Así la lógica se prueba sin base ni red, con implementaciones en memoria, y cada adaptador se
prueba contra una base real.

| Carpeta        | Contenido                                                    |
| -------------- | ------------------------------------------------------------ |
| `app/`         | Tienda pública, cuenta, panel, Server Actions y rutas de API |
| `core/`        | Lógica de negocio y puertos                                  |
| `infra/`       | Adaptadores de los puertos y scripts de operación            |
| `componentes/` | Componentes de interfaz                                      |
| `emails/`      | Plantillas de los emails                                     |
| `cliente/`     | Configuración de la tienda: marca, textos y módulos          |
| `prisma/`      | Esquema y migraciones                                        |
| `docs/`        | Diseño, referencia técnica y guía de operación               |

## Cómo correrlo

Requiere Node 24 y un proyecto de Supabase.

```bash
npm install                # instala y genera el cliente de Prisma
cp .env.example .env       # completar los valores (ver la guía de operación)
npm run db:deploy          # aplica las migraciones
npm run db:seed            # carga datos de ejemplo
npm run storage:preparar   # crea los buckets de Storage
npm run dev                # http://localhost:3000
```

Sin `RESEND_API_KEY` los emails se escriben en el log, y sin las credenciales de Google no aparece
el ingreso con Google: el resto funciona igual.

## Scripts

| Comando                         | Qué hace                                              |
| ------------------------------- | ----------------------------------------------------- |
| `npm run dev`                   | Servidor de desarrollo                                |
| `npm run build`                 | Build de producción                                   |
| `npm test`                      | Tests unitarios (sin base)                            |
| `npm run test:integracion`      | Tests de `infra/` contra un esquema aparte de la base |
| `npm run lint`                  | ESLint, con las reglas de dependencias de `core/`     |
| `npm run typecheck`             | Tipos de rutas y TypeScript                           |
| `npm run format`                | Prettier                                              |
| `npm run db:migrate`            | Crea y aplica migraciones en desarrollo               |
| `npm run db:deploy`             | Aplica las migraciones pendientes                     |
| `npm run db:seed`               | Carga datos de ejemplo                                |
| `npm run db:studio`             | Explorador de datos                                   |
| `npm run storage:preparar`      | Crea o actualiza los buckets de Storage               |
| `npm run admin:asignar`         | Asigna el rol de administración                       |
| `npm run digital:archivos`      | Sube, lista o quita archivos de productos digitales   |
| `npm run envios:tarifas-correo` | Agrega las tarifas provisorias de Correo Argentino    |
| `npm run cron:programar`        | Programa Supabase Cron contra una URL                 |

## Calidad

Resultado de correr los tests el 31/12/2026 sobre `DEV`:

| Suite                  | Comando                    | Resultado                              |
| ---------------------- | -------------------------- | -------------------------------------- |
| Unitarios (sin base)   | `npm test`                 | 950 tests en 108 archivos, todos pasan |
| Integración (Postgres) | `npm run test:integracion` | 100 tests en 21 archivos, todos pasan  |

- **Unitarios:** la lógica de `core/` se escribe con TDD y se prueba con implementaciones en
  memoria de los puertos; las Server Actions, con los adaptadores simulados.
- **Integración:** aplica las migraciones a un esquema `pruebas` separado y prueba los adaptadores
  de Prisma contra Postgres. Vacía ese esquema antes de cada test y nunca toca los datos reales.

GitHub Actions (`.github/workflows/ci.yml`) corre en cada PR a `DEV` o `main` y en cada push a
`DEV`, sin secretos, con dos trabajos:

- **Lint, tests y build:** lint, typecheck, formato, tests unitarios y `next build`. La auditoría
  de dependencias (`npm audit`) es informativa y no corta el CI.
- **Integración y RLS:** sobre un Postgres 17 descartable, aplica las migraciones, falla si alguna
  tabla de `public` no tiene RLS y corre los tests de integración.

## Despliegue

- **Vercel**, plan Hobby, con las funciones en `gru1` (São Paulo), cerca de la base.
- **Ramas:** `main` es producción; `DEV` es el entorno de prueba, en la URL fija de su rama y con
  protección de acceso. Los cambios entran a `DEV` por PR y pasan a `main` por PR.
- **Migraciones:** el build no las aplica; se aplican con `npm run db:deploy` antes de desplegar.
- **Crons:** Vercel Cron corre una vez por día y Supabase Cron cada 15 minutos, los dos sobre
  `/api/cron/todas`, protegido con `CRON_SECRET`.

## Seguridad y datos

- Todas las tablas tienen RLS activo y sin políticas: la Data API de Supabase no expone nada y la
  app entra solo por Prisma desde el servidor.
- Los archivos digitales y los comprobantes están en un bucket privado y se sirven con links
  firmados de corta duración.
- Los tokens de los links de email se guardan solo como hash, son de un solo uso y vencen. La
  excepción es el token de baja del newsletter: se guarda en texto plano porque hace falta para
  armar el link de baja de cada envío, y solo permite darse de baja.
- Un workflow diario mantiene despierta la base y guarda un backup lógico cifrado en una carpeta
  de Google Drive, con 90 días de retención, a través de una app web de Google Apps Script
  (`scripts/backup-drive.gs`; ver la
  [guía de operación](docs/operacion.md#base-diaria-base-despierta-y-backup)).
- Los secretos viven en variables de entorno, nunca en el repositorio (`.env.example` no tiene
  valores reales).

## Documentación

- [Diseño](docs/superpowers/specs/2026-12-04-tienda-noah-design.md): requisitos y decisiones.
- [Referencia técnica](docs/referencia-tecnica.md): cada módulo (catálogo, checkout, pagos,
  cuentas, Mi cuenta, newsletter, reseñas, emails, panel, crons, Storage).
- [Guía de operación](docs/operacion.md): variables de entorno y configuración de Mercado Pago,
  Google OAuth, Vercel, Supabase Cron y el rol de administración.
