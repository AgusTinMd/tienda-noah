import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import {
  guardarDatosLegales,
  leerDatosLegales,
  type AdminDatosLegales,
  type DependenciasDatosLegales,
  type EntradaDatosLegales,
  type VistaDatosLegales,
} from "@/core/legales/datos-legales";
import { datosLegalesPorDefecto, preliminarPorDefecto } from "@/cliente/legales";
import { ETIQUETA_DATOS_LEGALES } from "./etiquetas-cache";
import { obtenerPrisma } from "./prisma/cliente";
import { RepositorioDatosLegalesPrisma } from "./prisma/datos-legales";
import { relojDelSistema } from "./sistema";

const porDefecto = { datos: datosLegalesPorDefecto, preliminar: preliminarPorDefecto };

const deps = (): DependenciasDatosLegales => ({
  repositorio: new RepositorioDatosLegalesPrisma(obtenerPrisma()),
  reloj: relojDelSistema,
  porDefecto,
});

/** Lo que muestran las páginas legales. */
export type DatosLegalesPublicos = Pick<VistaDatosLegales, "datos" | "preliminar">;

/**
 * Los datos de las páginas legales: lo guardado en el panel o, si no hay fila, los valores por
 * defecto. Cacheado hasta que el panel guarde (updateTag con ETIQUETA_DATOS_LEGALES). Devuelve solo
 * lo que muestran las páginas: ni quién editó ni la hora exacta.
 */
export async function datosLegalesPublicos(): Promise<DatosLegalesPublicos> {
  "use cache";
  cacheTag(ETIQUETA_DATOS_LEGALES);
  cacheLife("days");
  const { datos, preliminar } = await leerDatosLegales(deps());
  return { datos, preliminar };
}

/**
 * Datos legales desde el panel. No chequea permisos: lo hacen las acciones de app/acciones/panel/
 * (solo admin) antes de llamar acá.
 */
export const panelDatosLegales = {
  ver: () => leerDatosLegales(deps()),
  guardar: (entrada: EntradaDatosLegales, admin: AdminDatosLegales) =>
    guardarDatosLegales(deps(), entrada, admin),
};
