import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { connection } from "next/server";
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

/** Cacheado hasta que el panel guarde (updateTag con ETIQUETA_DATOS_LEGALES). */
async function datosCacheados(): Promise<DatosLegalesPublicos> {
  "use cache";
  cacheTag(ETIQUETA_DATOS_LEGALES);
  cacheLife("days");
  const { datos, preliminar } = await leerDatosLegales(deps());
  return { datos, preliminar };
}

/**
 * Los datos de las páginas legales: lo guardado en el panel o, si no hay fila, los valores por
 * defecto. Devuelve solo lo que muestran las páginas: ni quién editó ni la hora exacta.
 *
 * Se lee en la visita, no en el build (va dentro de <Suspense>): así `next build` no necesita la
 * base. Si la lectura falla (la base no responde, o la tabla todavía no existe porque el código
 * llegó antes que la migración), salen los valores por defecto sin fecha. Ese respaldo queda
 * afuera del caché: la próxima visita vuelve a probar.
 */
export async function datosLegalesPublicos(): Promise<DatosLegalesPublicos> {
  await connection();
  try {
    return await datosCacheados();
  } catch (error) {
    console.error("No se pudieron leer los datos legales; se usan los valores por defecto.", error);
    return {
      datos: { ...datosLegalesPorDefecto, actualizadas: null },
      preliminar: preliminarPorDefecto,
    };
  }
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
