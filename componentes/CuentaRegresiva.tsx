"use client";

import { useEffect, useState } from "react";
import { unir } from "./clases";
import { relojRestante, textoRestante } from "./tiempo";

/**
 * Reloj que baja hasta `hasta`. El número cambia cada segundo pero no se anuncia; los lectores de
 * pantalla leen el texto "Quedan N horas y M minutos".
 */
export function CuentaRegresiva({
  hasta,
  etiqueta,
  alTerminar,
  className,
}: {
  hasta: Date | string;
  etiqueta: string;
  alTerminar?: () => void;
  className?: string;
}) {
  const fin = new Date(hasta).getTime();
  const [ahora, setAhora] = useState<number | null>(null);

  useEffect(() => {
    const tic = () => setAhora(Date.now());
    tic();
    const intervalo = window.setInterval(tic, 1000);
    return () => window.clearInterval(intervalo);
  }, []);

  const restante = ahora === null ? null : fin - ahora;
  const terminado = restante !== null && restante <= 0;

  useEffect(() => {
    if (terminado) alTerminar?.();
  }, [terminado, alTerminar]);

  return (
    <div
      className={unir(
        "flex items-center justify-between gap-4 rounded-tarjeta bg-acento px-5 py-4 contorno",
        className,
      )}
    >
      <span className="text-sm leading-tight font-extrabold">{etiqueta}</span>
      <span className="sr-only">{restante === null ? "" : textoRestante(restante)}</span>
      <span aria-hidden="true" className="font-titulos text-3xl font-bold tabular-nums">
        {restante === null ? "--:--:--" : relojRestante(restante)}
      </span>
    </div>
  );
}
