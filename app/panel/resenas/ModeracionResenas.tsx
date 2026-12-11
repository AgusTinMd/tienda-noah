"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition, type FormEvent } from "react";
import { Boton } from "@/componentes/Boton";
import { Estrellas } from "@/componentes/Estrellas";
import {
  MAXIMO_MOTIVO,
  textoCantidad,
  type ResenaPendiente,
  type ResultadoModerar,
} from "@/componentes/resenas";
import { Tarjeta } from "@/componentes/Tarjeta";
import { fechaConHora } from "@/componentes/tiempo";
import { Dialogo } from "../_piezas/Dialogo";

export interface AccionesResenasPanel {
  aprobar: (id: string) => Promise<ResultadoModerar>;
  rechazar: (id: string, motivo: string) => Promise<ResultadoModerar>;
}

const FALLA = "No pudimos guardar el cambio. Probá de nuevo.";

/**
 * Reseñas esperando moderación, de la más vieja a la más nueva. Aprobar la publica en la página
 * del producto; rechazar pide el motivo (le llega a quien la escribió) y la saca de la lista.
 */
export function ModeracionResenas({
  resenas: iniciales,
  acciones,
}: {
  resenas: ResenaPendiente[];
  acciones: AccionesResenasPanel;
}) {
  const router = useRouter();
  const [resenas, setResenas] = useState(iniciales);
  const [aviso, setAviso] = useState("");
  const [error, setError] = useState("");
  const [rechazando, setRechazando] = useState<ResenaPendiente | null>(null);
  const [ocupada, setOcupada] = useState<string | null>(null);
  const [, iniciar] = useTransition();

  function moderar(r: ResenaPendiente, accion: () => Promise<ResultadoModerar>, listo: string) {
    setError("");
    setAviso("");
    setOcupada(r.id);
    iniciar(async () => {
      const res = await accion().catch(() => null);
      setOcupada(null);
      if (!res || !res.ok) {
        setError(res?.mensaje ?? FALLA);
        return;
      }
      setResenas((lista) => lista.filter((x) => x.id !== r.id));
      setRechazando(null);
      setAviso(listo);
      router.refresh();
    });
  }

  return (
    <div className="mx-auto max-w-4xl px-4 pt-5 md:px-10 md:pt-8">
      <h1 className="text-[1.6rem] md:text-4xl">Reseñas</h1>
      <p className="mt-2 mb-4 leading-relaxed">
        {resenas.length > 0
          ? `${textoCantidad(resenas.length)} para revisar. Las aprobadas se publican en la página del producto con el primer nombre de quien la escribió.`
          : "Las reseñas nuevas aparecen acá para que las revises antes de publicarlas."}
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

      {resenas.length === 0 ? (
        <Tarjeta tono="banda" className="p-6 text-center">
          <p className="text-xl font-extrabold">No hay reseñas para revisar</p>
          <p className="mt-1 text-texto-suave">Cuando alguien deje una, te avisamos acá.</p>
        </Tarjeta>
      ) : (
        <ul className="flex flex-col gap-4">
          {resenas.map((r) => (
            <li key={r.id}>
              <Tarjeta className="p-4 md:p-5">
                <article aria-labelledby={`resena-${r.id}`}>
                  <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                    <h2 id={`resena-${r.id}`} className="text-lg md:text-xl">
                      <Link href={`/tienda/${r.producto.slug}`} target="_blank">
                        {r.producto.nombre}
                      </Link>
                    </h2>
                    <time dateTime={r.creadaEn.toISOString()} className="text-sm text-texto-suave">
                      {fechaConHora(r.creadaEn)}
                    </time>
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                    <Estrellas puntaje={r.puntaje} />
                    <strong>{r.autor}</strong>
                    <span className="break-words text-texto-suave">
                      {r.email} · pedido {r.pedidoNumero}
                    </span>
                  </p>
                  <p className="mt-3 leading-relaxed break-words whitespace-pre-line">{r.texto}</p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <Boton
                      type="button"
                      tamano="chico"
                      disabled={ocupada === r.id}
                      onClick={() =>
                        moderar(
                          r,
                          () => acciones.aprobar(r.id),
                          `Publicada la reseña de ${r.autor}.`,
                        )
                      }
                    >
                      {ocupada === r.id && !rechazando ? "Aprobando…" : "Aprobar"}
                    </Boton>
                    <Boton
                      type="button"
                      tamano="chico"
                      variante="contorno"
                      disabled={ocupada === r.id}
                      onClick={() => setRechazando(r)}
                    >
                      Rechazar
                    </Boton>
                  </div>
                </article>
              </Tarjeta>
            </li>
          ))}
        </ul>
      )}

      <DialogoRechazo
        resena={rechazando}
        enCurso={rechazando !== null && ocupada === rechazando.id}
        alCerrar={() => setRechazando(null)}
        alRechazar={(motivo) =>
          rechazando &&
          moderar(
            rechazando,
            () => acciones.rechazar(rechazando.id, motivo),
            `Rechazada la reseña de ${rechazando.autor}.`,
          )
        }
      />
    </div>
  );
}

function DialogoRechazo({
  resena,
  enCurso,
  alCerrar,
  alRechazar,
}: {
  resena: ResenaPendiente | null;
  enCurso: boolean;
  alCerrar: () => void;
  alRechazar: (motivo: string) => void;
}) {
  const id = useId();
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);

  function cerrar() {
    setMotivo("");
    setError(null);
    alCerrar();
  }

  function alMandar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const limpio = motivo.trim();
    if (limpio.length < 3) {
      setError("Escribí el motivo: le llega a quien la escribió.");
      evento.currentTarget.querySelector("textarea")?.focus();
      return;
    }
    setError(null);
    alRechazar(limpio);
  }

  return (
    <Dialogo abierto={resena !== null} alCerrar={cerrar} titulo="¿Rechazar la reseña?">
      <form onSubmit={alMandar} noValidate className="mt-3 flex flex-col gap-3">
        <p className="leading-relaxed">
          No se publica. Le mandamos un email a {resena?.autor ?? "quien la escribió"} con el
          motivo.
        </p>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-motivo`} className="text-sm font-extrabold">
            Motivo <span className="font-semibold text-texto-suave">(obligatorio)</span>
          </label>
          <textarea
            id={`${id}-motivo`}
            value={motivo}
            onChange={(ev) => setMotivo(ev.target.value)}
            rows={3}
            maxLength={MAXIMO_MOTIVO}
            placeholder="Por ejemplo: habla de otro producto."
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            className="w-full rounded-campo border-2 border-contorno bg-fondo px-3.5 py-2.5 text-base aria-[invalid=true]:border-error aria-[invalid=true]:bg-error-claro"
          />
          {error ? (
            <p id={`${id}-error`} className="text-sm font-bold text-error">
              {error}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap justify-end gap-3">
          <Boton type="button" variante="contorno" onClick={cerrar}>
            Cancelar
          </Boton>
          <Boton type="submit" disabled={enCurso}>
            {enCurso ? "Rechazando…" : "Rechazar reseña"}
          </Boton>
        </div>
      </form>
    </Dialogo>
  );
}
