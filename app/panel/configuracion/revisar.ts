import { CONFIGURACION } from "@/app/acciones/tipos";
import { cbuValido } from "@/core/configuracion/reglas";
import type { CampoConfiguracion, Configuracion } from "./tipos";

export type ErroresConfiguracion = Partial<Record<CampoConfiguracion, string>>;

/** Los números se editan como texto: así se puede borrar el campo y escribir de nuevo. */
export interface TextosNumeros {
  umbralStockBajo: string;
  diaCorteMailClub: string;
}

/** Limpia lo que se pega con espacios o guiones y arma la configuración para guardar. */
export function normalizar(c: Configuracion, textos: TextosNumeros): Configuracion {
  return {
    ...c,
    alias: c.alias.trim(),
    cbu: c.cbu.replace(/[\s.-]/g, ""),
    titular: c.titular.trim(),
    banco: c.banco.trim(),
    emailAvisos: c.emailAvisos.trim(),
    telefonoAvisos: c.telefonoAvisos.replace(/[^\d+]/g, ""),
    umbralStockBajo: Number(textos.umbralStockBajo.trim()),
    diaCorteMailClub: Number(textos.diaCorteMailClub.trim()),
  };
}

const entero = (t: string, min: number, max: number) =>
  /^\d{1,3}$/.test(t.trim()) && Number(t) >= min && Number(t) <= max;

/**
 * Lo mínimo para no mandar algo que el servidor va a rechazar, con las mismas reglas del
 * contrato. Recibe la configuración ya normalizada y los textos de los números.
 */
export function revisarConfiguracion(
  c: Configuracion,
  textos: TextosNumeros,
): ErroresConfiguracion {
  const e: ErroresConfiguracion = {};
  const bancarios = [c.alias, c.cbu, c.titular];
  if (bancarios.some(Boolean)) {
    if (!c.alias) e.alias = "Escribí el alias: alias, CBU y titular van los tres juntos.";
    else if (!/^[a-zA-Z0-9.-]{6,20}$/.test(c.alias))
      e.alias = "El alias tiene que tener de 6 a 20 letras, números, puntos o guiones.";
    if (!c.cbu) e.cbu = "Escribí el CBU o CVU: alias, CBU y titular van los tres juntos.";
    else if (!/^\d{22}$/.test(c.cbu))
      e.cbu = `El CBU o CVU tiene 22 números (escribiste ${c.cbu.length}).`;
    else if (!cbuValido(c.cbu))
      e.cbu = "Revisá el CBU o CVU: tiene 22 números pero alguno no coincide.";
    if (!c.titular) e.titular = "Escribí el titular: alias, CBU y titular van los tres juntos.";
  }
  if (c.titular.length > CONFIGURACION.maxTitular)
    e.titular = `El titular puede tener hasta ${CONFIGURACION.maxTitular} letras.`;
  if (c.banco.length > CONFIGURACION.maxBanco)
    e.banco = `El banco puede tener hasta ${CONFIGURACION.maxBanco} letras.`;
  if (c.emailAvisos && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.emailAvisos))
    e.emailAvisos = "Revisá el email: tiene que ser como nombre@ejemplo.com.";
  else if (c.avisosEmail && !c.emailAvisos)
    e.emailAvisos = "Escribí el email para activar los avisos por email.";
  if (c.telefonoAvisos && !/^\+?\d{8,15}$/.test(c.telefonoAvisos))
    e.telefonoAvisos = "Escribí tu número con código de área, por ejemplo 381 555-0100.";
  else if (c.avisosWhatsapp && !c.telefonoAvisos)
    e.telefonoAvisos = "Escribí tu número para activar los avisos por WhatsApp.";
  if (!entero(textos.umbralStockBajo, 0, CONFIGURACION.maxUmbralStockBajo))
    e.umbralStockBajo = `Escribí un número entero de 0 a ${CONFIGURACION.maxUmbralStockBajo}.`;
  if (!entero(textos.diaCorteMailClub, 1, CONFIGURACION.maxDiaCorte))
    e.diaCorteMailClub = `Escribí un día del 1 al ${CONFIGURACION.maxDiaCorte}.`;
  return e;
}
