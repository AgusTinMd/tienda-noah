import type { Page } from "@playwright/test";
import { HOST_ALMACEN_FALSO } from "@/infra/e2e/almacen-falso";
import { consultarBase } from "./base-e2e";

/*
 * Archivos digitales en las pruebas. El seed no trae archivos (no hay Storage): la prueba carga
 * la fila en la base y, al descargar, intercepta el link "firmado" del almacén falso
 * (infra/e2e/almacen-falso.ts) y responde con un PNG de mentira.
 */

/** Carga un archivo para el formato digital de un producto del seed. */
export async function cargarArchivoDigital(
  slug: string,
  archivo: { id: string; nombre: string },
): Promise<void> {
  const filas = await consultarBase(
    `INSERT INTO archivos_digitales (id, "formatoDigitalId", nombre, ruta, "tamanioBytes")
       SELECT $1, fd.id, $2, 'digitales/' || p.slug || '/' || $1 || '.png', 8
         FROM formatos_digitales fd JOIN productos p ON p.id = fd."productoId"
        WHERE p.slug = $3
     RETURNING id`,
    [archivo.id, archivo.nombre, slug],
  );
  if (filas.length !== 1) throw new Error(`No hay formato digital para ${slug}`);
}

/**
 * Deja pasar el link de descarga de la tienda (/api/descargas/...), que registra la bajada y
 * redirige al link firmado, y responde ese link del almacén falso con un archivo adjunto.
 * Playwright no intercepta el destino de un redirect, así que el redirect se resuelve acá.
 * Devuelve los links firmados a los que redirigió la tienda.
 */
export async function servirDescargas(page: Page): Promise<string[]> {
  const firmados: string[] = [];
  await page.route("**/api/descargas/**", async (ruta) => {
    const respuesta = await ruta.fetch({ maxRedirects: 0 });
    const destino = respuesta.headers()["location"] ?? "";
    if (respuesta.status() !== 302 || !destino.startsWith(`https://${HOST_ALMACEN_FALSO}/`)) {
      return ruta.fulfill({ response: respuesta });
    }
    firmados.push(destino);
    const nombre = new URL(destino).searchParams.get("download") ?? "archivo.png";
    await ruta.fulfill({
      status: 200,
      contentType: "image/png",
      headers: { "content-disposition": `attachment; filename="${nombre}"` },
      body: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    });
  });
  return firmados;
}
