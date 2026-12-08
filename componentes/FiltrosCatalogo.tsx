"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition, type FormEvent } from "react";
import type { Categoria } from "@/core/catalogo/tipos";
import { unir } from "./clases";
import { CampoSelector } from "./Campo";
import { ORDENES, urlTienda, type FiltrosUrl } from "./filtros-catalogo";
import { IconoBuscar } from "./iconos";

const chip =
  "inline-flex min-h-10 shrink-0 cursor-pointer items-center rounded-full bg-fondo px-4 text-sm font-extrabold contorno-interno " +
  "hover:bg-banda has-[:checked]:bg-oscuro has-[:checked]:text-sobre-oscuro has-[:focus-visible]:anillo-foco";

const opcionLista =
  "flex min-h-10 cursor-pointer items-center gap-2.5 text-[15px] has-[:focus-visible]:anillo-foco rounded-lg";

/**
 * Búsqueda, categorías, formato, disponibilidad y orden de la tienda. Es un formulario GET:
 * sin JavaScript igual funciona; con JavaScript aplica cada cambio al momento y deja la URL limpia.
 */
export function FiltrosCatalogo({
  categorias,
  filtros,
  accion = "/tienda",
  className,
}: {
  categorias: Pick<Categoria, "slug" | "nombre">[];
  filtros: FiltrosUrl;
  accion?: string;
  className?: string;
}) {
  const router = useRouter();
  const [cargando, iniciar] = useTransition();
  const [panelAbierto, setPanelAbierto] = useState(false);
  const id = useId();
  const idPanel = `${id}-panel`;

  function aplicar(formulario: HTMLFormElement) {
    const datos = new FormData(formulario);
    const leer = (clave: string) => String(datos.get(clave) ?? "").trim();
    const url = urlTienda(
      {
        categoria: leer("categoria"),
        q: leer("q"),
        formato: leer("formato") as FiltrosUrl["formato"],
        disponibles: leer("disponibles") === "1" ? "1" : "",
        orden: (leer("orden") || "destacados") as FiltrosUrl["orden"],
      },
      accion,
    );
    iniciar(() => router.push(url, { scroll: false }));
  }

  function alEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setPanelAbierto(false);
    aplicar(evento.currentTarget);
  }

  return (
    <form
      role="search"
      aria-label="Buscar y filtrar productos"
      aria-busy={cargando}
      action={accion}
      method="get"
      onSubmit={alEnviar}
      onChange={(evento) => {
        // La búsqueda se aplica al apretar Enter o el botón; el resto, al cambiar.
        if ((evento.target as unknown as HTMLInputElement).name !== "q")
          aplicar(evento.currentTarget);
      }}
      className={unir("flex flex-col gap-4", className)}
    >
      <div className="relative">
        <label htmlFor={`${id}-q`} className="sr-only">
          Buscar
        </label>
        <input
          id={`${id}-q`}
          type="search"
          name="q"
          defaultValue={filtros.q}
          placeholder="Buscar stickers, prints y más"
          autoComplete="off"
          className="min-h-12 w-full rounded-full border-2 border-contorno bg-fondo pr-12 pl-4 text-base placeholder:text-texto-suave"
        />
        <button
          type="submit"
          aria-label="Buscar"
          className="absolute top-1/2 right-1 flex size-10 -translate-y-1/2 items-center justify-center rounded-full text-texto hover:bg-banda"
        >
          <IconoBuscar />
        </button>
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-extrabold max-lg:sr-only">Categoría</legend>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:px-0">
          {[{ slug: "", nombre: "Todo" }, ...categorias].map((categoria) => (
            <label key={categoria.slug || "todo"} className={chip}>
              <input
                type="radio"
                name="categoria"
                value={categoria.slug}
                defaultChecked={filtros.categoria === categoria.slug}
                className="sr-only"
              />
              {categoria.nombre}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex items-end gap-2 lg:flex-col lg:items-stretch lg:gap-4">
        <button
          type="button"
          aria-expanded={panelAbierto}
          aria-controls={idPanel}
          onClick={() => setPanelAbierto((abierto) => !abierto)}
          className="inline-flex min-h-12 items-center rounded-full bg-fondo px-4 text-sm font-extrabold contorno-interno hover:bg-banda lg:hidden"
        >
          Filtrar
        </button>
        <CampoSelector
          etiqueta="Ordenar por"
          name="orden"
          defaultValue={filtros.orden}
          opciones={ORDENES.map((orden) => ({ valor: orden.valor, texto: orden.texto }))}
          className="flex-1 lg:order-last"
        />
      </div>

      <div
        id={idPanel}
        className={unir(
          "flex-col gap-4 rounded-tarjeta bg-banda p-4 lg:flex lg:bg-transparent lg:p-0",
          panelAbierto ? "flex" : "hidden",
        )}
      >
        <fieldset>
          <legend className="mb-1 text-sm font-extrabold">Formato</legend>
          {[
            { valor: "", texto: "Todos" },
            { valor: "fisico", texto: "Físico, por correo" },
            { valor: "digital", texto: "Digital, en PNG" },
          ].map((opcion) => (
            <label key={opcion.valor || "todos"} className={opcionLista}>
              <input
                type="radio"
                name="formato"
                value={opcion.valor}
                defaultChecked={filtros.formato === opcion.valor}
                className="size-5 accent-oscuro"
              />
              {opcion.texto}
            </label>
          ))}
        </fieldset>
        <fieldset>
          <legend className="mb-1 text-sm font-extrabold">Disponibilidad</legend>
          <label className={opcionLista}>
            <input
              type="checkbox"
              name="disponibles"
              value="1"
              defaultChecked={filtros.disponibles === "1"}
              className="size-5 accent-oscuro"
            />
            Ocultar agotados
          </label>
        </fieldset>
        <button
          type="submit"
          className="min-h-11 rounded-full bg-oscuro px-4 text-sm font-extrabold text-sobre-oscuro lg:hidden"
        >
          Ver resultados
        </button>
      </div>
    </form>
  );
}
