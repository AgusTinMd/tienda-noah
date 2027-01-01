/**
 * Datos de ejemplo para la base de desarrollo. Son genéricos: los productos reales los carga
 * la dueña desde el panel. Se puede correr varias veces (usa upsert).
 *   npx prisma db seed
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PROVINCIAS } from "../core/envios/zonas";
import { asignarAdmins, emailsAdmin } from "../infra/cuentas/admins";
import { PrismaClient } from "../generated/prisma/client";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL }),
});

async function main() {
  // Datos bancarios de ejemplo, claramente falsos: los reales los carga la dueña en el panel
  // (nunca van en el repo). Solo se completan si están vacíos, para no pisar los reales.
  const bancoDeEjemplo = {
    aliasTransferencia: "EJEMPLO.NO.TRANSFERIR",
    cbu: "0000000000000000000000",
    titularCuenta: "Titular de ejemplo (no transferir)",
  };
  await prisma.configTienda.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1, ...bancoDeEjemplo },
  });
  await prisma.configTienda.updateMany({
    where: { id: 1, aliasTransferencia: "", cbu: "", titularCuenta: "" },
    data: bancoDeEjemplo,
  });

  const categorias = [
    { slug: "stickers", nombre: "Stickers", orden: 1 },
    { slug: "pins", nombre: "Pins", orden: 2 },
    { slug: "llaveros", nombre: "Llaveros", orden: 3 },
    { slug: "prints", nombre: "Prints", orden: 4 },
  ];
  for (const c of categorias) {
    await prisma.categoria.upsert({ where: { slug: c.slug }, update: {}, create: c });
  }

  const productos = [
    {
      slug: "sticker-ejemplo",
      nombre: "Sticker de ejemplo",
      categoria: "stickers",
      fisico: { precio: 150000, stock: 20 },
      digital: { precio: 80000 },
    },
    {
      slug: "pin-ejemplo",
      nombre: "Pin de ejemplo",
      categoria: "pins",
      fisico: { precio: 450000, stock: 0 },
    },
    {
      slug: "print-ejemplo",
      nombre: "Print de ejemplo",
      categoria: "prints",
      fisico: { precio: 600000, stock: 5 },
      digital: { precio: 250000 },
    },
  ];
  for (const p of productos) {
    await prisma.producto.upsert({
      where: { slug: p.slug },
      update: {},
      create: {
        slug: p.slug,
        nombre: p.nombre,
        descripcion: "Producto de prueba para desarrollo.",
        categoria: { connect: { slug: p.categoria } },
        formatoFisico: { create: p.fisico },
        ...(p.digital ? { formatoDigital: { create: p.digital } } : {}),
      },
    });
  }

  await prisma.producto.upsert({
    where: { slug: "mail-club-ejemplo" },
    update: {},
    create: {
      slug: "mail-club-ejemplo",
      nombre: "Mail club de ejemplo",
      tipo: "mail_club",
      formatoFisico: { create: { precio: 900000, stock: null } },
      edicionMailClub: {
        create: {
          mes: "2026-12",
          tematica: "Ejemplo",
          textoBanner: "Edición de prueba",
          activa: true,
        },
      },
    },
  });

  // Zonas de ejemplo: los precios reales los carga la dueña con el cotizador de Andreani.
  const noa = ["Salta", "Jujuy", "Catamarca", "Santiago del Estero", "La Rioja"];
  const zonas = [
    {
      nombre: "Tucumán",
      provincias: ["Tucumán"],
      orden: 1,
      tarifas: [{ precio: 300000, plazoEstimado: "2 a 4 días hábiles" }],
    },
    {
      nombre: "NOA",
      provincias: noa,
      orden: 2,
      tarifas: [{ precio: 500000, plazoEstimado: "3 a 6 días hábiles" }],
    },
    {
      nombre: "Resto del país",
      provincias: PROVINCIAS.filter((p) => p !== "Tucumán" && !noa.includes(p)),
      orden: 3,
      tarifas: [{ precio: 650000, plazoEstimado: "4 a 8 días hábiles" }],
    },
  ];
  for (const { tarifas, ...zona } of zonas) {
    const filas = tarifas.map((t) => ({ empresa: "andreani" as const, ...t }));
    const existente = await prisma.zonaEnvio.findFirst({ where: { nombre: zona.nombre } });
    if (existente) {
      await prisma.zonaEnvio.update({
        where: { id: existente.id },
        data: { ...zona, tarifas: { deleteMany: {}, create: filas } },
      });
    } else {
      await prisma.zonaEnvio.create({ data: { ...zona, tarifas: { create: filas } } });
    }
  }

  // Admins de ADMIN_EMAILS: solo cuentas que ya existen y con el email verificado (ver
  // infra/cuentas/asignar-admin.ts). Si todavía no existen, no corta el seed.
  for (const r of await asignarAdmins(prisma, emailsAdmin(process.env.ADMIN_EMAILS))) {
    console.log(`Admin ${r.linea}`);
  }
}

main()
  .then(() => console.log("Seed listo."))
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
