/**
 * Datos fijos de las pruebas de punta a punta. El seed (e2e/apoyo/base.ts) los carga tal cual
 * en la base descartable, así las pruebas pueden usarlos por nombre. Las contraseñas son de
 * prueba y solo existen en esa base: nunca son reales.
 */

/**
 * Ids fijos: volver a sembrar (fixture `baseLimpia`) recrea los usuarios con el mismo id, así
 * las sesiones guardadas (storageState) siguen valiendo.
 */
export const USUARIOS = {
  admin: {
    id: "e2e-admin",
    email: "admin.e2e@example.com",
    contrasenia: "admin-e2e-Prueba1",
    nombre: "Admin de prueba",
  },
  comprador: {
    id: "e2e-comprador",
    email: "comprador.e2e@example.com",
    contrasenia: "comprador-e2e-Prueba1",
    nombre: "Comprador de prueba",
  },
} as const;

export const CATEGORIAS = [
  { slug: "stickers", nombre: "Stickers", orden: 1 },
  { slug: "prints", nombre: "Prints", orden: 2 },
] as const;

/** Precios en centavos. */
export const PRODUCTOS = {
  /** Físico y digital, con stock. */
  sticker: {
    slug: "sticker-e2e",
    nombre: "Sticker de prueba",
    categoria: "stickers",
    fisico: { precio: 150000, stock: 20 },
    digital: { precio: 80000 },
    destacado: true,
  },
  /** Solo físico, sin stock. */
  pinAgotado: {
    slug: "pin-agotado-e2e",
    nombre: "Pin agotado de prueba",
    categoria: "stickers",
    fisico: { precio: 450000, stock: 0 },
    digital: null,
    destacado: false,
  },
  /** Solo digital. */
  printDigital: {
    slug: "print-digital-e2e",
    nombre: "Print digital de prueba",
    categoria: "prints",
    fisico: null,
    digital: { precio: 250000 },
    destacado: true,
  },
} as const;

const NOA = ["Salta", "Jujuy", "Catamarca", "Santiago del Estero", "La Rioja"];

/**
 * Zonas con tarifas de las dos empresas. `precio` y `plazoEstimado` de la zona son la versión
 * vieja (igual a Andreani) hasta el contract del #92.
 */
export const ZONAS = [
  {
    nombre: "Tucumán",
    provincias: ["Tucumán"],
    orden: 1,
    andreani: { precio: 300000, plazoEstimado: "2 a 4 días hábiles" },
    correo: { precio: 270000, plazoEstimado: "3 a 6 días hábiles" },
  },
  {
    nombre: "NOA",
    provincias: NOA,
    orden: 2,
    andreani: { precio: 500000, plazoEstimado: "3 a 6 días hábiles" },
    correo: { precio: 450000, plazoEstimado: "5 a 8 días hábiles" },
  },
  {
    nombre: "Resto del país",
    /** Todas las demás provincias (se completan en el seed). */
    provincias: null,
    orden: 3,
    andreani: { precio: 650000, plazoEstimado: "4 a 8 días hábiles" },
    correo: { precio: 590000, plazoEstimado: "6 a 10 días hábiles" },
  },
] as const;

/** Datos bancarios claramente falsos, para que el checkout ofrezca transferencia. */
export const BANCO = {
  aliasTransferencia: "PRUEBA.E2E.NOAH",
  cbu: "0000003100010000000001",
  titularCuenta: "Titular de prueba",
} as const;
