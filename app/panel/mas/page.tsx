import type { Metadata } from "next";
import Link from "next/link";
import { IconoFlecha, IconoTienda } from "@/componentes/iconos";
import { BotonSalir } from "../../(tienda)/_cuenta/BotonSalir";
import { seccionesDeMas } from "../navegacion";

export const metadata: Metadata = { title: "Más" };

const fila =
  "flex min-h-14 items-center gap-3 rounded-tarjeta px-4 py-2.5 no-underline contorno-interno hover:bg-banda";

/** En el celular, las secciones que no entran en la barra de abajo. */
export default function Mas() {
  return (
    <div className="mx-auto max-w-xl px-4 pt-5">
      <h1 className="text-[1.6rem]">Más</h1>
      <ul className="mt-4 flex flex-col gap-2.5">
        {seccionesDeMas.map((s) => (
          <li key={s.clave}>
            <Link href={s.href} className={fila}>
              <span className="flex-1">
                <span className="block font-extrabold">{s.texto}</span>
                <span className="block text-sm text-texto-suave">{s.detalle}</span>
              </span>
              <IconoFlecha />
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex flex-col gap-2.5 border-t-2 border-banda pt-6">
        <Link href="/" className={fila}>
          <IconoTienda />
          <span className="flex-1 font-extrabold">Ver mi tienda</span>
          <IconoFlecha />
        </Link>
        <BotonSalir />
      </div>
    </div>
  );
}
