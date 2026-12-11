import Link from "next/link";
import type { ReactNode } from "react";
import { Boton } from "@/componentes/Boton";
import { unir } from "@/componentes/clases";
import { formatearPrecio } from "@/componentes/formato";
import { GatoAsomado } from "@/componentes/GatoAsomado";
import { IconoArchivo, IconoDescargar } from "@/componentes/iconos";
import { Insignia } from "@/componentes/Insignia";
import { fechaConHora, fechaCorta } from "@/componentes/tiempo";
import type { DescargaDeCuenta, PedidoDeCuenta } from "../cuenta/tipos";
import {
  accionDePedido,
  hrefMisDatos,
  hrefPedidoDeCuenta,
  primerNombre,
  resumenProductos,
  tonoEstado,
} from "../cuenta/vista";

type Seccion = "pedidos" | "datos";

const chip =
  "inline-flex min-h-11 shrink-0 items-center rounded-full px-4 text-sm font-extrabold no-underline contorno-interno md:flex md:min-h-12 md:w-full md:text-base";

/**
 * "Hola, Cami" con la navegación de la cuenta: chips arriba en el celular y columna al costado en
 * la compu, como en las maquetas. `salir` es el botón de cerrar sesión.
 */
export function MarcoCuenta({
  nombre,
  activa,
  salir,
  aviso,
  panel,
  children,
}: {
  nombre: string;
  activa: Seccion;
  salir: ReactNode;
  /** Enlace al panel: solo para una cuenta de administración. */
  panel?: { texto: string; href: string };
  /** Algo para mostrar arriba de todo, p. ej. el aviso de confirmar el email. */
  aviso?: ReactNode;
  children: ReactNode;
}) {
  const enlaces = [
    { href: "/cuenta", texto: "Mis pedidos", seccion: "pedidos" as const },
    { href: "/cuenta#descargas", texto: "Descargas", seccion: null },
    { href: hrefMisDatos, texto: "Mis datos", seccion: "datos" as const },
  ];
  return (
    <div className="flex flex-col gap-6 md:flex-row md:gap-12">
      <aside className="md:w-56 md:shrink-0">
        <h1 className="text-[1.75rem] md:text-[2.4rem]">Hola, {primerNombre(nombre)}</h1>
        <nav aria-label="Mi cuenta" className="mt-3 md:mt-6">
          <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-col md:px-0">
            {enlaces.map((e) => {
              const actual = e.seccion === activa;
              return (
                <li key={e.href}>
                  <Link
                    href={e.href}
                    aria-current={actual ? "page" : undefined}
                    className={unir(
                      chip,
                      actual ? "bg-oscuro text-sobre-oscuro" : "bg-fondo hover:bg-banda",
                    )}
                  >
                    {e.texto}
                  </Link>
                </li>
              );
            })}
            {panel ? (
              <li>
                <Link href={panel.href} className={unir(chip, "bg-acento-claro hover:bg-banda")}>
                  {panel.texto}
                </Link>
              </li>
            ) : null}
          </ul>
        </nav>
        <div className="mt-4 hidden md:block">{salir}</div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col gap-8">
        {aviso}
        {children}
        <div className="md:hidden">{salir}</div>
      </div>
    </div>
  );
}

/**
 * Lista de "Mis pedidos", del más nuevo al más viejo; sin pedidos, el estado vacío. `aviso` va
 * arriba de la lista (p. ej. confirmar el email para ver los pedidos hechos sin cuenta).
 */
export function MisPedidos({
  pedidos,
  aviso,
  resenas,
}: {
  pedidos: PedidoDeCuenta[];
  aviso?: ReactNode;
  /** "Dejar una reseña" de un pedido; solo se usa si tiene productos para reseñar. */
  resenas?: (pedido: PedidoDeCuenta) => ReactNode;
}) {
  return (
    <section aria-labelledby="titulo-mis-pedidos" className="flex flex-col gap-4">
      <h2 id="titulo-mis-pedidos" className="text-2xl">
        Mis pedidos
      </h2>
      {aviso}
      {pedidos.length === 0 ? (
        <SinPedidos />
      ) : (
        <ul className="flex flex-col gap-3">
          {pedidos.map((p) => (
            <li key={p.token}>
              <FilaPedido
                pedido={p}
                resenas={resenas && p.productosParaResenar.length > 0 ? resenas(p) : undefined}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function FilaPedido({ pedido: p, resenas }: { pedido: PedidoDeCuenta; resenas?: ReactNode }) {
  const accion = accionDePedido(p);
  const href = hrefPedidoDeCuenta(p.token);
  return (
    <article
      aria-label={`Pedido ${p.numero}`}
      className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 rounded-tarjeta bg-fondo px-4 py-3 contorno md:grid-cols-[8.5rem_minmax(0,1fr)_auto_10rem] md:items-center md:px-5 md:py-4"
    >
      <div>
        <p className="font-extrabold md:text-lg">{p.numero}</p>
        <p className="text-sm text-texto-suave">
          <time dateTime={p.creadoEn.toISOString()} title={fechaConHora(p.creadoEn)}>
            {fechaCorta(p.creadoEn)}
          </time>
        </p>
      </div>
      <Insignia
        tono={tonoEstado(p)}
        className="self-start justify-self-end md:order-3 md:self-center"
      >
        {p.estadoTexto}
      </Insignia>
      <p className="col-span-2 text-sm leading-relaxed md:order-2 md:col-span-1 md:text-[15px]">
        {resumenProductos(p.productos)}
        <span className="block font-extrabold">{formatearPrecio(p.total)}</span>
      </p>
      <div className="col-span-2 mt-1 md:order-4 md:col-span-1 md:mt-0 md:text-right">
        {accion.destacada ? (
          <Boton href={href} variante="oscuro" tamano="chico">
            {accion.texto}
            <span className="sr-only"> del pedido {p.numero}</span>
          </Boton>
        ) : (
          <Link href={href} className="text-sm font-extrabold md:text-base">
            {accion.texto}
            <span className="sr-only"> {p.numero}</span>
          </Link>
        )}
      </div>
      {resenas}
    </article>
  );
}

function SinPedidos() {
  return (
    <div className="relative mt-10 rounded-grande bg-banda p-6 text-center contorno">
      <GatoAsomado gato="naranja" lado="centro" ancho={80} />
      <p className="font-titulos text-xl font-bold">Todavía no compraste nada</p>
      <p className="mt-2 text-sm leading-relaxed">
        Cuando compres, tus pedidos y descargas van a aparecer acá.
      </p>
      <Boton href="/tienda" className="mt-4">
        Ir a la tienda
      </Boton>
    </div>
  );
}

/** Los archivos de los pedidos pagos. Los links se firman en cada visita y vencen a las 24 h. */
export function MisDescargas({ descargas }: { descargas: DescargaDeCuenta[] }) {
  return (
    <section id="descargas" aria-labelledby="titulo-descargas" className="scroll-mt-6">
      <h2 id="titulo-descargas" className="text-2xl">
        Descargas
      </h2>
      {descargas.length === 0 ? (
        <p className="mt-2 leading-relaxed text-texto-suave">
          Acá vas a encontrar los dibujos en PNG y las cartas digitales que compres.
        </p>
      ) : (
        <>
          <ul className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {descargas.map((d) => (
              <li
                key={d.url}
                className="flex items-center gap-3 rounded-tarjeta bg-fondo p-3 contorno"
              >
                <span
                  aria-hidden="true"
                  className="flex size-12 shrink-0 items-center justify-center rounded-campo bg-banda"
                >
                  <IconoArchivo />
                </span>
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block font-extrabold">{d.producto}</span>
                  <span className="block truncate text-texto-suave">
                    {d.archivo} · {d.pedidoNumero}
                  </span>
                </span>
                <a
                  href={d.url}
                  aria-label={`Descargar ${d.archivo}`}
                  className="flex size-11 shrink-0 items-center justify-center rounded-campo contorno-interno hover:bg-banda"
                >
                  <IconoDescargar />
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-texto-suave">
            Cada link vence a las 24 horas. Se renueva cada vez que entrás.
          </p>
        </>
      )}
    </section>
  );
}
