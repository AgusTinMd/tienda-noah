"use client";

import { useRouter } from "next/navigation";
import { cambiarCantidad, quitarDelCarrito } from "@/app/acciones/carrito";
import type { LineaCarrito, ResultadoCarrito } from "@/app/acciones/tipos";
import { FilaCarrito, type ResultadoLinea } from "@/componentes/FilaCarrito";

const hrefProducto = (slug: string) => `/tienda/${encodeURIComponent(slug)}`;

/** Las líneas del carrito conectadas a las acciones. Cada cambio vuelve a leer la página. */
export function LineasCarrito({ lineas }: { lineas: LineaCarrito[] }) {
  const router = useRouter();

  const despues = (resultado: ResultadoCarrito): ResultadoLinea => {
    router.refresh();
    return resultado.ok ? { ok: true } : { ok: false, mensaje: resultado.mensaje };
  };

  return (
    <ul>
      {lineas.map((linea) => (
        <FilaCarrito
          key={`${linea.productoId}-${linea.formato}`}
          linea={{ ...linea, href: linea.slug ? hrefProducto(linea.slug) : null }}
          alCambiarCantidad={async (cantidad) =>
            despues(
              await cambiarCantidad({
                productoId: linea.productoId,
                formato: linea.formato,
                cantidad,
              }),
            )
          }
          alQuitar={async () =>
            despues(
              await quitarDelCarrito({ productoId: linea.productoId, formato: linea.formato }),
            )
          }
        />
      ))}
    </ul>
  );
}
