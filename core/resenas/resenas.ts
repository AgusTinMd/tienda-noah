import type { Formato } from "../catalogo/tipos";
import { estaPago } from "../pedidos/estados";
import type { EstadoPedido } from "../pedidos/tipos";
import type { Reloj } from "../puertos/reloj";

/*
 * Reseñas de compradores, con moderación. Diseño, secciones 7.2 y panel.
 * - Reseña solo quien compró el producto: un pedido entregado (físico) o pago (digital, con la
 *   descarga disponible). Cuentan los pedidos de la cuenta y los de invitado con su email, si
 *   el email está confirmado.
 * - Una por producto y por persona: mandarla de nuevo la reemplaza y vuelve a moderación.
 * - Entran pendientes; Noah las aprueba o las rechaza con motivo, y queda registrado.
 * - En la tienda se ven solo las aprobadas.
 */

export const RESENAS = { textoMaximo: 1000, nombreMaximo: 60, motivoMaximo: 300 } as const;

export type EstadoResena = "pendiente" | "aprobada" | "rechazada";

export interface Resena {
  id: string;
  productoId: string;
  usuarioId: string;
  /** El pedido que la habilitó. */
  pedidoId: string;
  puntaje: number;
  texto: string;
  /** El nombre que se muestra en la tienda. */
  nombre: string;
  estado: EstadoResena;
  creadoEn: Date;
  motivoRechazo: string | null;
  moderadoEn: Date | null;
}

export interface ProductoResenado {
  id: string;
  nombre: string;
  slug: string;
}

export interface AdminResenas {
  usuarioId: string;
  email: string;
}

export interface RepositorioResenas {
  producto(id: string): Promise<ProductoResenado | null>;
  usuario(id: string): Promise<{ id: string; email: string; emailVerificado: boolean } | null>;
  dePersona(usuarioId: string, productoId: string): Promise<Resena | null>;
  porId(id: string): Promise<Resena | null>;
  /** Crea o reemplaza la de esa persona y ese producto (una sola por par). */
  guardar(datos: Omit<Resena, "id" | "estado" | "motivoRechazo" | "moderadoEn">): Promise<Resena>;
  moderar(
    id: string,
    cambios: {
      estado: EstadoResena;
      motivoRechazo: string | null;
      moderadoEn: Date;
      moderador: string;
    },
  ): Promise<Resena>;
  /** Para el panel: con el producto y el email de quien la dejó, las más nuevas primero. */
  listar(filtro: {
    estado?: EstadoResena;
  }): Promise<(Resena & { producto: ProductoResenado; email: string })[]>;
  aprobadas(productoId: string): Promise<Resena[]>;
  registrarCambio(cambio: { detalle: string; admin: AdminResenas; en: Date }): Promise<void>;
}

/** Un pedido de la persona que incluye el producto, con los formatos comprados. */
export interface CompraConProducto {
  pedidoId: string;
  estado: EstadoPedido;
  formatos: Formato[];
}

export interface ComprasParaResenar {
  /**
   * Pedidos de la persona con ese producto: los de la cuenta y, si el email está confirmado,
   * los de invitado con ese email.
   */
  deUsuario(
    usuario: { id: string; email: string; emailVerificado: boolean },
    productoId: string,
  ): Promise<CompraConProducto[]>;
}

export interface DependenciasResenas {
  resenas: RepositorioResenas;
  compras: ComprasParaResenar;
  reloj: Reloj;
}

/** El pedido que habilita a reseñar: entregado (físico) o pago con un digital. */
function pedidoQueHabilita(compras: readonly CompraConProducto[]): string | null {
  const ok = compras.find(
    (c) =>
      (c.formatos.includes("fisico") && c.estado === "entregado") ||
      (c.formatos.includes("digital") && estaPago(c.estado)),
  );
  return ok?.pedidoId ?? null;
}

async function habilitante(deps: DependenciasResenas, usuarioId: string, productoId: string) {
  const usuario = await deps.resenas.usuario(usuarioId);
  if (!usuario) return null;
  return pedidoQueHabilita(await deps.compras.deUsuario(usuario, productoId));
}

/** Lo que ve la persona en la ficha: si puede reseñar y su reseña, si ya dejó una. */
export interface MiResena {
  puedeResenar: boolean;
  /** Por qué no puede (solo si puedeResenar es false). */
  motivo?: "no_existe" | "sin_compra_entregada";
  resena: Pick<Resena, "puntaje" | "texto" | "nombre" | "estado" | "motivoRechazo"> | null;
}

const propia = (r: Resena): NonNullable<MiResena["resena"]> => ({
  puntaje: r.puntaje,
  texto: r.texto,
  nombre: r.nombre,
  estado: r.estado,
  motivoRechazo: r.motivoRechazo,
});

export async function miResena(
  deps: DependenciasResenas,
  usuarioId: string,
  productoId: string,
): Promise<MiResena> {
  if (!(await deps.resenas.producto(productoId))) {
    return { puedeResenar: false, motivo: "no_existe", resena: null };
  }
  const existente = await deps.resenas.dePersona(usuarioId, productoId);
  const resena = existente ? propia(existente) : null;
  return (await habilitante(deps, usuarioId, productoId))
    ? { puedeResenar: true, resena }
    : { puedeResenar: false, motivo: "sin_compra_entregada", resena };
}

export type CampoResena = "puntaje" | "texto" | "nombre";
export type ErrorResena =
  "no_existe" | "sin_compra" | "puntaje_invalido" | "texto_largo" | "nombre_invalido";

export type ResultadoDejarResena =
  | { ok: true; resena: NonNullable<MiResena["resena"]> }
  | { ok: false; error: ErrorResena; campo?: CampoResena };

/** Deja (o reemplaza) la reseña de la persona: entra pendiente de moderación. */
export async function dejarResena(
  deps: DependenciasResenas,
  usuarioId: string,
  datos: { productoId: string; puntaje: number; texto: string; nombre: string },
): Promise<ResultadoDejarResena> {
  const texto = typeof datos.texto === "string" ? datos.texto.trim() : "";
  const nombre = typeof datos.nombre === "string" ? datos.nombre.trim() : "";
  if (!Number.isInteger(datos.puntaje) || datos.puntaje < 1 || datos.puntaje > 5) {
    return { ok: false, error: "puntaje_invalido", campo: "puntaje" };
  }
  if (texto.length > RESENAS.textoMaximo) {
    return { ok: false, error: "texto_largo", campo: "texto" };
  }
  if (!nombre || nombre.length > RESENAS.nombreMaximo) {
    return { ok: false, error: "nombre_invalido", campo: "nombre" };
  }
  if (!(await deps.resenas.producto(datos.productoId))) return { ok: false, error: "no_existe" };
  const pedidoId = await habilitante(deps, usuarioId, datos.productoId);
  if (!pedidoId) return { ok: false, error: "sin_compra" };

  const r = await deps.resenas.guardar({
    productoId: datos.productoId,
    usuarioId,
    pedidoId,
    puntaje: datos.puntaje,
    texto,
    nombre,
    creadoEn: deps.reloj.ahora(),
  });
  return { ok: true, resena: propia(r) };
}

// ───────────────────────────── Panel ─────────────────────────────

export interface ResenaPanel extends Resena {
  producto: ProductoResenado;
  /** Email de quien la dejó (solo para Noah). */
  email: string;
}

export function listarResenasPanel(
  deps: DependenciasResenas,
  filtro: { estado?: EstadoResena } = {},
): Promise<ResenaPanel[]> {
  return deps.resenas.listar(filtro);
}

export type ResultadoModeracion =
  { ok: true; resena: Resena } | { ok: false; error: "no_existe" | "falta_motivo" };

async function moderar(
  deps: DependenciasResenas,
  id: string,
  estado: "aprobada" | "rechazada",
  motivo: string | null,
  admin: AdminResenas,
): Promise<ResultadoModeracion> {
  const antes = await deps.resenas.porId(id);
  const producto = antes ? await deps.resenas.producto(antes.productoId) : null;
  if (!antes) return { ok: false, error: "no_existe" };
  const ahora = deps.reloj.ahora();
  const resena = await deps.resenas.moderar(id, {
    estado,
    motivoRechazo: motivo,
    moderadoEn: ahora,
    moderador: admin.email,
  });
  const sobre = `la reseña de ${antes.nombre} sobre ${producto?.nombre ?? "un producto borrado"}`;
  await deps.resenas.registrarCambio({
    detalle:
      estado === "aprobada" ? `Reseñas: aprobó ${sobre}` : `Reseñas: rechazó ${sobre} (${motivo})`,
    admin,
    en: ahora,
  });
  return { ok: true, resena };
}

export function aprobarResena(deps: DependenciasResenas, id: string, admin: AdminResenas) {
  return moderar(deps, id, "aprobada", null, admin);
}

/** Rechaza con un motivo obligatorio (queda en el panel; no se le manda a nadie). */
export async function rechazarResena(
  deps: DependenciasResenas,
  id: string,
  motivoCrudo: string,
  admin: AdminResenas,
): Promise<ResultadoModeracion> {
  const motivo = typeof motivoCrudo === "string" ? motivoCrudo.trim() : "";
  if (!motivo) return { ok: false, error: "falta_motivo" };
  return moderar(deps, id, "rechazada", motivo.slice(0, RESENAS.motivoMaximo), admin);
}

// ───────────────────────────── Tienda ─────────────────────────────

export interface ResenasDeProducto {
  /** Aprobadas. */
  cantidad: number;
  /** Con un decimal (4.5); null si no hay ninguna. */
  promedio: number | null;
  resenas: { nombre: string; puntaje: number; texto: string; fecha: Date }[];
}

/** Las aprobadas del producto, de la más nueva a la más vieja, con promedio y cantidad. */
export async function resenasPublicas(
  deps: DependenciasResenas,
  productoId: string,
): Promise<ResenasDeProducto> {
  const aprobadas = (await deps.resenas.aprobadas(productoId)).sort(
    (a, b) => b.creadoEn.getTime() - a.creadoEn.getTime(),
  );
  const suma = aprobadas.reduce((s, r) => s + r.puntaje, 0);
  return {
    cantidad: aprobadas.length,
    promedio: aprobadas.length ? Math.round((suma / aprobadas.length) * 10) / 10 : null,
    resenas: aprobadas.map((r) => ({
      nombre: r.nombre,
      puntaje: r.puntaje,
      texto: r.texto,
      fecha: r.creadoEn,
    })),
  };
}
