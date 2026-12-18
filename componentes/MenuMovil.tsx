"use client";

import Link from "next/link";
import { EnlaceNavegacion } from "./EnlaceNavegacion";
import { useRef, type ReactNode } from "react";
import { IconoCerrar, IconoFlecha, IconoMenu } from "./iconos";
import type { EnlaceCuenta, EnlaceNav } from "./Encabezado";

/**
 * Menú del celular. Usa <dialog> modal: atrapa el foco, se cierra con Escape y devuelve el foco
 * al botón que lo abrió.
 */
export function MenuMovil({
  nombre,
  enlaces,
  cuenta,
  panel,
  salir,
}: {
  nombre: string;
  enlaces: EnlaceNav[];
  cuenta?: EnlaceCuenta;
  /** Enlace al panel: solo para una cuenta de administración. */
  panel?: EnlaceCuenta;
  salir?: ReactNode;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const cerrar = () => dialogo.current?.close();

  return (
    <>
      <button
        type="button"
        aria-label="Abrir menú"
        aria-haspopup="dialog"
        onClick={() => dialogo.current?.showModal()}
        className="flex size-11 items-center justify-center rounded-full text-texto md:hidden"
      >
        <IconoMenu />
      </button>
      <dialog
        ref={dialogo}
        aria-label="Menú"
        className="m-0 h-dvh max-h-none w-full max-w-sm bg-fondo p-0 text-texto backdrop:bg-oscuro/40 open:flex open:flex-col"
        onClick={(evento) => {
          // Un clic en el fondo oscuro (fuera del panel) cierra el menú.
          if (evento.target === evento.currentTarget) cerrar();
        }}
      >
        <div className="flex items-center justify-between border-b-[2.5px] border-contorno px-4 py-3">
          <span className="font-titulos text-xl font-bold">{nombre}</span>
          <button
            type="button"
            aria-label="Cerrar menú"
            onClick={cerrar}
            className="flex size-11 items-center justify-center rounded-full"
          >
            <IconoCerrar />
          </button>
        </div>
        <nav aria-label="Principal" className="flex-1 overflow-y-auto px-5 py-2">
          <ul>
            {enlaces.map((enlace) => (
              <li key={enlace.href}>
                <EnlaceNavegacion
                  href={enlace.href}
                  onClick={cerrar}
                  activo={enlace.activo}
                  className="flex min-h-12 items-center justify-between border-b-2 border-banda text-lg font-extrabold text-texto no-underline aria-[current=page]:text-comprar"
                >
                  {enlace.texto}
                  <IconoFlecha />
                </EnlaceNavegacion>
              </li>
            ))}
          </ul>
        </nav>
        {cuenta ? (
          <div className="flex flex-col items-center gap-2 p-4">
            {panel ? (
              <Link
                href={panel.href}
                onClick={cerrar}
                className="flex min-h-12 w-full items-center justify-center rounded-full bg-oscuro font-extrabold text-sobre-oscuro no-underline"
              >
                {panel.texto}
              </Link>
            ) : null}
            <Link
              href={cuenta.href}
              onClick={cerrar}
              className="flex min-h-12 w-full items-center justify-center rounded-full font-extrabold text-texto no-underline contorno-interno"
            >
              {cuenta.texto}
            </Link>
            {salir}
          </div>
        ) : null}
      </dialog>
    </>
  );
}
