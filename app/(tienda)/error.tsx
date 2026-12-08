"use client";

import { useEffect } from "react";
import { Boton } from "@/componentes/Boton";
import { GatoAsomado } from "@/componentes/GatoAsomado";

export default function ErrorTienda({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto max-w-xl px-4 pt-24 pb-10">
      <section className="relative rounded-grande bg-fondo p-6 text-center contorno">
        <GatoAsomado gato="negro" lado="centro" ancho={80} />
        <h1 className="text-3xl">Algo salió mal</h1>
        <p className="mt-3 leading-relaxed">
          No pudimos cargar esta página. Probá de nuevo en un ratito.
        </p>
        <Boton variante="oscuro" className="mt-5" onClick={() => retry()}>
          Probar de nuevo
        </Boton>
      </section>
    </div>
  );
}
