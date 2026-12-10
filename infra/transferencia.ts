import "server-only";
import {
  confirmarComprobante,
  linkComprobante,
  prepararComprobante,
  verTransferencia,
} from "@/core/pagos/transferencia";
import { dependenciasTransferencia } from "./servidor";

export type {
  DatosTransferencia,
  ResultadoComprobante,
  ResultadoLinkComprobante,
  ResultadoPreparacion,
  ResultadoTransferencia,
} from "@/core/pagos/transferencia";

/**
 * Pago por transferencia del lado del servidor (Server Components y Server Actions).
 * Todo se hace con el token del link del pedido: no hace falta cuenta.
 *
 *   import { transferencia } from "@/infra/transferencia";
 *   // Pantalla de /pedido/<token>: alias, CBU, titular, total y vencimiento (48 h).
 *   const datos = await transferencia.ver(token);
 *
 *   // Subir el comprobante (imagen o PDF, hasta 5 MB), en dos pasos:
 *   // 1. Server Action: URL firmada para subir directo a Storage (no pasa por Vercel,
 *   //    que corta los cuerpos de más de 4,5 MB).
 *   const subida = await transferencia.prepararComprobante(token);
 *   // 2. En el navegador: fetch(subida.urlSubida, { method: "PUT", body: archivo,
 *   //    headers: { "content-type": archivo.type } }). Conviene chequear antes
 *   //    archivo.size <= subida.comprobante.tamanioMaximoBytes para avisar rápido.
 *   // 3. Server Action: valida el archivo por contenido y pasa el pedido a en_revision.
 *   const r = await transferencia.confirmarComprobante(token, subida.ruta);
 *   // Errores: comprobante_invalido (tipo o tamaño), vencido, sin_archivo, ruta_invalida...
 *
 * `linkComprobante` es para el panel de Noah (quien lo llame tiene que ser admin).
 */
export const transferencia = {
  ver: (token: string) => verTransferencia(dependenciasTransferencia(), token),
  prepararComprobante: (token: string) => prepararComprobante(dependenciasTransferencia(), token),
  confirmarComprobante: (token: string, ruta: string) =>
    confirmarComprobante(dependenciasTransferencia(), token, ruta),
  /** Link firmado de 5 minutos para ver el comprobante. Solo para el panel (admin). */
  linkComprobante: (pedidoId: string, comprobanteId?: string) =>
    linkComprobante(dependenciasTransferencia(), pedidoId, comprobanteId),
};
