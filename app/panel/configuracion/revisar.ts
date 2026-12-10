import type { CampoConfiguracion, ConfiguracionPanel } from "./tipos";

export type ErroresConfiguracion = Partial<Record<CampoConfiguracion, string>>;

const soloDigitos = (t: string) => t.replace(/[\s.-]/g, "");

/** Limpia lo que se pega con espacios o guiones: CBU y teléfono quedan solo con números. */
export function normalizar(c: ConfiguracionPanel): ConfiguracionPanel {
  return {
    transferencia: {
      alias: c.transferencia.alias.trim(),
      cbu: soloDigitos(c.transferencia.cbu),
      titular: c.transferencia.titular.trim(),
      banco: c.transferencia.banco.trim(),
    },
    avisos: {
      email: c.avisos.email.trim(),
      whatsapp: c.avisos.whatsapp,
      telefono: c.avisos.telefono.replace(/[^\d+]/g, ""),
    },
    umbralStockBajo: c.umbralStockBajo,
  };
}

/**
 * Lo mínimo para no mandar algo que el servidor va a rechazar; las reglas de verdad las
 * aplica el servidor. Recibe la configuración ya normalizada y el texto del umbral.
 */
export function revisarConfiguracion(
  c: ConfiguracionPanel,
  textoUmbral: string,
): ErroresConfiguracion {
  const e: ErroresConfiguracion = {};
  const { alias, cbu, titular } = c.transferencia;
  if (!alias) e.alias = "Escribí el alias.";
  else if (!/^[a-zA-Z0-9.-]{6,20}$/.test(alias))
    e.alias = "El alias tiene de 6 a 20 letras, números, puntos o guiones.";
  if (!cbu) e.cbu = "Escribí el CBU o CVU.";
  else if (!/^\d{22}$/.test(cbu))
    e.cbu = `El CBU o CVU tiene 22 números (escribiste ${cbu.length}).`;
  if (!titular) e.titular = "Escribí el nombre del titular de la cuenta.";
  if (c.avisos.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.avisos.email))
    e.email = "Revisá el email: tiene que ser como nombre@ejemplo.com.";
  if (c.avisos.whatsapp && !/^\+?\d{8,15}$/.test(c.avisos.telefono))
    e.telefono = "Escribí tu número con código de área, por ejemplo 381 555-0100.";
  if (!/^\d{1,3}$/.test(textoUmbral.trim()))
    e.umbralStockBajo = "Escribí un número entero, por ejemplo 3.";
  return e;
}
