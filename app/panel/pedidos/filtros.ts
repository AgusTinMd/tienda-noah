import type { FiltroPedidosPanel } from "@/app/acciones/tipos";
import type { TonoInsignia } from "@/componentes/Insignia";
import type { EstadoPedido } from "@/core/pedidos/tipos";
import { secciones } from "../navegacion";

/** Los filtros de la lista de pedidos, con el nombre que ve Noah y la clave que va en la URL. */
export const FILTROS = [
  { clave: "todos", texto: "Todos", filtro: {} },
  { clave: "por-revisar", texto: "Por revisar", filtro: { estado: "en_revision" } },
  { clave: "mercado-pago", texto: "Mercado Pago para revisar", filtro: { soloRevision: true } },
  { clave: "esperando-pago", texto: "Esperando pago", filtro: { estado: "pendiente_pago" } },
  { clave: "para-despachar", texto: "Para despachar", filtro: { estado: "pagado" } },
  { clave: "en-camino", texto: "En camino", filtro: { estado: "despachado" } },
  { clave: "entregados", texto: "Entregados", filtro: { estado: "entregado" } },
  { clave: "cancelados", texto: "Cancelados", filtro: { estado: "cancelado" } },
] as const satisfies ReadonlyArray<{ clave: string; texto: string; filtro: FiltroPedidosPanel }>;

export type ClaveFiltro = (typeof FILTROS)[number]["clave"];

export interface VistaLista {
  ver: ClaveFiltro;
  busqueda: string;
  pagina: number;
}

const primero = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Lee ?ver=, ?q= y ?pagina= de la URL. Lo que no se entiende vuelve al valor por defecto. */
export function leerVista(params: Record<string, string | string[] | undefined>): VistaLista {
  const ver = FILTROS.find((f) => f.clave === primero(params.ver))?.clave ?? "todos";
  const busqueda = (primero(params.q) ?? "").trim().slice(0, 200);
  const pagina = Number(primero(params.pagina));
  return { ver, busqueda, pagina: Number.isInteger(pagina) && pagina > 1 ? pagina : 1 };
}

/** Link a la lista con ese filtro, búsqueda y página. Omite lo que está por defecto. */
export function hrefPedidos(vista: Partial<VistaLista> = {}): string {
  const p = new URLSearchParams();
  if (vista.ver && vista.ver !== "todos") p.set("ver", vista.ver);
  if (vista.busqueda) p.set("q", vista.busqueda);
  if (vista.pagina && vista.pagina > 1) p.set("pagina", String(vista.pagina));
  const q = p.toString();
  return q ? `${secciones.pedidos.href}?${q}` : secciones.pedidos.href;
}

/** El filtro que se le pasa a listarPedidos. */
export function filtroDe(vista: VistaLista): FiltroPedidosPanel {
  const base = FILTROS.find((f) => f.clave === vista.ver)?.filtro ?? {};
  return { ...base, busqueda: vista.busqueda || undefined, pagina: vista.pagina };
}

export const hrefPedido = (id: string) => `${secciones.pedidos.href}/${encodeURIComponent(id)}`;

/** Color de la etiqueta de estado, el mismo de las maquetas. */
export const TONO_ESTADO: Record<EstadoPedido, TonoInsignia> = {
  en_revision: "acento",
  pagado: "exito",
  pendiente_pago: "neutro",
  despachado: "banda",
  entregado: "agotado",
  cancelado: "apagado",
};
