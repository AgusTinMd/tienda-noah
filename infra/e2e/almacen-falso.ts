import type { FirmadorDescargas } from "@/core/descargas/puertos";

/*
 * Storage falso de las descargas para las pruebas de punta a punta (solo con modoE2E): no
 * llama a Supabase. El link "firmado" apunta a un host que no existe (HOST_ALMACEN_FALSO) y la
 * prueba lo intercepta, igual que el pago de Mercado Pago (ver e2e/apoyo/descargas.ts).
 */

export const HOST_ALMACEN_FALSO = "almacen.e2e.invalid";

export function crearFirmadorFalso(): FirmadorDescargas {
  return {
    async urlDeDescarga(ruta, segundos, nombreArchivo) {
      const camino = ruta.split("/").map(encodeURIComponent).join("/");
      const url = new URL(`https://${HOST_ALMACEN_FALSO}/privado/${camino}`);
      url.searchParams.set("download", nombreArchivo);
      url.searchParams.set("vence", String(segundos));
      return url.toString();
    },
  };
}
