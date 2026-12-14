import { readFileSync } from "node:fs";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import { beforeEach, describe, expect, it } from "vitest";

/*
 * scripts/backup-drive.gs corre en Google Apps Script. Acá se carga tal cual en un contexto
 * aislado, con dobles de los servicios de Google, para probar la lógica y doPost.
 */

const CODIGO = readFileSync(join(__dirname, "backup-drive.gs"), "utf8");
const TOKEN = "t".repeat(48);

interface Archivo {
  id: string;
  nombre: string;
  bytes: Buffer;
  enPapelera: boolean;
}

function iterador<T>(lista: T[]) {
  let i = 0;
  return { hasNext: () => i < lista.length, next: () => lista[i++] };
}

function crearEntorno() {
  const propiedades = new Map<string, string>([["BACKUP_TOKEN", TOKEN]]);
  const carpetas = new Map<string, { nombre: string; archivos: Archivo[]; enPapelera: boolean }>();
  let ids = 0;
  let idsArchivos = 0;
  const falla = { crearArchivo: false };
  const carpetaFalsa = (id: string) => {
    const c = carpetas.get(id)!;
    const archivoFalso = (a: Archivo) => ({
      getId: () => a.id,
      getName: () => a.nombre,
      setTrashed: (v: boolean) => void (a.enPapelera = v),
    });
    const vivos = () => c.archivos.filter((a) => !a.enPapelera);
    return {
      getId: () => id,
      isTrashed: () => c.enPapelera,
      createFile: (blob: { nombre: string; bytes: Buffer }) => {
        if (falla.crearArchivo) throw new Error("Drive caído");
        const a = {
          id: `f${++idsArchivos}`,
          nombre: blob.nombre,
          bytes: blob.bytes,
          enPapelera: false,
        };
        c.archivos.push(a);
        return archivoFalso(a);
      },
      getFiles: () => iterador(vivos().map(archivoFalso)),
      getFilesByName: (n: string) =>
        iterador(
          vivos()
            .filter((a) => a.nombre === n)
            .map(archivoFalso),
        ),
    };
  };
  const contexto: Record<string, unknown> = {
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k: string) => propiedades.get(k) ?? null,
        setProperty: (k: string, v: string) => void propiedades.set(k, v),
      }),
    },
    DriveApp: {
      createFolder: (nombre: string) => {
        const id = `c${++ids}`;
        carpetas.set(id, { nombre, archivos: [], enPapelera: false });
        return carpetaFalsa(id);
      },
      getFolderById: (id: string) => {
        if (!carpetas.has(id)) throw new Error("No existe");
        return carpetaFalsa(id);
      },
    },
    Utilities: {
      base64Decode: (s: string) => [...Buffer.from(s, "base64")],
      newBlob: (bytes: number[], _tipo: string, nombre: string) => ({
        nombre,
        bytes: Buffer.from(bytes),
      }),
    },
    ContentService: {
      MimeType: { JSON: "json" },
      createTextOutput: (texto: string) => ({
        texto,
        setMimeType() {
          return this;
        },
      }),
    },
  };
  runInNewContext(CODIGO, contexto);
  const f = contexto as Record<string, (...a: never[]) => unknown>;
  const post = (cuerpo: unknown) =>
    JSON.parse(
      (
        f.doPost({
          postData: { contents: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo) },
        } as never) as { texto: string }
      ).texto,
    );
  /** Pone un archivo en la carpeta de backups (creándola), como si estuviera de antes. */
  const sembrar = (nombre: string) => {
    if (!propiedades.get("CARPETA_ID")) {
      (contexto.DriveApp as { createFolder: (n: string) => unknown }).createFolder(
        "tienda-backups",
      );
      propiedades.set("CARPETA_ID", `c${ids}`);
    }
    carpetas.get(propiedades.get("CARPETA_ID")!)!.archivos.push({
      id: `f${++idsArchivos}`,
      nombre,
      bytes: Buffer.from("viejo"),
      enPapelera: false,
    });
  };
  return { f, post, propiedades, carpetas, falla, sembrar };
}

let e: ReturnType<typeof crearEntorno>;
beforeEach(() => {
  e = crearEntorno();
});

const hoy = () => new Date().toISOString().slice(0, 10);
const haceDias = (n: number) =>
  new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
const contenido = Buffer.from("cifrado con gpg").toString("base64");

describe("lógica pura", () => {
  it("nombreValido: solo base-AAAA-MM-DD.dump.gpg", () => {
    const valido = (n: unknown) => e.f.nombreValido(n as never);
    expect(valido("base-2026-12-14.dump.gpg")).toBe(true);
    for (const n of [
      "base-2026-12-14.dump",
      "otra-2026-12-14.dump.gpg",
      "../base-2026-12-14.dump.gpg",
      "base-2026-12-14.dump.gpg.exe",
      "base-26-12-14.dump.gpg",
      "",
      3,
      null,
    ]) {
      expect(valido(n), String(n)).toBe(false);
    }
  });

  it("mismoToken compara sin cortar y rechaza vacíos o distintos", () => {
    const igual = (a: unknown, b: unknown) => e.f.mismoToken(a as never, b as never);
    expect(igual(TOKEN, TOKEN)).toBe(true);
    expect(igual(TOKEN, `${TOKEN}x`)).toBe(false);
    expect(igual(TOKEN, "x".repeat(48))).toBe(false);
    expect(igual("", "")).toBe(false);
    expect(igual(TOKEN, undefined)).toBe(false);
  });

  it("base64Valido: solo base64 y hasta el tamaño máximo", () => {
    const ok = (s: unknown) => e.f.base64Valido(s as never);
    expect(ok(contenido)).toBe(true);
    for (const s of ["", "no es base64!", "abc", 5]) expect(ok(s), String(s)).toBe(false);
    const maximo = (e.f.MAXIMO_BYTES as unknown as number) ?? 0;
    expect(maximo).toBeGreaterThan(0);
    expect(ok("A".repeat(Math.ceil(maximo / 3) * 4 + 4))).toBe(false);
  });

  it("fechaAceptable: solo la fecha de hoy, ayer o mañana (UTC)", () => {
    const hoyFijo = new Date("2026-12-14T12:00:00Z");
    const ok = (n: string) => e.f.fechaAceptable(n as never, hoyFijo as never);
    expect(ok("base-2026-12-13.dump.gpg")).toBe(true);
    expect(ok("base-2026-12-14.dump.gpg")).toBe(true);
    expect(ok("base-2026-12-15.dump.gpg")).toBe(true);
    for (const n of [
      "base-2026-12-12.dump.gpg",
      "base-2026-12-16.dump.gpg",
      "base-2099-01-01.dump.gpg",
      "base-2026-02-30.dump.gpg",
      "otra.gpg",
    ]) {
      expect(ok(n), n).toBe(false);
    }
  });

  it("vencidos: las copias con fecha de hace más de 90 días, nada más", () => {
    const hoyFijo = new Date("2026-12-14T12:00:00Z");
    expect(
      e.f.vencidos(
        [
          "base-2026-12-14.dump.gpg",
          "base-2026-09-15.dump.gpg",
          "base-2026-09-14.dump.gpg",
          "base-2026-01-01.dump.gpg",
          "otra-cosa-2020-01-01.pdf",
          "base-2020-13-45.dump.gpg",
        ] as never,
        hoyFijo as never,
      ),
    ).toEqual(["base-2026-09-14.dump.gpg", "base-2026-01-01.dump.gpg"]);
  });
});

describe("doPost", () => {
  it("guarda el archivo en tienda-backups (la crea y recuerda su id) y responde ok", () => {
    const nombre = `base-${hoy()}.dump.gpg`;
    expect(e.post({ token: TOKEN, nombre, contenidoBase64: contenido })).toEqual({ ok: true });
    const id = e.propiedades.get("CARPETA_ID")!;
    const carpeta = e.carpetas.get(id)!;
    expect(carpeta.nombre).toBe("tienda-backups");
    expect(carpeta.archivos).toEqual([
      { id: "f1", nombre, bytes: Buffer.from("cifrado con gpg"), enPapelera: false },
    ]);
    // La segunda vez usa la misma carpeta y reemplaza la copia del mismo día.
    expect(e.post({ token: TOKEN, nombre, contenidoBase64: contenido })).toEqual({ ok: true });
    expect(e.carpetas.size).toBe(1);
    expect(carpeta.archivos.filter((a) => !a.enPapelera)).toHaveLength(1);
  });

  it("borra (a la papelera) solo las copias de más de 90 días de esa carpeta", () => {
    const vieja = `base-${haceDias(120)}.dump.gpg`;
    const reciente = `base-${haceDias(30)}.dump.gpg`;
    e.sembrar(vieja);
    e.sembrar(reciente);
    e.sembrar("notas.txt");
    const carpeta = e.carpetas.get(e.propiedades.get("CARPETA_ID")!)!;
    e.post({ token: TOKEN, nombre: `base-${hoy()}.dump.gpg`, contenidoBase64: contenido });
    expect(carpeta.archivos.filter((a) => !a.enPapelera).map((a) => a.nombre)).toEqual([
      reciente,
      "notas.txt",
      `base-${hoy()}.dump.gpg`,
    ]);
  });

  it("rechaza fechas lejos de hoy: con el token filtrado no se suben copias que nunca vencen", () => {
    for (const nombre of [`base-${haceDias(3)}.dump.gpg`, "base-2099-01-01.dump.gpg"]) {
      expect(e.post({ token: TOKEN, nombre, contenidoBase64: contenido })).toEqual({
        error: "datos_invalidos",
      });
    }
    expect(e.carpetas.size).toBe(0);
  });

  it("al reemplazar la copia del día, si crear la nueva falla, la anterior queda", () => {
    const nombre = `base-${hoy()}.dump.gpg`;
    e.post({ token: TOKEN, nombre, contenidoBase64: contenido });
    const carpeta = e.carpetas.get(e.propiedades.get("CARPETA_ID")!)!;
    e.falla.crearArchivo = true;
    expect(e.post({ token: TOKEN, nombre, contenidoBase64: contenido })).toEqual({
      error: "error_interno",
    });
    expect(carpeta.archivos.filter((a) => !a.enPapelera).map((a) => a.id)).toEqual(["f1"]);
    // Cuando sale bien, queda solo la nueva.
    e.falla.crearArchivo = false;
    e.post({ token: TOKEN, nombre, contenidoBase64: contenido });
    expect(carpeta.archivos.filter((a) => !a.enPapelera).map((a) => a.id)).toEqual(["f2"]);
  });

  it("si la carpeta guardada ya no existe o está en la papelera, crea otra", () => {
    e.propiedades.set("CARPETA_ID", "borrada");
    expect(
      e.post({ token: TOKEN, nombre: `base-${hoy()}.dump.gpg`, contenidoBase64: contenido }),
    ).toEqual({ ok: true });
    expect(e.propiedades.get("CARPETA_ID")).not.toBe("borrada");
  });

  it("sin el token correcto no guarda nada", () => {
    const nombre = `base-${hoy()}.dump.gpg`;
    for (const token of ["otro", "", undefined]) {
      expect(e.post({ token, nombre, contenidoBase64: contenido })).toEqual({
        error: "no_autorizado",
      });
    }
    // Sin BACKUP_TOKEN cargado (o uno corto), nadie está autorizado.
    e.propiedades.set("BACKUP_TOKEN", "corto");
    expect(e.post({ token: "corto", nombre, contenidoBase64: contenido })).toEqual({
      error: "no_autorizado",
    });
    expect(e.carpetas.size).toBe(0);
  });

  it("datos inválidos o demasiado grandes, sin detalles internos", () => {
    expect(e.post("no es json")).toEqual({ error: "datos_invalidos" });
    expect(e.post({ token: TOKEN, nombre: "x.gpg", contenidoBase64: contenido })).toEqual({
      error: "datos_invalidos",
    });
    expect(
      e.post({ token: TOKEN, nombre: `base-${hoy()}.dump.gpg`, contenidoBase64: "%%%" }),
    ).toEqual({ error: "datos_invalidos" });
    expect(e.carpetas.size).toBe(0);
  });

  it("si Drive falla responde error_interno, sin el mensaje", () => {
    (e.f as unknown as { DriveApp: { createFolder: () => never } }).DriveApp.createFolder = () => {
      throw new Error("detalle interno de Google");
    };
    expect(
      e.post({ token: TOKEN, nombre: `base-${hoy()}.dump.gpg`, contenidoBase64: contenido }),
    ).toEqual({ error: "error_interno" });
  });
});
