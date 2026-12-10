import { cache } from "react";
import { resumenPanel } from "@/app/acciones/panel/pedidos";

/** El resumen se pide una vez por visita aunque lo usen el menú y el inicio. */
export const leerResumen = cache(async () => {
  const r = await resumenPanel();
  return r.ok ? r.resumen : null;
});
