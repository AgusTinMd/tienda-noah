"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition, type FormEvent } from "react";
import { cotizarEnvio, crearPedido } from "@/app/acciones/checkout";
import type { EmpresaEnvio, MedioPago, ResultadoEnvio } from "@/app/acciones/tipos";
import { Boton } from "@/componentes/Boton";
import { Campo, CampoSelector } from "@/componentes/Campo";
import { unir } from "@/componentes/clases";
import { errorDeEmail } from "@/componentes/email";
import { ElegirEnvio } from "@/componentes/ElegirEnvio";
import { masBarata } from "@/componentes/envio";
import { formatearPrecio } from "@/componentes/formato";
import { ResumenCompra } from "@/componentes/ResumenCompra";
import { recordarPedido } from "./ultimo-pedido";

/** Texto para direcciones a las que no llega el envío (reemplaza al genérico del servidor). */
export const TEXTO_SIN_ENVIO =
  "Por ahora no llegamos a esa dirección. Escribinos y buscamos otra forma de hacerte llegar el pedido.";

/** Las empresas que envían a la dirección cotizada, de la más barata a la más cara. */
const opcionesDe = (r: ResultadoEnvio) => (r.ok && r.requiereEnvio ? r.opciones : []);

export interface LineaResumen {
  clave: string;
  nombre: string;
  detalle: string;
  subtotal: number;
}

type Cotizacion =
  | { estado: "sin_datos" }
  | { estado: "cargando" }
  | { estado: "lista"; resultado: ResultadoEnvio; destino: string };

const opcionesPago: { valor: MedioPago; titulo: string; detalle: string }[] = [
  {
    valor: "mercadopago",
    titulo: "Mercado Pago",
    detalle: "Tarjeta, débito o dinero en cuenta. Te llevamos a Mercado Pago para pagar.",
  },
  {
    valor: "transferencia",
    titulo: "Transferencia bancaria",
    detalle: "Te reservamos todo por 48 horas para que transfieras y subas el comprobante.",
  },
];

const tituloPaso = "font-titulos text-xl font-bold md:text-2xl";

/**
 * Checkout como invitado: datos, envío (cotizado por el servidor) y medio de pago. Los precios y
 * el envío salen siempre de las acciones; acá solo se muestran.
 */
export function FormularioCheckout({
  lineas,
  subtotal,
  requiereEnvio,
  provincias,
  cotizar: cotizarAccion = cotizarEnvio,
  crear = crearPedido,
}: {
  lineas: LineaResumen[];
  subtotal: number;
  requiereEnvio: boolean;
  provincias: readonly string[];
  /** Para las vistas previas: por defecto, las acciones del servidor. */
  cotizar?: typeof cotizarEnvio;
  crear?: typeof crearPedido;
}) {
  const router = useRouter();
  const id = useId();
  const formulario = useRef<HTMLFormElement>(null);
  const [cotizacion, setCotizacion] = useState<Cotizacion>({ estado: "sin_datos" });
  const [empresa, setEmpresa] = useState<EmpresaEnvio | null>(null);
  const [error, setError] = useState<{ mensaje: string; alCarrito: boolean } | null>(null);
  const [errorEnvio, setErrorEnvio] = useState("");
  const [errorEmail, setErrorEmail] = useState<string | undefined>();
  const [enviando, iniciar] = useTransition();
  const [redirigiendo, setRedirigiendo] = useState(false);
  const ultimaConsulta = useRef("");

  // Si vuelve de Mercado Pago con "atrás", el navegador puede restaurar esta página tal como
  // quedó ("Te llevamos al pago…"). Se libera el botón y se vuelve a leer: el carrito ya está
  // vacío y la página muestra el link al pedido.
  useEffect(() => {
    const alVolver = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      setRedirigiendo(false);
      router.refresh();
    };
    window.addEventListener("pageshow", alVolver);
    return () => window.removeEventListener("pageshow", alVolver);
  }, [router]);

  /**
   * Cotiza la dirección del formulario. Con `repetir`, vuelve a cotizar la última consultada: se
   * usa al confirmar, cuando el formulario está deshabilitado y sus campos no se pueden leer.
   */
  async function cotizar(repetir = false) {
    const datos = new FormData(formulario.current ?? undefined);
    const [provincia = "", codigoPostal = ""] = repetir
      ? ultimaConsulta.current.split("|")
      : [String(datos.get("provincia") ?? ""), String(datos.get("codigoPostal") ?? "").trim()];
    if (!provincia || codigoPostal.length < 4) {
      setCotizacion({ estado: "sin_datos" });
      return;
    }
    const consulta = `${provincia}|${codigoPostal}`;
    if (consulta === ultimaConsulta.current && !repetir) return;
    ultimaConsulta.current = consulta;
    setErrorEnvio("");
    setCotizacion({ estado: "cargando" });
    try {
      const resultado = await cotizarAccion({ provincia, codigoPostal });
      if (ultimaConsulta.current !== consulta) return;
      setCotizacion({ estado: "lista", resultado, destino: `${provincia}, CP ${codigoPostal}` });
      // Con cada dirección nueva se preselecciona la más barata.
      setEmpresa(masBarata(opcionesDe(resultado))?.empresa ?? null);
    } catch {
      ultimaConsulta.current = "";
      setCotizacion({ estado: "sin_datos" });
      setErrorEnvio("No pudimos calcular el envío. Probá de nuevo en un rato.");
    }
  }

  function alEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    const texto = (clave: string) => String(datos.get(clave) ?? "").trim();
    setError(null);
    setErrorEnvio("");
    // El formato del email lo revisa la misma regla que el servidor (emailValido), no el navegador.
    const problemaEmail = errorDeEmail(texto("email"));
    setErrorEmail(problemaEmail);
    if (problemaEmail) {
      const campo = evento.currentTarget.elements.namedItem("email");
      if (campo instanceof HTMLElement) campo.focus();
      return;
    }
    iniciar(async () => {
      try {
        const resultado = await crear({
          comprador: {
            email: texto("email"),
            nombre: texto("nombre"),
            telefono: texto("telefono") || null,
          },
          direccion: requiereEnvio
            ? {
                calle: texto("calle"),
                ciudad: texto("ciudad"),
                provincia: texto("provincia"),
                codigoPostal: texto("codigoPostal"),
              }
            : null,
          empresaEnvio: requiereEnvio ? empresa : null,
          medioPago: (texto("medioPago") || "mercadopago") as MedioPago,
        });
        if (resultado.ok) {
          setRedirigiendo(true);
          recordarPedido(resultado);
          if (resultado.medioPago === "mercadopago" && resultado.urlPago) {
            window.location.assign(resultado.urlPago);
          } else {
            router.push(`/pedido/${encodeURIComponent(resultado.token)}`);
          }
          return;
        }
        if (resultado.error === "sin_envio") setErrorEnvio(TEXTO_SIN_ENVIO);
        else if (resultado.error === "falta_empresa_envio")
          setErrorEnvio("Elegí con qué empresa te lo mandamos.");
        else if (resultado.error === "empresa_envio_no_disponible") {
          // Cambió la tarifa de la zona: se vuelve a cotizar para mostrar las opciones de ahora.
          void cotizar(true).then(() =>
            setErrorEnvio("Cambiaron las opciones de envío para tu dirección. Elegí de nuevo."),
          );
        } else if (resultado.error === "falta_direccion") setErrorEnvio(resultado.mensaje);
        else {
          setError({
            mensaje: resultado.mensaje,
            alCarrito: ["carrito_vacio", "carrito_con_problemas", "sin_stock"].includes(
              resultado.error,
            ),
          });
        }
      } catch {
        setError({
          mensaje: "No pudimos crear el pedido. Probá de nuevo en un rato.",
          alCarrito: false,
        });
      }
    });
  }

  const opciones = cotizacion.estado === "lista" ? opcionesDe(cotizacion.resultado) : [];
  const opcion = opciones.find((o) => o.empresa === empresa) ?? null;
  const costoEnvio = !requiereEnvio ? 0 : opcion ? opcion.costo : null;
  const ocupado = enviando || redirigiendo;
  const destino = cotizacion.estado === "lista" ? cotizacion.destino : "";

  let textoEnvio: React.ReactNode = null;
  if (requiereEnvio) {
    if (cotizacion.estado === "cargando") textoEnvio = "Calculando el envío…";
    else if (cotizacion.estado === "lista") {
      const r = cotizacion.resultado;
      if (!r.ok) textoEnvio = r.error === "sin_envio" ? TEXTO_SIN_ENVIO : r.mensaje;
      else if (r.requiereEnvio && opciones.length === 0) textoEnvio = TEXTO_SIN_ENVIO;
    }
  }
  const envioConProblema =
    Boolean(errorEnvio) ||
    (cotizacion.estado === "lista" && (!cotizacion.resultado.ok || opciones.length === 0));

  return (
    <form
      ref={formulario}
      onSubmit={alEnviar}
      aria-busy={ocupado}
      className="grid items-start gap-8 md:grid-cols-[minmax(0,1fr)_360px] md:gap-10"
    >
      <div className="flex flex-col gap-8">
        <fieldset className="flex flex-col gap-4" disabled={ocupado}>
          <legend className={tituloPaso}>1. Tus datos</legend>
          {/* type="text" con teclado de email: el formato lo revisa errorDeEmail, con la regla del
              servidor y el mensaje en español, en vez de la validación del navegador. */}
          <Campo
            etiqueta="Email"
            name="email"
            type="text"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            required
            error={errorEmail}
            ayuda="Te mandamos ahí el detalle del pedido y el link para seguirlo."
          />
          <Campo etiqueta="Nombre y apellido" name="nombre" autoComplete="name" required />
          <Campo
            etiqueta="Teléfono (opcional)"
            name="telefono"
            type="tel"
            autoComplete="tel"
            ayuda="Por si tenemos que avisarte algo del envío."
          />
        </fieldset>

        {requiereEnvio ? (
          <fieldset className="flex flex-col gap-4" disabled={ocupado}>
            <legend className={tituloPaso}>2. Envío</legend>
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_160px]">
              <CampoSelector
                etiqueta="Provincia"
                name="provincia"
                required
                defaultValue=""
                autoComplete="address-level1"
                onChange={() => cotizar()}
                opciones={[
                  { valor: "", texto: "Elegí tu provincia" },
                  ...provincias.map((provincia) => ({ valor: provincia, texto: provincia })),
                ]}
              />
              <Campo
                etiqueta="Código postal"
                name="codigoPostal"
                required
                inputMode="numeric"
                autoComplete="postal-code"
                maxLength={8}
                onBlur={() => cotizar()}
              />
            </div>
            <Campo
              etiqueta="Calle, número, piso y depto"
              name="calle"
              required
              autoComplete="street-address"
            />
            <Campo
              etiqueta="Ciudad o localidad"
              name="ciudad"
              required
              autoComplete="address-level2"
            />
            <p
              id={`${id}-envio`}
              role="status"
              aria-live="polite"
              className={unir(
                "rounded-campo px-4 py-3 text-sm leading-relaxed empty:hidden",
                envioConProblema ? "bg-error-claro font-bold text-error" : "bg-banda",
              )}
            >
              {errorEnvio || textoEnvio}
            </p>
            <ElegirEnvio
              opciones={opciones}
              elegida={empresa}
              alElegir={setEmpresa}
              destino={destino}
            />
          </fieldset>
        ) : (
          <p className="rounded-campo bg-banda px-4 py-3 text-sm">
            Todo tu pedido es digital: no hay envío.
          </p>
        )}

        <fieldset className="flex flex-col gap-2" disabled={ocupado}>
          <legend className={unir(tituloPaso, "mb-2")}>{requiereEnvio ? "3" : "2"}. Pago</legend>
          {opcionesPago.map((opcion, indice) => (
            <label
              key={opcion.valor}
              className="flex cursor-pointer gap-3 rounded-2xl bg-fondo p-4 contorno has-[:checked]:bg-acento-claro has-[:focus-visible]:anillo-foco"
            >
              <input
                type="radio"
                name="medioPago"
                value={opcion.valor}
                defaultChecked={indice === 0}
                className="mt-1 size-5 shrink-0 accent-oscuro"
              />
              <span>
                <span className="block font-extrabold">{opcion.titulo}</span>
                <span className="block text-sm text-texto-suave">{opcion.detalle}</span>
              </span>
            </label>
          ))}
        </fieldset>
      </div>

      <ResumenCompra
        className="md:sticky md:top-6"
        filas={[
          ...lineas.map((linea) => ({
            etiqueta: `${linea.nombre} · ${linea.detalle}`,
            valor: formatearPrecio(linea.subtotal),
          })),
          { etiqueta: "Subtotal", valor: formatearPrecio(subtotal) },
          {
            etiqueta: opcion && opciones.length > 1 ? `Envío (${opcion.nombreEmpresa})` : "Envío",
            valor:
              costoEnvio === null ? (
                <span className="font-semibold text-texto-suave">Elegí provincia y CP</span>
              ) : costoEnvio === 0 ? (
                "Sin envío"
              ) : (
                formatearPrecio(costoEnvio)
              ),
          },
        ]}
        total={
          costoEnvio === null
            ? undefined
            : { etiqueta: "Total", valor: formatearPrecio(subtotal + costoEnvio) }
        }
      >
        <Boton type="submit" ancho disabled={ocupado} aria-busy={ocupado}>
          {redirigiendo ? "Te llevamos al pago…" : enviando ? "Confirmando…" : "Confirmar pedido"}
        </Boton>
        <div role="alert" className="empty:hidden">
          {error ? (
            <p className="rounded-campo bg-error-claro px-4 py-3 text-sm font-bold text-error">
              {error.mensaje}{" "}
              {error.alCarrito ? (
                <Link href="/carrito" className="text-error">
                  Volver al carrito
                </Link>
              ) : null}
            </p>
          ) : null}
        </div>
        <p className="text-xs leading-snug text-texto-suave">
          El total final lo confirma la tienda al crear el pedido.
        </p>
      </ResumenCompra>
    </form>
  );
}
