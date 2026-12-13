import "server-only";
import { bajarDescarga } from "@/core/descargas/casos-de-uso";
import { dependenciasDescargas } from "./servidor";

/** Links de descarga de la tienda (ver app/api/descargas/[id]). */
export const descargas = {
  bajar: (link: { descargaId: string; token: string; vence: number }, contar: boolean) =>
    bajarDescarga(dependenciasDescargas(), link, { contar }),
};
