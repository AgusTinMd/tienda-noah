import type { Metadata } from "next";
import Link from "next/link";
import { AvisoPendiente, Dato, EmailContacto } from "../_legales/piezas";
import { FormArrepentimiento } from "../_legales/FormArrepentimiento";
import { hrefCambios } from "../navegacion";

export const metadata: Metadata = {
  title: "Botón de arrepentimiento",
  description: "Pedí la revocación de tu compra dentro de los 10 días, sin dar motivos.",
};

/** Botón de arrepentimiento (Res. 424/2020): sin cuenta, sin motivo y con código de trámite. */
export default function Arrepentimiento() {
  return (
    <div className="mx-auto grid max-w-5xl items-start gap-6 px-4 pt-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:gap-10 md:px-8 md:pt-10">
      <div className="flex flex-col gap-3">
        <h1 className="text-[1.9rem] leading-tight md:text-5xl">Botón de arrepentimiento</h1>
        <p className="leading-relaxed md:text-lg">
          Si compraste y te arrepentiste, tenés <strong>10 días corridos</strong> desde que
          recibiste el pedido (o desde la compra, lo que pase último) para cancelarla, sin dar
          motivos y sin costo.
        </p>
        <ul className="list-disc space-y-1 pl-5 leading-relaxed">
          <li>No hace falta tener cuenta.</li>
          <li>Dentro de las 24 horas te mandamos un código de trámite por email.</li>
          <li>
            <Dato clave="reintegro" />
          </li>
        </ul>
        <p className="text-sm leading-relaxed text-texto-suave">
          Más detalles en <Link href={hrefCambios}>Cambios y devoluciones</Link>. ¿Dudas?{" "}
          <EmailContacto />.
        </p>
        <AvisoPendiente claves={["emailContacto", "reintegro"]} />
      </div>
      <FormArrepentimiento />
    </div>
  );
}
