"use client";

import { useState } from "react";
import type { Formato } from "@/core/catalogo/tipos";
import { Boton } from "./Boton";
import { SelectorFormato, type OpcionFormato } from "./SelectorFormato";

/**
 * Elegir formato y agregar al carrito. Sin lógica propia: la acción llega por `accion`
 * (recibe el formato elegido). Mientras no esté conectada, el botón queda deshabilitado.
 */
export function CompraProducto({
  opciones,
  accion,
  textoBoton = "Agregar al carrito",
}: {
  opciones: OpcionFormato[];
  accion?: (formato: Formato) => void | Promise<void>;
  textoBoton?: string;
}) {
  const disponibles = opciones.filter((opcion) => opcion.disponible);
  const [formato, setFormato] = useState<Formato | undefined>(disponibles[0]?.formato);
  const agotado = disponibles.length === 0;

  return (
    <div className="flex max-w-[520px] flex-col gap-3">
      {opciones.length > 1 ? (
        <SelectorFormato opciones={opciones} valor={formato} alCambiar={setFormato} />
      ) : null}
      <Boton
        type="button"
        ancho
        disabled={agotado || !accion || !formato}
        onClick={() => formato && accion?.(formato)}
      >
        {agotado ? "Agotado" : textoBoton}
      </Boton>
      {!agotado && !accion ? (
        <p className="text-sm text-texto-suave">Muy pronto vas a poder comprar desde acá.</p>
      ) : null}
    </div>
  );
}
