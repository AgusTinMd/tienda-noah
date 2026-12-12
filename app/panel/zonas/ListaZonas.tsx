"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Boton } from "@/componentes/Boton";
import { nombreEmpresa } from "@/componentes/envio";
import { formatearPrecio } from "@/componentes/formato";
import { IconoAlerta, IconoSumar } from "@/componentes/iconos";
import { Insignia } from "@/componentes/Insignia";
import { Tarjeta } from "@/componentes/Tarjeta";
import { Interruptor } from "../_piezas/Interruptor";
import { ListaOrdenable } from "../_piezas/ListaOrdenable";
import type { AccionesZonas, ZonaPanel } from "./tipos";
import {
  empresasDeZona,
  enLista,
  hrefNuevaZona,
  hrefZona,
  provinciasSinZona,
  resumenProvincias,
} from "./vista";

type Resultado = { ok: true } | { ok: false; mensaje: string };

/**
 * Zonas de envío. Cada cambio (activar, pausar u ordenar) se guarda en el momento; si falla, la
 * lista vuelve a como estaba y se muestra el motivo.
 */
export function ListaZonas({
  zonas: iniciales,
  provinciasSinZona: faltanIniciales,
  acciones,
}: {
  zonas: ZonaPanel[];
  /** Las que calculó el servidor. Después de un cambio, la pantalla las recalcula igual. */
  provinciasSinZona: string[];
  acciones: Pick<AccionesZonas, "activar" | "pausar" | "ordenar">;
}) {
  const router = useRouter();
  const [zonas, setZonas] = useState(iniciales);
  const [enCurso, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const faltan = zonas === iniciales ? faltanIniciales : provinciasSinZona(zonas);

  function guardar(nuevas: ZonaPanel[], accion: () => Promise<Resultado>) {
    const antes = zonas;
    setError(null);
    setZonas(nuevas);
    iniciar(async () => {
      const r = await accion().catch(() => null);
      if (!r || !r.ok) {
        setZonas(antes);
        setError(r?.mensaje ?? "No pudimos guardar el cambio. Probá de nuevo.");
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="mx-auto max-w-4xl px-4 pt-5 md:px-10 md:pt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[1.6rem] md:text-4xl">Zonas de envío</h1>
        <Boton href={hrefNuevaZona} icono={<IconoSumar />}>
          <span className="md:hidden">Nueva</span>
          <span className="hidden md:inline">Nueva zona</span>
        </Boton>
      </div>
      <p className="mt-2 mb-4 leading-relaxed">
        Un precio por pedido y por empresa (Andreani o Correo Argentino), sin importar cuántas cosas
        lleve. Cargalo con el cotizador de cada una.
        {zonas.length > 1
          ? " Arrastrá para elegir cuál gana si dos zonas comparten provincia."
          : null}
      </p>

      <p
        role="alert"
        className="mb-4 rounded-campo bg-error-claro px-4 py-3 font-bold text-error empty:hidden"
      >
        {error}
      </p>

      {faltan.length > 0 ? (
        <Tarjeta tono="acento-claro" className="mb-4 flex gap-3 p-4">
          <span className="shrink-0">
            <IconoAlerta />
          </span>
          <p className="leading-relaxed">
            {faltan.length === 24 ? (
              <>
                <strong>Todavía no hay zonas activas.</strong> Sin zonas, nadie puede comprar con
                envío: solo los productos digitales.
              </>
            ) : (
              <>
                <strong>Faltan provincias:</strong> {enLista(faltan)}{" "}
                {faltan.length === 1 ? "no está" : "no están"} en ninguna zona activa. Desde ahí no
                se puede comprar con envío.
              </>
            )}
          </p>
        </Tarjeta>
      ) : null}

      {zonas.length === 0 ? (
        <Tarjeta tono="banda" className="px-5 py-6 text-center">
          <h2 className="text-xl">Todavía no hay zonas</h2>
          <p className="mt-2 mb-4 leading-relaxed">
            Armá la primera con las provincias y el precio y el plazo de cada empresa.
          </p>
          <Boton href={hrefNuevaZona} icono={<IconoSumar />}>
            Cargar la primera zona
          </Boton>
        </Tarjeta>
      ) : (
        <ListaOrdenable
          elementos={zonas}
          clave={(z) => z.id}
          nombre={(z) => z.nombre}
          cambiar={setZonas}
          alSoltar={(finales) => guardar(finales, () => acciones.ordenar(finales.map((z) => z.id)))}
          className="flex flex-col gap-2"
          classNameElemento="rounded-tarjeta bg-fondo"
        >
          {(z, _i, manija) => (
            <div
              className={`flex items-start gap-3 rounded-tarjeta py-3 pr-3 pl-2 contorno-interno ${z.activa ? "" : "bg-banda"}`}
            >
              {manija}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={hrefZona(z.id)} className="text-lg font-extrabold">
                    {z.nombre}
                  </Link>
                  <Insignia tono={z.activa ? "exito" : "apagado"}>
                    {z.activa ? "Activa" : "Pausada"}
                  </Insignia>
                </div>
                <p className="mt-0.5 text-sm text-texto-suave">
                  {resumenProvincias(z.provincias)}
                  {z.codigosPostales.length > 0
                    ? ` · ${z.codigosPostales.length === 1 ? "1 código postal" : `${z.codigosPostales.length} códigos postales`}`
                    : ""}
                </p>
                <ul className="mt-1">
                  {empresasDeZona(z).map((o) => (
                    <li key={o.empresa}>
                      <span className="text-sm">{nombreEmpresa(o.empresa)}: </span>
                      <strong>{o.costo === 0 ? "Gratis" : formatearPrecio(o.costo)}</strong>
                      {o.plazoEstimado ? (
                        <span className="text-sm text-texto-suave"> · {o.plazoEstimado}</span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
              <Interruptor
                etiqueta={`Zona ${z.nombre} activa`}
                etiquetaOculta
                activo={z.activa}
                deshabilitado={enCurso}
                cambiar={(v) =>
                  guardar(
                    zonas.map((x) => (x.id === z.id ? { ...x, activa: v } : x)),
                    () => (v ? acciones.activar(z.id) : acciones.pausar(z.id)),
                  )
                }
              />
            </div>
          )}
        </ListaOrdenable>
      )}
    </div>
  );
}
