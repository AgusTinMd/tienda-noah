"use client";

import { useRouter } from "next/navigation";
import { agregarAlCarrito } from "@/app/acciones/carrito";
import { CompraProducto } from "@/componentes/CompraProducto";
import type { OpcionFormato } from "@/componentes/SelectorFormato";
import { hrefCarrito } from "../navegacion";

/** "Agregar al carrito" de la ficha y del mail club, conectado a la acción del servidor. */
export function AgregarAlCarrito({
  productoId,
  opciones,
  textoBoton,
}: {
  productoId: string;
  opciones: OpcionFormato[];
  textoBoton?: string;
}) {
  const router = useRouter();
  return (
    <CompraProducto
      opciones={opciones}
      textoBoton={textoBoton}
      hrefCarrito={hrefCarrito}
      accion={async (formato) => {
        const resultado = await agregarAlCarrito({ productoId, formato });
        // El contador del encabezado se lee en el servidor: se refresca con el carrito nuevo.
        router.refresh();
        return resultado.ok ? { ok: true } : { ok: false, mensaje: resultado.mensaje };
      }}
    />
  );
}
