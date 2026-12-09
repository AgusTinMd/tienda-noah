import { estaPago } from "../pedidos/estados";
import type { Pedido } from "../pedidos/tipos";
import type { Reloj } from "../puertos/reloj";
import type { FirmadorDescargas, RepositorioDescargas } from "./puertos";
import { ARCHIVOS_DIGITALES } from "./reglas";
import type { ArchivoDigital, DescargasDelPedido, LinkDescarga } from "./tipos";

export interface DependenciasDescargas {
  repositorio: RepositorioDescargas;
  firmador: FirmadorDescargas;
  reloj: Reloj;
}

const NINGUNA: DescargasDelPedido = { descargas: [], descargaPendiente: false };

/** Productos comprados en formato digital. */
function productosDigitales(pedido: Pick<Pedido, "items">): string[] {
  return [...new Set(pedido.items.filter((i) => i.formato === "digital").map((i) => i.productoId))];
}

async function archivosComprados(deps: Pick<DependenciasDescargas, "repositorio">, pedido: Pedido) {
  const productos = productosDigitales(pedido);
  return productos.length ? deps.repositorio.archivosDeProductos(productos) : [];
}

/**
 * Al pagarse un pedido: le da acceso a todos los archivos de los productos que compró en
 * digital. No hace nada si el pedido no está pago. Se puede llamar más de una vez.
 */
export async function registrarDescargas(
  deps: Pick<DependenciasDescargas, "repositorio">,
  pedido: Pedido,
): Promise<void> {
  if (!estaPago(pedido.estado)) return;
  const archivos = await archivosComprados(deps, pedido);
  if (archivos.length)
    await deps.repositorio.registrar(
      pedido.id,
      archivos.map((a) => a.id),
    );
}

/**
 * Links de descarga de un pedido pago, firmados en el momento y válidos por 24 horas. Si al
 * pagarse no se llegaron a registrar las descargas, las registra ahora.
 */
export async function descargasDelPedido(
  deps: DependenciasDescargas,
  pedido: Pedido,
): Promise<DescargasDelPedido> {
  if (!estaPago(pedido.estado)) return NINGUNA;
  const productos = productosDigitales(pedido);
  if (!productos.length) return NINGUNA;

  let registradas = await deps.repositorio.delPedido(pedido.id);
  const conArchivo = new Set(registradas.map((d) => d.archivo.productoId));
  if (productos.some((p) => !conArchivo.has(p))) {
    await registrarDescargas(deps, pedido);
    registradas = await deps.repositorio.delPedido(pedido.id);
  }

  const nombreProducto = new Map(pedido.items.map((i) => [i.productoId, i.nombreProducto]));
  const venceEn = new Date(deps.reloj.ahora().getTime() + ARCHIVOS_DIGITALES.duracionLinkMs);
  const segundos = ARCHIVOS_DIGITALES.duracionLinkMs / 1000;
  const archivos: ArchivoDigital[] = registradas.map((d) => d.archivo);
  const descargas: LinkDescarga[] = await Promise.all(
    archivos.map(async (a) => ({
      producto: nombreProducto.get(a.productoId) ?? "",
      archivo: a.nombre,
      url: await deps.firmador.urlDeDescarga(a.ruta, segundos, a.nombre),
      venceEn,
    })),
  );
  descargas.sort((x, y) =>
    x.producto === y.producto ? comparar(x.archivo, y.archivo) : comparar(x.producto, y.producto),
  );

  const cubiertos = new Set(archivos.map((a) => a.productoId));
  return { descargas, descargaPendiente: productos.some((p) => !cubiertos.has(p)) };
}

const comparar = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
