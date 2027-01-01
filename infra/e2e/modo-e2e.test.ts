import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { enviadorDelEntorno, enviadorLog } from "../emails/enviadores";
import { enviadorACarpeta } from "./emails-capturados";
import { crearFirmadorFalso, HOST_ALMACEN_FALSO } from "./almacen-falso";
import { modoE2E } from "./modo";
import {
  conEstado,
  crearPasarelaFalsa,
  HOST_PAGO_FALSO,
  idDeOrderFalsa,
  leerOrderFalsa,
} from "./pasarela-falsa";

describe("modoE2E", () => {
  it("solo con E2E=1 y nunca en Vercel", () => {
    expect(modoE2E({ E2E: "1" })).toBe(true);
    expect(modoE2E({})).toBe(false);
    expect(modoE2E({ E2E: "true" })).toBe(false);
    expect(modoE2E({ E2E: "1", VERCEL: "1" })).toBe(false);
    expect(modoE2E({ E2E: "1", VERCEL_ENV: "production" })).toBe(false);
  });
});

describe("pasarela falsa de Mercado Pago", () => {
  const cobro = {
    referenciaExterna: "cmped1",
    tokenSeguimiento: "tok/1",
    numero: 7,
    items: [
      { id: "a", titulo: "Sticker", cantidad: 2, precioUnitario: 150000 },
      { id: "envio", titulo: "Envío", cantidad: 1, precioUnitario: 270000 },
    ],
    comprador: { email: "c@example.com", nombre: "C" },
    venceEn: new Date("2026-12-31T12:00:00Z"),
  };

  it("crea una order pendiente con un link al host falso y la vuelta al seguimiento", async () => {
    const { urlPago } = await crearPasarelaFalsa("http://localhost:3100").crearCobro(cobro);
    const url = new URL(urlPago);
    expect(url.host).toBe(HOST_PAGO_FALSO);
    expect(url.searchParams.get("volver")).toBe("http://localhost:3100/pedido/tok%2F1");
    const id = url.pathname.split("/").at(-1)!;
    expect(id).toMatch(/^[A-Za-z0-9]+$/);
    expect(leerOrderFalsa(id)).toEqual({
      id,
      estado: "pendiente",
      referenciaExterna: "cmped1",
      monto: 570000,
      moneda: "ARS",
    });
  });

  it("el webhook consulta la order aprobada con el mismo pedido y monto", async () => {
    const aprobada = conEstado(idDeOrderFalsa("pendiente", "cmped1", 570000), "aprobado");
    expect(await crearPasarelaFalsa("http://x").consultarCobro(aprobada)).toMatchObject({
      estado: "aprobado",
      referenciaExterna: "cmped1",
      monto: 570000,
    });
  });

  it("una order que no es del formato no existe", () => {
    for (const id of ["123456", "e2ez00x1", "e2ea0x1", "e2eaggx1"]) {
      expect(leerOrderFalsa(id)).toBeNull();
    }
  });
});

describe("emails capturados", () => {
  let carpeta: string | null = null;
  afterEach(() => {
    if (carpeta) rmSync(carpeta, { recursive: true, force: true });
    carpeta = null;
  });

  it("cada email queda como un JSON en la carpeta", async () => {
    carpeta = mkdtempSync(join(tmpdir(), "emails-e2e-"));
    const enviador = enviadorACarpeta(carpeta);
    expect(
      await enviador.enviar({
        para: "a@example.com",
        asunto: "Hola",
        html: "<p>h</p>",
        texto: "h",
      }),
    ).toEqual({ ok: true });
    const archivos = readdirSync(carpeta);
    expect(archivos).toHaveLength(1);
    expect(JSON.parse(readFileSync(join(carpeta, archivos[0]), "utf8"))).toMatchObject({
      para: "a@example.com",
      asunto: "Hola",
    });
  });

  it("enviadorDelEntorno los usa solo en modo e2e con carpeta, aunque haya clave de Resend", async () => {
    carpeta = mkdtempSync(join(tmpdir(), "emails-e2e-"));
    const e2e = enviadorDelEntorno("Tienda", {
      E2E: "1",
      E2E_EMAILS_DIR: carpeta,
      RESEND_API_KEY: "re_x",
    });
    await e2e.enviar({ para: "a@example.com", asunto: "x", html: "", texto: "" });
    expect(readdirSync(carpeta)).toHaveLength(1);
    // En Vercel el modo e2e no existe: sin clave, el de siempre.
    expect(enviadorDelEntorno("Tienda", { E2E: "1", E2E_EMAILS_DIR: carpeta, VERCEL: "1" })).toBe(
      enviadorLog,
    );
  });
});

describe("firmador falso de descargas", () => {
  it("arma un link al host falso con la ruta y el nombre del archivo", async () => {
    const url = new URL(
      await crearFirmadorFalso().urlDeDescarga("digitales/print/archivo 1.png", 60, "Print.png"),
    );
    expect(url.host).toBe(HOST_ALMACEN_FALSO);
    expect(url.pathname).toBe("/privado/digitales/print/archivo%201.png");
    expect(url.searchParams.get("download")).toBe("Print.png");
    expect(url.searchParams.get("vence")).toBe("60");
  });
});
