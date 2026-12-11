"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import { Boton } from "@/componentes/Boton";
import { ElegirPuntaje } from "@/componentes/ElegirPuntaje";
import { Estrellas } from "@/componentes/Estrellas";
import {
  estadoResenaTexto,
  LARGO_RESENA,
  revisarResena,
  type CampoResena,
  type DatosResena,
  type EstadoResena,
  type ProductoParaResenar,
  type ResultadoDejarResena,
} from "@/componentes/resenas";

const FALLA = "Algo falló de nuestro lado. Probá de nuevo en un rato.";

/**
 * "Dejar una reseña" de un pedido entregado, en "Mi cuenta". Abre la lista de productos del
 * pedido; cada uno muestra su reseña (en revisión, publicada o no publicada) o el formulario.
 * Con un solo producto, el formulario se abre directo.
 */
export function ResenasDePedido({
  pedidoToken,
  productos,
  dejar,
}: {
  pedidoToken: string;
  productos: ProductoParaResenar[];
  dejar: (datos: DatosResena) => Promise<ResultadoDejarResena>;
}) {
  const id = useId();
  const [abierto, setAbierto] = useState(false);
  const [enviadas, setEnviadas] = useState<Record<string, number>>({});
  const faltan = productos.filter((p) => !p.resena && !enviadas[p.productoId]).length;

  return (
    <div className="col-span-full mt-1 md:order-5">
      <button
        type="button"
        aria-expanded={abierto}
        aria-controls={`${id}-panel`}
        onClick={() => setAbierto((a) => !a)}
        className="min-h-11 cursor-pointer font-extrabold underline decoration-2 underline-offset-4"
      >
        {faltan > 0 ? "Dejar una reseña" : "Ver mis reseñas"}
      </button>
      <div id={`${id}-panel`} hidden={!abierto} className="mt-2">
        <ul className="flex flex-col gap-3">
          {productos.map((p) => {
            const enviada = enviadas[p.productoId];
            const estado: { estado: EstadoResena; puntaje: number } | null = enviada
              ? { estado: "pendiente", puntaje: enviada }
              : p.resena;
            return (
              <li key={p.productoId} className="rounded-tarjeta bg-banda p-4">
                <p className="font-extrabold">{p.nombre}</p>
                {estado ? (
                  <p role="status" className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                    <Estrellas puntaje={estado.puntaje} tamanio={14} />
                    <span className="font-bold">{estadoResenaTexto[estado.estado]}</span>
                  </p>
                ) : (
                  <FormResena
                    producto={p}
                    abiertoDeEntrada={productos.length === 1}
                    enviar={(puntaje, texto) =>
                      dejar({ pedidoToken, productoId: p.productoId, puntaje, texto })
                    }
                    alEnviar={(puntaje) => setEnviadas((e) => ({ ...e, [p.productoId]: puntaje }))}
                  />
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function FormResena({
  producto,
  abiertoDeEntrada,
  enviar,
  alEnviar,
}: {
  producto: ProductoParaResenar;
  abiertoDeEntrada: boolean;
  enviar: (puntaje: number, texto: string) => Promise<ResultadoDejarResena>;
  alEnviar: (puntaje: number) => void;
}) {
  const id = useId();
  const [abierto, setAbierto] = useState(abiertoDeEntrada);
  const [puntaje, setPuntaje] = useState<number | null>(null);
  const [texto, setTexto] = useState("");
  const [errores, setErrores] = useState<Partial<Record<CampoResena, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [enCurso, iniciar] = useTransition();

  if (!abierto) {
    return (
      <Boton
        type="button"
        variante="contorno"
        className="mt-2"
        onClick={() => setAbierto(true)}
        aria-label={`Reseñar ${producto.nombre}`}
      >
        Reseñar
      </Boton>
    );
  }

  function alMandar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const enfocar = () =>
      requestAnimationFrame(() =>
        formulario
          .querySelector<HTMLElement>('[aria-invalid="true"], fieldset[aria-describedby] input')
          ?.focus(),
      );
    setError(null);
    const e = revisarResena({ puntaje, texto });
    setErrores(e);
    if (Object.keys(e).length > 0 || !puntaje) return enfocar();
    iniciar(async () => {
      const r = await enviar(puntaje, texto.trim()).catch(() => null);
      if (!r) return setError(FALLA);
      if (!r.ok) {
        if (r.campo) {
          setErrores({ [r.campo]: r.mensaje });
          enfocar();
        } else setError(r.mensaje);
        return;
      }
      alEnviar(puntaje);
    });
  }

  return (
    <form onSubmit={alMandar} noValidate className="mt-2 flex flex-col gap-3">
      <ElegirPuntaje valor={puntaje} alCambiar={setPuntaje} error={errores.puntaje} />
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-texto`} className="text-sm font-extrabold">
          ¿Qué te pareció?
        </label>
        <textarea
          id={`${id}-texto`}
          value={texto}
          onChange={(ev) => setTexto(ev.target.value)}
          rows={4}
          maxLength={LARGO_RESENA.maximo}
          aria-invalid={errores.texto ? true : undefined}
          aria-describedby={errores.texto ? `${id}-error` : `${id}-ayuda`}
          className="w-full rounded-campo border-2 border-contorno bg-fondo px-3.5 py-2.5 text-base aria-[invalid=true]:border-error aria-[invalid=true]:bg-error-claro"
        />
        {errores.texto ? (
          <p id={`${id}-error`} className="text-sm font-bold text-error">
            {errores.texto}
          </p>
        ) : (
          <p id={`${id}-ayuda`} className="text-sm text-texto-suave">
            Se publica con tu primer nombre, después de que Noah la revise.
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Boton type="submit" disabled={enCurso}>
          {enCurso ? "Mandando…" : "Mandar reseña"}
        </Boton>
        {!abiertoDeEntrada ? (
          <Boton type="button" variante="contorno" onClick={() => setAbierto(false)}>
            Cancelar
          </Boton>
        ) : null}
      </div>
      <p role="alert" className="text-sm font-bold text-error empty:hidden">
        {error}
      </p>
    </form>
  );
}
