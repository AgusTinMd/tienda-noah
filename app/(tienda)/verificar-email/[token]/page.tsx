import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { confirmarEmail, revisarLinkConfirmarEmail } from "@/app/acciones/cuenta";
import { ConfirmacionVencida, ConfirmarEmail } from "../../_cuenta/ConfirmarEmail";

export const metadata: Metadata = {
  title: "Confirmar el email",
  robots: { index: false },
  referrer: "no-referrer",
};

/**
 * Al abrir solo se revisa el link, sin gastarlo: lo gasta el botón "Confirmar mi email". Así un
 * escáner de links del correo que abra la página primero no lo invalida.
 */
async function Contenido({ params }: Pick<PageProps<"/verificar-email/[token]">, "params">) {
  const { token } = await params;
  await connection();
  const r = await revisarLinkConfirmarEmail(token);
  if (!r.ok) return <ConfirmacionVencida />;
  return <ConfirmarEmail token={token} confirmar={confirmarEmail} />;
}

export default function VerificarEmail({ params }: PageProps<"/verificar-email/[token]">) {
  return (
    <div className="mx-auto max-w-lg px-4 py-10 md:py-16">
      <section className="rounded-grande bg-fondo p-6 contorno md:p-8">
        <Suspense fallback={<p aria-busy="true">Revisando el link…</p>}>
          <Contenido params={params} />
        </Suspense>
      </section>
    </div>
  );
}
