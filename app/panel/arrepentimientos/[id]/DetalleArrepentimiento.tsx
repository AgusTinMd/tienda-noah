"use client";

import Link from "next/link";
import { useId, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import type {
  DetalleArrepentimientoPanel,
  EstadoArrepentimiento,
  ResultadoArrepentimientoPanel,
} from "@/app/acciones/tipos";
import { Boton } from "@/componentes/Boton";
import { CampoSelector } from "@/componentes/Campo";
import { DatoCopiable } from "@/componentes/DatoCopiable";
import { Insignia } from "@/componentes/Insignia";
import { Tarjeta } from "@/componentes/Tarjeta";
import { fechaConHora } from "@/componentes/tiempo";
import { hrefPedido } from "../../pedidos/filtros";
import {
  ESTADOS,
  estadoDe,
  hrefArrepentimientos,
  marcasDe,
  textoDias,
  type FilaConLimite,
} from "../vista";

const NOTA_MAXIMA = 2000;
const FALLA = "No pudimos guardar el cambio. Probá de nuevo.";

export type GuardarArrepentimiento = (
  id: string,
  estado: EstadoArrepentimiento,
  nota: string,
) => Promise<ResultadoArrepentimientoPanel>;

type Solicitud = DetalleArrepentimientoPanel &
  Omit<FilaConLimite, keyof DetalleArrepentimientoPanel>;

const fecha = (d: Date | string) => {
  const f = new Date(d);
  return <time dateTime={f.toISOString()}>{fechaConHora(f)}</time>;
};

function Dato({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs font-extrabold tracking-wide text-texto-suave uppercase">{titulo}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}

/**
 * Una solicitud de arrepentimiento: lo que escribió el comprador, si coincide con un pedido y en
 * qué plazo, el historial de cambios y el formulario para cambiar el estado y la nota interna.
 */
export function DetalleArrepentimiento({
  solicitud: inicial,
  guardar,
}: {
  solicitud: Solicitud;
  guardar: GuardarArrepentimiento;
}) {
  const id = useId();
  const [s, setS] = useState(inicial);
  const [estado, setEstado] = useState<EstadoArrepentimiento>(inicial.estado);
  const [nota, setNota] = useState(inicial.nota ?? "");
  const [aviso, setAviso] = useState("");
  const [error, setError] = useState("");
  const [guardando, iniciar] = useTransition();
  const mensaje = useRef<HTMLParagraphElement>(null);

  const marcas = marcasDe(s);
  const cambio = estado !== s.estado || nota.trim() !== (s.nota ?? "");
  const notaLarga = nota.length > NOTA_MAXIMA;

  function alGuardar(e: FormEvent) {
    e.preventDefault();
    if (notaLarga) return;
    setAviso("");
    setError("");
    iniciar(async () => {
      const r = await guardar(s.id, estado, nota.trim()).catch(() => null);
      if (!r || !r.ok) setError(r?.mensaje ?? FALLA);
      else {
        setS(r.solicitud);
        setEstado(r.solicitud.estado);
        setNota(r.solicitud.nota ?? "");
        setAviso(`Guardado. Estado: ${estadoDe(r.solicitud.estado).texto.toLowerCase()}.`);
      }
      requestAnimationFrame(() => mensaje.current?.focus());
    });
  }

  return (
    <div className="mx-auto max-w-3xl px-4 pt-5 pb-10 md:px-10 md:pt-8">
      <Link href={hrefArrepentimientos()} className="text-sm font-extrabold">
        ← Arrepentimientos
      </Link>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <h1 className="text-[1.6rem] md:text-4xl">Solicitud {s.codigo}</h1>
        <Insignia tono={estadoDe(s.estado).tono}>{estadoDe(s.estado).texto}</Insignia>
      </div>
      <p className="mt-1 text-sm text-texto-suave">Llegó el {fecha(s.creadaEn)}</p>

      {marcas.length > 0 ? (
        <ul className="mt-4 flex flex-col gap-2">
          {marcas.map((m) => (
            <Tarjeta
              key={m.texto}
              como="li"
              tono="acento-claro"
              className="flex flex-col gap-1.5 p-4"
            >
              <Insignia tono={m.tono} className="self-start">
                {m.texto}
              </Insignia>
              <p className="text-sm leading-relaxed">{m.detalle}</p>
            </Tarjeta>
          ))}
        </ul>
      ) : null}

      <Tarjeta como="section" aria-labelledby={`${id}-datos`} className="mt-4 p-4 md:p-5">
        <h2 id={`${id}-datos`} className="mb-3 text-xl">
          Lo que escribió
        </h2>
        <dl className="grid gap-3 sm:grid-cols-2">
          <Dato titulo="Nombre">{s.nombre}</Dato>
          <Dato titulo="Email">
            <a
              href={`mailto:${s.email}?subject=${encodeURIComponent(`Tu arrepentimiento ${s.codigo}`)}`}
            >
              {s.email}
            </a>
          </Dato>
          <Dato titulo="Número de pedido">{s.numeroPedido}</Dato>
          <Dato titulo="Motivo">
            {s.motivo ? (
              <span className="whitespace-pre-line">{s.motivo}</span>
            ) : (
              <span className="text-texto-suave">No escribió ninguno.</span>
            )}
          </Dato>
        </dl>
        <div className="mt-3">
          <DatoCopiable etiqueta="Código de trámite" valor={s.codigo} />
        </div>
      </Tarjeta>

      <Tarjeta como="section" aria-labelledby={`${id}-pedido`} className="mt-4 p-4 md:p-5">
        <h2 id={`${id}-pedido`} className="mb-2 text-xl">
          Pedido
        </h2>
        {s.pedido ? (
          <>
            <p className="leading-relaxed">
              Coincide con el pedido <strong>{s.pedido.numero}</strong>. La solicitud llegó{" "}
              {textoDias(s.pedido)}
              {s.pedido.dentroDelPlazo ? ", dentro de los 10 días." : "."}
            </p>
            <Boton
              href={hrefPedido(s.pedido.id)}
              variante="contorno"
              tamano="chico"
              className="mt-3"
            >
              Ver el pedido {s.pedido.numero}
            </Boton>
          </>
        ) : (
          <p className="leading-relaxed">
            No encontramos un pedido con el número <strong>{s.numeroPedido}</strong> y ese email.
            Puede ser un error al escribirlo: escribile para confirmar cuál es.
          </p>
        )}
      </Tarjeta>

      <Tarjeta
        como="section"
        aria-labelledby={`${id}-gestion`}
        tono="banda"
        className="mt-4 p-4 md:p-5"
      >
        <h2 id={`${id}-gestion`} className="mb-3 text-xl">
          Estado y nota interna
        </h2>
        <form onSubmit={alGuardar} className="flex flex-col gap-4" aria-busy={guardando}>
          <fieldset disabled={guardando} className="flex flex-col gap-4">
            <legend className="sr-only">Cambiar el estado</legend>
            <CampoSelector
              etiqueta="Estado"
              name="estado"
              value={estado}
              onChange={(e) => setEstado(e.target.value as EstadoArrepentimiento)}
              opciones={ESTADOS.map((e) => ({ valor: e.estado, texto: e.texto }))}
            />
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${id}-nota`} className="font-extrabold">
                Nota interna <span className="font-normal text-texto-suave">(opcional)</span>
              </label>
              <textarea
                id={`${id}-nota`}
                name="nota"
                rows={4}
                value={nota}
                onChange={(e) => setNota(e.target.value)}
                aria-invalid={notaLarga || undefined}
                aria-describedby={`${id}-nota-ayuda`}
                className="w-full rounded-campo border-2 border-contorno bg-fondo px-3.5 py-3 text-base text-texto aria-[invalid=true]:border-error aria-[invalid=true]:bg-error-claro"
              />
              <p
                id={`${id}-nota-ayuda`}
                className={`text-sm ${notaLarga ? "font-bold text-error" : "text-texto-suave"}`}
              >
                Solo la ves vos: el comprador no. {nota.length}/{NOTA_MAXIMA}
                {notaLarga ? " · Es demasiado larga." : ""} Dejarla vacía la borra.
              </p>
            </div>
          </fieldset>
          <p
            ref={mensaje}
            tabIndex={-1}
            role={error ? "alert" : "status"}
            className={error ? "font-bold text-error" : "font-bold"}
          >
            {error || aviso}
          </p>
          <Boton
            type="submit"
            variante="oscuro"
            disabled={guardando || !cambio || notaLarga}
            className="self-start"
          >
            {guardando ? "Guardando…" : "Guardar"}
          </Boton>
        </form>
      </Tarjeta>

      <section aria-labelledby={`${id}-historial`} className="mt-6">
        <h2 id={`${id}-historial`} className="mb-2 text-xl">
          Historial
        </h2>
        {s.historial.length === 0 ? (
          <p className="text-texto-suave">Todavía nadie la cambió.</p>
        ) : (
          <ol className="flex flex-col gap-3 border-l-2 border-contorno pl-4">
            {s.historial
              .slice()
              .reverse()
              .map((h) => (
                <li key={h.id} className="flex flex-col gap-0.5">
                  <p className="text-sm text-texto-suave">
                    {fecha(h.en)} · {h.autor}
                  </p>
                  <p className="font-extrabold">
                    {h.de === h.a
                      ? `Nota (sigue ${estadoDe(h.a).texto.toLowerCase()})`
                      : `${estadoDe(h.de).texto} → ${estadoDe(h.a).texto}`}
                  </p>
                  {h.nota ? <p className="text-sm whitespace-pre-line">{h.nota}</p> : null}
                </li>
              ))}
          </ol>
        )}
      </section>
    </div>
  );
}
