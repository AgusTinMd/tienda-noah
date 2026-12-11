import {
  activarZona,
  borrarZona,
  crearZona,
  editarZona,
  ordenarZonas,
  pausarZona,
} from "@/app/acciones/panel/zonas";
import type { AccionesZonas } from "./tipos";

// Las acciones de servidor que las páginas les pasan a las pantallas.
export const accionesZonas: AccionesZonas = {
  crear: crearZona,
  editar: editarZona,
  activar: activarZona,
  pausar: pausarZona,
  borrar: borrarZona,
  ordenar: ordenarZonas,
};
