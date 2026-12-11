"use client";

import { useRef } from "react";
import { Boton } from "@/componentes/Boton";
import { IconoArchivo, IconoCerrar, IconoSumar } from "@/componentes/iconos";
import { tamanio } from "../productos/vista";

/** Lo que aceptan los archivos digitales (productos y mail club): PNG, JPG, WebP, PDF o ZIP. */
export const TIPOS_ARCHIVO = "image/png,image/jpeg,image/webp,application/pdf,application/zip,.zip";

export interface ArchivoEnLista {
  id: string;
  nombre: string;
  tamanioBytes: number | null;
  enPedidos: number;
}

/**
 * Lista de archivos digitales con "Agregar archivo" y la cruz para quitar. Solo muestra: subir y
 * quitar los hace la pantalla (productos o mail club) con sus acciones.
 */
export function ArchivosDigitales<A extends ArchivoEnLista>({
  archivos,
  sePuedeQuitar,
  alElegir,
  alQuitar,
  ocupado,
  subiendo,
  error,
  ayuda = "PNG, JPG, WebP, PDF o ZIP de hasta 50 MB. Se descargan todos juntos. Un archivo que ya está en pedidos no se puede quitar.",
  sinArchivos = "Sin archivos, el formato digital no se vende.",
  inactivo = false,
}: {
  archivos: A[];
  sePuedeQuitar: (archivo: A) => boolean;
  alElegir: (lista: FileList) => void;
  alQuitar: (archivo: A) => void;
  /** Hay otra acción en curso: se desactivan los botones. */
  ocupado: boolean;
  /** La subida está en curso: el botón dice "Subiendo…". */
  subiendo: boolean;
  error?: string;
  ayuda?: string;
  sinArchivos?: string;
  /** Sin botón para agregar (por ejemplo, una edición cerrada). */
  inactivo?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      {archivos.length > 0 ? (
        <ul className="flex flex-col gap-1.5">
          {archivos.map((a) => (
            <li
              key={a.id}
              className="flex min-h-12 items-center gap-2.5 rounded-campo py-1 pr-1 pl-3 contorno-interno"
            >
              <IconoArchivo />
              <span className="min-w-0 flex-1 text-sm">
                <span className="block truncate font-extrabold">{a.nombre}</span>
                <span className="text-texto-suave">
                  {tamanio(a.tamanioBytes)}
                  {a.enPedidos > 0
                    ? ` · en ${a.enPedidos === 1 ? "1 pedido" : `${a.enPedidos} pedidos`}`
                    : ""}
                </span>
              </span>
              {sePuedeQuitar(a) ? (
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() => alQuitar(a)}
                  aria-label={`Quitar ${a.nombre}`}
                  className="flex size-11 items-center justify-center rounded-full hover:bg-banda"
                >
                  <IconoCerrar tamano={18} />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {inactivo ? null : (
        <>
          <input
            ref={input}
            type="file"
            accept={TIPOS_ARCHIVO}
            multiple
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(ev) => {
              if (ev.target.files?.length) alElegir(ev.target.files);
              ev.target.value = "";
            }}
          />
          <Boton
            variante="contorno"
            tamano="chico"
            icono={<IconoSumar />}
            onClick={() => input.current?.click()}
            disabled={ocupado}
            ancho
          >
            {subiendo ? "Subiendo…" : "Agregar archivo"}
          </Boton>
        </>
      )}
      {error ? (
        <p role="alert" className="text-sm font-bold text-error">
          {error}
        </p>
      ) : null}
      <p
        className={`text-sm ${archivos.length === 0 ? "font-bold text-error" : "text-texto-suave"}`}
      >
        {archivos.length === 0 ? sinArchivos : ayuda}
      </p>
    </>
  );
}
