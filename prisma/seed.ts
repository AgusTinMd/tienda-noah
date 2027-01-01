/**
 * Datos de ejemplo para la base de desarrollo. Son genéricos: los productos reales los carga
 * la dueña desde el panel. Se puede correr varias veces (usa upsert).
 *   npx prisma db seed
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { asignarAdmins, emailsAdmin } from "../infra/cuentas/admins";
import { sembrarZonasDeEjemplo } from "../infra/envios/zonas-de-ejemplo";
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

  // Zonas de ejemplo: solo si la base no tiene ninguna. Las que ya hay no se tocan ni se duplican.
  const { zonasCreadas } = await sembrarZonasDeEjemplo(prisma);
  console.log(
    zonasCreadas > 0
      ? `Zonas de ejemplo creadas: ${zonasCreadas}.`
      : "Ya hay zonas de envío: no se crean las de ejemplo.",
  );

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
