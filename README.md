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

## Imágenes y archivos (Supabase Storage)

| Bucket     | Acceso                                     | Qué guarda                                         |
| ---------- | ------------------------------------------ | -------------------------------------------------- |
| `imagenes` | Público (por URL)                          | Fotos de productos y banners del mail club         |
| `privado`  | Privado (links firmados desde el servidor) | Archivos digitales y comprobantes de transferencia |

- `npm run storage:preparar` crea o actualiza los buckets (usa `DIRECT_URL`, no necesita claves de Supabase).
- No hay políticas sobre `storage.objects`: desde el navegador nadie lista ni sube archivos.
- Las URLs públicas se arman en `infra/storage/urls.ts` con `SUPABASE_URL`.
- El redimensionado lo hace `next/image` (`remotePatterns` en `next.config.ts`, solo para el bucket `imagenes`): las transformaciones de imagen de Supabase no están en el plan gratis.

## Tests de integración

`npm run test:integracion` aplica las migraciones a un esquema aparte (`pruebas`) de la base
de desarrollo y corre ahí los tests de `infra/`. Vacían ese esquema antes de cada test y nunca tocan `public`.
