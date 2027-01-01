import { EMPRESA_POR_DEFECTO, NOMBRES_EMPRESA_ENVIO, type EmpresaEnvio } from "../envios/tipos";
import type { Pedido } from "./tipos";

/**
 * Link de seguimiento por empresa, con `{numero}` donde va el número. Vacío por ahora: los
 * formatos de Andreani y de Correo Argentino no están confirmados. Al cargar uno acá, el link
 * aparece solo en la vista del comprador, en el email de despacho y en el panel.
 */
export const PLANTILLAS_SEGUIMIENTO: Readonly<Partial<Record<EmpresaEnvio, string>>> = {};

/**
 * Empresa con la que viaja el pedido: la guardada (la que eligió el cliente o la que puso Noah
 * al despachar). Los pedidos viejos sin empresa son de Andreani. Sin ítems físicos, ninguna.
 */
export function empresaDelPedido(
  pedido: Pick<Pedido, "items" | "empresaEnvio">,
): EmpresaEnvio | null {
  if (!pedido.items.some((i) => i.formato === "fisico")) return null;
  return pedido.empresaEnvio ?? EMPRESA_POR_DEFECTO;
}

/** Link para seguir el envío, o null si no hay número o la empresa no tiene link conocido. */
export function urlSeguimiento(
  empresa: EmpresaEnvio | null,
  numero: string | null,
  plantillas: Readonly<Partial<Record<EmpresaEnvio, string>>> = PLANTILLAS_SEGUIMIENTO,
): string | null {
  if (!numero || !empresa) return null;
  const plantilla = plantillas[empresa];
  return plantilla ? plantilla.replace("{numero}", encodeURIComponent(numero)) : null;
}

/** Empresa, su nombre y el link de seguimiento, para las vistas del comprador y del panel. */
export function empresaParaMostrar(
  pedido: Pick<Pedido, "items" | "empresaEnvio" | "numeroSeguimiento">,
): {
  empresaEnvio: EmpresaEnvio | null;
  nombreEmpresaEnvio: string | null;
  urlSeguimiento: string | null;
} {
  const empresa = empresaDelPedido(pedido);
  return {
    empresaEnvio: empresa,
    nombreEmpresaEnvio: empresa ? NOMBRES_EMPRESA_ENVIO[empresa] : null,
    urlSeguimiento: urlSeguimiento(empresa, pedido.numeroSeguimiento),
  };
}
