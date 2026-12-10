import { describe, expect, it } from "vitest";
import { BYTES_PARA_DETECTAR, tipoPorContenido } from "./tipo-archivo";

const bytes = (...partes: (number[] | string)[]) =>
  new Uint8Array(
    partes.flatMap((p) => (typeof p === "string" ? [...p].map((c) => c.charCodeAt(0)) : p)),
  );

describe("tipoPorContenido", () => {
  it("reconoce JPEG, PNG, WebP, HEIC y PDF por sus primeros bytes", () => {
    expect(tipoPorContenido(bytes([0xff, 0xd8, 0xff, 0xe0], "resto"))).toBe("image/jpeg");
    expect(tipoPorContenido(bytes([0x89], "PNG", [0x0d, 0x0a, 0x1a, 0x0a], "IHDR"))).toBe(
      "image/png",
    );
    expect(tipoPorContenido(bytes("RIFF", [1, 2, 3, 4], "WEBPVP8 "))).toBe("image/webp");
    expect(tipoPorContenido(bytes([0, 0, 0, 0x18], "ftypheic", [0, 0, 0, 0]))).toBe("image/heic");
    expect(tipoPorContenido(bytes([0, 0, 0, 0x18], "ftypmif1", [0, 0, 0, 0]))).toBe("image/heic");
    expect(tipoPorContenido(bytes("%PDF-1.7\n"))).toBe("application/pdf");
  });

  it("no acepta otros archivos aunque se llamen .jpg o .pdf", () => {
    expect(tipoPorContenido(bytes("PK", [3, 4], "zip"))).toBeNull();
    expect(tipoPorContenido(bytes("<html><script>"))).toBeNull();
    expect(tipoPorContenido(bytes("GIF89a"))).toBeNull();
    expect(tipoPorContenido(bytes("RIFF", [1, 2, 3, 4], "WAVEfmt "))).toBeNull();
    expect(tipoPorContenido(bytes([0, 0, 0, 0x18], "ftypisom"))).toBeNull(); // un MP4
    expect(tipoPorContenido(new Uint8Array())).toBeNull();
  });

  it("alcanza con los primeros bytes del archivo", () => {
    expect(BYTES_PARA_DETECTAR).toBeGreaterThanOrEqual(12);
  });
});
