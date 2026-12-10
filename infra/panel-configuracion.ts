import "server-only";
import { guardarConfiguracion, verConfiguracion } from "@/core/configuracion/casos-de-uso";
import type { AdminConfiguracion, CambiosConfiguracion } from "@/core/configuracion/tipos";
import { obtenerPrisma } from "./prisma/cliente";
import { RepositorioConfiguracionPrisma } from "./prisma/repositorio-configuracion";
import { relojDelSistema } from "./sistema";

/**
 * Configuración de la tienda desde el panel. No chequea permisos: lo hacen las acciones de
 * app/acciones/panel/ (solo admin) antes de llamar acá.
 */
const deps = () => ({
  repositorio: new RepositorioConfiguracionPrisma(obtenerPrisma()),
  reloj: relojDelSistema,
});

export const panelConfiguracion = {
  ver: (usuarioIdSesion: string) => verConfiguracion(deps(), usuarioIdSesion),
  guardar: (cambios: CambiosConfiguracion, admin: AdminConfiguracion) =>
    guardarConfiguracion(deps(), cambios, admin),
};
