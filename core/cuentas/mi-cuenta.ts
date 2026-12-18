import type { EmpresaEnvio } from "../envios/tipos";
import type { Centavos } from "../compartido/dinero";
import {
  productosParaResenar,
  type PedidoParaResenar,
  type ProductoParaResenar,
  type Resena,
} from "../resenas/resenas";
import { estaPago } from "../pedidos/estados";
import type { EstadoPedido, MedioPago, Pedido } from "../pedidos/tipos";
import { vistaDelPedido } from "../pedidos/vista";
import type { DependenciasCuentas } from "./casos-de-uso";
import { contraseniaValida, LIMITES_CUENTAS } from "./reglas";
import type { UsuarioSesion } from "./tipos";

/*
 * Mi cuenta: los pedidos de la persona, la vinculación de los que hizo como invitado y sus
 * datos (nombre y contraseña). Diseño, sección 7.3.
 * - Un pedido de invitado se vincula a la cuenta solo si el email de la cuenta está verificado
 *   (sin verificar, cualquiera pudo registrarse con un email ajeno y ver sus pedidos).
 * - El link de seguimiento (/pedido/<token>) sigue andando sin cuenta.
 */

/** Pedidos de las cuentas (en infra, Prisma). */
export interface PedidosDeCuenta {
  deUsuario(usuarioId: string): Promise<Pedido[]>;
  /**
   * Asigna al usuario los pedidos sin usuario cuyo email de comprador es `email` (sin importar
   * mayúsculas). Devuelve cuántos vinculó.
   */
  vincularDeInvitado(usuarioId: string, email: string): Promise<number>;
}

export interface DependenciasMiCuenta extends DependenciasCuentas {
  pedidos: PedidosDeCuenta;
  /** "NS": prefijo del número de pedido. */
  prefijoPedido: string;
  /** Las reseñas de la persona, para marcar qué productos ya reseñó. */
  resenas: { delUsuario(usuarioId: string): Promise<ResenaPropia[]> };
}

type ResenaPropia = Pick<Resena, "productoId" | "estado" | "puntaje">;

/** Un pedido en la lista de "Mis pedidos". */
export interface PedidoDeCuenta {
  /** "NS-0012". */
  numero: string;
  /** Para el link al detalle (/pedido/<token>). */
  token: string;
  creadoEn: Date;
  estado: EstadoPedido;
  /** El mismo texto que en el detalle, p. ej. "En camino". */
  estadoTexto: string;
  medioPago: MedioPago;
  total: Centavos;
  /** Unidades compradas, sumando todos los ítems. */
  unidades: number;
  /** Nombres de los productos, sin repetir, en el orden del pedido. */
  productos: string[];
  /**
   * Empresa del envío: la que eligió el cliente al comprar (Andreani en pedidos viejos). Null si
   * el pedido es todo digital.
   */
  empresaEnvio: EmpresaEnvio | null;
  /** Para mostrar: "Andreani", "Correo Argentino"; null si no hay envío. */
  nombreEmpresaEnvio: string | null;
  /**
   * Los productos que ya se pueden reseñar (pedido entregado, o pago si se compró en digital),
   * cada uno una vez, con la reseña propia si ya la dejó. Vacío si el pedido todavía no habilita.
   */
  productosParaResenar: ProductoParaResenar[];
}

/** Vincula los pedidos de invitado con el email (verificado) de la cuenta. Devuelve cuántos. */
export async function vincularPedidosDeInvitado(
  deps: DependenciasMiCuenta,
  usuarioId: string,
): Promise<number> {
  const usuario = await deps.usuarios.porId(usuarioId);
  if (!usuario?.emailVerificado) return 0;
  return deps.pedidos.vincularDeInvitado(usuario.id, usuario.email);
}

/**
 * Los pedidos de la cuenta, del más nuevo al más viejo. Antes vincula los de invitado, así
 * aparece también lo que compró sin sesión después de verificar el email.
 */
export async function listarMisPedidos(
  deps: DependenciasMiCuenta,
  usuarioId: string,
): Promise<PedidoDeCuenta[]> {
  await vincularPedidosDeInvitado(deps, usuarioId);
  const ahora = deps.reloj.ahora();
  const [pedidos, propias] = await Promise.all([
    deps.pedidos.deUsuario(usuarioId),
    deps.resenas.delUsuario(usuarioId),
  ]);
  return pedidos
    .sort((a, b) => b.creadoEn.getTime() - a.creadoEn.getTime())
    .map((p) => {
      const v = vistaDelPedido(p, deps.prefijoPedido, ahora);
      return {
        numero: v.numero,
        token: p.tokenSeguimiento,
        creadoEn: p.creadoEn,
        estado: p.estado,
        estadoTexto: v.estadoTexto,
        medioPago: p.medioPago,
        total: p.total,
        unidades: p.items.reduce((n, i) => n + i.cantidad, 0),
        productos: [...new Set(p.items.map((i) => i.nombreProducto))],
        empresaEnvio: v.empresaEnvio,
        nombreEmpresaEnvio: v.nombreEmpresaEnvio,
        productosParaResenar: productosParaResenar(paraResenar(p), propias),
      };
    });
}

/**
 * Los pedidos de la cuenta que ya tienen descargas: pagos y con algún ítem digital, del más
 * nuevo al más viejo (para la sección "Descargas"). Antes vincula los de invitado.
 */
export async function pedidosConDescargas(
  deps: DependenciasMiCuenta,
  usuarioId: string,
): Promise<Pedido[]> {
  await vincularPedidosDeInvitado(deps, usuarioId);
  return (await deps.pedidos.deUsuario(usuarioId))
    .filter((p) => estaPago(p.estado) && p.items.some((i) => i.formato === "digital"))
    .sort((a, b) => b.creadoEn.getTime() - a.creadoEn.getTime());
}

/** El pedido con ese token, solo si es de la cuenta. */
export async function miPedido(
  deps: DependenciasMiCuenta,
  usuarioId: string,
  token: string,
): Promise<Pedido | null> {
  if (!token) return null;
  return (
    (await deps.pedidos.deUsuario(usuarioId)).find((p) => p.tokenSeguimiento === token) ?? null
  );
}

const aSesion = (u: UsuarioSesion): UsuarioSesion => ({
  id: u.id,
  email: u.email,
  nombre: u.nombre,
  rol: u.rol,
  imagen: u.imagen,
});

export async function cambiarNombre(
  deps: DependenciasMiCuenta,
  usuarioId: string,
  nombreCrudo: string,
): Promise<
  { ok: true; usuario: UsuarioSesion } | { ok: false; error: "nombre_invalido" | "no_existe" }
> {
  const nombre = typeof nombreCrudo === "string" ? nombreCrudo.trim() : "";
  if (!nombre || nombre.length > LIMITES_CUENTAS.nombreMaximo) {
    return { ok: false, error: "nombre_invalido" };
  }
  if (!(await deps.usuarios.porId(usuarioId))) return { ok: false, error: "no_existe" };
  return { ok: true, usuario: aSesion(await deps.usuarios.actualizar(usuarioId, { nombre })) };
}

export type ErrorCambioContrasenia =
  | "no_existe"
  /** Cuenta solo de Google: para tener contraseña, "Olvidé mi contraseña". */
  | "sin_contrasenia"
  | "contrasenia_invalida"
  | "contrasenia_incorrecta"
  | "demasiados_intentos";

const claveCambio = (usuarioId: string) => `contrasenia:usuario:${usuarioId}`;

/**
 * Cambia la contraseña pidiendo la actual. Los errores con la actual cuentan como intentos. Cierra
 * las demás sesiones de la cuenta; quien la cambió sigue adentro con una cookie nueva.
 */
export async function cambiarContrasenia(
  deps: DependenciasMiCuenta,
  usuarioId: string,
  actual: string,
  nueva: string,
): Promise<{ ok: true; usuario: UsuarioSesion } | { ok: false; error: ErrorCambioContrasenia }> {
  if (typeof nueva !== "string" || !contraseniaValida(nueva)) {
    return { ok: false, error: "contrasenia_invalida" };
  }
  const usuario = await deps.usuarios.porId(usuarioId);
  if (!usuario) return { ok: false, error: "no_existe" };
  if (!usuario.passwordHash) return { ok: false, error: "sin_contrasenia" };

  const { ventanaIngresoMs, fallidosPorEmail } = LIMITES_CUENTAS;
  const desde = new Date(deps.reloj.ahora().getTime() - ventanaIngresoMs);
  if ((await deps.intentos.contarDesde(claveCambio(usuarioId), desde)) >= fallidosPorEmail) {
    return { ok: false, error: "demasiados_intentos" };
  }
  const textoActual = typeof actual === "string" ? actual.slice(0, 200) : "";
  if (!(await deps.hasheador.verificar(textoActual, usuario.passwordHash))) {
    await deps.intentos.registrar(claveCambio(usuarioId), deps.reloj.ahora());
    return { ok: false, error: "contrasenia_incorrecta" };
  }
  // Sube la versión de sesión: cierra las demás sesiones. Quien la cambió recibe una cookie nueva.
  const actualizado = await deps.usuarios.actualizar(usuarioId, {
    passwordHash: await deps.hasheador.hashear(nueva),
    versionSesion: usuario.versionSesion + 1,
  });
  await deps.intentos.limpiar(claveCambio(usuarioId));
  return { ok: true, usuario: aSesion(actualizado) };
}

/** Lo que mira core/resenas de un pedido de la cuenta. */
function paraResenar(p: Pedido): PedidoParaResenar {
  return {
    id: p.id,
    numero: p.numero,
    token: p.tokenSeguimiento,
    usuarioId: p.usuarioId,
    emailComprador: p.comprador.email,
    estado: p.estado,
    items: p.items.map((i) => ({
      productoId: i.productoId,
      nombre: i.nombreProducto,
      formato: i.formato,
    })),
  };
}
