import { describe, expect, it } from "vitest";
import {
  detallePedidoPanel,
  interpretarBusqueda,
  listarPedidosPanel,
  PANEL,
  resumenPanel,
  type ConsultaPedidos,
  type DependenciasPanel,
} from "./panel";
import { RepositorioPedidosEnMemoria } from "./pruebas/repositorio-en-memoria";

const AHORA = new Date("2026-12-10T15:00:00Z");

function dependencias(total = 0, umbral = 5) {
  const consultas: ConsultaPedidos[] = [];
  const conteos: [Date, Date][] = [];
  const umbrales: number[] = [];
  const perdidos: [Date, number][] = [];
  const repositorio = new RepositorioPedidosEnMemoria();
  const deps: DependenciasPanel = {
    repositorio,
    reloj: { ahora: () => AHORA },
    prefijoPedido: "NS",
    consultas: {
      listar: async (c) => {
        consultas.push(c);
        return { pedidos: [], total };
      },
      contar: async (ahora, vencenAntesDe) => {
        conteos.push([ahora, vencenAntesDe]);
        return {
          comprobantesPorRevisar: 2,
          paraDespachar: 1,
          transferenciasPorVencer: 3,
          pagosParaRevisar: 0,
        };
      },
      umbralStockBajo: async () => umbral,
      emailsPerdidos: async (desde, cantidad) => {
        perdidos.push([desde, cantidad]);
        return [
          { pedidoId: "p7", numeroPedido: 7, tipo: "pago_confirmado", creadoEn: AHORA },
          { pedidoId: "p8", numeroPedido: 8, tipo: "aviso_comprobante", creadoEn: AHORA },
        ];
      },
      stockBajo: async (umbral) => {
        umbrales.push(umbral);
        return [{ productoId: "p", nombre: "Print", slug: "print", stock: 1 }];
      },
    },
  };
  return { deps, consultas, conteos, umbrales, perdidos, repositorio };
}

describe("interpretarBusqueda", () => {
  it("reconoce un número de pedido con o sin prefijo, numeral o ceros", () => {
    for (const texto of ["NS-0012", "ns-12", "ns0012", "#12", "12", " 0012 "]) {
      expect(interpretarBusqueda(texto, "NS")).toEqual({ numero: 12, texto: null });
    }
  });

  it("cualquier otra cosa busca en el email y el nombre", () => {
    expect(interpretarBusqueda(" Ana@Example.com ", "NS")).toEqual({
      numero: null,
      texto: "ana@example.com",
    });
    expect(interpretarBusqueda("NS-12x", "NS")).toEqual({ numero: null, texto: "ns-12x" });
  });

  it("vacío no filtra", () => {
    expect(interpretarBusqueda("   ", "NS")).toEqual({ numero: null, texto: null });
    expect(interpretarBusqueda(undefined, "NS")).toEqual({ numero: null, texto: null });
  });
});

describe("listarPedidosPanel", () => {
  it("pagina de a 20 por defecto y calcula las páginas", async () => {
    const { deps, consultas } = dependencias(45);
    const r = await listarPedidosPanel(deps, { pagina: 3 });
    expect(consultas[0]).toEqual({
      estado: null,
      soloRevision: false,
      numero: null,
      texto: null,
      desde: 40,
      cantidad: 20,
    });
    expect(r).toMatchObject({ total: 45, pagina: 3, paginas: 3, porPagina: 20 });
  });

  it("corrige páginas y tamaños inválidos", async () => {
    const { deps, consultas } = dependencias(0);
    const r = await listarPedidosPanel(deps, { pagina: -2, porPagina: 500 });
    expect(consultas[0]).toMatchObject({ desde: 0, cantidad: PANEL.maxPorPagina });
    expect(r).toMatchObject({ pagina: 1, paginas: 1 });
    await listarPedidosPanel(deps, { pagina: 2.7, porPagina: 0 });
    expect(consultas[1]).toMatchObject({ desde: PANEL.porPagina, cantidad: PANEL.porPagina });
  });

  it("pasa el estado, la búsqueda y el filtro de revisión", async () => {
    const { deps, consultas } = dependencias();
    await listarPedidosPanel(deps, { estado: "en_revision", busqueda: "NS-0007" });
    await listarPedidosPanel(deps, { soloRevision: true, busqueda: "ana" });
    expect(consultas[0]).toMatchObject({ estado: "en_revision", numero: 7, texto: null });
    expect(consultas[1]).toMatchObject({ estado: null, soloRevision: true, texto: "ana" });
  });
});

describe("resumenPanel", () => {
  it("cuenta lo pendiente, con las transferencias que vencen en 24 h y el stock bajo", async () => {
    const { deps, conteos, umbrales, perdidos } = dependencias();
    const r = await resumenPanel(deps);
    expect(conteos[0]).toEqual([AHORA, new Date("2026-12-11T15:00:00Z")]);
    expect(umbrales).toEqual([5]);
    expect(perdidos).toEqual([[new Date("2026-12-03T15:00:00Z"), 20]]);
    expect(r).toEqual({
      comprobantesPorRevisar: 2,
      paraDespachar: 1,
      transferenciasPorVencer: 3,
      pagosParaRevisar: 0,
      stockBajo: [{ productoId: "p", nombre: "Print", slug: "print", stock: 1 }],
      umbralStockBajo: 5,
      emailsPerdidos: [
        {
          pedidoId: "p7",
          numero: "NS-0007",
          texto: "Pago confirmado, al comprador",
          creadoEn: AHORA,
        },
        {
          pedidoId: "p8",
          numero: "NS-0008",
          texto: "Aviso de comprobante, a la tienda",
          creadoEn: AHORA,
        },
      ],
    });
  });
});

describe("detallePedidoPanel", () => {
  it("trae el pedido con su historial, o null si no existe", async () => {
    const { deps, repositorio } = dependencias();
    const r = await repositorio.crear(
      {
        usuarioId: null,
        comprador: { email: "ana@example.com", nombre: "Ana", telefono: null },
        direccion: null,
        items: [],
        subtotal: 0,
        costoEnvio: 0,
        total: 0,
        zonaEnvioId: null,
        empresaEnvio: null,
        medioPago: "transferencia",
        estado: "pendiente_pago",
        venceEn: null,
        tokenSeguimiento: "t",
        creadoEn: AHORA,
      },
      [],
      { actor: { tipo: "comprador" }, en: AHORA },
    );
    if (!r.ok) throw new Error("no se creó");
    const detalle = await detallePedidoPanel(deps, r.pedido.id);
    expect(detalle?.pedido.id).toBe(r.pedido.id);
    expect(detalle?.historial).toHaveLength(1);
    expect(await detallePedidoPanel(deps, "no-existe")).toBeNull();
  });
});
