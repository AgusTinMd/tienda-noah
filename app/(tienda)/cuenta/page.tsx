import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { pedirVerificacionEmail } from "@/app/acciones/cuenta";
import { misDescargas, misPedidos } from "@/app/acciones/mi-cuenta";
import { BotonSalir } from "../_cuenta/BotonSalir";
import { dejarResena } from "@/app/acciones/resenas";
import { MarcoCuenta, MisDescargas, MisPedidos } from "../_cuenta/MiCuenta";
import { ResenasDePedido } from "../_resenas/ResenasDePedido";
import { AvisoConfirmarEmail } from "../_cuenta/Recuperar";
import { leerSesion } from "../datos";
import { hrefIngresar, enlacePanel } from "../navegacion";

export const metadata: Metadata = {
  title: "Mi cuenta",
  robots: { index: false },
};

async function Contenido() {
  const usuario = await leerSesion();
  if (!usuario) redirect(hrefIngresar);
  const [r, d] = await Promise.all([
    misPedidos().catch(() => null),
    misDescargas().catch(() => null),
  ]);
  if (r && !r.ok && r.error === "sin_sesion") redirect(hrefIngresar);
  const pedidos = r?.ok ? r.pedidos : [];

  // Los pedidos hechos sin cuenta se suman recién con el email confirmado.
  const aviso = !usuario.emailVerificado ? (
    <AvisoConfirmarEmail
      usuario={usuario}
      pedir={pedirVerificacionEmail}
      titulo="¿Compraste sin cuenta?"
      texto="Confirmá tu email para ver esos pedidos acá."
      className=""
    />
  ) : null;

  return (
    <MarcoCuenta
      nombre={usuario.nombre}
      activa="pedidos"
      salir={<BotonSalir />}
      panel={usuario.esAdmin ? enlacePanel : undefined}
    >
      {r?.ok ? (
        <MisPedidos
          pedidos={pedidos}
          aviso={aviso}
          resenas={(p) => (
            <ResenasDePedido
              pedidoToken={p.token}
              productos={p.productosParaResenar}
              dejar={dejarResena}
            />
          )}
        />
      ) : (
        <p
          role="alert"
          className="rounded-tarjeta bg-error-claro p-5 font-bold text-error contorno"
        >
          No pudimos cargar tus pedidos. Probá de nuevo en un rato.
        </p>
      )}
      {d?.ok ? (
        <MisDescargas descargas={d.descargas} />
      ) : (
        <p
          role="alert"
          className="rounded-tarjeta bg-error-claro p-5 font-bold text-error contorno"
        >
          No pudimos cargar tus descargas. Probá de nuevo en un rato; también están en la página de
          cada pedido.
        </p>
      )}
    </MarcoCuenta>
  );
}

export default function MiCuenta() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 md:px-8 md:py-12">
      <Suspense fallback={<div aria-busy="true" className="min-h-80" />}>
        <Contenido />
      </Suspense>
    </div>
  );
}
