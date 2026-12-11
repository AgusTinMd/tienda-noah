import type { Formato } from "../catalogo/tipos";
import { estaPago } from "../pedidos/estados";
import { numeroLegible } from "../pedidos/numero";
import type { EstadoPedido } from "../pedidos/tipos";
import type { Reloj } from "../puertos/reloj";

/*
 * Reseñas de compradores, con moderación.
 * - Se reseña desde un pedido propio (de la cuenta, o de invitado con el email confirmado) que
 *   habilita: entregado, o pago si el producto se compró en digital (la descarga ya está).
 * - Una por producto y por persona; la segunda es ya_resenado.
 * - En la tienda se muestra solo el primer nombre de la cuenta.
 * - Entran pendientes; Noah las aprueba o las rechaza con motivo, y queda registrado. Al rechazar
 *   no se manda email: quien la dejó ve "No se publicó" en Mi cuenta.
 * - En la tienda se ven solo las aprobadas.
 */

export const RESENAS = { textoMinimo: 10, textoMaximo: 1000, motivoMaximo: 300 } as const;

export type EstadoResena = "pendiente" | "aprobada" | "rechazada";

export interface Resena {
  id: string;
  productoId: string;
  usuarioId: string;
  /** El pedido desde el que se dejó. */
  pedidoId: string;
  puntaje: number;
  texto: string;
  /** Primer nombre de la cuenta, congelado al dejarla. */
  autor: string;
  estado: EstadoResena;
  creadaEn: Date;
  motivoRechazo: string | null;
  moderadoEn: Date | null;
  /** Email del admin que la moderó. */
  moderador: string | null;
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

export interface UsuarioQueResena {
  id: string;
  email: string;
  nombre: string;
  emailVerificado: boolean;
}

/** Un pedido con lo necesario para saber si habilita a reseñar y qué productos trae. */
export interface PedidoParaResenar {
  id: string;
  numero: number;
  token: string;
  usuarioId: string | null;
  emailComprador: string;
  estado: EstadoPedido;
  items: { productoId: string; nombre: string; formato: Formato }[];
}

export interface FilaResenaPanel extends Resena {
  producto: { nombre: string; slug: string };
  email: string;
  pedidoNumero: number;
}

export interface RepositorioResenas {
  producto(id: string): Promise<ProductoResenado | null>;
  usuario(id: string): Promise<UsuarioQueResena | null>;
  pedidoPorToken(token: string): Promise<PedidoParaResenar | null>;
  dePersona(usuarioId: string, productoId: string): Promise<Resena | null>;
  delUsuario(usuarioId: string): Promise<Resena[]>;
  porId(id: string): Promise<Resena | null>;
  /** null si esa persona ya tiene una de ese producto (dos envíos a la vez). */
  crear(
    datos: Omit<Resena, "id" | "estado" | "motivoRechazo" | "moderadoEn" | "moderador">,
  ): Promise<Resena | null>;
  moderar(
    id: string,
    cambios: Pick<Resena, "estado" | "motivoRechazo" | "moderadoEn" | "moderador">,
  ): Promise<void>;
  /** Para el panel: las más nuevas primero. */
  listar(filtro: { estado?: EstadoResena }): Promise<FilaResenaPanel[]>;
  aprobadas(productoId: string): Promise<Resena[]>;
  registrarCambio(cambio: { detalle: string; admin: AdminResenas; en: Date }): Promise<void>;
}

export interface DependenciasResenas {
  resenas: RepositorioResenas;
  reloj: Reloj;
  prefijoPedido: string;
}

/** Primer nombre, con mayúscula: "ana maría" → "Ana". Sin nombre, "Cliente". */
export function autorPublico(nombre: string): string {
  const primero = (nombre ?? "").trim().split(/\s+/)[0] ?? "";
  if (!primero) return "Cliente";
  return primero.charAt(0).toLocaleUpperCase("es") + primero.slice(1);
}

/** Si el pedido habilita a reseñar ese producto: entregado, o pago si lo compró en digital. */
function habilita(pedido: PedidoParaResenar, productoId: string): boolean {
  const formatos = pedido.items.filter((i) => i.productoId === productoId).map((i) => i.formato);
  return (
    (formatos.includes("fisico") && pedido.estado === "entregado") ||
    (formatos.includes("digital") && estaPago(pedido.estado))
  );
}

function esDe(pedido: PedidoParaResenar, usuario: UsuarioQueResena): boolean {
  if (pedido.usuarioId) return pedido.usuarioId === usuario.id;
  return (
    usuario.emailVerificado &&
    pedido.emailComprador.trim().toLowerCase() === usuario.email.trim().toLowerCase()
  );
}

export interface ProductoParaResenar {
  productoId: string;
  nombre: string;
  resena: { estado: EstadoResena; puntaje: number } | null;
}

/**
 * Los productos de un pedido que se pueden reseñar (Mi cuenta), cada uno una vez, con la reseña
 * de la persona si ya la dejó (desde este pedido o desde otro). `propias`: sus reseñas.
 */
export function productosParaResenar(
  pedido: PedidoParaResenar,
  propias: readonly Pick<Resena, "productoId" | "estado" | "puntaje">[],
): ProductoParaResenar[] {
  const vistos = new Set<string>();
  const lista: ProductoParaResenar[] = [];
  for (const item of pedido.items) {
    if (vistos.has(item.productoId) || !habilita(pedido, item.productoId)) continue;
    vistos.add(item.productoId);
    const r = propias.find((x) => x.productoId === item.productoId);
    lista.push({
      productoId: item.productoId,
      nombre: item.nombre,
      resena: r ? { estado: r.estado, puntaje: r.puntaje } : null,
    });
  }
  return lista;
}

export type ResultadoDejarResena =
  | { ok: true }
  | { ok: false; error: "datos_invalidos"; campo: "puntaje" | "texto" }
  | { ok: false; error: "no_entregado" | "ya_resenado" };

/** Deja la reseña de un producto desde un pedido propio que la habilita. Entra pendiente. */
export async function dejarResena(
  deps: DependenciasResenas,
  usuarioId: string,
  datos: { pedidoToken: string; productoId: string; puntaje: number; texto: string },
): Promise<ResultadoDejarResena> {
  const texto = typeof datos.texto === "string" ? datos.texto.trim() : "";
  if (!Number.isInteger(datos.puntaje) || datos.puntaje < 1 || datos.puntaje > 5) {
    return { ok: false, error: "datos_invalidos", campo: "puntaje" };
  }
  if (texto.length < RESENAS.textoMinimo || texto.length > RESENAS.textoMaximo) {
    return { ok: false, error: "datos_invalidos", campo: "texto" };
  }
  const [usuario, pedido] = await Promise.all([
    deps.resenas.usuario(usuarioId),
    datos.pedidoToken ? deps.resenas.pedidoPorToken(datos.pedidoToken) : null,
  ]);
  if (!usuario || !pedido || !esDe(pedido, usuario) || !habilita(pedido, datos.productoId)) {
    return { ok: false, error: "no_entregado" };
  }
  if (await deps.resenas.dePersona(usuarioId, datos.productoId)) {
    return { ok: false, error: "ya_resenado" };
  }
  const creada = await deps.resenas.crear({
    productoId: datos.productoId,
    usuarioId,
    pedidoId: pedido.id,
    puntaje: datos.puntaje,
    texto,
    autor: autorPublico(usuario.nombre),
    creadaEn: deps.reloj.ahora(),
  });
  return creada ? { ok: true } : { ok: false, error: "ya_resenado" };
}

// ───────────────────────────── Panel ─────────────────────────────

export interface ResenaPanel {
  id: string;
  producto: { nombre: string; slug: string };
  autor: string;
  /** Email de quien la dejó (solo para Noah). */
  email: string;
  /** "NS-0012". */
  pedidoNumero: string;
  puntaje: number;
  texto: string;
  creadaEn: Date;
  estado: EstadoResena;
  motivoRechazo: string | null;
}

export async function listarResenasPanel(
  deps: DependenciasResenas,
  filtro: { estado?: EstadoResena } = {},
): Promise<ResenaPanel[]> {
  const filas = await deps.resenas.listar(filtro);
  return filas.map((f) => ({
    id: f.id,
    producto: f.producto,
    autor: f.autor,
    email: f.email,
    pedidoNumero: numeroLegible(deps.prefijoPedido, f.pedidoNumero),
    puntaje: f.puntaje,
    texto: f.texto,
    creadaEn: f.creadaEn,
    estado: f.estado,
    motivoRechazo: f.motivoRechazo,
  }));
}

/** productoId: para renovar el caché de esa ficha. */
export type ResultadoModeracion =
  { ok: true; productoId: string } | { ok: false; error: "no_existe" | "motivo_invalido" };

async function moderar(
  deps: DependenciasResenas,
  id: string,
  estado: "aprobada" | "rechazada",
  motivo: string | null,
  admin: AdminResenas,
): Promise<ResultadoModeracion> {
  const antes = await deps.resenas.porId(id);
  if (!antes) return { ok: false, error: "no_existe" };
  const producto = await deps.resenas.producto(antes.productoId);
  const ahora = deps.reloj.ahora();
  await deps.resenas.moderar(id, {
    estado,
    motivoRechazo: motivo,
    moderadoEn: ahora,
    moderador: admin.email,
  });
  const sobre = `la reseña de ${antes.autor} sobre ${producto?.nombre ?? "un producto borrado"}`;
  await deps.resenas.registrarCambio({
    detalle:
      estado === "aprobada" ? `Reseñas: aprobó ${sobre}` : `Reseñas: rechazó ${sobre} (${motivo})`,
    admin,
    en: ahora,
  });
  return { ok: true, productoId: antes.productoId };
}

export function aprobarResena(deps: DependenciasResenas, id: string, admin: AdminResenas) {
  return moderar(deps, id, "aprobada", null, admin);
}

/** Rechaza con un motivo de 1 a 300 caracteres (queda en el panel; no se le manda a nadie). */
export async function rechazarResena(
  deps: DependenciasResenas,
  id: string,
  motivoCrudo: string,
  admin: AdminResenas,
): Promise<ResultadoModeracion> {
  const motivo = typeof motivoCrudo === "string" ? motivoCrudo.trim() : "";
  if (!motivo || motivo.length > RESENAS.motivoMaximo) {
    return { ok: false, error: "motivo_invalido" };
  }
  return moderar(deps, id, "rechazada", motivo, admin);
}

// ───────────────────────────── Tienda ─────────────────────────────

export interface ResumenResenas {
  /** Promedio de las aprobadas, con un decimal; null sin reseñas. */
  promedio: number | null;
  cantidad: number;
}

export interface ResenaPublica {
  id: string;
  /** Primer nombre de quien compró. */
  autor: string;
  puntaje: number;
  texto: string;
  creadaEn: Date;
}

export interface ResenasDeProducto {
  resumen: ResumenResenas;
  /** De la más nueva a la más vieja. */
  resenas: ResenaPublica[];
}

/** Las aprobadas del producto, de la más nueva a la más vieja, con promedio y cantidad. */
export async function resenasPublicas(
  deps: DependenciasResenas,
  productoId: string,
): Promise<ResenasDeProducto> {
  const aprobadas = (await deps.resenas.aprobadas(productoId)).sort(
    (a, b) => b.creadaEn.getTime() - a.creadaEn.getTime(),
  );
  const suma = aprobadas.reduce((s, r) => s + r.puntaje, 0);
  return {
    resumen: {
      cantidad: aprobadas.length,
      promedio: aprobadas.length ? Math.round((suma / aprobadas.length) * 10) / 10 : null,
    },
    resenas: aprobadas.map((r) => ({
      id: r.id,
      autor: r.autor,
      puntaje: r.puntaje,
      texto: r.texto,
      creadaEn: r.creadaEn,
    })),
  };
}
