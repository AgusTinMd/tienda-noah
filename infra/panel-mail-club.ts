import "server-only";
import {
  confirmarArchivoEdicion,
  crearEdicion,
  editarEdicion,
  listarEdiciones,
  publicarEdicion,
  prepararArchivoEdicion,
  prepararBanner,
  quitarArchivoEdicion,
  verEdicion,
  type AdminMailClub,
  type DatosEdicion,
} from "@/core/catalogo/panel-mail-club";
import { randomBytes } from "node:crypto";
import { obtenerPrisma } from "./prisma/cliente";
import { ConfiguracionCatalogoPrisma } from "./prisma/repositorio-catalogo";
import { RepositorioPanelMailClubPrisma } from "./prisma/repositorio-panel-mail-club";
import { clienteStorage } from "./servidor";
import { relojDelSistema } from "./sistema";
import { almacenCatalogo } from "./storage/supabase";
import { urlPublicaImagen } from "./storage/urls";

/**
 * Ediciones del mail club desde el panel. No chequea permisos: lo hacen las acciones de
 * app/acciones/panel/ (solo admin) antes de llamar acá.
 */
function urlImagen(ruta: string): string {
  const url = process.env.SUPABASE_URL;
  if (!url) throw new Error("Falta SUPABASE_URL en el entorno (ver .env.example).");
  return urlPublicaImagen(url, ruta);
}

const deps = () => {
  const db = obtenerPrisma();
  return {
    repositorio: new RepositorioPanelMailClubPrisma(db),
    configuracion: new ConfiguracionCatalogoPrisma(db),
    reloj: relojDelSistema,
    almacen: almacenCatalogo(clienteStorage()),
    aleatorio: () => randomBytes(9).toString("base64url"),
    urlImagen,
  };
};

export const panelMailClub = {
  listar: () => listarEdiciones(deps()),
  prepararBanner: () => prepararBanner(deps()),
  ver: (id: string) => verEdicion(deps(), id),
  crear: (datos: DatosEdicion, admin: AdminMailClub) => crearEdicion(deps(), datos, admin),
  editar: (id: string, cambios: Partial<DatosEdicion>, admin: AdminMailClub) =>
    editarEdicion(deps(), id, cambios, admin),
  publicar: (id: string, publicada: boolean, admin: AdminMailClub) =>
    publicarEdicion(deps(), id, publicada, admin),
  prepararArchivo: (id: string, nombre: string) => prepararArchivoEdicion(deps(), id, nombre),
  confirmarArchivo: (id: string, ruta: string, nombre: string, admin: AdminMailClub) =>
    confirmarArchivoEdicion(deps(), id, ruta, nombre, admin),
  quitarArchivo: (id: string, archivoId: string, admin: AdminMailClub) =>
    quitarArchivoEdicion(deps(), id, archivoId, admin),
};
