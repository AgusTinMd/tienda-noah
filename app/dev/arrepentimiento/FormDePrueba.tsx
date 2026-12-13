"use client";

import { FormArrepentimiento } from "@/app/(tienda)/_legales/FormArrepentimiento";
import type { DatosArrepentimiento, ResultadoArrepentimiento } from "@/app/acciones/tipos";

/**
 * Respuestas simuladas del servidor: un email que empieza con "rechazado" vuelve con el campo
 * marcado, "limite" con demasiados intentos, y el resto con un código.
 */
async function enviar(datos: DatosArrepentimiento): Promise<ResultadoArrepentimiento> {
  await new Promise((r) => setTimeout(r, 500));
  if (datos.email.startsWith("rechazado"))
    return {
      ok: false,
      error: "datos_invalidos",
      campo: "email",
      mensaje:
        "Revisá el email: tiene que ser el que usaste en la compra, por ejemplo nombre@gmail.com.",
    };
  if (datos.email.startsWith("limite"))
    return {
      ok: false,
      error: "demasiados_intentos",
      mensaje: "Hiciste muchos pedidos seguidos. Probá de nuevo en un rato.",
    };
  return { ok: true, codigo: "ARR-7K3M9QX2" };
}

export function FormDePrueba() {
  return <FormArrepentimiento enviar={enviar} />;
}
