import Link from "next/link";
import type { FilaPedidoPanel, ListaPedidosPanel } from "@/app/acciones/tipos";
import { Boton } from "@/componentes/Boton";
import { formatearPrecio } from "@/componentes/formato";
import { GatoAsomado } from "@/componentes/GatoAsomado";
import { IconoBuscar, IconoFlecha } from "@/componentes/iconos";
import { Insignia } from "@/componentes/Insignia";
import { Tarjeta } from "@/componentes/Tarjeta";
import { fechaConHora } from "@/componentes/tiempo";
import { FILTROS, hrefPedido, hrefPedidos, TONO_ESTADO, type VistaLista } from "./filtros";

const MEDIO = { transferencia: "Transferencia", mercadopago: "Mercado Pago" } as const;

function Fila({ p }: { p: FilaPedidoPanel }) {
  return (
    <li>
      <Link
        href={hrefPedido(p.id)}
        className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 rounded-tarjeta px-4 py-3 no-underline contorno-interno hover:bg-banda md:grid-cols-[7rem_1fr_14rem_7rem_1.25rem] md:items-center"
      >
        <span className="font-extrabold md:order-1">{p.numero}</span>
        <span className="text-right font-extrabold md:order-4">{formatearPrecio(p.total)}</span>
        <span className="min-w-0 md:order-2">
          <span className="block truncate">{p.comprador.nombre}</span>
          <span className="block truncate text-sm text-texto-suave">{p.comprador.email}</span>
        </span>
        <span className="self-start text-right text-sm text-texto-suave md:hidden">
          {fechaConHora(new Date(p.creadoEn))}
        </span>
        <span className="col-span-2 flex flex-wrap items-center gap-1.5 md:order-3 md:col-span-1">
          <Insignia tono={TONO_ESTADO[p.estado]}>{p.estadoTexto}</Insignia>
          {p.requiereRevision ? <Insignia tono="acento">Para revisar</Insignia> : null}
          <span className="hidden text-sm text-texto-suave md:block">
            {MEDIO[p.medioPago]} · {fechaConHora(new Date(p.creadoEn))}
          </span>
        </span>
        <span className="hidden md:order-5 md:block" aria-hidden="true">
          <IconoFlecha />
        </span>
      </Link>
    </li>
  );
}

function SinPedidos({ vista }: { vista: VistaLista }) {
  const filtro = FILTROS.find((f) => f.clave === vista.ver);
  const titulo = vista.busqueda
    ? `No encontramos pedidos con “${vista.busqueda}”`
    : vista.ver === "todos"
      ? "Todavía no hay pedidos"
      : `No hay pedidos en “${filtro?.texto}”`;
  return (
    <Tarjeta tono="banda" className="mx-auto mt-14 max-w-md px-5 py-6 text-center">
      <GatoAsomado gato="gris" lado="centro" ancho={86} className="-top-13" />
      <h2 className="text-xl">{titulo}</h2>
      <p className="mt-2 mb-4 text-sm leading-relaxed">
        {vista.busqueda
          ? "Probá con el número (NS-0012 o 12), el email o el nombre de quien compró."
          : "Cuando entre uno, aparece acá y te llega un aviso."}
      </p>
      {vista.ver !== "todos" || vista.busqueda ? (
        <Boton href={hrefPedidos()} variante="contorno" tamano="chico">
          Ver todos los pedidos
        </Boton>
      ) : null}
    </Tarjeta>
  );
}

/** Lista del panel: filtros por estado, búsqueda, pedidos y páginas. */
export function ListaPedidos({ lista, vista }: { lista: ListaPedidosPanel; vista: VistaLista }) {
  const { pagina, paginas } = lista;
  return (
    <div className="mx-auto max-w-6xl px-4 pt-5 md:px-10 md:pt-8">
      <h1 className="text-[1.6rem] md:text-4xl">Pedidos</h1>

      <form action={hrefPedidos()} role="search" className="mt-4 flex max-w-lg gap-2">
        {vista.ver !== "todos" ? <input type="hidden" name="ver" value={vista.ver} /> : null}
        <label htmlFor="buscar-pedido" className="sr-only">
          Buscar por número, email o nombre
        </label>
        <input
          id="buscar-pedido"
          name="q"
          type="search"
          defaultValue={vista.busqueda}
          placeholder="Buscar por número o email"
          className="min-h-12 min-w-0 flex-1 rounded-full border-2 border-contorno bg-fondo px-5 placeholder:text-texto-suave focus-visible:anillo-foco"
        />
        <Boton type="submit" variante="oscuro" icono={<IconoBuscar />} className="shrink-0">
          Buscar
        </Boton>
      </form>

      <nav
        aria-label="Filtrar por estado"
        className="-mx-4 mt-3 overflow-x-auto px-4 md:mx-0 md:px-0"
      >
        <ul className="flex gap-2 pb-1 md:flex-wrap">
          {FILTROS.map((f) => {
            const activo = f.clave === vista.ver;
            return (
              <li key={f.clave} className="shrink-0">
                <Link
                  href={hrefPedidos({ ver: f.clave, busqueda: vista.busqueda })}
                  aria-current={activo ? "page" : undefined}
                  className="flex min-h-10 items-center rounded-full px-4 text-sm font-extrabold whitespace-nowrap no-underline contorno-interno hover:bg-banda aria-[current=page]:bg-oscuro aria-[current=page]:text-sobre-oscuro"
                >
                  {f.texto}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {lista.pedidos.length === 0 ? (
        <SinPedidos vista={vista} />
      ) : (
        <>
          <p className="mt-4 mb-2 text-sm text-texto-suave" aria-live="polite">
            {lista.total === 1 ? "1 pedido" : `${lista.total} pedidos`}
            {paginas > 1 ? ` · página ${pagina} de ${paginas}` : ""}
          </p>
          <ul className="flex flex-col gap-2">
            {lista.pedidos.map((p) => (
              <Fila key={p.id} p={p} />
            ))}
          </ul>
          {paginas > 1 ? (
            <nav aria-label="Páginas" className="mt-5 flex items-center justify-between gap-3">
              {pagina > 1 ? (
                <Boton
                  href={hrefPedidos({ ...vista, pagina: pagina - 1 })}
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
                  href={hrefPedidos({ ...vista, pagina: pagina + 1 })}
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
