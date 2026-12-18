import type { Metadata } from "next";
import { FormDePrueba } from "./FormDePrueba";

export const metadata: Metadata = {
  title: "Arrepentimiento (vista previa)",
  robots: { index: false, follow: false },
};

/**
 * El formulario del botón de arrepentimiento con respuestas simuladas (sin base). Email que
 * empieza con "rechazado": el servidor marca el campo; con "limite": demasiados intentos.
 */
export default function VistaArrepentimiento() {
  return (
    <div className="mx-auto max-w-xl px-4 py-8">
      <FormDePrueba />
    </div>
  );
}
