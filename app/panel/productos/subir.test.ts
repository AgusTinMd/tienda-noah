import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ResultadoProductoPanel, ResultadoSubidaPanel } from "@/app/acciones/tipos";
import { productoDePrueba } from "@/app/dev/panel/productos";
import { subirDirecto } from "./subir";

const ESPERAS = { preparar: 1_000, confirmar: 2_000 };
const archivo = new File(["contenido"], "guia.pdf", { type: "application/pdf" });
const subida: ResultadoSubidaPanel = {
  ok: true,
  ruta: "productos/p1/archivos/abc.pdf",
  urlSubida: "https://storage.example/subir",
  limites: { tiposPermitidos: ["application/pdf"], tamanioMaximoBytes: 1024 * 1024 },
};
const guardado: ResultadoProductoPanel = { ok: true, producto: productoDePrueba };
const nunca = <T>() => new Promise<T>(() => {});

describe("subirDirecto", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("prepara, envía y confirma, en ese orden", async () => {
    const pasos: string[] = [];
    const r = await subirDirecto(
      archivo,
      async () => (pasos.push("preparar"), subida),
      async (ruta) => (pasos.push(`confirmar ${ruta}`), guardado),
      async (url) => (pasos.push(`enviar ${url}`), true),
      ESPERAS,
    );
    expect(r).toBe(guardado);
    expect(pasos).toEqual([
      "preparar",
      "enviar https://storage.example/subir",
      "confirmar productos/p1/archivos/abc.pdf",
    ]);
  });

  it("si preparar no responde, termina con un mensaje en vez de quedar colgada", async () => {
    const enviar = vi.fn();
    const promesa = subirDirecto(archivo, nunca, nunca, enviar, ESPERAS);
    await vi.advanceTimersByTimeAsync(ESPERAS.preparar);
    expect(await promesa).toEqual({
      ok: false,
      mensaje: "No pudimos preparar la subida de guia.pdf. Probá de nuevo.",
    });
    expect(enviar).not.toHaveBeenCalled();
  });

  it("si preparar falla de golpe, también termina con un mensaje", async () => {
    const r = await subirDirecto(
      archivo,
      () => Promise.reject(new Error("red")),
      nunca,
      vi.fn(),
      ESPERAS,
    );
    expect(r.ok).toBe(false);
  });

  it("devuelve tal cual el error del servidor al preparar", async () => {
    const fallo = {
      ok: false as const,
      error: "no_autorizado" as const,
      mensaje: "Entrá de nuevo.",
    };
    const r = await subirDirecto(archivo, async () => fallo, nunca, vi.fn(), ESPERAS);
    expect(r).toBe(fallo);
  });

  it("no envía archivos más pesados o de otro tipo que los permitidos", async () => {
    const enviar = vi.fn();
    const grande = new File([new Uint8Array(2 * 1024 * 1024)], "grande.pdf", {
      type: "application/pdf",
    });
    const zip = new File(["x"], "cosas.zip", { type: "application/zip" });
    const a = await subirDirecto(grande, async () => subida, nunca, enviar, ESPERAS);
    const b = await subirDirecto(zip, async () => subida, nunca, enviar, ESPERAS);
    expect(a).toEqual({ ok: false, mensaje: "grande.pdf pesa más de 1 MB." });
    expect(b).toEqual({ ok: false, mensaje: "cosas.zip no es de un tipo que se pueda subir acá." });
    expect(enviar).not.toHaveBeenCalled();
  });

  it("si el PUT falla o se corta, no confirma", async () => {
    const confirmar = vi.fn();
    for (const enviar of [async () => false, () => Promise.reject(new Error("red"))]) {
      const r = await subirDirecto(archivo, async () => subida, confirmar, enviar, ESPERAS);
      expect(r).toEqual({
        ok: false,
        mensaje: "No pudimos subir guia.pdf. Revisá la conexión y probá de nuevo.",
      });
    }
    expect(confirmar).not.toHaveBeenCalled();
  });

  it("si confirmar no responde, reintenta una vez (es idempotente) y se queda con esa respuesta", async () => {
    const confirmar = vi
      .fn<(ruta: string) => Promise<ResultadoProductoPanel>>()
      .mockImplementationOnce(nunca)
      .mockResolvedValueOnce(guardado);
    const promesa = subirDirecto(
      archivo,
      async () => subida,
      confirmar,
      async () => true,
      ESPERAS,
    );
    await vi.advanceTimersByTimeAsync(ESPERAS.confirmar);
    expect(await promesa).toBe(guardado);
    expect(confirmar).toHaveBeenCalledTimes(2);
    expect(confirmar).toHaveBeenLastCalledWith(subida.ok && subida.ruta);
  });

  it("si confirmar no responde dos veces, termina avisando que quedó en duda", async () => {
    const confirmar = vi.fn(nunca<ResultadoProductoPanel>);
    const promesa = subirDirecto(
      archivo,
      async () => subida,
      confirmar,
      async () => true,
      ESPERAS,
    );
    await vi.advanceTimersByTimeAsync(ESPERAS.confirmar * 2);
    expect(await promesa).toEqual({
      ok: false,
      sinConfirmar: true,
      mensaje:
        "guia.pdf se subió, pero no pudimos confirmar que quedó guardado. Si no aparece en la lista, probá de nuevo.",
    });
    expect(confirmar).toHaveBeenCalledTimes(2);
  });

  it("si confirmar falla de golpe, también reintenta", async () => {
    const confirmar = vi
      .fn<(ruta: string) => Promise<ResultadoProductoPanel>>()
      .mockRejectedValueOnce(new Error("red"))
      .mockResolvedValueOnce(guardado);
    const r = await subirDirecto(
      archivo,
      async () => subida,
      confirmar,
      async () => true,
      ESPERAS,
    );
    expect(r).toBe(guardado);
  });

  it("un error del servidor al confirmar se muestra sin reintentar", async () => {
    const fallo = {
      ok: false as const,
      error: "tipo_invalido" as const,
      mensaje: "Ese archivo no es un PDF.",
    };
    const confirmar = vi.fn(async () => fallo);
    const r = await subirDirecto(
      archivo,
      async () => subida,
      confirmar,
      async () => true,
      ESPERAS,
    );
    expect(r).toBe(fallo);
    expect(confirmar).toHaveBeenCalledTimes(1);
  });
});
