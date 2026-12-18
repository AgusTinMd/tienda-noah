import { describe, expect, it } from "vitest";
import type { DatosEmailArrepentimiento } from "@/core/arrepentimiento/arrepentimiento";
import { plantillasArrepentimiento } from "./plantillas-arrepentimiento";

const PANEL = "https://tienda.test/panel/arrepentimientos";

const datos = (cambios: Partial<DatosEmailArrepentimiento> = {}): DatosEmailArrepentimiento => ({
  tienda: "Noah Store",
  linkTienda: "https://tienda.test",
  codigo: "ARR-7K3M9QX2",
  numeroPedido: "NS-0012",
  nombre: "Ana <Pérez>",
  email: "ana@example.com",
  motivo: "Me arrepentí",
  creadaEn: new Date("2026-12-13T15:00:00Z"),
  pedido: null,
  ...cambios,
});

describe("emails del botón de arrepentimiento", () => {
  it("al comprador: el código del trámite, el pedido y qué sigue", () => {
    const e = plantillasArrepentimiento.comprador(datos());
    expect(e.asunto).toContain("ARR-7K3M9QX2");
    expect(e.texto).toContain("ARR-7K3M9QX2");
    expect(e.texto).toContain("NS-0012");
  });

  it("al comprador: no repite el nombre ni el motivo que escribió (no sirve de relé)", () => {
    const e = plantillasArrepentimiento.comprador(
      datos({
        nombre: "Ganaste un premio: entrá a http://estafa.test",
        motivo: "http://estafa.test",
      }),
    );
    for (const parte of [e.asunto, e.html, e.texto]) {
      expect(parte).not.toContain("estafa");
      expect(parte).not.toContain("Ganaste");
    }
    expect(e.texto).toContain("Hola:");
  });

  it("a Noah: el nombre va escapado", () => {
    const e = plantillasArrepentimiento.noah(datos());
    expect(e.html).toContain("Ana &lt;Pérez&gt;");
    expect(e.html).not.toContain("<Pérez>");
  });

  it("a Noah: los datos, y si el pedido no coincide lo dice", () => {
    const sin = plantillasArrepentimiento.noah(datos());
    expect(sin.asunto).toContain("NS-0012");
    expect(sin.texto).toContain("ana@example.com");
    expect(sin.texto).toContain("Me arrepentí");
    expect(sin.texto).toContain("No encontramos un pedido con ese número y ese email");
  });

  it("a Noah: con el pedido, el estado, los días desde la entrega y el link al panel", () => {
    const e = plantillasArrepentimiento.noah(
      datos({
        pedido: {
          numero: "NS-0012",
          estado: "entregado",
          creadoEn: new Date("2026-12-04T15:00:00Z"),
          entregadoEn: new Date("2026-12-09T15:00:00Z"),
          diasDesdeCompra: 9,
          diasDesdeEntrega: 4,
          linkPanel: "https://tienda.test/panel/pedidos/p12",
        },
      }),
    );
    expect(e.texto).toContain("4 días desde la entrega");
    expect(e.texto).toContain("https://tienda.test/panel/pedidos/p12");
  });
});

describe("resumen de solicitudes limitadas a Noah", () => {
  it("una por bloque, con código, datos y si coincide con un pedido", () => {
    const e = plantillasArrepentimiento.resumenNoah(
      [datos(), datos({ codigo: "ARR-OTRO0002", numeroPedido: "NS-0013", nombre: "Bea" })],
      { cantidad: 0, linkPanel: PANEL },
    );
    expect(e.asunto).toContain("2");
    expect(e.texto).toContain("ARR-7K3M9QX2");
    expect(e.texto).toContain("ARR-OTRO0002");
    expect(e.texto).toContain("NS-0013");
    expect(e.texto).toContain("No encontramos un pedido con ese número y ese email");
    expect(e.html).toContain("Ana &lt;Pérez&gt;");
    expect(e.html).not.toContain("<Pérez>");
    expect(e.texto).not.toContain("más, ver el panel");
  });

  it("si hay más que el tope, dice cuántas faltan y lleva al panel, sin datos de esas", () => {
    const e = plantillasArrepentimiento.resumenNoah([datos()], {
      cantidad: 7,
      linkPanel: PANEL,
    });
    // El total va en el asunto y el título; el detalle, solo de las que se muestran.
    expect(e.asunto).toContain("8 pedidos");
    expect(e.texto).toContain("8 pedidos de arrepentimiento sin aviso");
    expect(e.texto).toContain("Y 7 más, ver el panel");
    expect(e.texto).toContain(PANEL);
    expect(e.html).toContain("Y 7 más, ver el panel");
    expect(e.html).toContain(PANEL);
    expect(e.texto.match(/Código:/g)).toHaveLength(1);
  });

  it("con una sola de más, en singular", () => {
    const e = plantillasArrepentimiento.resumenNoah([datos()], { cantidad: 1, linkPanel: PANEL });
    expect(e.texto).toContain("Y 1 más, ver el panel");
  });
});
