"use server";

import { esEmpresaEnvio, type EmpresaEnvio } from "@/core/envios/tipos";
import { DURACION_LINK_COMPROBANTE_S } from "@/core/pagos/transferencia";
import type { ResultadoPedido } from "@/core/pedidos/casos-de-uso";
import type { Actor, EstadoPedido } from "@/core/pedidos/tipos";
import { panelPedidos } from "@/infra/panel";
import { usuarioAdmin } from "@/infra/sesion";
import { fallo } from "../mensajes";
import type {
  FiltroPedidosPanel,
  ResultadoAccionPanel,
  ResultadoComprobantePanel,
  ResultadoListaPedidos,
  ResultadoPedidoPanel,
  ResultadoResumenPanel,
} from "../tipos";

/*
 * Panel de pedidos (solo admin). Contrato en ../tipos.ts. Cada acción lee el rol de la base
 * (`usuarioAdmin`): sin sesión de admin devuelve no_autorizado y no toca nada.
 */

const ESTADOS: readonly EstadoPedido[] = [
  "pendiente_pago",
  "en_revision",
  "pagado",
  "despachado",
  "entregado",
  "cancelado",
];

const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const numero = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

/** El admin de la sesión como autor del historial, o null si no hay sesión de admin. */
async function adminActual(): Promise<Actor | null> {
  const admin = await usuarioAdmin();
  return admin ? { tipo: "admin", usuarioId: admin.id, email: admin.email } : null;
}

export async function resumenPanel(): Promise<ResultadoResumenPanel> {
  if (!(await adminActual())) return fallo("no_autorizado");
  return { ok: true, resumen: await panelPedidos.resumen() };
}

export async function listarPedidos(
  filtro: FiltroPedidosPanel = {},
): Promise<ResultadoListaPedidos> {
  if (!(await adminActual())) return fallo("no_autorizado");
  const f = filtro ?? {};
  const estado = ESTADOS.find((e) => e === f.estado) ?? null;
  const lista = await panelPedidos.listar({
    estado,
    soloRevision: f.soloRevision === true,
    busqueda: texto(f.busqueda, 200),
    pagina: numero(f.pagina),
    porPagina: numero(f.porPagina),
  });
  return { ok: true, lista };
}

export async function verPedidoPanel(id: string): Promise<ResultadoPedidoPanel> {
  if (!(await adminActual())) return fallo("no_autorizado");
  const pedido = texto(id, 100) ? await panelPedidos.detalle(texto(id, 100)) : null;
  return pedido ? { ok: true, pedido } : fallo("no_existe", "pedido_no_existe");
}

export async function linkComprobante(
  id: string,
  comprobanteId?: string,
): Promise<ResultadoComprobantePanel> {
  if (!(await adminActual())) return fallo("no_autorizado");
  const pedidoId = texto(id, 100);
  if (!pedidoId) return fallo("no_existe", "pedido_no_existe");
  const r = await panelPedidos.linkComprobante(pedidoId, texto(comprobanteId, 100) || undefined);
  if (r.ok) return { ok: true, url: r.url, duracionSegundos: DURACION_LINK_COMPROBANTE_S };
  return r.error === "no_existe"
    ? fallo("no_existe", "pedido_no_existe")
    : fallo("sin_comprobante");
}

/** Traduce el resultado de core y devuelve el detalle actualizado. */
async function resultado(r: ResultadoPedido): Promise<ResultadoAccionPanel> {
  if (!r.ok) {
    if (r.error === "no_existe") return fallo("no_existe", "pedido_no_existe");
    if (r.error === "falta_motivo") return fallo("falta_motivo");
    if (r.error === "conflicto") return fallo("conflicto");
    if (r.error === "falta_seguimiento") return fallo("falta_seguimiento");
    return fallo("no_corresponde");
  }
  const pedido = await panelPedidos.detalle(r.pedido.id);
  return pedido ? { ok: true, pedido } : fallo("no_existe", "pedido_no_existe");
}

export async function confirmarTransferencia(id: string): Promise<ResultadoAccionPanel> {
  const actor = await adminActual();
  if (!actor) return fallo("no_autorizado");
  return resultado(await panelPedidos.confirmarTransferencia(texto(id, 100), actor));
}

export async function rechazarTransferencia(
  id: string,
  motivo: string,
): Promise<ResultadoAccionPanel> {
  const actor = await adminActual();
  if (!actor) return fallo("no_autorizado");
  return resultado(
    await panelPedidos.rechazarTransferencia(texto(id, 100), texto(motivo, 500), actor),
  );
}

export async function cancelarPedido(id: string, motivo: string): Promise<ResultadoAccionPanel> {
  const actor = await adminActual();
  if (!actor) return fallo("no_autorizado");
  return resultado(await panelPedidos.cancelarPedido(texto(id, 100), texto(motivo, 500), actor));
}

export async function marcarEntregado(id: string): Promise<ResultadoAccionPanel> {
  const actor = await adminActual();
  if (!actor) return fallo("no_autorizado");
  return resultado(await panelPedidos.marcarEntregado(texto(id, 100), actor));
}

export async function marcarPagoRevisado(id: string, nota = ""): Promise<ResultadoAccionPanel> {
  const actor = await adminActual();
  if (!actor) return fallo("no_autorizado");
  return resultado(await panelPedidos.marcarPagoRevisado(texto(id, 100), texto(nota, 500), actor));
}

export async function despacharPedido(
  id: string,
  numeroSeguimiento: string,
  empresa?: EmpresaEnvio | null,
): Promise<ResultadoAccionPanel> {
  const actor = await adminActual();
  if (!actor) return fallo("no_autorizado");
  // Sin empresa queda la que eligió el cliente; una que no existe no se adivina.
  if (empresa !== undefined && empresa !== null && !esEmpresaEnvio(empresa)) {
    return fallo("empresa_invalida");
  }
  return resultado(
    await panelPedidos.despacharPedido(
      texto(id, 100),
      texto(numeroSeguimiento, 60),
      empresa ?? null,
      actor,
    ),
  );
}
