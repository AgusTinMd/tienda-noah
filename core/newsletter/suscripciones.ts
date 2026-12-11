import type { RegistroIntentos } from "../cuentas/puertos";
import { emailValido, normalizarEmail } from "../cuentas/reglas";
import type { EnviadorEmails } from "../emails/puertos";
import type { Reloj } from "../puertos/reloj";

/*
 * Newsletter: alta con doble confirmación y baja con un clic.
 * - El alta responde igual exista o no el email, y el email sale después de responder.
 * - El link de confirmación es de un solo uso y vence; en la base se guarda su hash.
 * - Abrir el link no confirma (un escáner de correo lo abre antes que la persona): se confirma
 *   desde un botón (POST).
 * - Cada email lleva el link de baja, que no pide sesión, y las cabeceras List-Unsubscribe y
 *   List-Unsubscribe-Post para la baja con un clic de Gmail y Yahoo (RFC 8058).
 * - Se guarda el consentimiento: cuándo y desde dónde se pidió el alta.
 */

const MINUTO = 60_000;

export const NEWSLETTER = {
  confirmacionMs: 48 * 60 * MINUTO,
  /** Pedidos de alta por email y por IP en la ventana. */
  ventanaPedidosMs: 60 * MINUTO,
  pedidosPorEmail: 3,
  pedidosPorIp: 10,
  nombreMaximo: 120,
} as const;

/** Desde dónde se pidió el alta. */
export const ORIGENES_SUSCRIPCION = ["portada", "checkout", "cuenta", "mail_club"] as const;
export type OrigenSuscripcion = (typeof ORIGENES_SUSCRIPCION)[number];

export type EstadoSuscriptor = "pendiente" | "confirmado" | "baja";

export interface Suscriptor {
  id: string;
  /** En minúsculas y sin espacios. */
  email: string;
  nombre: string | null;
  estado: EstadoSuscriptor;
  /** Desde dónde pidió el alta la última vez (consentimiento). */
  origen: OrigenSuscripcion | null;
  /** Cuándo pidió el alta la última vez (consentimiento). */
  consentimientoEn: Date | null;
  /** Hash del token del link de confirmación; null si no hay uno vigente. */
  tokenConfirmacion: string | null;
  confirmacionVence: Date | null;
  /** Token del link de baja (va en cada email). No vence. */
  tokenBaja: string;
  confirmadoEn: Date | null;
  bajaEn: Date | null;
}

export type CambiosSuscriptor = Partial<Omit<Suscriptor, "id" | "email" | "tokenBaja">>;

export interface RepositorioSuscriptores {
  porEmail(email: string): Promise<Suscriptor | null>;
  porTokenConfirmacion(hash: string): Promise<Suscriptor | null>;
  porTokenBaja(token: string): Promise<Suscriptor | null>;
  /** Null si ya existe uno con ese email (carrera). */
  crear(datos: Omit<Suscriptor, "id">): Promise<Suscriptor | null>;
  actualizar(id: string, cambios: CambiosSuscriptor): Promise<void>;
  /**
   * Confirma de forma atómica el suscriptor con ese hash si el link no venció, y anula el link.
   * True solo si lo confirmó esta llamada.
   */
  confirmar(hash: string, ahora: Date): Promise<boolean>;
}

export interface GeneradorTokens {
  nuevo(): string;
  hash(token: string): string;
}

export interface DatosEmailSuscripcion {
  tienda: string;
  nombre: string | null;
  linkConfirmar: string;
  linkBaja: string;
  /** Cuánto dura el link de confirmación, en horas. */
  horas: number;
}

export interface PlantillasNewsletter {
  confirmarSuscripcion(d: DatosEmailSuscripcion): { asunto: string; html: string; texto: string };
}

export interface DependenciasNewsletter {
  suscriptores: RepositorioSuscriptores;
  intentos: RegistroIntentos;
  reloj: Reloj;
  generador: GeneradorTokens;
  enviador: EnviadorEmails;
  plantillas: PlantillasNewsletter;
  links: {
    /** Página que confirma (con botón). */
    confirmar(token: string): string;
    /** Página de baja, para el link del email. */
    baja(token: string): string;
    /** Endpoint POST de la baja con un clic (List-Unsubscribe). */
    bajaUnClic(token: string): string;
  };
  tienda: string;
  /** Corre una tarea después de responder (en el servidor, `after` de Next). */
  enSegundoPlano(tarea: () => Promise<unknown>): void;
}

/** Cabeceras para que Gmail y Yahoo ofrezcan "Desuscribirse" con un clic (RFC 8058). */
export function cabecerasDeBaja(urlBajaUnClic: string): Record<string, string> {
  return {
    "List-Unsubscribe": `<${urlBajaUnClic}>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  };
}

async function superaLimite(deps: DependenciasNewsletter, clave: string, maximo: number) {
  const desde = new Date(deps.reloj.ahora().getTime() - NEWSLETTER.ventanaPedidosMs);
  if ((await deps.intentos.contarDesde(clave, desde)) >= maximo) return true;
  await deps.intentos.registrar(clave, deps.reloj.ahora());
  return false;
}

export type ResultadoSuscribir =
  { ok: true } | { ok: false; error: "email_invalido" | "origen_invalido" | "demasiados_intentos" };

/**
 * Pide el alta: guarda el consentimiento y manda el link de confirmación. Responde igual exista
 * o no el email; si ya está confirmado, no cambia nada ni manda otro email.
 */
export async function suscribir(
  deps: DependenciasNewsletter,
  datos: { email: string; nombre?: string | null; origen: OrigenSuscripcion },
  ip: string | null,
): Promise<ResultadoSuscribir> {
  const email = normalizarEmail(typeof datos.email === "string" ? datos.email : "");
  if (!emailValido(email)) return { ok: false, error: "email_invalido" };
  if (!ORIGENES_SUSCRIPCION.includes(datos.origen)) return { ok: false, error: "origen_invalido" };
  if (ip && (await superaLimite(deps, `newsletter:ip:${ip}`, NEWSLETTER.pedidosPorIp))) {
    return { ok: false, error: "demasiados_intentos" };
  }
  if (await superaLimite(deps, `newsletter:email:${email}`, NEWSLETTER.pedidosPorEmail)) {
    return { ok: false, error: "demasiados_intentos" };
  }

  const existente = await deps.suscriptores.porEmail(email);
  if (existente?.estado === "confirmado") return { ok: true };

  const ahora = deps.reloj.ahora();
  const token = deps.generador.nuevo();
  const nombre =
    typeof datos.nombre === "string" && datos.nombre.trim()
      ? datos.nombre.trim().slice(0, NEWSLETTER.nombreMaximo)
      : null;
  const alta = {
    nombre: nombre ?? existente?.nombre ?? null,
    estado: "pendiente" as const,
    origen: datos.origen,
    consentimientoEn: ahora,
    tokenConfirmacion: deps.generador.hash(token),
    confirmacionVence: new Date(ahora.getTime() + NEWSLETTER.confirmacionMs),
  };
  let tokenBaja: string;
  if (existente) {
    await deps.suscriptores.actualizar(existente.id, alta);
    tokenBaja = existente.tokenBaja;
  } else {
    tokenBaja = deps.generador.nuevo();
    const creado = await deps.suscriptores.crear({
      email,
      ...alta,
      tokenBaja,
      confirmadoEn: null,
      bajaEn: null,
    });
    // Otro pedido lo creó recién: con ese alcanza.
    if (!creado) return { ok: true };
  }

  deps.enSegundoPlano(async () => {
    const contenido = deps.plantillas.confirmarSuscripcion({
      tienda: deps.tienda,
      nombre: alta.nombre,
      linkConfirmar: deps.links.confirmar(token),
      linkBaja: deps.links.baja(tokenBaja),
      horas: NEWSLETTER.confirmacionMs / (60 * MINUTO),
    });
    await deps.enviador
      .enviar({
        para: email,
        ...contenido,
        cabeceras: cabecerasDeBaja(deps.links.bajaUnClic(tokenBaja)),
      })
      .catch(() => null);
  });
  return { ok: true };
}

type TokenInvalido = { ok: false; error: "token_invalido" };
const invalido: TokenInvalido = { ok: false, error: "token_invalido" };

/** Si el link de confirmación sirve, sin gastarlo (la página lo usa al abrirse). */
export async function linkDeConfirmacionValido(
  deps: DependenciasNewsletter,
  token: string,
): Promise<{ ok: true } | TokenInvalido> {
  if (typeof token !== "string" || !token) return invalido;
  const s = await deps.suscriptores.porTokenConfirmacion(deps.generador.hash(token));
  const vigente = s?.confirmacionVence && s.confirmacionVence > deps.reloj.ahora();
  return vigente ? { ok: true } : invalido;
}

/** Confirma el alta desde el botón (POST). Sirve una sola vez. */
export async function confirmarSuscripcion(
  deps: DependenciasNewsletter,
  token: string,
): Promise<{ ok: true } | TokenInvalido> {
  if (typeof token !== "string" || !token) return invalido;
  const ok = await deps.suscriptores.confirmar(deps.generador.hash(token), deps.reloj.ahora());
  return ok ? { ok: true } : invalido;
}

/** "a**@example.com": para mostrar en la página de baja sin exponer el email entero. */
function enmascarar(email: string): string {
  const [usuario, dominio] = email.split("@");
  return `${usuario.slice(0, 1)}**@${dominio}`;
}

/** Para la página de baja: a qué email corresponde el link (enmascarado) y cómo está. */
export async function suscripcionDeBaja(
  deps: DependenciasNewsletter,
  tokenBaja: string,
): Promise<{ ok: true; email: string; estado: EstadoSuscriptor } | TokenInvalido> {
  if (typeof tokenBaja !== "string" || !tokenBaja) return invalido;
  const s = await deps.suscriptores.porTokenBaja(tokenBaja);
  return s ? { ok: true, email: enmascarar(s.email), estado: s.estado } : invalido;
}

/** Baja con el link del email, sin sesión. Repetirla no falla. */
export async function darDeBaja(
  deps: DependenciasNewsletter,
  tokenBaja: string,
): Promise<{ ok: true } | TokenInvalido> {
  if (typeof tokenBaja !== "string" || !tokenBaja) return invalido;
  const s = await deps.suscriptores.porTokenBaja(tokenBaja);
  if (!s) return invalido;
  if (s.estado !== "baja") {
    await deps.suscriptores.actualizar(s.id, {
      estado: "baja",
      bajaEn: deps.reloj.ahora(),
      tokenConfirmacion: null,
      confirmacionVence: null,
    });
  }
  return { ok: true };
}
