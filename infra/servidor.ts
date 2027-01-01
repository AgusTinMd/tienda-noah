import "server-only";
import type { DependenciasDescargas } from "@/core/descargas/casos-de-uso";
import { cliente } from "@/cliente";
import { vencerReservas } from "@/core/pedidos/casos-de-uso";
import { ejecutarTarea, type TareaCron } from "./cron/tareas";
import { crearVencimientoPerezoso } from "./cron/vencimiento-perezoso";
import { crearDependencias } from "./dependencias";
import { crearPasarelaMercadoPago } from "./mercadopago/pasarela";
import { crearFirmadorFalso } from "./e2e/almacen-falso";
import { modoE2E } from "./e2e/modo";
import { crearPasarelaFalsa } from "./e2e/pasarela-falsa";
import { ConfiguracionTransferenciaPrisma } from "./prisma/configuracion-transferencia";
import { obtenerPrisma } from "./prisma/cliente";
import { RegistroIntentosPrisma } from "./prisma/repositorio-usuarios";
import { crearDependenciasArrepentimiento } from "./arrepentimiento";
import { randomBytes } from "node:crypto";
import type { DependenciasPanelCatalogo } from "@/core/catalogo/panel-tipos";
import { RepositorioPanelCatalogoPrisma } from "./prisma/repositorio-panel-catalogo";
import {
  almacenCatalogo,
  almacenComprobantes,
  crearClienteStorage,
  firmadorDescargas,
} from "./storage/supabase";
import { RUTAS, urlPublica } from "./rutas";
import { relojDelSistema } from "./sistema";

/** Dependencias de core armadas con la base de la app. */
export const dependencias = () => crearDependencias(obtenerPrisma());

/** Vence reservas antes de leer stock (ver cron/vencimiento-perezoso.ts). */
export const vencerReservasAlDia = crearVencimientoPerezoso({
  intervaloMs: 60_000,
  vencer: () => vencerReservas(dependencias().pedidos),
});

/** Corre una tarea programada con la base de la app. */
export function ejecutarCron(tarea: TareaCron) {
  const { pedidos, emails } = dependencias();
  const db = obtenerPrisma();
  const intentos = new RegistroIntentosPrisma(db);
  // En el cron no hay "después de responder": los emails se mandan en la misma corrida.
  const arrepentimientos = crearDependenciasArrepentimiento(db, (tarea) => void tarea());
  return ejecutarTarea(tarea, { ...pedidos, emails, intentos, arrepentimientos });
}

/** Pasarela de Mercado Pago con las credenciales del entorno. Se crea al usarla. */
export function pasarelaMercadoPago() {
  // Pruebas de punta a punta: sin llamadas a Mercado Pago (ver infra/e2e/pasarela-falsa.ts).
  if (modoE2E()) return crearPasarelaFalsa(urlPublica());
  const accessToken = process.env.MP_ACCESS_TOKEN;
  if (!accessToken) throw new Error("Falta MP_ACCESS_TOKEN en el entorno (ver .env.example).");
  return crearPasarelaMercadoPago({
    accessToken,
    urlPublica: urlPublica(),
    nombreTienda: cliente.nombre,
  });
}

/** Dependencias de los casos de uso de pagos. */
export const dependenciasPagos = () => ({
  pedidos: dependencias().pedidos,
  pasarela: pasarelaMercadoPago(),
});

/**
 * Storage de Supabase con la clave de servicio. Esta clave saltea RLS: se lee solo acá
 * (archivo server-only) y nunca llega al navegador.
 */
export function clienteStorage() {
  const url = process.env.SUPABASE_URL;
  const claveServicio = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url) throw new Error("Falta SUPABASE_URL en el entorno (ver .env.example).");
  if (!claveServicio) {
    throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY en el entorno (ver .env.example).");
  }
  return crearClienteStorage({ url, claveServicio });
}

/** Dependencias del pago por transferencia con comprobante. */
export const dependenciasTransferencia = () => ({
  pedidos: dependencias().pedidos,
  configuracion: new ConfiguracionTransferenciaPrisma(obtenerPrisma()),
  almacen: almacenComprobantes(clienteStorage()),
});

/** Dependencias de las descargas digitales (links de la tienda y firmados del bucket privado). */
export const dependenciasDescargas = (): DependenciasDescargas => ({
  repositorio: dependencias().descargas,
  // En las pruebas de punta a punta no hay Storage: el link firmado apunta a un host falso.
  firmador: modoE2E() ? crearFirmadorFalso() : firmadorDescargas(clienteStorage()),
  reloj: relojDelSistema,
  linkDescarga: (id, token, venceEn) => `${urlPublica()}${RUTAS.descarga(id, token, venceEn)}`,
});

/** Dependencias del panel de catálogo (productos, fotos, archivos digitales y categorías). */
export const dependenciasPanelCatalogo = (): DependenciasPanelCatalogo => ({
  repositorio: new RepositorioPanelCatalogoPrisma(obtenerPrisma()),
  almacen: almacenCatalogo(clienteStorage()),
  reloj: relojDelSistema,
  aleatorio: () => randomBytes(9).toString("base64url"),
});
