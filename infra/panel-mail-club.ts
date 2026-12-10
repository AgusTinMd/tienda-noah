import "server-only";
import {
  crearEdicion,
  editarEdicion,
  listarEdiciones,
  publicarEdicion,
  verEdicion,
  type AdminMailClub,
  type DatosEdicion,
} from "@/core/catalogo/panel-mail-club";
import { obtenerPrisma } from "./prisma/cliente";
import { ConfiguracionCatalogoPrisma } from "./prisma/repositorio-catalogo";
import { RepositorioPanelMailClubPrisma } from "./prisma/repositorio-panel-mail-club";
import { relojDelSistema } from "./sistema";

/**
 * Ediciones del mail club desde el panel. No chequea permisos: lo hacen las acciones de
 * app/acciones/panel/ (solo admin) antes de llamar acá.
 */
const deps = () => {
  const db = obtenerPrisma();
  return {
    repositorio: new RepositorioPanelMailClubPrisma(db),
    configuracion: new ConfiguracionCatalogoPrisma(db),
    reloj: relojDelSistema,
  };
};

export const panelMailClub = {
  listar: () => listarEdiciones(deps()),
  ver: (id: string) => verEdicion(deps(), id),
  crear: (datos: DatosEdicion, admin: AdminMailClub) => crearEdicion(deps(), datos, admin),
  editar: (id: string, cambios: Partial<DatosEdicion>, admin: AdminMailClub) =>
    editarEdicion(deps(), id, cambios, admin),
  publicar: (id: string, publicada: boolean, admin: AdminMailClub) =>
    publicarEdicion(deps(), id, publicada, admin),
};
