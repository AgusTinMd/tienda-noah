import type { Metadata } from "next";
import { Suspense } from "react";
import { restablecerContrasenia } from "@/app/acciones/cuenta";
import { FormRestablecer } from "../../_cuenta/Recuperar";

export const metadata: Metadata = {
  title: "Elegí una contraseña nueva",
  robots: { index: false },
  // El token va en la URL: que no salga en el Referer hacia otros sitios.
  referrer: "no-referrer",
};

async function Formulario({ params }: Pick<PageProps<"/recuperar/[token]">, "params">) {
  const { token } = await params;
  return <FormRestablecer token={token} restablecer={restablecerContrasenia} />;
}

export default function ElegirContrasenia({ params }: PageProps<"/recuperar/[token]">) {
  return (
    <div className="mx-auto max-w-lg px-4 py-10 md:py-16">
      <section className="rounded-grande bg-fondo p-6 contorno md:p-8">
        <h1 className="text-[1.75rem] md:text-4xl">Elegí una contraseña nueva</h1>
        <p className="mt-2 mb-5 leading-relaxed">Cuando la guardes, entrás directo a tu cuenta.</p>
        <Suspense fallback={<div aria-busy="true" className="min-h-48" />}>
          <Formulario params={params} />
        </Suspense>
      </section>
    </div>
  );
}
