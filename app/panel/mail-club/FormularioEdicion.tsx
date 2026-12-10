"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Boton } from "@/componentes/Boton";
import { Campo, CampoSelector } from "@/componentes/Campo";
import { IconoAlerta, IconoArchivo } from "@/componentes/iconos";
import { Tarjeta } from "@/componentes/Tarjeta";
import type { Mes } from "@/core/compartido/fechas";
import { Interruptor } from "../_piezas/Interruptor";
import { leerPrecio, precioEnCampo } from "../productos/vista";
import {
  CAMPO_DEL_ERROR,
  type AccionesMailClub,
  type CampoEdicion,
  type DatosEdicionEntrada,
  type EdicionPanel,
} from "./tipos";
import { diaYMes, digitalSinArchivo, hrefEdicion, hrefMailClub, mesConAnio } from "./vista";

type Errores = Partial<Record<CampoEdicion, string>>;

const enCampo = (precio: number | null) => (precio !== null ? precioEnCampo(precio) : "");

/** Crear o editar una edición del mail club, con publicar y despublicar. */
export function FormularioEdicion({
  edicion: inicial,
  acciones,
  meses,
}: {
  /** Null para una edición nueva. */
  edicion: EdicionPanel | null;
  acciones: AccionesMailClub;
  /** Los meses que se pueden elegir, desde el de entrega. */
  meses: Mes[];
}) {
  const router = useRouter();
  const id = useId();
  const [enCurso, iniciar] = useTransition();
  const [edicion, setEdicion] = useState(inicial);
  const [mes, setMes] = useState<Mes>(inicial?.mes ?? meses[0]);
  const [tematica, setTematica] = useState(inicial?.tematica ?? "");
  const [textoBanner, setTextoBanner] = useState(inicial?.textoBanner ?? "");
  const [papel, setPapel] = useState(enCampo(inicial?.precioFisico ?? null));
  const [digital, setDigital] = useState(enCampo(inicial?.precioDigital ?? null));
  const [publicada, setPublicada] = useState(inicial?.activa ?? false);
  const [errores, setErrores] = useState<Errores>({});
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const cerrada = edicion?.estado === "cerrada";
  const conPedidos = (edicion?.enPedidos ?? 0) > 0;
  // Con pedidos, el mes no se cambia y no se saca un formato que ya se vendía.
  const mesFijo = cerrada || conPedidos;
  const papelFijo = conPedidos && edicion?.precioFisico !== null;
  const digitalFijo = conPedidos && edicion?.precioDigital !== null;
  const opcionesMes = (meses.includes(mes) ? meses : [mes, ...meses]).map((m) => ({
    valor: m,
    texto: mesConAnio(m),
  }));

  const enfocarError = () =>
    requestAnimationFrame(() =>
      document.querySelector<HTMLElement>(`#${CSS.escape(id)} [aria-invalid="true"]`)?.focus(),
    );

  function enviar() {
    if (cerrada) return;
    setError(null);
    setAviso(null);
    const e: Errores = {};
    const precioFisico = papel.trim() ? leerPrecio(papel) : null;
    const precioDigital = digital.trim() ? leerPrecio(digital) : null;
    if (papel.trim() && (precioFisico === null || precioFisico <= 0))
      e.precioFisico = "Escribí el precio, por ejemplo 4.500.";
    else if (!papel.trim() && papelFijo)
      e.precioFisico = "Ya tiene pedidos en papel: no se puede dejar de vender este formato.";
    if (digital.trim() && (precioDigital === null || precioDigital <= 0))
      e.precioDigital = "Escribí el precio, por ejemplo 2.200.";
    else if (!digital.trim() && digitalFijo)
      e.precioDigital = "Ya tiene pedidos digitales: no se puede dejar de vender este formato.";
    if (!papel.trim() && !digital.trim())
      e.precioFisico = "Poné al menos un precio: en papel o digital.";
    setErrores(e);
    if (Object.keys(e).length > 0) {
      setError("Revisá los campos marcados.");
      enfocarError();
      return;
    }
    const datos: DatosEdicionEntrada = {
      mes,
      tematica: tematica.trim(),
      textoBanner: textoBanner.trim(),
      precioFisico,
      precioDigital,
    };
    iniciar(async () => {
      try {
        let r = edicion
          ? await acciones.editar(edicion.id, mesFijo ? { ...datos, mes: edicion.mes } : datos)
          : await acciones.crear(datos);
        // Publicar es una acción aparte; una edición nueva queda oculta.
        if (r.ok && publicada !== r.edicion.activa) {
          r = await (publicada ? acciones.publicar : acciones.despublicar)(r.edicion.id);
        }
        if (!r.ok) {
          const campo = CAMPO_DEL_ERROR[r.error];
          setErrores(campo ? { [campo]: r.mensaje } : {});
          setError(campo ? "Revisá los campos marcados." : r.mensaje);
          enfocarError();
          return;
        }
        if (!edicion) {
          router.push(hrefEdicion(r.edicion.id));
          return;
        }
        setEdicion(r.edicion);
        setPublicada(r.edicion.activa);
        setAviso(
          r.edicion.activa
            ? "Listo: guardaste la edición. Está publicada."
            : "Listo: guardaste la edición. Está oculta hasta que la publiques.",
        );
        router.refresh();
      } catch {
        setError("Algo falló de nuestro lado. Probá de nuevo en un rato.");
      }
    });
  }

  const titulo = edicion ? mesConAnio(edicion.mes) : "Nueva edición";
  const botonGuardar = cerrada ? null : (
    <Boton type="submit" form={id} disabled={enCurso}>
      {enCurso ? "Guardando…" : edicion ? "Guardar edición" : "Crear edición"}
    </Boton>
  );
  // Las fechas de venta: las del servidor si el mes no cambió; si no, se calculan al guardar.
  const periodo = edicion && edicion.mes === mes ? edicion.periodo : null;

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
            <strong>Esta edición ya cerró.</strong> Queda como registro de lo vendido (
            {edicion?.vendidas === 1 ? "1 vendida" : `${edicion?.vendidas} vendidas`}): no se edita
            ni se publica.
          </p>
        </Tarjeta>
      ) : null}

      {edicion && !cerrada && digitalSinArchivo(edicion) ? (
        <Tarjeta tono="acento-claro" className="mt-4 flex gap-3 p-4">
          <span className="shrink-0">
            <IconoAlerta />
          </span>
          <p className="leading-relaxed">
            <strong>El digital todavía no se vende:</strong> falta cargar su archivo. Mientras tanto
            se compra solo en papel.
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
        <fieldset disabled={cerrada} className="flex flex-col gap-4">
          <Tarjeta className="flex flex-col gap-4 p-4 md:p-5">
            <CampoSelector
              etiqueta="Mes"
              value={mes}
              onChange={(ev) => setMes(ev.target.value)}
              opciones={opcionesMes}
              error={errores.mes}
              disabled={mesFijo}
              ayuda={
                conPedidos
                  ? "Ya tiene pedidos, así que el mes no se cambia."
                  : edicion
                    ? undefined
                    : "Una edición por mes."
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
                Imagen del banner{" "}
                <span className="font-normal text-texto-suave">(próximamente)</span>
              </p>
              <div className="flex min-h-14 items-center gap-3 rounded-campo bg-deshabilitado py-2 pr-2 pl-3 text-sobre-deshabilitado">
                <IconoArchivo />
                <span className="flex-1 text-sm">
                  Muy pronto vas a poder subir la imagen desde acá.
                </span>
                <Boton variante="contorno" tamano="chico" disabled>
                  Subir imagen
                </Boton>
              </div>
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
                error={errores.precioFisico}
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
              {conPedidos
                ? "Ya tiene pedidos: podés cambiar los precios, pero no dejar de vender un formato."
                : "Dejá vacío el formato que no vendas este mes. La carta en papel no tiene límite de stock."}
            </p>
          </Tarjeta>

          <Tarjeta className="p-4 md:p-5">
            <Interruptor
              etiqueta="Publicada"
              ayuda={
                periodo
                  ? publicada
                    ? `Se vende del ${diaYMes(periodo.desde)} al ${diaYMes(periodo.hasta)}.`
                    : `Si la publicás, sale a la venta el ${diaYMes(periodo.desde)} y se vende hasta el ${diaYMes(periodo.hasta)}.`
                  : "Se vende desde el día después del corte del mes anterior hasta el corte de su mes."
              }
              activo={publicada}
              cambiar={setPublicada}
              deshabilitado={cerrada}
            />
          </Tarjeta>
        </fieldset>
      </form>

      {botonGuardar ? (
        <div className="sticky bottom-[calc(4.6rem+env(safe-area-inset-bottom))] z-30 -mx-4 mt-4 border-t-2 border-banda bg-fondo px-4 py-3 md:hidden">
          <div className="flex [&>*]:flex-1">{botonGuardar}</div>
        </div>
      ) : null}
    </div>
  );
}
