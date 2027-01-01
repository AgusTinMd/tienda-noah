import { estaPago } from "../pedidos/estados";
import type { Pedido } from "../pedidos/tipos";
import type { Reloj } from "../puertos/reloj";
import type { FirmadorDescargas, RepositorioDescargas } from "./puertos";
import { ARCHIVOS_DIGITALES } from "./reglas";
import type { DescargaPanel, DescargasDelPedido, LinkDescarga } from "./tipos";

export interface DependenciasDescargas {
  repositorio: RepositorioDescargas;
  firmador: FirmadorDescargas;
  reloj: Reloj;
  /** Link público de la tienda que registra la descarga (/api/descargas/<id>?t=&v=). */
  linkDescarga(descargaId: string, tokenPedido: string, venceEn: Date): string;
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
 * Links de descarga de un pedido pago, válidos por 24 horas. Pasan por la tienda
 * (`bajarDescarga`) para registrar cada descarga. Si al pagarse no se llegaron a registrar las
 * descargas, las registra ahora.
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

  const nombre = nombreDeProducto(pedido);
  const venceEn = new Date(deps.reloj.ahora().getTime() + ARCHIVOS_DIGITALES.duracionLinkMs);
  const descargas: LinkDescarga[] = ordenar(
    registradas.map((d) => ({
      producto: nombre(d.archivo.productoId),
      archivo: d.archivo.nombre,
      url: deps.linkDescarga(d.id, pedido.tokenSeguimiento, venceEn),
      venceEn,
    })),
  );

  const cubiertos = new Set(registradas.map((d) => d.archivo.productoId));
  return { descargas, descargaPendiente: productos.some((p) => !cubiertos.has(p)) };
}

const comparar = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

function ordenar<T extends { producto: string; archivo: string }>(lista: T[]): T[] {
  return lista.sort((x, y) =>
    x.producto === y.producto ? comparar(x.archivo, y.archivo) : comparar(x.producto, y.producto),
  );
}

function nombreDeProducto(pedido: Pick<Pedido, "items">) {
  const nombres = new Map(pedido.items.map((i) => [i.productoId, i.nombreProducto]));
  return (productoId: string) => nombres.get(productoId) ?? "";
}

/** Compara sin cortar en el primer carácter distinto (el token es la llave del pedido). */
function mismoTexto(a: string, b: string): boolean {
  let distinto = a.length ^ b.length;
  for (let i = 0; i < a.length; i++)
    distinto |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1));
  return distinto === 0;
}

export type ResultadoBajarDescarga =
  | { ok: true; url: string }
  | { ok: false; error: "no_existe" }
  /** El link venció: hay que ir a la página del pedido (con este token) por uno nuevo. */
  | { ok: false; error: "vencido"; token: string };

/**
 * Al hacer clic en un link de descarga: si el token es el del pedido, el pedido está pago y el
 * link no venció, registra la bajada (salvo que sea un prefetch del navegador, `contar: false`)
 * y devuelve un link firmado corto del archivo en Storage.
 */
export async function bajarDescarga(
  deps: DependenciasDescargas,
  link: { descargaId: string; token: string; vence: number },
  { contar = true }: { contar?: boolean } = {},
): Promise<ResultadoBajarDescarga> {
  if (!link.descargaId || !link.token) return { ok: false, error: "no_existe" };
  const d = await deps.repositorio.paraBajar(link.descargaId);
  if (!d || !mismoTexto(d.tokenPedido, link.token) || !estaPago(d.estadoPedido)) {
    return { ok: false, error: "no_existe" };
  }
  const ahora = deps.reloj.ahora();
  if (!(link.vence >= ahora.getTime())) return { ok: false, error: "vencido", token: link.token };

  if (contar) await deps.repositorio.registrarBajada(link.descargaId, ahora);
  const segundos = ARCHIVOS_DIGITALES.duracionFirmaMs / 1000;
  return {
    ok: true,
    url: await deps.firmador.urlDeDescarga(d.archivo.ruta, segundos, d.archivo.nombre),
  };
}

/** Las descargas del pedido para el panel: cuántas veces se bajó cada archivo y desde cuándo. */
export async function descargasDelPanel(
  deps: Pick<DependenciasDescargas, "repositorio">,
  pedido: Pick<Pedido, "id" | "items">,
): Promise<DescargaPanel[]> {
  const nombre = nombreDeProducto(pedido);
  return ordenar(
    (await deps.repositorio.delPedido(pedido.id)).map((d) => ({
      producto: nombre(d.archivo.productoId),
      archivo: d.archivo.nombre,
      cantidad: d.cantidad,
      primeraDescargaEn: d.primeraDescargaEn,
    })),
  );
}
