import Link from "next/link";
import type { PaginaArrepentimientos } from "@/app/acciones/tipos";
import { Boton } from "@/componentes/Boton";
import { Insignia } from "@/componentes/Insignia";
import { Tarjeta } from "@/componentes/Tarjeta";
import { fechaConHora } from "@/componentes/tiempo";
import {
  ESTADOS,
  estadoDe,
  hrefArrepentimiento,
  hrefArrepentimientos,
  marcasDe,
  textoDias,
  type VistaArrepentimientos,
} from "./vista";

const FILTROS: { estado: VistaArrepentimientos["estado"]; texto: string }[] = [
  ...ESTADOS.map((e) => ({ estado: e.estado, texto: e.texto })),
  { estado: "todas", texto: "Todas" },
];

const VACIO: Record<VistaArrepentimientos["estado"], string> = {
  pendiente:
    "No hay solicitudes pendientes. Cuando alguien use el botón de arrepentimiento, aparece acá y te llega un email.",
  en_curso: "No hay solicitudes en curso.",
  resuelta: "Todavía no hay solicitudes resueltas.",
  rechazada: "No hay solicitudes rechazadas.",
  todas: "Todavía nadie usó el botón de arrepentimiento.",
};

function Fila({ s }: { s: PaginaArrepentimientos["solicitudes"][number] }) {
  const estado = estadoDe(s.estado);
  const marcas = marcasDe(s);
  return (
    <Tarjeta como="li" className="p-0">
      <Link
        href={hrefArrepentimiento(s.id)}
        className="flex flex-col gap-2 rounded-tarjeta p-4 no-underline hover:bg-fondo focus-visible:bg-fondo"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-sm font-extrabold">{s.codigo}</span>
          <Insignia tono={estado.tono}>{estado.texto}</Insignia>
          {marcas.map((m) => (
            <Insignia key={m.texto} tono={m.tono}>
              {m.texto}
            </Insignia>
          ))}
          <span className="ml-auto text-sm text-texto-suave">
            <time dateTime={new Date(s.creadaEn).toISOString()}>
              {fechaConHora(new Date(s.creadaEn))}
            </time>
          </span>
        </div>
        <p className="font-extrabold">{s.nombre}</p>
        <p className="text-sm break-all text-texto-suave">{s.email}</p>
        <p className="text-sm">
          Pedido {s.pedido ? <strong>{s.pedido.numero}</strong> : <strong>{s.numeroPedido}</strong>}
          {s.pedido ? (
            <span className="text-texto-suave"> · {textoDias(s.pedido)}</span>
          ) : (
            <span className="text-texto-suave"> · no coincide con ningún pedido</span>
          )}
        </p>
      </Link>
    </Tarjeta>
  );
}

/**
 * Solicitudes del botón de arrepentimiento, las más nuevas primero, filtradas por estado. Cada
 * fila lleva al detalle. Las marcas ("Fuera de plazo", "Sin coincidencia") son datos para decidir:
 * ninguna solicitud se rechaza sola.
 */
export function ListaArrepentimientos({
  vista,
  lista,
}: {
  vista: VistaArrepentimientos;
  lista: PaginaArrepentimientos;
}) {
  const { pagina, paginas, total } = lista;
  return (
    <div className="mx-auto max-w-4xl px-4 pt-5 pb-10 md:px-10 md:pt-8">
      <h1 className="text-[1.6rem] md:text-4xl">Arrepentimientos</h1>
      <p className="mt-2 leading-relaxed">
        Pedidos para cancelar una compra con el botón de arrepentimiento. La ley da 10 días corridos
        desde la entrega: respondé y coordiná la devolución cuanto antes.
      </p>

      <nav aria-label="Filtrar por estado" className="mt-4 -mx-4 overflow-x-auto px-4">
        <ul className="flex gap-2">
          {FILTROS.map((f) => (
            <li key={f.estado}>
              <Link
                href={hrefArrepentimientos({ estado: f.estado })}
                aria-current={f.estado === vista.estado ? "page" : undefined}
                className="inline-flex min-h-11 items-center rounded-full px-4 text-sm font-extrabold whitespace-nowrap no-underline contorno-interno aria-[current=page]:bg-oscuro aria-[current=page]:text-sobre-oscuro"
              >
                {f.texto}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {lista.solicitudes.length === 0 ? (
        <p className="mt-6 leading-relaxed text-texto-suave">{VACIO[vista.estado]}</p>
      ) : (
        <>
          <p className="mt-5 mb-2 text-sm text-texto-suave" aria-live="polite">
            {total === 1 ? "1 solicitud" : `${total} solicitudes`}
            {paginas > 1 ? ` · página ${pagina} de ${paginas}` : ""}
          </p>
          <ul className="flex flex-col gap-2">
            {lista.solicitudes.map((s) => (
              <Fila key={s.id} s={s} />
            ))}
          </ul>
          {paginas > 1 ? (
            <nav aria-label="Páginas" className="mt-5 flex items-center justify-between gap-3">
              {pagina > 1 ? (
                <Boton
                  href={hrefArrepentimientos({ ...vista, pagina: pagina - 1 })}
                  variante="contorno"
                  tamano="chico"
                >
                  Anteriores
                </Boton>
              ) : (
                <span />
              )}
              <span className="text-sm text-texto-suave">
                Página {pagina} de {paginas}
              </span>
              {pagina < paginas ? (
                <Boton
                  href={hrefArrepentimientos({ ...vista, pagina: pagina + 1 })}
                  variante="contorno"
                  tamano="chico"
                >
                  Siguientes
                </Boton>
              ) : (
                <span />
              )}
            </nav>
          ) : null}
        </>
      )}
    </div>
  );
}
