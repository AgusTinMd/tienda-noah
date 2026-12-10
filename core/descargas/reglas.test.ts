import { describe, expect, it } from "vitest";
import {
  ARCHIVOS_DIGITALES,
  rutaArchivoDigital,
  tipoArchivoDigital,
  validarArchivoDigital,
} from "./reglas";

describe("validarArchivoDigital", () => {
  const valido = { nombre: "print.png", tipoMime: "image/png", tamanioBytes: 1000 };

  it("acepta PNG, JPG, WebP, PDF y ZIP de hasta 50 MB", () => {
    for (const tipoMime of [
      "image/png",
      "image/jpeg",
      "image/webp",
      "application/pdf",
      "application/zip",
    ]) {
      expect(validarArchivoDigital({ ...valido, tipoMime })).toBeNull();
    }
    expect(
      validarArchivoDigital({ ...valido, tamanioBytes: ARCHIVOS_DIGITALES.tamanioMaximoBytes }),
    ).toBeNull();
  });

  it("rechaza otros tipos, archivos vacíos o demasiado grandes y nombres vacíos", () => {
    expect(validarArchivoDigital({ ...valido, tipoMime: "text/html" })).toBe("tipo_invalido");
    expect(validarArchivoDigital({ ...valido, tamanioBytes: 0 })).toBe("tamanio_invalido");
    expect(
      validarArchivoDigital({ ...valido, tamanioBytes: ARCHIVOS_DIGITALES.tamanioMaximoBytes + 1 }),
    ).toBe("tamanio_invalido");
    expect(validarArchivoDigital({ ...valido, nombre: "  " })).toBe("nombre_invalido");
  });
});

describe("rutaArchivoDigital", () => {
  it("va en digitales/<producto>/ con un prefijo aleatorio y un nombre seguro", () => {
    expect(rutaArchivoDigital("prod1", "x7k", "Print Árbol (final).PNG")).toBe(
      "digitales/prod1/x7k-print-arbol-final.png",
    );
  });

  it("no deja salir de la carpeta ni usar tramos vacíos", () => {
    expect(rutaArchivoDigital("prod1", "x7k", "../../comprobantes/a.png")).toBe(
      "digitales/prod1/x7k-comprobantes-a.png",
    );
    expect(rutaArchivoDigital("prod1", "x7k", "???")).toBe("digitales/prod1/x7k-archivo");
  });
});

describe("tipoArchivoDigital", () => {
  const bytes = (...b: number[]) => new Uint8Array([...b, ...new Array(16).fill(0)]);

  it("reconoce el tipo por el contenido, no por la extensión", () => {
    expect(tipoArchivoDigital(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe(
      "image/png",
    );
    expect(tipoArchivoDigital(bytes(0xff, 0xd8, 0xff))).toBe("image/jpeg");
    expect(tipoArchivoDigital(new TextEncoder().encode("%PDF-1.7 ........"))).toBe(
      "application/pdf",
    );
    expect(tipoArchivoDigital(bytes(0x50, 0x4b, 0x03, 0x04))).toBe("application/zip");
  });

  it("no acepta lo que no es imagen, PDF o ZIP (ni HEIC)", () => {
    expect(tipoArchivoDigital(new TextEncoder().encode("<html>.........."))).toBeNull();
    const heic = new Uint8Array(16);
    heic.set(new TextEncoder().encode("ftypheic"), 4);
    expect(tipoArchivoDigital(heic)).toBeNull();
  });
});
