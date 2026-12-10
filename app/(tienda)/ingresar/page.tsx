import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ingresoConGoogleDisponible } from "@/app/acciones/cuenta";
import { mensajeErrorIngreso } from "@/app/acciones/mensajes";
import { BotonGoogle, SeparadorEmail } from "../_cuenta/BotonGoogle";
import { FormCrearCuenta, FormIngresar } from "../_cuenta/FormCuenta";
import { destinoSeguro } from "@/componentes/navegacion";
import { leerSesion } from "../datos";
import { hrefCuenta } from "../navegacion";

export const metadata: Metadata = {
  title: "Ingresar",
  robots: { index: false },
};

const tarjeta = "rounded-grande p-6 contorno md:p-8";

async function Formularios({
  searchParams,
}: {
  searchParams: PageProps<"/ingresar">["searchParams"];
}) {
  const [usuario, google, parametros] = await Promise.all([
    leerSesion(),
    ingresoConGoogleDisponible(),
    searchParams,
  ]);
  const destino = destinoSeguro(parametros.volver, hrefCuenta);
  if (usuario) redirect(destino);
  const errorGoogle = mensajeErrorIngreso(
    typeof parametros.error === "string" ? parametros.error : null,
  );

  return (
    <>
      {errorGoogle ? (
        <p
          role="alert"
          className="mb-6 rounded-campo bg-error-claro px-4 py-3 text-sm font-bold text-error"
        >
          {errorGoogle}
        </p>
      ) : null}
      <div className="grid items-start gap-6 md:grid-cols-2 md:gap-8">
        <section aria-labelledby="titulo-ingresar" className={`${tarjeta} bg-fondo`}>
          <h1 id="titulo-ingresar" className="text-[1.75rem] md:text-4xl">
            Ingresá
          </h1>
          <p className="mt-1 mb-5">Si ya tenés cuenta en la tienda.</p>
          {google ? (
            <>
              <BotonGoogle texto="Continuar con Google" destino={destino} />
              <SeparadorEmail />
            </>
          ) : null}
          <FormIngresar destino={destino} />
        </section>
        <section aria-labelledby="titulo-crear" className={`${tarjeta} bg-banda`}>
          <h2 id="titulo-crear" className="text-[1.75rem] md:text-4xl">
            Creá tu cuenta
          </h2>
          <p className="mt-1 mb-5">Te lleva un minuto.</p>
          {google ? (
            <>
              <BotonGoogle texto="Crear con Google" destino={destino} />
              <SeparadorEmail />
            </>
          ) : null}
          <FormCrearCuenta destino={destino} />
        </section>
      </div>
    </>
  );
}

export default function PaginaIngresar({ searchParams }: PageProps<"/ingresar">) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 md:px-8 md:py-16">
      <Suspense fallback={<div aria-busy="true" className="min-h-[32rem]" />}>
        <Formularios searchParams={searchParams} />
      </Suspense>
      <p className="mt-8 text-center">
        Para comprar no hace falta cuenta.{" "}
        <Link href="/pedido" className="font-extrabold text-texto">
          Seguí tu pedido con su link
        </Link>
        .
      </p>
    </div>
  );
}
