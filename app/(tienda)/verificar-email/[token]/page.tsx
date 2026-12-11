import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { confirmarEmail } from "@/app/acciones/cuenta";
import { Boton } from "@/componentes/Boton";
import { LinkVencido } from "../../_cuenta/Recuperar";
import { hrefCuenta } from "../../navegacion";

export const metadata: Metadata = {
  title: "Confirmar el email",
  robots: { index: false },
  referrer: "no-referrer",
};

async function Resultado({ params }: Pick<PageProps<"/verificar-email/[token]">, "params">) {
  const { token } = await params;
  await connection();
  const r = await confirmarEmail(token);
  if (!r.ok) {
    return (
      <>
        <h1 className="text-[1.75rem] md:text-4xl">No pudimos confirmar tu email</h1>
        <div className="mt-4">
          <LinkVencido pedirOtro={false} />
        </div>
        <p className="mt-3 leading-relaxed">
          Entrá a tu cuenta y pedí otro con “Mandarme el link”.
        </p>
        <Boton href={hrefCuenta} className="mt-4">
          Ir a mi cuenta
        </Boton>
      </>
    );
  }
  return (
    <>
      <h1 className="text-[1.75rem] md:text-4xl">Email confirmado</h1>
      <p role="status" className="mt-2 mb-5 leading-relaxed">
        Listo, ya sabemos que ese email es tuyo. Gracias.
      </p>
      <Boton href={hrefCuenta}>Ir a mi cuenta</Boton>
    </>
  );
}

export default function VerificarEmail({ params }: PageProps<"/verificar-email/[token]">) {
  return (
    <div className="mx-auto max-w-lg px-4 py-10 md:py-16">
      <section className="rounded-grande bg-fondo p-6 contorno md:p-8">
        <Suspense fallback={<p aria-busy="true">Confirmando tu email…</p>}>
          <Resultado params={params} />
        </Suspense>
      </section>
    </div>
  );
}
