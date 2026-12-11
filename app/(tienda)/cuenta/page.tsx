import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Boton } from "@/componentes/Boton";
import { pedirVerificacionEmail } from "@/app/acciones/cuenta";
import type { UsuarioActual } from "@/app/acciones/tipos";
import { BotonSalir } from "../_cuenta/BotonSalir";
import { AvisoConfirmarEmail } from "../_cuenta/Recuperar";
import { leerSesion } from "../datos";
import { hrefIngresar } from "../navegacion";

export const metadata: Metadata = {
  title: "Mi cuenta",
  robots: { index: false },
};

const primerNombre = (nombre: string) => nombre.trim().split(/\s+/)[0] || nombre;

async function Contenido() {
  const usuario = await leerSesion();
  if (!usuario) redirect(hrefIngresar);
  // emailVerificado todavía no está en UsuarioActual: hasta que el Backend lo sume, el aviso
  // no aparece (solo se muestra cuando el dato llega y es false).
  const { emailVerificado } = usuario as UsuarioActual & { emailVerificado?: boolean };

  return (
    <>
      <h1 className="text-[1.75rem] md:text-5xl">Hola, {primerNombre(usuario.nombre)}</h1>
      <div className="mt-8 grid gap-6 md:grid-cols-[1fr_16rem]">
        <section aria-labelledby="titulo-datos" className="rounded-grande bg-fondo p-6 contorno">
          <h2 id="titulo-datos" className="text-2xl">
            Mis datos
          </h2>
          <dl className="mt-4 grid gap-3">
            <div>
              <dt className="text-sm font-extrabold">Nombre</dt>
              <dd className="break-words">{usuario.nombre}</dd>
            </div>
            <div>
              <dt className="text-sm font-extrabold">Email</dt>
              <dd className="break-words">{usuario.email}</dd>
            </div>
          </dl>
        </section>
        <div className="flex flex-col gap-3">
          <BotonSalir />
        </div>
        {emailVerificado === false ? (
          <AvisoConfirmarEmail usuario={usuario} pedir={pedirVerificacionEmail} />
        ) : null}
        <section
          aria-labelledby="titulo-pedidos"
          className="rounded-grande bg-banda p-6 contorno md:col-span-2"
        >
          <h2 id="titulo-pedidos" className="text-2xl">
            Mis pedidos
          </h2>
          <p className="mt-2 mb-4">Por ahora, cada pedido se sigue con su link.</p>
          <Boton href="/pedido" variante="contorno">
            Seguir un pedido
          </Boton>
        </section>
      </div>
    </>
  );
}

export default function MiCuenta() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 md:px-8 md:py-16">
      <Suspense fallback={<div aria-busy="true" className="min-h-80" />}>
        <Contenido />
      </Suspense>
    </div>
  );
}
