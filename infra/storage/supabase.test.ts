import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { almacenComprobantes, crearClienteStorage, firmadorDescargas } from "./supabase";

let llamadas: { url: string; metodo: string; headers: Headers; cuerpo: unknown }[];
let respuesta: (url: string, metodo: string) => Response;

beforeEach(() => {
  llamadas = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    const cuerpo =
      typeof init.body === "string" && headers.get("content-type") === "application/json"
        ? JSON.parse(init.body)
        : (init.body ?? null);
    llamadas.push({ url, metodo: init.method ?? "GET", headers, cuerpo });
    return respuesta(url, init.method ?? "GET");
  });
});

afterEach(() => vi.unstubAllGlobals());

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const cliente = () =>
  crearClienteStorage({ url: "https://abc.supabase.co/", claveServicio: "clave-servicio" });

describe("cliente de Storage", () => {
  it("con una clave secreta nueva (sb_secret_...) la manda solo en el encabezado apikey", async () => {
    respuesta = () => json({ Key: "imagenes/a.png" });
    const nueva = crearClienteStorage({
      url: "https://abc.supabase.co",
      claveServicio: "sb_secret_abc123",
    });
    await nueva.subir("imagenes", "productos/a.png", new Uint8Array([1, 2]), "image/png");

    const [llamada] = llamadas;
    expect(llamada.headers.get("apikey")).toBe("sb_secret_abc123");
    expect(llamada.headers.get("authorization")).toBeNull();
  });

  it("con una clave legacy (JWT de service_role) la manda también como Bearer", async () => {
    respuesta = () => json({ Key: "imagenes/a.png" });
    await cliente().subir("imagenes", "productos/a.png", new Uint8Array([1, 2]), "image/png");

    const [llamada] = llamadas;
    expect(llamada.headers.get("authorization")).toBe("Bearer clave-servicio");
    expect(llamada.headers.get("apikey")).toBe("clave-servicio");
  });

  it("sube un archivo sin pisar uno existente", async () => {
    respuesta = () => json({ Key: "imagenes/productos/a b.png" });
    const contenido = new Uint8Array([1, 2, 3]);

    await cliente().subir("imagenes", "productos/a b.png", contenido, "image/png");

    expect(llamadas[0]).toMatchObject({
      url: "https://abc.supabase.co/storage/v1/object/imagenes/productos/a%20b.png",
      metodo: "POST",
      cuerpo: contenido,
    });
    expect(llamadas[0].headers.get("content-type")).toBe("image/png");
    expect(llamadas[0].headers.get("x-upsert")).toBe("false");
  });

  it("si Storage responde con error, lo informa sin mostrar la clave", async () => {
    respuesta = () => json({ statusCode: "403", error: "Unauthorized", message: "invalid" }, 403);
    const error = await cliente()
      .subir("imagenes", "a.png", new Uint8Array([1]), "image/png")
      .catch((e: Error) => e);
    expect(error).toBeInstanceOf(Error);
    expect(String(error)).toContain("403");
    expect(String(error)).not.toContain("clave-servicio");
  });

  it("rechaza rutas con '..' o vacías", async () => {
    respuesta = () => json({});
    await expect(cliente().borrar("privado", "comprobantes/../digitales/x")).rejects.toThrow();
    await expect(cliente().borrar("privado", "")).rejects.toThrow();
    expect(llamadas).toEqual([]);
  });
});

describe("almacén de comprobantes (bucket privado)", () => {
  const almacen = () => almacenComprobantes(cliente());

  it("pide una URL firmada de subida y la devuelve completa", async () => {
    respuesta = () =>
      json({ url: "/object/upload/sign/privado/comprobantes/p1/1-a?token=firmado" });

    const url = await almacen().urlDeSubida("comprobantes/p1/1-a");

    expect(llamadas[0]).toMatchObject({
      url: "https://abc.supabase.co/storage/v1/object/upload/sign/privado/comprobantes/p1/1-a",
      metodo: "POST",
    });
    expect(llamadas[0].headers.get("x-upsert")).toBe("false");
    expect(url).toBe(
      "https://abc.supabase.co/storage/v1/object/upload/sign/privado/comprobantes/p1/1-a?token=firmado",
    );
  });

  it("lee solo el principio del archivo y su tamaño total", async () => {
    respuesta = () =>
      new Response(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]), {
        status: 206,
        headers: { "content-range": "bytes 0-4/1234567" },
      });

    const r = await almacen().leerInicio("comprobantes/p1/1-a", 16);

    expect(llamadas[0]).toMatchObject({
      url: "https://abc.supabase.co/storage/v1/object/authenticated/privado/comprobantes/p1/1-a",
      metodo: "GET",
    });
    expect(llamadas[0].headers.get("range")).toBe("bytes=0-15");
    expect(r).toEqual({
      tamanioBytes: 1234567,
      inicio: new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]),
    });
  });

  it("si Storage ignora el rango, usa el largo y corta en los primeros bytes", async () => {
    respuesta = () =>
      new Response(new Uint8Array(40).fill(7), {
        status: 200,
        headers: { "content-length": "40" },
      });

    const r = await almacen().leerInicio("comprobantes/p1/1-a", 16);

    expect(r).toEqual({ tamanioBytes: 40, inicio: new Uint8Array(16).fill(7) });
  });

  it("un archivo que no existe da null", async () => {
    respuesta = () =>
      json({ statusCode: "404", error: "not_found", message: "Object not found" }, 400);
    expect(await almacen().leerInicio("comprobantes/p1/1-a", 16)).toBeNull();
    respuesta = () => json({ error: "not_found" }, 404);
    expect(await almacen().leerInicio("comprobantes/p1/1-a", 16)).toBeNull();
  });

  it("borra el archivo", async () => {
    respuesta = () => json([{ name: "comprobantes/p1/1-a" }]);

    await almacen().borrar("comprobantes/p1/1-a");

    expect(llamadas[0]).toMatchObject({
      url: "https://abc.supabase.co/storage/v1/object/privado",
      metodo: "DELETE",
      cuerpo: { prefixes: ["comprobantes/p1/1-a"] },
    });
  });

  it("da un link firmado de lectura con vencimiento", async () => {
    respuesta = () => json({ signedURL: "/object/sign/privado/comprobantes/p1/1-a?token=corto" });

    const url = await almacen().urlDeLectura("comprobantes/p1/1-a", 300);

    expect(llamadas[0]).toMatchObject({
      url: "https://abc.supabase.co/storage/v1/object/sign/privado/comprobantes/p1/1-a",
      metodo: "POST",
      cuerpo: { expiresIn: 300 },
    });
    expect(url).toBe(
      "https://abc.supabase.co/storage/v1/object/sign/privado/comprobantes/p1/1-a?token=corto",
    );
  });
});

describe("firmador de descargas (bucket privado)", () => {
  it("firma la lectura y agrega el nombre con el que se baja el archivo", async () => {
    respuesta = () => json({ signedURL: "/object/sign/privado/digitales/p1/x-print.png?token=t" });

    const url = await firmadorDescargas(cliente()).urlDeDescarga(
      "digitales/p1/x-print.png",
      86400,
      "Print Árbol.png",
    );

    expect(llamadas[0]).toMatchObject({
      url: "https://abc.supabase.co/storage/v1/object/sign/privado/digitales/p1/x-print.png",
      cuerpo: { expiresIn: 86400 },
    });
    const firmada = new URL(url);
    expect(firmada.searchParams.get("token")).toBe("t");
    expect(firmada.searchParams.get("download")).toBe("Print Árbol.png");
  });
});
