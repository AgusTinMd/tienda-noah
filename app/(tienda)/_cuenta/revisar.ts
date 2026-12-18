import type { CampoCuenta } from "@/app/acciones/tipos";
import { errorDeEmail } from "@/componentes/email";
import { LIMITES_CUENTAS } from "@/core/cuentas/reglas";
import { revisarContraseniaNueva } from "./contrasenia";

/** El primer campo con problemas, en el orden del formulario. El servidor vuelve a revisar todo. */
export type ErrorDeCampo = { campo: CampoCuenta; mensaje: string } | null;

/** Ingresar: el email con la regla para buscar una cuenta (`emailUtilizable`) y la contraseña. */
export function revisarIngreso(datos: { email: string; contrasenia: string }): ErrorDeCampo {
  const email = errorDeEmail(datos.email, { regla: "existente" });
  if (email) return { campo: "email", mensaje: email };
  if (!datos.contrasenia) return { campo: "contrasenia", mensaje: "Escribí tu contraseña." };
  return null;
}

/** Crear cuenta: las mismas reglas que `registrarse` en el servidor. */
export function revisarRegistro(datos: {
  nombre: string;
  email: string;
  contrasenia: string;
}): ErrorDeCampo {
  const nombre = datos.nombre.trim();
  if (!nombre) return { campo: "nombre", mensaje: "Escribí tu nombre." };
  if (nombre.length > LIMITES_CUENTAS.nombreMaximo)
    return {
      campo: "nombre",
      mensaje: `Puede tener hasta ${LIMITES_CUENTAS.nombreMaximo} caracteres.`,
    };
  const email = errorDeEmail(datos.email);
  if (email) return { campo: "email", mensaje: email };
  const contrasenia = revisarContraseniaNueva(datos.contrasenia, datos.contrasenia).contrasenia;
  if (contrasenia) return { campo: "contrasenia", mensaje: contrasenia };
  return null;
}
