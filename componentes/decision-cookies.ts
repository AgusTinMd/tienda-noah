/**
 * La elección del aviso de cookies, guardada en este navegador (localStorage, que no viaja al
 * servidor). Va con una versión: si cambia qué cookies se usan (por ejemplo, al sumar analítica),
 * la versión nueva no coincide con la guardada y el aviso vuelve a salir.
 */
export type DecisionCookies = "todas" | "necesarias";

export const CLAVE_COOKIES = "noah:cookies";

/** Versión del aviso de hoy: solo cookies necesarias, se informa y se cierra con "Entendido". */
export const VERSION_SOLO_NECESARIAS = "necesarias-1";
/** Versión con analítica o publicidad, que piden permiso. Subirla si cambia para qué se usan. */
export const VERSION_CON_OPCIONALES = "opcionales-1";

interface Guardada {
  version: string;
  decision: DecisionCookies;
  /** Cuándo se eligió, en ms. */
  en: number;
}

type Almacen = Pick<Storage, "getItem" | "setItem">;

function almacenDelNavegador(): Almacen | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    // Navegación privada o almacenamiento bloqueado: el aviso sale en cada visita.
    return null;
  }
}

/** La decisión guardada para esta versión del aviso, o null si no hay (o es de otra versión). */
export function leerDecision(
  version: string,
  almacen = almacenDelNavegador(),
): DecisionCookies | null {
  try {
    const crudo = almacen?.getItem(CLAVE_COOKIES);
    if (!crudo) return null;
    const v = JSON.parse(crudo) as Partial<Guardada>;
    if (v.version !== version) return null;
    return v.decision === "todas" || v.decision === "necesarias" ? v.decision : null;
  } catch {
    return null;
  }
}

export function guardarDecision(
  version: string,
  decision: DecisionCookies,
  ahora = Date.now(),
  almacen = almacenDelNavegador(),
) {
  try {
    const valor: Guardada = { version, decision, en: ahora };
    almacen?.setItem(CLAVE_COOKIES, JSON.stringify(valor));
  } catch {
    // Sin lugar o bloqueado: no es grave, el aviso vuelve a salir.
  }
}
