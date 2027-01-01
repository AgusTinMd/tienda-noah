import type { RegistroIntentos } from "../cuentas/puertos";
import { emailValido, normalizarEmail } from "../cuentas/reglas";
import type { EnviadorEmails } from "../emails/puertos";
import { numeroLegible } from "../pedidos/numero";
import type { EstadoPedido } from "../pedidos/tipos";
import type { Reloj } from "../puertos/reloj";

/*
 * Botón de arrepentimiento (Res. 424/2020): cualquiera puede pedir revocar una compra, sin
 * sesión. La solicitud nunca se rechaza por el pedido: aunque el número o el email no coincidan,
 * o hayan pasado los 10 días, se guarda y lo evalúa Noah. Se responde con un código de trámite,
 * que también le llega por email al comprador (la norma pide mandarlo dentro de las 24 h); a
 * Noah le llega un aviso con lo que se encontró del pedido. Lo que no se pudo mandar lo reintenta
 * el cron.
 */

const MINUTO = 60_000;
const HORA = 60 * MINUTO;
const DIA = 24 * HORA;

export const ARREPENTIMIENTO = {
  numeroMaximo: 20,
  emailMaximo: 254,
  nombreMaximo: 120,
  motivoMaximo: 1000,
  /** Solicitudes por IP en la ventana. */
  ventanaMs: 60 * MINUTO,
  solicitudesPorIp: 5,
  /**
   * Solicitudes por email (del comprador) por día. Pasado el tope la solicitud se guarda igual,
   * con su código, pero marcada como `limitada`: no sale el email al comprador ni el aviso
   * individual a Noah, que la recibe en el resumen del cron. Así nadie puede llenar de emails una
   * casilla ajena, la respuesta no deja saber si ese email ya pidió, y ningún arrepentimiento se
   * pierde (la Res. 424/2020 no admite trabas).
   */
  ventanaEmailMs: DIA,
  solicitudesPorEmail: 3,
  /**
   * Solicitudes limitadas que el resumen a Noah muestra con sus datos; del resto dice solo
   * cuántas son y lleva al panel. Así el email no crece sin fin.
   */
  resumenMaximo: 50,
  /**
   * El resumen sale como mucho una vez por franja de un día, que empieza a esta hora (UTC; son las
   * 06:00 de Argentina). Es la hora del cron diario de vercel.json, que corre a partir de ahí.
   */
  resumenHoraUtc: 9,
  /** El cron reintenta los emails de las solicitudes de hasta una semana. */
  reintentoMs: 7 * DIA,
  /** Intentos para generar un código que no exista. */
  intentosCodigo: 5,
} as const;

export interface SolicitudArrepentimiento {
  id: string;
  /** Código del trámite, p. ej. "ARR-7K3M9QX2". */
  codigo: string;
  /** El número de pedido tal como lo escribió (recortado). */
  numeroPedido: string;
  /** En minúsculas y sin espacios. */
  email: string;
  nombre: string;
  motivo: string | null;
  /** El pedido con ese número y ese email, si existe. Null no invalida la solicitud. */
  pedidoId: string | null;
  creadaEn: Date;
  /** Cuándo salió el email con el código al comprador; null si todavía no. */
  emailCompradorEn: Date | null;
  /** Cuándo salió el aviso a Noah (individual, o en el resumen si es limitada); null si todavía no. */
  avisoNoahEn: Date | null;
  /** Llegó pasado el tope por email: sin emails individuales; va en el resumen a Noah. */
  limitada: boolean;
}

export type NuevaSolicitud = Omit<
  SolicitudArrepentimiento,
  "id" | "emailCompradorEn" | "avisoNoahEn" | "limitada"
> & { limitada?: boolean };

export interface RepositorioArrepentimientos {
  /** Null si ya existe una solicitud con ese código. */
  crear(datos: NuevaSolicitud): Promise<SolicitudArrepentimiento | null>;
  marcarEmailComprador(id: string, en: Date): Promise<void>;
  marcarAvisoNoah(id: string, en: Date): Promise<void>;
  /** Las limitadas que fueron en un resumen, todas en la misma escritura. */
  marcarEnResumen(ids: readonly string[], en: Date): Promise<void>;
  /** Cuándo salió el último resumen de limitadas; null si nunca salió. */
  ultimoResumen(): Promise<Date | null>;
  /**
   * Con algún email sin mandar: las normales creadas desde esa fecha, con el del comprador o el
   * aviso a Noah pendiente; las limitadas que falta incluir en el resumen a Noah, de cualquier
   * fecha.
   */
  pendientesDeEnvio(creadasDesde: Date): Promise<SolicitudArrepentimiento[]>;
}

/** Lo que Noah necesita ver del pedido para evaluar la solicitud. */
export interface PedidoParaArrepentimiento {
  id: string;
  numero: number;
  estado: EstadoPedido;
  creadoEn: Date;
  entregadoEn: Date | null;
}

export interface BuscadorPedidosArrepentimiento {
  porNumeroYEmail(numero: number, email: string): Promise<PedidoParaArrepentimiento | null>;
}

export interface DatosEmailArrepentimiento {
  tienda: string;
  /** Portada de la tienda (pie del email). */
  linkTienda: string;
  codigo: string;
  numeroPedido: string;
  nombre: string;
  email: string;
  motivo: string | null;
  creadaEn: Date;
  /** Solo para el aviso a Noah: el pedido que coincide, o null si no hay ninguno. */
  pedido: {
    numero: string;
    estado: EstadoPedido;
    creadoEn: Date;
    entregadoEn: Date | null;
    /** Días corridos entre la compra y la solicitud. */
    diasDesdeCompra: number;
    /** Días corridos entre la entrega y la solicitud; null si no figura entregado. */
    diasDesdeEntrega: number | null;
    linkPanel: string;
  } | null;
}

type Contenido = { asunto: string; html: string; texto: string };

export interface PlantillasArrepentimiento {
  /** Al comprador: el código del trámite. */
  comprador(d: DatosEmailArrepentimiento): Contenido;
  /** A Noah: la solicitud para evaluar. */
  noah(d: DatosEmailArrepentimiento): Contenido;
  /**
   * A Noah: las solicitudes limitadas (pasado el tope por email), juntas en un email. `resto` son
   * las que no entraron en el email (solo la cantidad) y el link al panel donde están todas.
   */
  resumenNoah(
    solicitudes: DatosEmailArrepentimiento[],
    resto: { cantidad: number; linkPanel: string },
  ): Contenido;
}

export interface DependenciasArrepentimiento {
  repositorio: RepositorioArrepentimientos;
  pedidos: BuscadorPedidosArrepentimiento;
  intentos: RegistroIntentos;
  reloj: Reloj;
  generarCodigo(): string;
  enviador: EnviadorEmails;
  plantillas: PlantillasArrepentimiento;
  /** Email de avisos de Noah (ConfigTienda.emailAvisos); vacío si no está cargado. */
  destinatarioNoah(): Promise<string>;
  tienda: { nombre: string; prefijoPedido: string; url: string };
  linkPanel(pedidoId: string): string;
  /** Lista de arrepentimientos en el panel (link del resumen cuando no entran todas). */
  linkPanelArrepentimientos: string;
  /** Corre una tarea después de responder (en el servidor, `after` de Next). */
  enSegundoPlano(tarea: () => Promise<unknown>): void;
}

export interface DatosArrepentimiento {
  numeroPedido: string;
  email: string;
  nombre: string;
  motivo?: string | null;
}

export type CampoArrepentimiento = keyof DatosArrepentimiento;

export type ResultadoArrepentimiento =
  | { ok: true; codigo: string }
  | { ok: false; error: "datos_invalidos"; campo: CampoArrepentimiento }
  | { ok: false; error: "demasiados_intentos" };

const NUMERO = /^([A-Za-z]{1,5})?-?(\d{1,8})$/;

/** Número correlativo del pedido a partir de lo que escribió ("NS-0012", "ns12", "12"). */
export function numeroDePedido(texto: string, prefijo: string): number | null {
  const m = NUMERO.exec(texto.trim());
  if (!m) return null;
  if (m[1] && m[1].toLowerCase() !== prefijo.toLowerCase()) return null;
  const numero = Number(m[2]);
  return numero > 0 ? numero : null;
}

const texto = (v: unknown) => (typeof v === "string" ? v.trim() : "");

function limpiar(d: DatosArrepentimiento):
  | { ok: true; datos: Omit<NuevaSolicitud, "codigo" | "pedidoId" | "creadaEn"> }
  | {
      ok: false;
      campo: CampoArrepentimiento;
    } {
  const A = ARREPENTIMIENTO;
  const numeroPedido = texto(d.numeroPedido);
  if (!numeroPedido || numeroPedido.length > A.numeroMaximo || !NUMERO.test(numeroPedido)) {
    return { ok: false, campo: "numeroPedido" };
  }
  const email = normalizarEmail(texto(d.email));
  if (!emailValido(email) || email.length > A.emailMaximo) return { ok: false, campo: "email" };
  const nombre = texto(d.nombre);
  if (!nombre || nombre.length > A.nombreMaximo) return { ok: false, campo: "nombre" };
  const motivo = texto(d.motivo);
  if (motivo.length > A.motivoMaximo) return { ok: false, campo: "motivo" };
  return { ok: true, datos: { numeroPedido, email, nombre, motivo: motivo || null } };
}

async function superaLimite(deps: DependenciasArrepentimiento, ip: string | null) {
  if (!ip) return false;
  const clave = `arrepentimiento:ip:${ip}`;
  const ahora = deps.reloj.ahora();
  const desde = new Date(ahora.getTime() - ARREPENTIMIENTO.ventanaMs);
  if ((await deps.intentos.contarDesde(clave, desde)) >= ARREPENTIMIENTO.solicitudesPorIp) {
    return true;
  }
  await deps.intentos.registrar(clave, ahora);
  return false;
}

async function superaLimiteEmail(deps: DependenciasArrepentimiento, email: string) {
  const clave = `arrepentimiento:email:${email}`;
  const ahora = deps.reloj.ahora();
  const desde = new Date(ahora.getTime() - ARREPENTIMIENTO.ventanaEmailMs);
  if ((await deps.intentos.contarDesde(clave, desde)) >= ARREPENTIMIENTO.solicitudesPorEmail) {
    return true;
  }
  await deps.intentos.registrar(clave, ahora);
  return false;
}

async function pedidoDe(deps: DependenciasArrepentimiento, numeroPedido: string, email: string) {
  const numero = numeroDePedido(numeroPedido, deps.tienda.prefijoPedido);
  return numero === null ? null : deps.pedidos.porNumeroYEmail(numero, email);
}

/**
 * Registra la solicitud y responde con el código. Los emails salen después de responder; si
 * alguno falla, queda pendiente para `enviarArrepentimientosPendientes`.
 */
export async function solicitarArrepentimiento(
  deps: DependenciasArrepentimiento,
  entrada: DatosArrepentimiento,
  ip: string | null,
): Promise<ResultadoArrepentimiento> {
  const l = limpiar((entrada ?? {}) as DatosArrepentimiento);
  if (!l.ok) return { ok: false, error: "datos_invalidos", campo: l.campo };
  if (await superaLimite(deps, ip)) return { ok: false, error: "demasiados_intentos" };
  const limitada = await superaLimiteEmail(deps, l.datos.email);

  const pedido = await pedidoDe(deps, l.datos.numeroPedido, l.datos.email);
  const creadaEn = deps.reloj.ahora();
  for (let i = 0; i < ARREPENTIMIENTO.intentosCodigo; i++) {
    const solicitud = await deps.repositorio.crear({
      ...l.datos,
      codigo: deps.generarCodigo(),
      pedidoId: pedido?.id ?? null,
      creadaEn,
      limitada,
    });
    if (solicitud) {
      if (!limitada) deps.enSegundoPlano(() => enviarEmails(deps, solicitud).catch(() => null));
      return { ok: true, codigo: solicitud.codigo };
    }
  }
  throw new Error("No se pudo generar un código de trámite que no exista.");
}

function datosDelEmail(
  deps: DependenciasArrepentimiento,
  s: SolicitudArrepentimiento,
  pedido: PedidoParaArrepentimiento | null,
): DatosEmailArrepentimiento {
  const dias = (desde: Date) => Math.floor((s.creadaEn.getTime() - desde.getTime()) / DIA);
  return {
    tienda: deps.tienda.nombre,
    linkTienda: deps.tienda.url,
    codigo: s.codigo,
    numeroPedido: s.numeroPedido,
    nombre: s.nombre,
    email: s.email,
    motivo: s.motivo,
    creadaEn: s.creadaEn,
    pedido: pedido
      ? {
          numero: numeroLegible(deps.tienda.prefijoPedido, pedido.numero),
          estado: pedido.estado,
          creadoEn: pedido.creadoEn,
          entregadoEn: pedido.entregadoEn,
          diasDesdeCompra: dias(pedido.creadoEn),
          diasDesdeEntrega: pedido.entregadoEn ? dias(pedido.entregadoEn) : null,
          linkPanel: deps.linkPanel(pedido.id),
        }
      : null,
  };
}

/** Manda lo que falte de la solicitud. Devuelve cuántos emails salieron y cuántos quedan. */
async function enviarEmails(
  deps: DependenciasArrepentimiento,
  s: SolicitudArrepentimiento,
): Promise<{ enviados: number; pendientes: number }> {
  let enviados = 0;
  let pendientes = 0;
  const datos = datosDelEmail(deps, s, await pedidoDe(deps, s.numeroPedido, s.email));

  if (!s.emailCompradorEn) {
    const r = await deps.enviador.enviar({
      para: s.email,
      ...deps.plantillas.comprador(datos),
      claveIdempotencia: `arrepentimiento-${s.codigo}-comprador`,
    });
    if (r.ok) {
      await deps.repositorio.marcarEmailComprador(s.id, deps.reloj.ahora());
      enviados++;
    } else pendientes++;
  }

  if (!s.avisoNoahEn) {
    const para = (await deps.destinatarioNoah()).trim();
    const r = para
      ? await deps.enviador.enviar({
          para,
          ...deps.plantillas.noah(datos),
          claveIdempotencia: `arrepentimiento-${s.codigo}-noah`,
        })
      : null;
    if (r?.ok) {
      await deps.repositorio.marcarAvisoNoah(s.id, deps.reloj.ahora());
      enviados++;
    } else pendientes++;
  }
  return { enviados, pendientes };
}

/**
 * Número de la franja diaria del resumen. Con un límite fijo, y no "24 h desde el anterior", lo que
 * tarda cada envío no corre el horario ni hace saltear un día.
 */
export const franjaDelResumen = (fecha: Date) =>
  Math.floor((fecha.getTime() - ARREPENTIMIENTO.resumenHoraUtc * HORA) / DIA);

/** Un solo email a Noah con las limitadas que faltan; si sale, las marca. Cuenta como un email. */
async function enviarResumen(
  deps: DependenciasArrepentimiento,
  limitadas: SolicitudArrepentimiento[],
): Promise<{ enviados: number; pendientes: number }> {
  if (!limitadas.length) return { enviados: 0, pendientes: 0 };
  // La hora de la corrida, no la de después de mandar: un envío que empieza antes del límite y
  // termina pasado no tiene que gastar la franja siguiente.
  const en = deps.reloj.ahora();
  // Un resumen por franja: las que llegan después esperan al siguiente y no se pierden.
  const ultimo = await deps.repositorio.ultimoResumen();
  if (ultimo && franjaDelResumen(en) <= franjaDelResumen(ultimo)) {
    return { enviados: 0, pendientes: 0 };
  }
  const para = (await deps.destinatarioNoah()).trim();
  if (!para) return { enviados: 0, pendientes: 1 };
  const mostradas = limitadas.slice(0, ARREPENTIMIENTO.resumenMaximo);
  const datos = await Promise.all(
    mostradas.map(async (s) =>
      datosDelEmail(deps, s, await pedidoDe(deps, s.numeroPedido, s.email)),
    ),
  );
  const ultima = limitadas[limitadas.length - 1];
  const r = await deps.enviador.enviar({
    para,
    ...deps.plantillas.resumenNoah(datos, {
      cantidad: limitadas.length - mostradas.length,
      linkPanel: deps.linkPanelArrepentimientos,
    }),
    // El mismo grupo no se manda dos veces aunque el cron corra de nuevo antes de marcarlas.
    claveIdempotencia: `arrepentimiento-resumen-${ultima.codigo}-${limitadas.length}`,
  });
  if (!r.ok) return { enviados: 0, pendientes: 1 };
  // Se marcan todas, también las que no entraron: el email dice cuántas son y están en el panel.
  await deps.repositorio.marcarEnResumen(
    limitadas.map((s) => s.id),
    en,
  );
  return { enviados: 1, pendientes: 0 };
}

/**
 * Tarea programada: reintenta los emails que no salieron de las solicitudes recientes y le manda a
 * Noah el resumen de las limitadas. Se puede correr seguido: el resumen sale como mucho una vez
 * por día.
 */
export async function enviarArrepentimientosPendientes(
  deps: DependenciasArrepentimiento,
): Promise<{ enviados: number; pendientes: number }> {
  const desde = new Date(deps.reloj.ahora().getTime() - ARREPENTIMIENTO.reintentoMs);
  let enviados = 0;
  let pendientes = 0;
  const todas = await deps.repositorio.pendientesDeEnvio(desde);
  for (const s of todas.filter((x) => !x.limitada)) {
    const r = await enviarEmails(deps, s).catch(() => ({ enviados: 0, pendientes: 1 }));
    enviados += r.enviados;
    pendientes += r.pendientes;
  }
  const limitadas = todas
    .filter((x) => x.limitada && !x.avisoNoahEn)
    .sort((a, b) => a.creadaEn.getTime() - b.creadaEn.getTime());
  const r = await enviarResumen(deps, limitadas).catch(() => ({ enviados: 0, pendientes: 1 }));
  return { enviados: enviados + r.enviados, pendientes: pendientes + r.pendientes };
}
