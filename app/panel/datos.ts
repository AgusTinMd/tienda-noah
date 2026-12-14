import { connection } from "next/server";
import { cache } from "react";
import { listarArrepentimientos } from "@/app/acciones/panel/arrepentimientos";
import { resumenPanel } from "@/app/acciones/panel/pedidos";

/** El resumen se pide una vez por visita aunque lo usen el menú y el inicio. */
export const leerResumen = cache(async () => {
  // La sesión se lee en cada visita: nunca durante el prerender.
  await connection();
  const r = await resumenPanel();
  return r.ok ? r.resumen : null;
});

/**
 * Solicitudes de arrepentimiento pendientes (tienen plazo legal), para el menú y el inicio. Pide
 * una sola fila: alcanza con el total.
 */
export const leerArrepentimientosPendientes = cache(async () => {
  await connection();
  const r = await listarArrepentimientos({ estado: "pendiente", porPagina: 1 });
  return r.ok ? r.lista.total : 0;
});
