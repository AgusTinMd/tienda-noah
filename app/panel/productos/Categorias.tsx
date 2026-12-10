"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Boton } from "@/componentes/Boton";
import { Campo } from "@/componentes/Campo";
import { IconoSumar } from "@/componentes/iconos";
import { Dialogo } from "../_piezas/Dialogo";
import { Interruptor } from "../_piezas/Interruptor";
import { ListaOrdenable } from "../_piezas/ListaOrdenable";
import type { CategoriaPanel, ResultadoPanel } from "./tipos";

export interface AccionesCategorias {
  crear: (nombre: string) => Promise<ResultadoPanel<{ categoria: CategoriaPanel }>>;
  renombrar: (id: string, nombre: string) => Promise<ResultadoPanel>;
  cambiarVisible: (id: string, visible: boolean) => Promise<ResultadoPanel>;
  ordenar: (ids: string[]) => Promise<ResultadoPanel>;
  /** Solo para categorías sin productos. */
  borrar: (id: string) => Promise<ResultadoPanel>;
}

type Edicion = { tipo: "nueva" } | { tipo: "renombrar" | "borrar"; categoria: CategoriaPanel };

const contar = (n: number) =>
  n === 0 ? "Sin productos" : n === 1 ? "1 producto" : `${n} productos`;

/**
 * Categorías del menú de la tienda. Cada cambio se guarda en el momento; el orden también,
 * al soltar. Si algo falla, la lista vuelve a como estaba y se muestra el motivo.
 */
export function Categorias({
  categorias,
  acciones,
}: {
  categorias: CategoriaPanel[];
  acciones: AccionesCategorias;
}) {
  const router = useRouter();
  const [lista, setLista] = useState(categorias);
  const [enCurso, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [edicion, setEdicion] = useState<Edicion | null>(null);
  const [nombre, setNombre] = useState("");
  const [errorNombre, setErrorNombre] = useState<string | undefined>();

  /** Aplica el cambio en pantalla y lo guarda; si falla, vuelve atrás. */
  function guardar(nueva: CategoriaPanel[], accion: () => Promise<ResultadoPanel>) {
    const antes = lista;
    setError(null);
    setLista(nueva);
    iniciar(async () => {
      const r = await accion().catch(() => null);
      if (!r || !r.ok) {
        setLista(antes);
        setError(r?.mensaje ?? "No pudimos guardar el cambio. Probá de nuevo.");
        return;
      }
      router.refresh();
    });
  }

  function abrir(e: Edicion) {
    setError(null);
    setErrorNombre(undefined);
    setNombre(e.tipo === "renombrar" ? e.categoria.nombre : "");
    setEdicion(e);
  }

  function enviarNombre() {
    const limpio = nombre.trim();
    if (!limpio) return setErrorNombre("Escribí el nombre.");
    if (!edicion || edicion.tipo === "borrar") return;
    iniciar(async () => {
      if (edicion.tipo === "nueva") {
        const r = await acciones.crear(limpio).catch(() => null);
        if (!r || !r.ok) return setErrorNombre(r?.mensaje ?? "No pudimos crearla. Probá de nuevo.");
        setLista((l) => [...l, r.categoria]);
      } else {
        const id = edicion.categoria.id;
        const r = await acciones.renombrar(id, limpio).catch(() => null);
        if (!r || !r.ok)
          return setErrorNombre(r?.mensaje ?? "No pudimos cambiarla. Probá de nuevo.");
        setLista((l) => l.map((c) => (c.id === id ? { ...c, nombre: limpio } : c)));
      }
      setEdicion(null);
      router.refresh();
    });
  }

  function confirmarBorrado(c: CategoriaPanel) {
    setEdicion(null);
    guardar(
      lista.filter((x) => x.id !== c.id),
      () => acciones.borrar(c.id),
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 pt-5 md:px-10 md:pt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[1.6rem] md:text-4xl">Categorías</h1>
        <Boton icono={<IconoSumar />} onClick={() => abrir({ tipo: "nueva" })}>
          Nueva
        </Boton>
      </div>
      <p className="mt-2 mb-4 leading-relaxed">
        Arrastrá para cambiar el orden del menú de la tienda. El interruptor la muestra u oculta.
      </p>
      <p
        role="alert"
        className="mb-4 rounded-campo bg-error-claro px-4 py-3 font-bold text-error empty:hidden"
      >
        {error}
      </p>

      {lista.length === 0 ? (
        <p className="rounded-tarjeta bg-banda px-5 py-6 text-center">
          Todavía no hay categorías. Sin categorías, la tienda muestra todos los productos juntos.
        </p>
      ) : (
        <ListaOrdenable
          elementos={lista}
          clave={(c) => c.id}
          nombre={(c) => c.nombre}
          cambiar={setLista}
          alSoltar={(finales) => guardar(finales, () => acciones.ordenar(finales.map((c) => c.id)))}
          className="flex flex-col gap-2"
          classNameElemento="rounded-tarjeta bg-fondo"
        >
          {(c, _i, manija) => (
            <div className="flex items-center gap-3 rounded-tarjeta py-2 pr-3 pl-2 contorno-interno">
              {manija}
              <span className="min-w-0 flex-1">
                <span className="block truncate font-extrabold">{c.nombre}</span>
                <span className="flex flex-wrap gap-x-3 text-sm">
                  <span className="text-texto-suave">
                    {contar(c.productos)}
                    {c.visible ? "" : " · oculta"}
                  </span>
                  <button
                    type="button"
                    onClick={() => abrir({ tipo: "renombrar", categoria: c })}
                    className="font-extrabold underline"
                  >
                    Renombrar<span className="sr-only"> {c.nombre}</span>
                  </button>
                  {c.productos === 0 ? (
                    <button
                      type="button"
                      onClick={() => abrir({ tipo: "borrar", categoria: c })}
                      className="font-extrabold text-error underline"
                    >
                      Borrar<span className="sr-only"> {c.nombre}</span>
                    </button>
                  ) : null}
                </span>
              </span>
              <Interruptor
                etiqueta={`Mostrar ${c.nombre} en la tienda`}
                etiquetaOculta
                activo={c.visible}
                deshabilitado={enCurso}
                cambiar={(v) =>
                  guardar(
                    lista.map((x) => (x.id === c.id ? { ...x, visible: v } : x)),
                    () => acciones.cambiarVisible(c.id, v),
                  )
                }
              />
            </div>
          )}
        </ListaOrdenable>
      )}

      <Dialogo
        abierto={edicion !== null && edicion.tipo !== "borrar"}
        alCerrar={() => setEdicion(null)}
        titulo={edicion?.tipo === "renombrar" ? "Renombrar categoría" : "Nueva categoría"}
      >
        <form
          noValidate
          onSubmit={(ev) => {
            ev.preventDefault();
            enviarNombre();
          }}
        >
          <Campo
            etiqueta="Nombre"
            className="mt-4"
            value={nombre}
            onChange={(ev) => setNombre(ev.target.value)}
            error={errorNombre}
            ayuda="Así aparece en el menú de la tienda."
            maxLength={60}
            required
          />
          <div className="mt-5 flex flex-col gap-2 md:flex-row-reverse">
            <Boton type="submit" disabled={enCurso} className="md:flex-1">
              {enCurso
                ? "Guardando…"
                : edicion?.tipo === "renombrar"
                  ? "Guardar"
                  : "Crear categoría"}
            </Boton>
            <Boton variante="contorno" onClick={() => setEdicion(null)} className="md:flex-1">
              Volver
            </Boton>
          </div>
        </form>
      </Dialogo>

      <Dialogo
        abierto={edicion?.tipo === "borrar"}
        alCerrar={() => setEdicion(null)}
        titulo={edicion?.tipo === "borrar" ? `¿Borrar ${edicion.categoria.nombre}?` : ""}
      >
        <p className="mt-2 leading-relaxed">
          No tiene productos. Deja de verse en el menú de la tienda.
        </p>
        <div className="mt-5 flex flex-col gap-2 md:flex-row-reverse">
          <Boton
            onClick={() => edicion?.tipo === "borrar" && confirmarBorrado(edicion.categoria)}
            className="md:flex-1"
          >
            Sí, borrar
          </Boton>
          <Boton variante="contorno" onClick={() => setEdicion(null)} className="md:flex-1">
            Volver
          </Boton>
        </div>
      </Dialogo>
    </div>
  );
}
