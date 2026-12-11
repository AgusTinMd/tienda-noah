import type { Metadata } from "next";
import Link from "next/link";
import { pedirRecuperacionContrasenia } from "@/app/acciones/cuenta";
import { FormPedirRecuperacion } from "../_cuenta/Recuperar";
import { hrefIngresar } from "../navegacion";

export const metadata: Metadata = {
  title: "Recuperar la contraseña",
  robots: { index: false },
};

export default function Recuperar() {
  return (
    <div className="mx-auto max-w-lg px-4 py-10 md:py-16">
      <section className="rounded-grande bg-fondo p-6 contorno md:p-8">
        <h1 className="text-[1.75rem] md:text-4xl">¿Olvidaste tu contraseña?</h1>
        <p className="mt-2 mb-5 leading-relaxed">
          Escribí el email de tu cuenta y te mandamos un link para elegir una nueva.
        </p>
        <FormPedirRecuperacion pedir={pedirRecuperacionContrasenia} />
      </section>
      <p className="mt-6 text-center">
        ¿Te acordaste?{" "}
        <Link href={hrefIngresar} className="font-extrabold text-texto">
          Volver a ingresar
        </Link>
      </p>
    </div>
  );
}
