"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { IconoArrastrar } from "@/componentes/iconos";
import { mover } from "../productos/vista";

/**
 * Lista que se ordena arrastrando la manija, con mouse o con el dedo. Con teclado: Espacio o
 * Enter toma el elemento, las flechas lo mueven y Espacio, Enter o Escape lo sueltan. Cada
 * movimiento se anuncia a los lectores de pantalla.
 */
export function ListaOrdenable<T>({
  elementos,
  clave,
  nombre,
  cambiar,
  alSoltar,
  children,
  horizontal = false,
  className = "",
  classNameElemento = "",
}: {
  elementos: readonly T[];
  clave: (e: T) => string;
  /** Cómo se llama el elemento, para la manija y los anuncios. */
  nombre: (e: T) => string;
  cambiar: (nuevos: T[]) => void;
  /** Al soltar un elemento que se movió, con la lista final. Para guardar una sola vez. */
  alSoltar?: (finales: T[]) => void;
  /** El contenido de cada elemento; la manija la pone la lista. */
  children: (e: T, posicion: number, manija: ReactNode) => ReactNode;
  /** En grilla (fotos): las flechas izquierda y derecha también mueven. */
  horizontal?: boolean;
  className?: string;
  classNameElemento?: string;
}) {
  const refs = useRef(new Map<string, HTMLLIElement>());
  const [arrastrando, setArrastrando] = useState<string | null>(null);
  const [tomado, setTomado] = useState<string | null>(null);
  const [anuncio, setAnuncio] = useState("");
  const movio = useRef(false);

  function soltar() {
    if (movio.current) alSoltar?.([...elementos]);
    movio.current = false;
  }

  const posicionDe = (k: string) => elementos.findIndex((e) => clave(e) === k);

  function moverA(k: string, destino: number) {
    const de = posicionDe(k);
    if (de === -1 || destino < 0 || destino >= elementos.length || destino === de) return;
    movio.current = true;
    cambiar(mover(elementos, de, destino));
    setAnuncio(`${nombre(elementos[de])}: posición ${destino + 1} de ${elementos.length}.`);
  }

  function alMover(ev: PointerEvent, k: string) {
    if (arrastrando !== k) return;
    // El destino es el elemento cuyo centro queda más cerca del puntero.
    let mejor = -1;
    let distancia = Infinity;
    elementos.forEach((e, i) => {
      const r = refs.current.get(clave(e))?.getBoundingClientRect();
      if (!r) return;
      const d = Math.hypot(
        ev.clientX - (r.left + r.width / 2),
        ev.clientY - (r.top + r.height / 2),
      );
      if (d < distancia) [mejor, distancia] = [i, d];
    });
    if (mejor !== -1) moverA(k, mejor);
  }

  function alTeclado(ev: KeyboardEvent, k: string) {
    const i = posicionDe(k);
    if (ev.key === " " || ev.key === "Enter") {
      ev.preventDefault();
      const suelta = tomado === k;
      setTomado(suelta ? null : k);
      if (suelta) soltar();
      setAnuncio(
        suelta
          ? `${nombre(elementos[i])} quedó en la posición ${i + 1}.`
          : `Tomaste ${nombre(elementos[i])}. Movelo con las flechas y soltalo con Espacio.`,
      );
      return;
    }
    if (tomado !== k) return;
    const atras = ev.key === "ArrowUp" || (horizontal && ev.key === "ArrowLeft");
    const adelante = ev.key === "ArrowDown" || (horizontal && ev.key === "ArrowRight");
    if (atras || adelante) {
      ev.preventDefault();
      moverA(k, i + (atras ? -1 : 1));
    } else if (ev.key === "Escape" || ev.key === "Tab") {
      setTomado(null);
      soltar();
    }
  }

  return (
    <>
      <ul className={className}>
        {elementos.map((e, i) => {
          const k = clave(e);
          const activo = arrastrando === k || tomado === k;
          const manija = (
            <button
              type="button"
              aria-label={`Mover ${nombre(e)} (posición ${i + 1} de ${elementos.length})`}
              aria-pressed={tomado === k}
              onPointerDown={(ev) => {
                ev.currentTarget.setPointerCapture(ev.pointerId);
                setArrastrando(k);
              }}
              onPointerMove={(ev) => alMover(ev, k)}
              onPointerUp={() => {
                setArrastrando(null);
                soltar();
              }}
              onPointerCancel={() => {
                setArrastrando(null);
                soltar();
              }}
              onKeyDown={(ev) => alTeclado(ev, k)}
              onBlur={() => {
                if (tomado === k) {
                  setTomado(null);
                  soltar();
                }
              }}
              className="flex size-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-full bg-fondo contorno-interno active:cursor-grabbing aria-pressed:bg-oscuro aria-pressed:text-sobre-oscuro"
            >
              <IconoArrastrar />
            </button>
          );
          return (
            <li
              key={k}
              ref={(n) => {
                if (n) refs.current.set(k, n);
                else refs.current.delete(k);
              }}
              data-activo={activo || undefined}
              className={`transition-transform data-activo:z-10 data-activo:-rotate-1 data-activo:shadow-[0_6px_0_rgb(74_46_30/0.18)] ${classNameElemento}`}
            >
              {children(e, i, manija)}
            </li>
          );
        })}
      </ul>
      <p aria-live="assertive" className="sr-only">
        {anuncio}
      </p>
    </>
  );
}
