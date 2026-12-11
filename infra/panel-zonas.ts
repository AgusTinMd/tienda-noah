import "server-only";
import {
  borrarZona,
  cambiarActivaZona,
  crearZona,
  editarZona,
  listarZonasPanel,
  ordenarZonas,
  type AdminZonas,
  type DatosZona,
} from "@/core/envios/panel-zonas";
import { obtenerPrisma } from "./prisma/cliente";
import { RepositorioPanelZonasPrisma } from "./prisma/repositorio-panel-zonas";
import { relojDelSistema } from "./sistema";

/**
 * Zonas de envío desde el panel. No chequea permisos: lo hacen las acciones de
 * app/acciones/panel/ (solo admin) antes de llamar acá.
 */
const deps = () => ({
  repositorio: new RepositorioPanelZonasPrisma(obtenerPrisma()),
  reloj: relojDelSistema,
});

export const panelZonas = {
  listar: () => listarZonasPanel(deps()),
  crear: (datos: DatosZona, admin: AdminZonas) => crearZona(deps(), datos, admin),
  editar: (id: string, cambios: Partial<DatosZona>, admin: AdminZonas) =>
    editarZona(deps(), id, cambios, admin),
  cambiarActiva: (id: string, activa: boolean, admin: AdminZonas) =>
    cambiarActivaZona(deps(), id, activa, admin),
  borrar: (id: string, admin: AdminZonas) => borrarZona(deps(), id, admin),
  ordenar: (ids: readonly string[], admin: AdminZonas) => ordenarZonas(deps(), ids, admin),
};
