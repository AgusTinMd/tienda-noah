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
    empresaEnvio: null,
    urlSeguimiento: null,
    cancelacion: null,
    motivoRechazo: null,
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

  it("el despacho nombra la empresa: Andreani si no hay otra", () => {
    const andreani = plantillasPedido.pedido_despachado(datos({ numeroSeguimiento: "AND123" }));
    expect(andreani.texto).toContain("Número de seguimiento de Andreani: AND123");
    const otra = plantillasPedido.pedido_despachado(
      datos({ numeroSeguimiento: "CA999", empresaEnvio: "Correo <Argentino>" }),
    );
    expect(otra.texto).toContain("ya salió por Correo <Argentino>");
    expect(otra.texto).not.toContain("Andreani");
    expect(otra.html).toContain("Correo &lt;Argentino&gt;");
    expect(otra.html).not.toContain("<Argentino>");
  });

  it("el despacho por Correo Argentino nombra su página, y suma el link si se conoce", () => {
    const correo = plantillasPedido.pedido_despachado(
      datos({ numeroSeguimiento: "CP1", empresaEnvio: "Correo Argentino" }),
    );
    expect(correo.texto).toContain("ya salió por Correo Argentino");
    expect(correo.texto).toContain("correoargentino.com.ar");
    const conLink = plantillasPedido.pedido_despachado(
      datos({
        numeroSeguimiento: "CP1",
        empresaEnvio: "Correo Argentino",
        urlSeguimiento: "https://seguimiento.test/CP1",
      }),
    );
    expect(conLink.texto).toContain("https://seguimiento.test/CP1");
  });

  it("la cancelación explica la causa y muestra el motivo que escribió Noah", () => {
    const vencido = plantillasPedido.pedido_cancelado(datos());
    expect(vencido.texto).toContain("venció la reserva");
    const panel = plantillasPedido.pedido_cancelado(
      datos({ cancelacion: { causa: "panel", motivo: "Pedido duplicado" } }),
    );
    expect(panel.texto).toContain("Cancelamos tu pedido NS-0012");
    expect(panel.texto).toContain("Motivo: Pedido duplicado");
    expect(panel.texto).not.toContain("venció");
  });

  it("el pago no confirmado muestra el motivo y cómo seguir", () => {
    const e = plantillasPedido.pago_no_confirmado(
      datos({
        medioPago: "transferencia",
        motivoRechazo: "El monto no <coincide>",
        venceEn: new Date("2026-12-12T18:30:00Z"),
        transferencia: { alias: "noah.mp", cbu: "000", titular: "Noah" },
      }),
    );
    expect(e.asunto).toBe("No pudimos confirmar tu pago: pedido NS-0012");
    expect(e.texto).toContain("Motivo: El monto no <coincide>");
    expect(e.html).toContain("El monto no &lt;coincide&gt;");
    expect(e.texto).toContain("Alias: noah.mp");
    expect(e.texto).toContain("12 de diciembre, 15:30");
  });
});

describe("banco en los datos para transferir", () => {
  it("aparece si está cargado y no aparece si no", () => {
    const con = plantillasPedido.pedido_recibido(
      datos({
        transferencia: {
          alias: "noah.space",
          cbu: "0000003100000000000001",
          titular: "Noah",
          banco: "Macro",
        },
      }),
    );
    expect(con.texto).toContain("Banco: Macro");
    expect(con.html).toContain("Macro");
    const sin = plantillasPedido.pedido_recibido(datos());
    expect(sin.texto).not.toContain("Banco");
    expect(sin.html).not.toContain("Banco");
  });
});
