import { beforeEach, describe, expect, it, vi } from "vitest";

const sesion = vi.hoisted(() => ({ usuarioAdmin: vi.fn() }));
const panel = vi.hoisted(() => ({
  resumen: vi.fn(),
  listar: vi.fn(),
  detalle: vi.fn(),
  linkComprobante: vi.fn(),
  confirmarTransferencia: vi.fn(),
  rechazarTransferencia: vi.fn(),
  cancelarPedido: vi.fn(),
  marcarEntregado: vi.fn(),
  marcarPagoRevisado: vi.fn(),
  despacharPedido: vi.fn(),
}));
vi.mock("@/infra/sesion", () => sesion);
vi.mock("@/infra/panel", () => ({ panelPedidos: panel }));

import {
  cancelarPedido,
  confirmarTransferencia,
  despacharPedido,
  linkComprobante,
  listarPedidos,
  marcarEntregado,
  marcarPagoRevisado,
  rechazarTransferencia,
  resumenPanel,
  verPedidoPanel,
} from "./pedidos";

const NOAH = { id: "u1", email: "noah@example.com", nombre: "Noah", rol: "admin", imagen: null };
const ACTOR = { tipo: "admin", usuarioId: "u1", email: "noah@example.com" };
const DETALLE = { id: "p1", numero: "NS-0001" };

beforeEach(() => {
  vi.resetAllMocks();
  sesion.usuarioAdmin.mockResolvedValue(NOAH);
  panel.detalle.mockResolvedValue(DETALLE);
});

describe("acciones del panel de pedidos", () => {
  it("sin sesión de admin ninguna hace nada y todas devuelven no_autorizado", async () => {
    sesion.usuarioAdmin.mockResolvedValue(null);
    const resultados = await Promise.all([
      resumenPanel(),
      listarPedidos({}),
      verPedidoPanel("p1"),
      linkComprobante("p1"),
      confirmarTransferencia("p1"),
      rechazarTransferencia("p1", "motivo"),
      cancelarPedido("p1", "motivo"),
      marcarEntregado("p1"),
      marcarPagoRevisado("p1", "nota"),
      despacharPedido("p1", "AND123"),
    ]);
    for (const r of resultados) expect(r).toMatchObject({ ok: false, error: "no_autorizado" });
    for (const f of Object.values(panel)) expect(f).not.toHaveBeenCalled();
  });

  it("las acciones quedan a nombre del admin de la sesión y devuelven el detalle", async () => {
    panel.confirmarTransferencia.mockResolvedValue({ ok: true, pedido: { id: "p1" } });
    expect(await confirmarTransferencia("p1")).toEqual({ ok: true, pedido: DETALLE });
    expect(panel.confirmarTransferencia).toHaveBeenCalledWith("p1", ACTOR);

    panel.rechazarTransferencia.mockResolvedValue({ ok: true, pedido: { id: "p1" } });
    await rechazarTransferencia(" p1 ", "  No llegó la plata  ");
    expect(panel.rechazarTransferencia).toHaveBeenCalledWith("p1", "No llegó la plata", ACTOR);

    panel.marcarEntregado.mockResolvedValue({ ok: true, pedido: { id: "p1" } });
    expect(await marcarEntregado("p1")).toEqual({ ok: true, pedido: DETALLE });
    expect(panel.marcarEntregado).toHaveBeenCalledWith("p1", ACTOR);

    panel.marcarPagoRevisado.mockResolvedValue({ ok: true, pedido: { id: "p1" } });
    await marcarPagoRevisado("p1");
    expect(panel.marcarPagoRevisado).toHaveBeenCalledWith("p1", "", ACTOR);

    panel.linkComprobante.mockResolvedValue({ ok: true, url: "https://firmado" });
    expect(await linkComprobante("p1", "ev3")).toMatchObject({ ok: true, url: "https://firmado" });
    expect(panel.linkComprobante).toHaveBeenCalledWith("p1", "ev3");
  });

  it("despachar pasa el número recortado y la empresa, si es una conocida", async () => {
    panel.despacharPedido.mockResolvedValue({ ok: true, pedido: { id: "p1" } });
    expect(await despacharPedido(" p1 ", "  360002123456789 ")).toEqual({
      ok: true,
      pedido: DETALLE,
    });
    // Sin empresa: core deja la que eligió el cliente.
    expect(panel.despacharPedido).toHaveBeenCalledWith("p1", "360002123456789", null, ACTOR);
    await despacharPedido("p1", "X".repeat(100), "correo_argentino");
    expect(panel.despacharPedido).toHaveBeenLastCalledWith(
      "p1",
      "X".repeat(60),
      "correo_argentino",
      ACTOR,
    );
    panel.despacharPedido.mockClear();
    expect(await despacharPedido("p1", "123", "Correo Argentino" as never)).toMatchObject({
      ok: false,
      error: "empresa_invalida",
    });
    expect(panel.despacharPedido).not.toHaveBeenCalled();
    panel.despacharPedido.mockResolvedValue({ ok: false, error: "falta_seguimiento" });
    expect(await despacharPedido("p1", "")).toMatchObject({
      ok: false,
      error: "falta_seguimiento",
      mensaje: expect.stringContaining("seguimiento"),
    });
  });

  it("traduce los errores de core a códigos del contrato", async () => {
    const casos = [
      ["no_existe", "no_existe"],
      ["transicion_invalida", "no_corresponde"],
      ["conflicto", "conflicto"],
      ["falta_motivo", "falta_motivo"],
    ] as const;
    for (const [deCore, delContrato] of casos) {
      panel.cancelarPedido.mockResolvedValue({ ok: false, error: deCore });
      const r = await cancelarPedido("p1", "x");
      expect(r).toMatchObject({ ok: false, error: delContrato });
      expect(!r.ok && r.mensaje).toBeTruthy();
    }
  });

  it("la lista ignora estados desconocidos y valores raros del navegador", async () => {
    panel.listar.mockResolvedValue({ pedidos: [], total: 0, pagina: 1, paginas: 1, porPagina: 20 });
    await listarPedidos({
      estado: "borrado" as never,
      busqueda: "  NS-0001 ",
      pagina: "2" as never,
      soloRevision: "si" as never,
    });
    expect(panel.listar).toHaveBeenCalledWith({
      estado: null,
      soloRevision: false,
      busqueda: "NS-0001",
      pagina: undefined,
      porPagina: undefined,
    });
  });

  it("el detalle de un pedido que no existe da no_existe", async () => {
    panel.detalle.mockResolvedValue(null);
    expect(await verPedidoPanel("nada")).toMatchObject({ ok: false, error: "no_existe" });
  });
});
