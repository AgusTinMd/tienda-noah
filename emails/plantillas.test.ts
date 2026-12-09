import { describe, expect, it } from "vitest";
import type { DatosEmailPedido, TipoEmailPedido } from "@/core/emails/tipos";
import { plantillasPedido } from "./plantillas";

function datos(cambios: Partial<DatosEmailPedido> = {}): DatosEmailPedido {
  return {
    tienda: "Noah's space",
    numero: "NS-0012",
    nombre: "Ana <script>",
    linkPedido: "https://tienda/pedido/tok?x=1&y=2",
    medioPago: "transferencia",
    items: [
      { nombre: "Print", formato: "digital", cantidad: 1, subtotal: 250000 },
      { nombre: "Sticker", formato: "fisico", cantidad: 2, subtotal: 300000 },
    ],
    subtotal: 550000,
    costoEnvio: 250000,
    total: 800000,
    venceEn: new Date("2026-12-12T18:30:00Z"),
    transferencia: { alias: "noah.space", cbu: "0000003100000000000001", titular: "Noah" },
    tieneDigitales: true,
    tieneFisicos: true,
    numeroSeguimiento: null,
    ...cambios,
  };
}

const TIPOS: TipoEmailPedido[] = [
  "pedido_recibido",
  "comprobante_recibido",
  "recordatorio_transferencia",
  "pago_confirmado",
  "pedido_cancelado",
  "pedido_despachado",
];

describe("plantillas de emails", () => {
  it.each(TIPOS)("%s: asunto con el número, link al pedido y datos escapados", (tipo) => {
    const e = plantillasPedido[tipo](datos({ numeroSeguimiento: "AND123" }));
    expect(e.asunto).toContain("NS-0012");
    expect(e.html).toContain('href="https://tienda/pedido/tok?x=1&amp;y=2"');
    expect(e.html).toContain("Noah&#39;s space");
    expect(e.html).toContain("Ana &lt;script&gt;");
    expect(e.html).not.toContain("<script>");
    expect(e.texto).toContain("https://tienda/pedido/tok?x=1&y=2");
  });

  it("el pedido por transferencia trae los datos bancarios, el total y el vencimiento", () => {
    const e = plantillasPedido.pedido_recibido(datos());
    for (const texto of [
      "noah.space",
      "0000003100000000000001",
      "Noah",
      "$ 8.000",
      "12 de diciembre, 15:30",
    ]) {
      expect(e.texto).toContain(texto);
    }
  });

  it("con Mercado Pago no muestra datos bancarios", () => {
    const e = plantillasPedido.pedido_recibido(
      datos({ medioPago: "mercadopago", transferencia: null }),
    );
    expect(e.texto).not.toContain("CBU");
    expect(e.texto).toContain("Mercado Pago");
  });

  it("el pago confirmado manda a descargar los digitales desde el pedido", () => {
    const e = plantillasPedido.pago_confirmado(datos({ tieneFisicos: false }));
    expect(e.texto).toContain("Descargar mis archivos");
    expect(e.texto).not.toContain("despachemos");
  });

  it("el despacho incluye el número de seguimiento", () => {
    expect(
      plantillasPedido.pedido_despachado(datos({ numeroSeguimiento: "AND123" })).texto,
    ).toContain("AND123");
  });
});
