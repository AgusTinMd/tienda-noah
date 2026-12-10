import type { Metadata } from "next";
import { io } from "next/cache";
import Image from "next/image";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import { verPedido, verTransferencia } from "@/app/acciones/pedido";
import type { DescargaPedido, EstadoPedido, VistaPedido } from "@/app/acciones/tipos";
import { ilustraciones } from "@/cliente/ilustraciones";
import { Boton } from "@/componentes/Boton";
import { CuentaRegresiva } from "@/componentes/CuentaRegresiva";
import { DatoCopiable } from "@/componentes/DatoCopiable";
import { formatearPrecio } from "@/componentes/formato";
import { GatoAsomado } from "@/componentes/GatoAsomado";
import { IconoDescargar } from "@/componentes/iconos";
import { PasosPedido, type PasoPedido } from "@/componentes/PasosPedido";
import { ResumenCompra } from "@/componentes/ResumenCompra";
import { fechaConHora, fechaCorta } from "@/componentes/tiempo";
import { ConfirmandoPago } from "../../_compra/ConfirmandoPago";
import { PagarMercadoPago } from "../../_compra/PagarMercadoPago";
import { SubirComprobante } from "../../_compra/SubirComprobante";

export const metadata: Metadata = {
  title: "Tu pedido",
  robots: { index: false, follow: false },
};

type VueltaPago = "aprobado" | "pendiente" | "rechazado" | null;

const pagado: EstadoPedido[] = ["pagado", "despachado", "entregado"];

function leerVuelta(valor: string | string[] | undefined): VueltaPago {
  const texto = Array.isArray(valor) ? valor[0] : valor;
  return texto === "aprobado" || texto === "pendiente" || texto === "rechazado" ? texto : null;
}

/** Título y bajada según el estado real del pedido (el parámetro `pago` solo matiza). */
function cabecera(pedido: VistaPedido, vuelta: VueltaPago): { titulo: string; texto: string } {
  switch (pedido.estado) {
    case "cancelado":
      return {
        titulo: "Este pedido se canceló",
        texto: "Si creés que es un error, escribinos y lo vemos.",
      };
    case "entregado":
      // Un pedido solo digital pasa a "entregado" al pagarse: no viajó, se descarga.
      if (!pedido.direccion) {
        return pedido.descargas.length > 0
          ? {
              titulo: "¡Listo para descargar!",
              texto: "Gracias por comprar mis dibujos. Tus archivos están acá abajo.",
            }
          : { titulo: "¡Gracias por tu compra!", texto: "Ya confirmamos el pago." };
      }
      return { titulo: "¡Tu pedido llegó!", texto: "Gracias por comprar mis dibujos." };
    case "despachado":
      return {
        titulo: "Tu pedido está en camino",
        texto: "Podés ver esta página con el link del pedido, sin tener cuenta.",
      };
    case "pagado":
      return {
        titulo: "¡Gracias por tu compra!",
        texto: "Ya confirmamos el pago. Guardá esta página para seguir tu pedido.",
      };
    case "en_revision":
      return {
        titulo: "Recibimos tu comprobante",
        texto: "Lo revisamos y te confirmamos el pago. Mientras tanto, tu pedido queda reservado.",
      };
    case "pendiente_pago":
      if (pedido.medioPago === "transferencia") {
        if (pedido.puedeSubirComprobante && pedido.comprobanteRechazado) {
          return {
            titulo: "No pudimos confirmar tu pago",
            texto:
              "Leé lo que te escribimos y subí otro comprobante antes de que se termine el tiempo.",
          };
        }
        return pedido.puedeSubirComprobante
          ? {
              titulo: "Te reservamos todo por 48 horas",
              texto: "Transferí el total y subí el comprobante antes de que se termine el tiempo.",
            }
          : {
              titulo: "La reserva venció",
              texto: "Pasaron las 48 horas sin comprobante. Podés armar el carrito de nuevo.",
            };
      }
      if (vuelta === "aprobado") {
        return {
          titulo: "Estamos confirmando tu pago",
          texto: "Mercado Pago ya nos está avisando. En unos segundos se actualiza esta página.",
        };
      }
      if (vuelta === "pendiente") {
        return {
          titulo: "Tu pago está en proceso",
          texto: "Mercado Pago todavía lo está procesando. Cuando se acredite, lo vas a ver acá.",
        };
      }
      if (vuelta === "rechazado") {
        return {
          titulo: "El pago no se completó",
          texto: pedido.puedePagarConMercadoPago
            ? "No se cobró nada. Podés intentar de nuevo mientras dure la reserva."
            : "No se cobró nada y la reserva ya venció. Podés armar el carrito de nuevo.",
        };
      }
      return pedido.puedePagarConMercadoPago
        ? { titulo: "Falta el pago", texto: "Tu pedido está reservado hasta que pagues." }
        : {
            titulo: "La reserva venció",
            texto: "El pago no llegó a tiempo. Podés armar el carrito de nuevo.",
          };
  }
}

function pasosDe(pedido: VistaPedido): PasoPedido[] {
  const yaPagado = pagado.includes(pedido.estado);
  const pasos: PasoPedido[] = [
    { titulo: "Pedido recibido", detalle: fechaCorta(new Date(pedido.creadoEn)), estado: "hecho" },
    {
      titulo: "Pago confirmado",
      detalle: pedido.estado === "en_revision" ? "Revisando tu comprobante" : undefined,
      estado: yaPagado ? "hecho" : "actual",
    },
  ];
  if (!pedido.direccion) {
    pasos.push({
      titulo: "Listo para descargar",
      // Pagado pero sin archivo cargado todavía: el paso queda en curso.
      detalle: yaPagado && pedido.descargaPendiente ? "Estamos preparando tu archivo" : undefined,
      estado: yaPagado ? (pedido.descargaPendiente ? "actual" : "hecho") : "pendiente",
    });
  } else {
    pasos.push(
      {
        titulo: "Despachado",
        detalle: pedido.numeroSeguimiento
          ? `${pedido.empresaEnvio ?? "Andreani"}, envío ${pedido.numeroSeguimiento}`
          : "Cuando salga, acá vas a ver el número de seguimiento",
        estado:
          pedido.estado === "despachado" || pedido.estado === "entregado"
            ? "hecho"
            : pedido.estado === "pagado"
              ? "actual"
              : "pendiente",
      },
      {
        titulo: "Entregado",
        estado:
          pedido.estado === "entregado"
            ? "hecho"
            : pedido.estado === "despachado"
              ? "actual"
              : "pendiente",
      },
    );
  }
  return pasos;
}

/**
 * Texto del estado. Un pedido solo digital pagado con el archivo sin cargar todavía no está listo
 * para descargar, aunque el servidor ya lo dé por entregado.
 */
function textoEstado(pedido: VistaPedido): string {
  return !pedido.direccion && pedido.descargaPendiente && pagado.includes(pedido.estado)
    ? "Pago confirmado: estamos preparando tu archivo"
    : pedido.estadoTexto;
}

const nombreFormato = { fisico: "Físico", digital: "PNG digital" } as const;

/** Links de descarga de los digitales pagados, o el aviso si falta cargar algún archivo. */
function Descargas({ descargas, pendiente }: { descargas: DescargaPedido[]; pendiente: boolean }) {
  return (
    <section aria-labelledby="titulo-descargas" className="rounded-tarjeta bg-fondo p-5 contorno">
      <h2 id="titulo-descargas" className="text-xl">
        Tus descargas
      </h2>
      {descargas.length > 0 ? (
        <>
          <ul className="mt-3">
            {descargas.map((descarga) => (
              <li
                key={descarga.url}
                className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-banda py-3 last:border-b-0"
              >
                <div className="min-w-0">
                  <p className="font-extrabold">{descarga.producto}</p>
                  <p className="text-sm break-all text-texto-suave">{descarga.archivo}</p>
                </div>
                <Boton
                  href={descarga.url}
                  variante="oscuro"
                  tamano="chico"
                  icono={<IconoDescargar />}
                  prefetch={false}
                  aria-label={`Descargar ${descarga.archivo}`}
                >
                  Descargar
                </Boton>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm text-texto-suave">
            Cada link anda 24 horas. Si venció, recargá esta página y se genera uno nuevo.
          </p>
        </>
      ) : null}
      {pendiente ? (
        <p className="mt-3 rounded-campo bg-banda px-4 py-3 text-sm">
          {descargas.length > 0 ? "Falta un archivo" : "Tu archivo todavía no está listo"}: vas a
          poder descargarlo desde esta página apenas esté.
        </p>
      ) : null}
    </section>
  );
}

async function leerTransferencia(token: string) {
  try {
    return await verTransferencia(token);
  } catch (error) {
    unstable_rethrow(error);
    console.error("No se pudieron leer los datos de la transferencia", error);
    return {
      ok: false as const,
      mensaje: "No pudimos cargar los datos para transferir. Probá de nuevo en un rato.",
    };
  }
}

/** El motivo con el que Noah rechazó el último comprobante, arriba de la subida del nuevo. */
function AvisoRechazo({ motivo }: { motivo: string }) {
  return (
    <div role="status" className="rounded-tarjeta bg-acento-claro p-4 contorno">
      <p className="font-extrabold">Tu comprobante anterior no se pudo confirmar</p>
      <p className="mt-1 text-sm">Esto es lo que nos dijo Noah:</p>
      <p className="mt-2 rounded-campo bg-fondo px-3 py-2 break-words whitespace-pre-line">
        {motivo}
      </p>
      <p className="mt-2 text-sm">Subí otro comprobante acá abajo. Tu pedido sigue reservado.</p>
    </div>
  );
}

/** El número para seguir el envío, a la vista y para copiar. */
function Seguimiento({ numero, empresa }: { numero: string; empresa: string | null }) {
  const nombre = empresa ?? "Andreani";
  return (
    <section
      aria-labelledby="titulo-seguimiento"
      className="max-w-md rounded-tarjeta bg-banda px-5 py-4 contorno"
    >
      <h2 id="titulo-seguimiento" className="text-xl">
        Seguí tu envío
      </h2>
      <DatoCopiable etiqueta={`Número de seguimiento de ${nombre}`} valor={numero} />
      <p className="text-sm leading-relaxed">
        Pegalo en la página de {nombre} para ver por dónde va. Puede tardar un día en aparecer.
      </p>
    </section>
  );
}

async function BloqueTransferencia({
  token,
  motivoRechazo,
}: {
  token: string;
  motivoRechazo: string | null;
}) {
  // Si fallan los datos de la transferencia, el resto del pedido se sigue mostrando.
  const resultado = await leerTransferencia(token);
  if (!resultado.ok) {
    return (
      <p className="rounded-tarjeta bg-error-claro p-4 font-bold text-error contorno">
        {resultado.mensaje}
      </p>
    );
  }
  const datos = resultado.transferencia;
  return (
    <div className="flex flex-col gap-4">
      {datos.venceEn ? (
        <CuentaRegresiva hasta={datos.venceEn} etiqueta="Tiempo para subir el comprobante" />
      ) : null}
      <div className="rounded-tarjeta bg-fondo px-5 py-2 contorno">
        <DatoCopiable etiqueta="Alias" valor={datos.alias} />
        <DatoCopiable etiqueta="CBU" valor={datos.cbu} />
        <DatoCopiable etiqueta="Titular" valor={datos.titular} copiable={false} />
        {datos.banco ? (
          <DatoCopiable etiqueta="Banco" valor={datos.banco} copiable={false} />
        ) : null}
        <div className="flex items-baseline justify-between gap-4 py-3">
          <span className="font-extrabold">Total a transferir</span>
          <span className="font-titulos text-2xl font-bold">{formatearPrecio(datos.total)}</span>
        </div>
      </div>
      {datos.comprobanteSubido ? (
        <p className="rounded-tarjeta bg-exito p-4 font-bold contorno">
          Ya recibimos tu comprobante. Lo revisamos y te confirmamos el pago.
        </p>
      ) : (
        <>
          {motivoRechazo ? <AvisoRechazo motivo={motivoRechazo} /> : null}
          <SubirComprobante token={token} limites={datos.comprobante} />
        </>
      )}
      <p className="text-sm text-texto-suave">
        Si en 48 horas no hay comprobante, el pedido se cancela y los productos vuelven a la tienda.
      </p>
    </div>
  );
}

async function Contenido({
  params,
  searchParams,
}: Pick<PageProps<"/pedido/[token]">, "params" | "searchParams">) {
  const token = decodeURIComponent((await params).token);
  const vuelta = leerVuelta((await searchParams).pago);
  // Lo que sigue (base, links firmados) es de cada visita: queda fuera de cualquier prerender.
  await io();
  const resultado = await verPedido(token);

  if (!resultado.ok) {
    return (
      <section className="relative mx-auto mt-16 max-w-md rounded-grande bg-fondo p-6 text-center contorno">
        <GatoAsomado gato="gris" lado="centro" ancho={80} />
        <h1 className="text-2xl">No encontramos ese pedido</h1>
        <p className="mt-2 leading-relaxed">{resultado.mensaje}</p>
        <Boton href="/pedido" variante="oscuro" className="mt-5">
          Buscar mi pedido
        </Boton>
      </section>
    );
  }

  const pedido = resultado.pedido;
  const { titulo, texto } = cabecera(pedido, vuelta);
  const esperandoMercadoPago =
    pedido.estado === "pendiente_pago" && pedido.medioPago === "mercadopago";
  const celebrar = pedido.estado === "pagado" || pedido.estado === "entregado";

  return (
    <div className="grid items-start gap-8 md:grid-cols-[minmax(0,1fr)_360px] md:gap-10">
      <div className="flex flex-col gap-6">
        <header>
          {celebrar ? (
            <Image
              src={ilustraciones.mailClub.src}
              alt=""
              aria-hidden="true"
              sizes="120px"
              className="mb-3 h-auto w-28"
            />
          ) : null}
          <p className="text-sm font-extrabold text-texto-suave">Pedido {pedido.numero}</p>
          <h1 className="mt-1 text-[1.75rem] md:text-4xl">{titulo}</h1>
          <p className="mt-2 leading-relaxed md:text-lg">{texto}</p>
        </header>

        {esperandoMercadoPago && vuelta === "aprobado" ? <ConfirmandoPago /> : null}

        {pedido.estado === "despachado" && pedido.numeroSeguimiento ? (
          <Seguimiento numero={pedido.numeroSeguimiento} empresa={pedido.empresaEnvio} />
        ) : null}

        {pedido.descargas.length > 0 || pedido.descargaPendiente ? (
          <Descargas descargas={pedido.descargas} pendiente={pedido.descargaPendiente} />
        ) : null}

        {esperandoMercadoPago && pedido.puedePagarConMercadoPago && vuelta !== "aprobado" ? (
          <div className="flex max-w-sm flex-col gap-2">
            <PagarMercadoPago
              token={token}
              texto={vuelta === "rechazado" ? "Intentar de nuevo" : "Pagar con Mercado Pago"}
            />
            {pedido.venceEn ? (
              <p className="text-sm text-texto-suave">
                Reservado hasta el {fechaConHora(new Date(pedido.venceEn))}.
              </p>
            ) : null}
          </div>
        ) : null}

        {pedido.estado === "pendiente_pago" &&
        pedido.medioPago === "transferencia" &&
        pedido.puedeSubirComprobante ? (
          <BloqueTransferencia token={token} motivoRechazo={pedido.comprobanteRechazado} />
        ) : null}

        {pedido.estado === "cancelado" ||
        (pedido.estado === "pendiente_pago" &&
          !pedido.puedePagarConMercadoPago &&
          !pedido.puedeSubirComprobante) ? (
          <Boton href="/tienda" className="self-start">
            Volver a la tienda
          </Boton>
        ) : null}

        {pedido.estado !== "cancelado" ? (
          <section
            aria-labelledby="titulo-estado"
            className="rounded-tarjeta bg-fondo p-5 contorno"
          >
            <h2 id="titulo-estado" className="mb-4 text-xl">
              Estado: {textoEstado(pedido)}
            </h2>
            <PasosPedido pasos={pasosDe(pedido)} />
          </section>
        ) : null}
      </div>

      <div className="flex flex-col gap-4 md:sticky md:top-6">
        <ResumenCompra
          titulo="Detalle del pedido"
          filas={[
            ...pedido.items.map((item) => ({
              etiqueta: `${item.nombre} · ${nombreFormato[item.formato]}${item.cantidad > 1 ? ` × ${item.cantidad}` : ""}`,
              valor: formatearPrecio(item.subtotal),
            })),
            { etiqueta: "Subtotal", valor: formatearPrecio(pedido.subtotal) },
            {
              etiqueta: "Envío",
              valor: pedido.direccion ? formatearPrecio(pedido.costoEnvio) : "Sin envío",
            },
          ]}
          total={{ etiqueta: "Total", valor: formatearPrecio(pedido.total) }}
        />
        <section className="rounded-tarjeta bg-fondo p-5 text-sm leading-relaxed contorno">
          <h2 className="mb-2 font-texto text-base font-extrabold">Tus datos</h2>
          <p>{pedido.comprador.nombre}</p>
          <p className="break-all">{pedido.comprador.email}</p>
          {pedido.direccion ? (
            <p className="mt-2">
              {pedido.direccion.calle}, {pedido.direccion.ciudad}, {pedido.direccion.provincia} (
              {pedido.direccion.codigoPostal})
            </p>
          ) : null}
          <p className="mt-2 text-texto-suave">
            Pago: {pedido.medioPago === "mercadopago" ? "Mercado Pago" : "Transferencia"}
          </p>
        </section>
      </div>
    </div>
  );
}

export default function Pedido({ params, searchParams }: PageProps<"/pedido/[token]">) {
  return (
    <div className="mx-auto max-w-5xl px-4 pt-4 md:px-8 md:pt-8">
      <Suspense
        fallback={
          <div aria-hidden="true" className="h-96 animate-pulse rounded-tarjeta bg-banda" />
        }
      >
        <Contenido params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
