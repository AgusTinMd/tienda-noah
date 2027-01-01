import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { pedirVerificacionEmail } from "@/app/acciones/cuenta";
import { cambiarContraseniaCuenta, cambiarNombreCuenta } from "@/app/acciones/mi-cuenta";
import { BotonSalir } from "../../_cuenta/BotonSalir";
import { FormMisDatos } from "../../_cuenta/FormMisDatos";
import { MarcoCuenta } from "../../_cuenta/MiCuenta";
import { AvisoConfirmarEmail } from "../../_cuenta/Recuperar";
import { leerSesion } from "../../datos";
import { enlacePanel, hrefIngresar } from "../../navegacion";

export const metadata: Metadata = {
  title: "Mis datos",
  robots: { index: false },
};

async function Contenido() {
  const usuario = await leerSesion();
  if (!usuario) redirect(hrefIngresar);
  return (
    <MarcoCuenta
      nombre={usuario.nombre}
      activa="datos"
      panel={usuario.esAdmin ? enlacePanel : undefined}
      salir={<BotonSalir />}
      aviso={
        !usuario.emailVerificado ? (
          <AvisoConfirmarEmail usuario={usuario} pedir={pedirVerificacionEmail} className="" />
        ) : null
      }
    >
      <div className="max-w-xl">
        <FormMisDatos
          nombre={usuario.nombre}
          email={usuario.email}
          tieneContrasenia={usuario.tieneContrasenia}
          acciones={{
            cambiarNombre: cambiarNombreCuenta,
            cambiarContrasenia: cambiarContraseniaCuenta,
          }}
        />
      </div>
    </MarcoCuenta>
  );
}

export default function MisDatos() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 md:px-8 md:py-12">
      <Suspense fallback={<div aria-busy="true" className="min-h-80" />}>
        <Contenido />
      </Suspense>
    </div>
  );
}
