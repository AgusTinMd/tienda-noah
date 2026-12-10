"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Boton } from "@/componentes/Boton";
import { IconoProductos } from "@/componentes/iconos";
import { ListaOrdenable } from "../_piezas/ListaOrdenable";
import type { FilaProductoPanel, ResultadoPanel } from "./tipos";
import { hrefProductos } from "./vista";

type Item = Pick<FilaProductoPanel, "id" | "nombre" | "portada" | "visible">;

/** Pantalla para elegir en qué orden se ven los productos en la tienda. */
export function OrdenProductos({
  productos,
  guardar,
}: {
  productos: Item[];
  guardar: (ids: string[]) => Promise<ResultadoPanel>;
}) {
  const router = useRouter();
  const [lista, setLista] = useState(productos);
  const [enCurso, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const cambio = lista.some((p, i) => p.id !== productos[i]?.id);

  function enviar() {
    setError(null);
    setAviso(null);
    iniciar(async () => {
      const r = await guardar(lista.map((p) => p.id)).catch(() => null);
      if (!r || !r.ok)
        return setError(r?.mensaje ?? "No pudimos guardar el orden. Probá de nuevo.");
      setAviso("Listo: la tienda ya muestra este orden.");
      router.refresh();
    });
  }

  const botonGuardar = (
    <Boton onClick={enviar} disabled={enCurso || !cambio}>
      {enCurso ? "Guardando…" : "Guardar orden"}
    </Boton>
  );

  return (
    <div className="mx-auto max-w-3xl px-4 pt-4 md:px-10 md:pt-8">
      <Link href={hrefProductos()} className="text-sm font-extrabold">
        ← Productos
      </Link>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-[1.75rem] md:text-4xl">Ordenar productos</h1>
        <div className="hidden md:block">{botonGuardar}</div>
      </div>
      <p className="mt-2 mb-4 leading-relaxed">
        Arrastrá para elegir en qué orden se ven en la tienda. Con teclado: Espacio en la manija y
        después las flechas.
      </p>
      <p
        aria-live="polite"
        className="mb-4 rounded-campo bg-retrato px-4 py-3 font-bold empty:hidden"
      >
        {aviso}
      </p>
      <p
        role="alert"
        className="mb-4 rounded-campo bg-error-claro px-4 py-3 font-bold text-error empty:hidden"
      >
        {error}
      </p>

      <ListaOrdenable
        elementos={lista}
        clave={(p) => p.id}
        nombre={(p) => p.nombre}
        cambiar={setLista}
        className="flex flex-col gap-2"
        classNameElemento="rounded-tarjeta bg-fondo"
      >
        {(p, i, manija) => (
          <div className="flex items-center gap-3 rounded-tarjeta py-2 pr-3 pl-2 contorno-interno">
            {manija}
            {p.portada ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.portada} alt="" className="size-11 rounded-campo object-cover" />
            ) : (
              <span className="flex size-11 items-center justify-center rounded-campo bg-banda">
                <IconoProductos />
              </span>
            )}
            <span className="min-w-0 flex-1 truncate font-extrabold">{p.nombre}</span>
            {!p.visible ? <span className="text-sm text-texto-suave">Oculto</span> : null}
            <span className="w-6 text-right text-sm text-texto-suave" aria-hidden="true">
              {i + 1}
            </span>
          </div>
        )}
      </ListaOrdenable>

      <div className="sticky bottom-[calc(4.6rem+env(safe-area-inset-bottom))] z-30 -mx-4 mt-4 border-t-2 border-banda bg-fondo px-4 py-3 md:hidden">
        <div className="flex [&>*]:flex-1">{botonGuardar}</div>
      </div>
    </div>
  );
}
