"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import { Boton } from "@/componentes/Boton";
import { Campo } from "@/componentes/Campo";
import { ElegirPuntaje } from "@/componentes/ElegirPuntaje";
import { Estrellas } from "@/componentes/Estrellas";
import {
  estadoResenaTexto,
  primerNombre,
  revisarResena,
  TOPES_RESENA,
  type CampoResena,
  type MiResena as DatosMiResena,
  type ResultadoDejarResena,
} from "@/componentes/resenas";

const FALLA = "Algo falló de nuestro lado. Probá de nuevo en un rato.";

type Propia = NonNullable<DatosMiResena["resena"]>;

type Dejar = (datos: {
  productoId: string;
  puntaje: number;
  texto: string;
  nombre: string;
}) => Promise<ResultadoDejarResena>;

/**
 * "Tu reseña", en la ficha del producto: la propia con su estado (en revisión, publicada o no
 * publicada con el motivo) o el botón para dejarla. El formulario solo aparece con
 * `puedeResenar`; mandarla de nuevo la reemplaza y vuelve a revisión.
 */
export function MiResena({
  productoId,
  inicial,
  nombreCuenta,
  dejar,
}: {
  productoId: string;
  inicial: DatosMiResena;
  /** El nombre de la cuenta: se propone el primero como nombre visible. */
  nombreCuenta: string;
  dejar: Dejar;
}) {
  const [propia, setPropia] = useState<Propia | null>(inicial.resena);
  const [editando, setEditando] = useState(false);
  const [recienMandada, setRecienMandada] = useState(false);

  if (!propia && !inicial.puedeResenar) return null;

  return (
    <div className="mt-4 max-w-xl rounded-tarjeta bg-banda p-4 md:p-5">
      <h3 className="text-xl">Tu reseña</h3>
      {editando || !propia ? (
        <FormResena
          productoId={productoId}
          inicial={propia}
          nombreSugerido={primerNombre(nombreCuenta)}
          abierto={editando}
          alAbrir={() => setEditando(true)}
          alCancelar={propia ? () => setEditando(false) : undefined}
          dejar={dejar}
          alMandar={(r) => {
            setPropia(r);
            setEditando(false);
            setRecienMandada(true);
          }}
        />
      ) : (
        <div className="mt-2">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Estrellas puntaje={propia.puntaje} />
            <strong className="break-words">{propia.nombre}</strong>
          </p>
          {propia.texto ? (
            <p className="mt-1 leading-relaxed break-words whitespace-pre-line">{propia.texto}</p>
          ) : null}
          <p role="status" className="mt-3 font-extrabold">
            {recienMandada && propia.estado === "pendiente"
              ? "¡Gracias! La vamos a revisar antes de publicarla."
              : estadoResenaTexto[propia.estado]}
          </p>
          {propia.estado === "rechazada" && propia.motivoRechazo ? (
            <p className="mt-1 text-sm leading-relaxed break-words">
              Motivo: {propia.motivoRechazo}
            </p>
          ) : null}
          {inicial.puedeResenar ? (
            <Boton
              type="button"
              variante="contorno"
              tamano="chico"
              className="mt-3"
              onClick={() => setEditando(true)}
            >
              Cambiar mi reseña
            </Boton>
          ) : null}
        </div>
      )}
    </div>
  );
}

function FormResena({
  productoId,
  inicial,
  nombreSugerido,
  abierto,
  alAbrir,
  alCancelar,
  dejar,
  alMandar,
}: {
  productoId: string;
  inicial: Propia | null;
  nombreSugerido: string;
  abierto: boolean;
  alAbrir: () => void;
  alCancelar?: () => void;
  dejar: Dejar;
  alMandar: (resena: Propia) => void;
}) {
  const id = useId();
  const [puntaje, setPuntaje] = useState<number | null>(inicial?.puntaje ?? null);
  const [texto, setTexto] = useState(inicial?.texto ?? "");
  const [nombre, setNombre] = useState(inicial?.nombre ?? nombreSugerido);
  const [errores, setErrores] = useState<Partial<Record<CampoResena, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [enCurso, iniciar] = useTransition();

  if (!abierto) {
    return (
      <>
        <p className="mt-1 leading-relaxed">Lo compraste: contá qué te pareció.</p>
        <Boton type="button" className="mt-3" onClick={alAbrir}>
          Dejar una reseña
        </Boton>
      </>
    );
  }

  function alEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const enfocar = (e: Partial<Record<CampoResena, string>>) =>
      requestAnimationFrame(() => {
        const destino = e.puntaje
          ? formulario.querySelector<HTMLElement>('input[type="radio"]')
          : formulario.querySelector<HTMLElement>('[aria-invalid="true"]');
        destino?.focus();
      });
    setError(null);
    const e = revisarResena({ puntaje, texto, nombre });
    setErrores(e);
    if (Object.keys(e).length > 0 || !puntaje) return enfocar(e);
    iniciar(async () => {
      const r = await dejar({
        productoId,
        puntaje,
        texto: texto.trim(),
        nombre: nombre.trim(),
      }).catch(() => null);
      if (!r) return setError(FALLA);
      if (!r.ok) {
        if (r.campo) {
          const delServidor = { [r.campo]: r.mensaje };
          setErrores(delServidor);
          enfocar(delServidor);
        } else setError(r.mensaje);
        return;
      }
      alMandar(r.resena);
    });
  }

  return (
    <form onSubmit={alEnviar} noValidate className="mt-2 flex flex-col gap-4">
      <ElegirPuntaje valor={puntaje} alCambiar={setPuntaje} error={errores.puntaje} />
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-texto`} className="text-sm font-extrabold">
          ¿Qué te pareció? <span className="font-semibold text-texto-suave">(opcional)</span>
        </label>
        <textarea
          id={`${id}-texto`}
          value={texto}
          onChange={(ev) => setTexto(ev.target.value)}
          rows={4}
          maxLength={TOPES_RESENA.texto}
          aria-invalid={errores.texto ? true : undefined}
          aria-describedby={errores.texto ? `${id}-error` : undefined}
          className="w-full rounded-campo border-2 border-contorno bg-fondo px-3.5 py-2.5 text-base aria-[invalid=true]:border-error aria-[invalid=true]:bg-error-claro"
        />
        {errores.texto ? (
          <p id={`${id}-error`} className="text-sm font-bold text-error">
            {errores.texto}
          </p>
        ) : null}
      </div>
      <Campo
        etiqueta="Nombre que se ve"
        value={nombre}
        onChange={(ev) => setNombre(ev.target.value)}
        maxLength={TOPES_RESENA.nombre}
        autoComplete="given-name"
        required
        error={errores.nombre}
        ayuda="Se publica con este nombre, después de que Noah la revise."
      />
      <div className="flex flex-wrap items-center gap-3">
        <Boton type="submit" disabled={enCurso}>
          {enCurso ? "Mandando…" : inicial ? "Mandar los cambios" : "Mandar reseña"}
        </Boton>
        {alCancelar ? (
          <Boton type="button" variante="contorno" onClick={alCancelar}>
            Cancelar
          </Boton>
        ) : null}
      </div>
      {inicial?.estado === "aprobada" ? (
        <p className="text-sm text-texto-suave">
          Si la cambiás, deja de verse hasta que Noah la vuelva a revisar.
        </p>
      ) : null}
      <p role="alert" className="text-sm font-bold text-error empty:hidden">
        {error}
      </p>
    </form>
  );
}
