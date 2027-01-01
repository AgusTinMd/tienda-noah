import { execSync } from "node:child_process";
import bcrypt from "bcryptjs";
import { PROVINCIAS } from "@/core/envios/zonas";
import { datosLegalesPorDefecto, preliminarPorDefecto } from "@/cliente/legales";
import type { PrismaClient } from "@/generated/prisma/client";
import { crearClientePrisma } from "@/infra/prisma/cliente";
import { BANCO, CATEGORIAS, PRODUCTOS, USUARIOS, ZONAS } from "./datos";
import { baseE2E } from "./entorno";

/*
 * Migraciones y seed de la base de las pruebas de punta a punta: siempre una base descartable,
 * nunca la compartida. En CI, el Postgres del job; en local, el esquema `pruebas` (el mismo de
 * los tests de integración: no correr las dos cosas a la vez). Ver e2e/apoyo/entorno.ts.
 *
 * Corre con tsx en un proceso aparte (e2e/apoyo/sembrar.ts): el cliente de Prisma es ESM y
 * Playwright carga las pruebas como CommonJS. Desde las pruebas se usa e2e/apoyo/base-e2e.ts.
 */

/** Aplica todas las migraciones a la base de las pruebas. */
export function migrarBaseE2E(): void {
  const { url, esquema } = baseE2E();
  const conEsquema = new URL(url);
  if (esquema) conEsquema.searchParams.set("schema", esquema);
  execSync("npx prisma migrate deploy", {
    stdio: "inherit",
    env: { ...process.env, DIRECT_URL: conEsquema.toString() },
  });
}

function clienteE2E(): PrismaClient {
  const { url, esquema } = baseE2E();
  return crearClientePrisma(url, esquema);
}

/** Vacía todas las tablas (salvo las migraciones) y carga el seed de las pruebas. */
export async function reiniciarBaseE2E(): Promise<void> {
  const db = clienteE2E();
  try {
    await vaciarYSembrar(db);
  } finally {
    await db.$disconnect();
  }
}

async function vaciarYSembrar(db: PrismaClient): Promise<void> {
  const { esquema = "public" } = baseE2E();
  const tablas = await db.$queryRawUnsafe<{ tablename: string }[]>(
    `SELECT tablename FROM pg_tables WHERE schemaname = $1 AND tablename <> '_prisma_migrations'`,
    esquema,
  );
  if (tablas.length) {
    const lista = tablas.map((t) => `"${esquema}"."${t.tablename}"`).join(", ");
    await db.$executeRawUnsafe(`TRUNCATE ${lista} RESTART IDENTITY CASCADE`);
  }
  await sembrar(db);
}

/** Seed determinístico: siempre los mismos datos (ver e2e/apoyo/datos.ts). */
async function sembrar(db: PrismaClient): Promise<void> {
  // Costo bajo de bcrypt: son contraseñas de prueba y el seed corre en cada tanda.
  const hash = (c: string) => bcrypt.hash(c, 4);
  const ahora = new Date();
  await db.user.create({
    data: {
      id: USUARIOS.admin.id,
      email: USUARIOS.admin.email,
      name: USUARIOS.admin.nombre,
      passwordHash: await hash(USUARIOS.admin.contrasenia),
      emailVerified: ahora,
      rol: "admin",
    },
  });
  await db.user.create({
    data: {
      id: USUARIOS.comprador.id,
      email: USUARIOS.comprador.email,
      name: USUARIOS.comprador.nombre,
      passwordHash: await hash(USUARIOS.comprador.contrasenia),
      emailVerified: ahora,
    },
  });

  await db.configTienda.create({
    data: { id: 1, ...BANCO, emailAvisos: "avisos.e2e@example.com" },
  });

  for (const c of CATEGORIAS) await db.categoria.create({ data: c });

  for (const [i, p] of Object.values(PRODUCTOS).entries()) {
    await db.producto.create({
      data: {
        slug: p.slug,
        nombre: p.nombre,
        descripcion: "Producto de las pruebas de punta a punta.",
        destacado: p.destacado,
        orden: i,
        categoria: { connect: { slug: p.categoria } },
        ...(p.fisico ? { formatoFisico: { create: p.fisico } } : {}),
        ...(p.digital ? { formatoDigital: { create: p.digital } } : {}),
      },
    });
  }

  const conZona = new Set<string>(ZONAS.flatMap((z) => z.provincias ?? []));
  for (const z of ZONAS) {
    await db.zonaEnvio.create({
      data: {
        nombre: z.nombre,
        provincias: z.provincias ? [...z.provincias] : PROVINCIAS.filter((p) => !conZona.has(p)),
        orden: z.orden,
        precio: z.andreani.precio,
        plazoEstimado: z.andreani.plazoEstimado,
        tarifas: {
          create: [
            { empresa: "andreani", ...z.andreani },
            { empresa: "correo_argentino", ...z.correo },
          ],
        },
      },
    });
  }

  // La misma fila inicial que carga la migración de datos legales.
  await db.datosLegales.create({
    data: { id: 1, ...datosLegalesPorDefecto, preliminar: preliminarPorDefecto },
  });
}
