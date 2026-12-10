"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import { Boton } from "@/componentes/Boton";
import { Campo, CampoSelector } from "@/componentes/Campo";
import { IconoArchivo } from "@/componentes/iconos";
import { Tarjeta } from "@/componentes/Tarjeta";
import type { Mes } from "@/core/compartido/fechas";
import { Interruptor } from "../_piezas/Interruptor";
import { leerPrecio, precioEnCampo } from "../productos/vista";
import type { AccionesMailClub, CampoEdicion, DatosEdicion, EdicionPanel } from "./tipos";
import {
  estadoEdicion,
  hrefEdicion,
  hrefMailClub,
  mesConAnio,
  mesesParaElegir,
  ventanaDeVenta,
} from "./vista";

type Errores = Partial<Record<CampoEdicion, string>>;

/** Crear o editar una edición del mail club, con publicar y despublicar. */
export function FormularioEdicion({
  edicion,
  acciones,
  ahora,
  diaCorte,
}: {
  /** Null para una edición nueva. */
  edicion: EdicionPanel | null;
  acciones: AccionesMailClub;
  ahora: Date;
  diaCorte: number;
}) {
  const router = useRouter();
  const id = useId();
  const [enCurso, iniciar] = useTransition();
  const meses = mesesParaElegir(ahora, diaCorte);
  const [mes, setMes] = useState<Mes>(edicion?.mes ?? meses[0]);
  const [tematica, setTematica] = useState(edicion?.tematica ?? "");
  const [textoBanner, setTextoBanner] = useState(edicion?.textoBanner ?? "");
  const [banner, setBanner] = useState<{ ruta: string | null; url: string | null }>({
    ruta: null,
    url: edicion?.banner ?? null,
  });
  const [cambioBanner, setCambioBanner] = useState(false);
  const [papel, setPapel] = useState(
    edicion?.precioPapel != null ? precioEnCampo(edicion.precioPapel) : "",
  );
  const [digital, setDigital] = useState(
    edicion?.precioDigital != null ? precioEnCampo(edicion.precioDigital) : "",
  );
  const [publicada, setPublicada] = useState(edicion?.publicada ?? false);
  const [errores, setErrores] = useState<Errores>({});
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const cerrada = edicion ? estadoEdicion(edicion, ahora, diaCorte) === "cerrada" : false;
  const { desde, hasta } = ventanaDeVenta(mes, diaCorte);
  // Una edición ya guardada de un mes que pasó sigue mostrando su mes, aunque no se pueda elegir.
  const opcionesMes = (meses.includes(mes) ? meses : [mes, ...meses]).map((m) => ({
    valor: m,
    texto: mesConAnio(m),
  }));

  const enfocarError = () =>
    requestAnimationFrame(() =>
      document.querySelector<HTMLElement>(`#${CSS.escape(id)} [aria-invalid="true"]`)?.focus(),
    );

  async function subir(archivo: File | undefined) {
    if (!archivo) return;
    setErrorBanner(null);
    setSubiendo(true);
    const r = await acciones.subirBanner(archivo).catch(() => null);
    setSubiendo(false);
    if (!r || !r.ok) {
      setErrorBanner(r?.mensaje ?? `No pudimos subir ${archivo.name}. Probá de nuevo.`);
      return;
    }
    setBanner({ ruta: r.ruta, url: r.url });
    setCambioBanner(true);
  }

  function enviar() {
    setError(null);
    setAviso(null);
    const e: Errores = {};
    const precioPapel = papel.trim() ? leerPrecio(papel) : null;
    const precioDigital = digital.trim() ? leerPrecio(digital) : null;
    if (papel.trim() && (precioPapel === null || precioPapel <= 0))
      e.precioPapel = "Escribí el precio, por ejemplo 4.500.";
    if (digital.trim() && (precioDigital === null || precioDigital <= 0))
      e.precioDigital = "Escribí el precio, por ejemplo 2.200.";
    if (!papel.trim() && !digital.trim())
      e.precioPapel = "Poné al menos un precio: en papel o digital.";
    setErrores(e);
    if (Object.keys(e).length > 0) {
      setError("Revisá los campos marcados.");
      enfocarError();
      return;
    }
    const datos: DatosEdicion = {
      mes,
      tematica: tematica.trim(),
      textoBanner: textoBanner.trim(),
      ...(cambioBanner && banner.ruta ? { rutaBanner: banner.ruta } : {}),
      precioPapel,
      precioDigital,
      publicada,
    };
    iniciar(async () => {
      const r = await (edicion ? acciones.editar(edicion.id, datos) : acciones.crear(datos)).catch(
        () => null,
      );
      if (!r) return setError("Algo falló de nuestro lado. Probá de nuevo en un rato.");
      if (!r.ok) {
        setErrores(r.campo ? { [r.campo]: r.mensaje } : {});
        setError(r.campo ? "Revisá los campos marcados." : r.mensaje);
        enfocarError();
        return;
      }
      if (!edicion) {
        router.push(hrefEdicion(r.edicion.id));
        return;
      }
      setCambioBanner(false);
      setAviso(
        r.edicion.publicada
          ? "Listo: guardaste la edición. Está publicada."
          : "Listo: guardaste la edición. Está oculta hasta que la publiques.",
      );
      router.refresh();
    });
  }

  const titulo = edicion ? mesConAnio(edicion.mes) : "Nueva edición";
  const botonGuardar = (
    <Boton type="submit" form={id} disabled={enCurso || subiendo}>
      {enCurso ? "Guardando…" : edicion ? "Guardar edición" : "Crear edición"}
    </Boton>
  );

  return (
    <div className="mx-auto max-w-3xl px-4 pt-4 md:px-10 md:pt-8">
      <Link href={hrefMailClub} className="text-sm font-extrabold">
        ← Mail club
      </Link>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-extrabold tracking-wide text-texto-suave uppercase">
            {edicion ? "Editar edición" : "Cargar edición"}
          </p>
          <h1 className="text-[1.75rem] md:text-4xl">{titulo}</h1>
        </div>
        <div className="hidden md:block">{botonGuardar}</div>
      </div>

      {cerrada ? (
        <Tarjeta tono="banda" className="mt-4 p-4">
          <p className="leading-relaxed">
            <strong>Esta edición ya cerró.</strong> Podés corregir los textos, pero ya no se vende.
          </p>
        </Tarjeta>
      ) : null}

      <p
        aria-live="polite"
        className="mt-4 rounded-campo bg-retrato px-4 py-3 font-bold empty:hidden"
      >
        {aviso}
      </p>
      <p
        role="alert"
        className="mt-4 rounded-campo bg-error-claro px-4 py-3 font-bold text-error empty:hidden"
      >
        {error}
      </p>

      <form
        id={id}
        noValidate
        onSubmit={(ev) => {
          ev.preventDefault();
          enviar();
        }}
        className="mt-4 flex flex-col gap-4"
      >
        <Tarjeta className="flex flex-col gap-4 p-4 md:p-5">
          <CampoSelector
            etiqueta="Mes"
            value={mes}
            onChange={(ev) => setMes(ev.target.value)}
            opciones={opcionesMes}
            error={errores.mes}
            disabled={Boolean(edicion)}
            ayuda={
              edicion ? "El mes no se cambia: si te equivocaste, cargá otra edición." : undefined
            }
          />
          <Campo
            etiqueta="Temática"
            ayuda="Si es sorpresa, dejala vacía."
            value={tematica}
            onChange={(ev) => setTematica(ev.target.value)}
            error={errores.tematica}
            placeholder="Verano en el cerro"
            maxLength={80}
          />
          <Campo
            etiqueta="Texto del banner"
            ayuda="Lo que se lee grande en el inicio de la tienda."
            value={textoBanner}
            onChange={(ev) => setTextoBanner(ev.target.value)}
            error={errores.textoBanner}
            placeholder={`¡Unite a mi mail club de ${mesConAnio(mes).split(" ")[0].toLowerCase()}!`}
            maxLength={80}
          />
          <div>
            <p className="mb-1.5 font-extrabold">
              Imagen del banner <span className="font-normal text-texto-suave">(opcional)</span>
            </p>
            <div className="flex min-h-14 items-center gap-3 rounded-campo py-2 pr-2 pl-3 contorno-interno">
              {banner.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={banner.url} alt="" className="size-11 rounded-campo object-cover" />
              ) : (
                <IconoArchivo />
              )}
              <span className="flex-1 text-sm">
                {subiendo ? "Subiendo…" : banner.url ? "Imagen cargada" : "Sin imagen"}
              </span>
              <input
                ref={input}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(ev) => {
                  void subir(ev.target.files?.[0]);
                  ev.target.value = "";
                }}
              />
              <Boton
                variante="contorno"
                tamano="chico"
                onClick={() => input.current?.click()}
                disabled={subiendo}
              >
                {banner.url ? "Cambiar" : "Subir imagen"}
              </Boton>
            </div>
            {errorBanner ? (
              <p role="alert" className="mt-1 text-sm font-bold text-error">
                {errorBanner}
              </p>
            ) : null}
          </div>
        </Tarjeta>

        <Tarjeta className="p-4 md:p-5">
          <div className="grid grid-cols-2 gap-3">
            <Campo
              etiqueta="Precio en papel ($)"
              inputMode="decimal"
              placeholder="4.500"
              value={papel}
              onChange={(ev) => setPapel(ev.target.value)}
              error={errores.precioPapel}
            />
            <Campo
              etiqueta="Precio digital ($)"
              inputMode="decimal"
              placeholder="2.200"
              value={digital}
              onChange={(ev) => setDigital(ev.target.value)}
              error={errores.precioDigital}
            />
          </div>
          <p className="mt-2 text-sm text-texto-suave">
            Dejá vacío el formato que no vendas este mes.
          </p>
        </Tarjeta>

        <Tarjeta className="p-4 md:p-5">
          <Interruptor
            etiqueta="Publicada"
            ayuda={
              cerrada
                ? "Ya cerró: no se vende aunque esté publicada."
                : publicada
                  ? `Se vende del ${desde} al ${hasta}.`
                  : `Si la publicás, sale a la venta el ${desde} y se vende hasta el ${hasta}.`
            }
            activo={publicada}
            cambiar={setPublicada}
          />
        </Tarjeta>
      </form>

      <div className="sticky bottom-[calc(4.6rem+env(safe-area-inset-bottom))] z-30 -mx-4 mt-4 border-t-2 border-banda bg-fondo px-4 py-3 md:hidden">
        <div className="flex [&>*]:flex-1">{botonGuardar}</div>
      </div>
    </div>
  );
}
