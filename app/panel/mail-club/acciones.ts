import {
  confirmarArchivoMailClub,
  crearEdicion,
  despublicarEdicion,
  editarEdicion,
  prepararArchivoMailClub,
  prepararBannerMailClub,
  publicarEdicion,
  quitarArchivoMailClub,
  verEdicion,
} from "@/app/acciones/panel/mail-club";
import { verConfiguracionPanel } from "@/app/acciones/panel/configuracion";
import { CONFIGURACION } from "@/app/acciones/tipos";
import type { AccionesMailClub } from "./tipos";
import { mesesParaElegir } from "./vista";

// Las acciones de servidor que las páginas les pasan a las pantallas.
export const accionesMailClub: AccionesMailClub = {
  crear: crearEdicion,
  editar: editarEdicion,
  publicar: publicarEdicion,
  despublicar: despublicarEdicion,
  prepararBanner: prepararBannerMailClub,
  prepararArchivo: prepararArchivoMailClub,
  confirmarArchivo: confirmarArchivoMailClub,
  quitarArchivo: quitarArchivoMailClub,
  ver: verEdicion,
};

/** Los meses que se pueden elegir hoy, con el día de corte de la configuración. */
export async function mesesDisponibles() {
  const r = await verConfiguracionPanel();
  const diaCorte = r.ok
    ? r.configuracion.diaCorteMailClub
    : CONFIGURACION.porDefecto.diaCorteMailClub;
  return mesesParaElegir(new Date(), diaCorte);
}
