import { enmascararCbu, validarConfiguracion, type ProblemaConfiguracion } from "./reglas";
import type {
  AdminConfiguracion,
  CambiosConfiguracion,
  Configuracion,
  DependenciasConfiguracion,
} from "./tipos";

export interface VistaConfiguracion {
  configuracion: Configuracion;
  /** Quiénes pueden entrar al panel. Los roles se asignan con `npm run admin:asignar`. */
  admins: { nombre: string | null; email: string; sosVos: boolean }[];
}

export type ResultadoConfiguracion =
  | { ok: true; configuracion: Configuracion; sinCambios?: boolean }
  | { ok: false; error: ProblemaConfiguracion };

export async function verConfiguracion(
  deps: DependenciasConfiguracion,
  usuarioIdSesion: string,
): Promise<VistaConfiguracion> {
  const [configuracion, admins] = await Promise.all([
    deps.repositorio.leer(),
    deps.repositorio.listarAdmins(),
  ]);
  return {
    configuracion,
    admins: admins.map((a) => ({
      nombre: a.nombre,
      email: a.email,
      sosVos: a.id === usuarioIdSesion,
    })),
  };
}

/** Textos limpios: sin espacios en los bordes; el CBU, solo dígitos. */
function limpiar(c: CambiosConfiguracion): CambiosConfiguracion {
  const limpio: CambiosConfiguracion = { ...c };
  for (const campo of ["alias", "titular", "banco", "emailAvisos", "telefonoAvisos"] as const) {
    const valor = c[campo];
    if (valor !== undefined) limpio[campo] = valor.trim();
  }
  if (c.cbu !== undefined) limpio.cbu = c.cbu.replace(/[\s-]/g, "");
  return limpio;
}

/** Qué cambió, para la auditoría. Alias, titular y banco no se escriben; el CBU, enmascarado. */
function describir(antes: Configuracion, despues: Configuracion): string[] {
  const partes: string[] = [];
  const cambio = <K extends keyof Configuracion>(k: K) => antes[k] !== despues[k];
  if (cambio("alias")) partes.push("alias");
  if (cambio("cbu")) partes.push(`CBU (termina en ${enmascararCbu(despues.cbu)})`);
  if (cambio("titular")) partes.push("titular");
  if (cambio("banco")) partes.push("banco");
  if (cambio("umbralStockBajo")) {
    partes.push(`stock bajo ${antes.umbralStockBajo} → ${despues.umbralStockBajo}`);
  }
  if (cambio("diaCorteMailClub")) {
    partes.push(`día de corte ${antes.diaCorteMailClub} → ${despues.diaCorteMailClub}`);
  }
  if (cambio("emailAvisos")) partes.push("email de avisos");
  if (cambio("avisosEmail")) {
    partes.push(`avisos por email ${despues.avisosEmail ? "encendidos" : "apagados"}`);
  }
  if (cambio("telefonoAvisos")) partes.push("teléfono de avisos");
  if (cambio("avisosWhatsapp")) {
    partes.push(`avisos por WhatsApp ${despues.avisosWhatsapp ? "encendidos" : "apagados"}`);
  }
  return partes;
}

/** Guarda solo los campos que se mandan, si el resultado completo es válido. */
export async function guardarConfiguracion(
  deps: DependenciasConfiguracion,
  cambios: CambiosConfiguracion,
  admin: AdminConfiguracion,
): Promise<ResultadoConfiguracion> {
  const antes = await deps.repositorio.leer();
  const limpios = limpiar(cambios);
  const despues = { ...antes, ...limpios };
  const problema = validarConfiguracion(despues);
  if (problema) return { ok: false, error: problema };

  const partes = describir(antes, despues);
  if (partes.length === 0) return { ok: true, configuracion: antes, sinCambios: true };
  const configuracion = await deps.repositorio.guardar(limpios);
  await deps.repositorio.registrarCambio({
    detalle: partes.join(", "),
    admin,
    en: deps.reloj.ahora(),
  });
  return { ok: true, configuracion };
}
