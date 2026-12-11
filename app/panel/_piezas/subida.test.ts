import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AGOTADO, conTiempo, enviarAStorage } from "./subida";

/** Un XMLHttpRequest de mentira: el test decide cuándo avanza, responde o falla. */
class XhrFalso {
  static ultimo: XhrFalso;
  static fallarAlAbrir = false;
  metodo = "";
  url = "";
  cabeceras: Record<string, string> = {};
  cuerpo: unknown;
  status = 0;
  abortado = false;
  upload: { onprogress?: () => void; onload?: () => void } = {};
  onprogress?: () => void;
  onload?: () => void;
  onerror?: () => void;
  onabort?: () => void;
  ontimeout?: () => void;
  constructor() {
    XhrFalso.ultimo = this;
  }
  open(metodo: string, url: string) {
    if (XhrFalso.fallarAlAbrir) throw new Error("no se pudo abrir");
    this.metodo = metodo;
    this.url = url;
  }
  setRequestHeader(nombre: string, valor: string) {
    this.cabeceras[nombre] = valor;
  }
  send(cuerpo: unknown) {
    this.cuerpo = cuerpo;
  }
  abort() {
    this.abortado = true;
    this.onabort?.();
  }
  responder(status: number) {
    this.status = status;
    this.onload?.();
  }
}

const archivo = new File(["contenido"], "guia.pdf", { type: "application/pdf" });

describe("conTiempo", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("devuelve lo que resuelve la promesa si llega a tiempo", async () => {
    await expect(conTiempo(Promise.resolve(3), 100)).resolves.toBe(3);
  });

  it("devuelve AGOTADO si la promesa no termina a tiempo", async () => {
    const promesa = conTiempo(new Promise(() => {}), 100);
    await vi.advanceTimersByTimeAsync(100);
    await expect(promesa).resolves.toBe(AGOTADO);
  });

  it("deja pasar los rechazos y no deja relojes andando", async () => {
    await expect(conTiempo(Promise.reject(new Error("red")), 100)).rejects.toThrow("red");
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("enviarAStorage", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    XhrFalso.fallarAlAbrir = false;
    vi.stubGlobal("XMLHttpRequest", XhrFalso);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("hace un PUT con el archivo y su tipo, y devuelve true con un 2xx", async () => {
    const promesa = enviarAStorage("https://storage.example/subir", archivo, 1_000);
    const xhr = XhrFalso.ultimo;
    expect(xhr.metodo).toBe("PUT");
    expect(xhr.url).toBe("https://storage.example/subir");
    expect(xhr.cabeceras["content-type"]).toBe("application/pdf");
    expect(xhr.cuerpo).toBe(archivo);
    xhr.responder(200);
    await expect(promesa).resolves.toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("devuelve false si Storage responde con error o se corta la red", async () => {
    const a = enviarAStorage("u", archivo, 1_000);
    XhrFalso.ultimo.responder(403);
    const b = enviarAStorage("u", archivo, 1_000);
    XhrFalso.ultimo.onerror?.();
    await expect(a).resolves.toBe(false);
    await expect(b).resolves.toBe(false);
  });

  it("corta la subida si deja de avanzar, en vez de quedar colgada", async () => {
    const promesa = enviarAStorage("u", archivo, 1_000);
    const xhr = XhrFalso.ultimo;
    await vi.advanceTimersByTimeAsync(999);
    expect(xhr.abortado).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(xhr.abortado).toBe(true);
    await expect(promesa).resolves.toBe(false);
  });

  it("mientras avanza no la corta, aunque tarde más que la espera", async () => {
    const promesa = enviarAStorage("u", archivo, 1_000);
    const xhr = XhrFalso.ultimo;
    for (let i = 0; i < 5; i++) {
      await vi.advanceTimersByTimeAsync(900);
      xhr.upload.onprogress?.();
    }
    expect(xhr.abortado).toBe(false);
    xhr.responder(200);
    await expect(promesa).resolves.toBe(true);
  });

  it("devuelve false si ni siquiera puede abrir la conexión", async () => {
    XhrFalso.fallarAlAbrir = true;
    await expect(enviarAStorage("u", archivo, 1_000)).resolves.toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });
});
