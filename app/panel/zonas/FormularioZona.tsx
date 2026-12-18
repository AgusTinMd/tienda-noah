"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Boton } from "@/componentes/Boton";
import { Campo } from "@/componentes/Campo";
import { Tarjeta } from "@/componentes/Tarjeta";
import { PROVINCIAS } from "@/core/envios/zonas";
import { EMPRESAS_ENVIO, type EmpresaEnvio, type TarifaEnvio } from "@/app/acciones/tipos";
import { Dialogo } from "../_piezas/Dialogo";
import { Interruptor } from "../_piezas/Interruptor";
import { leerPrecio, precioEnCampo } from "../productos/vista";
import {
  CAMPO_DEL_ERROR,
  type AccionesZonas,
  type CampoZona,
  type DatosZonaEntrada,
  type ZonaPanel,
} from "./tipos";
import {
  EnvioPorEmpresa,
  type ErroresEmpresas,
  type ValorEmpresa,
  type ValoresEmpresas,
} from "./EnvioPorEmpresa";
import { hrefZona, hrefZonas, leerCodigosPostales } from "./vista";

type Errores = Partial<Record<CampoZona, string>>;

/** Los campos de cada empresa: las que tienen tarifa, ofrecidas. Una zona nueva arranca con Andreani. */
function valoresDe(zona: ZonaPanel | null): ValoresEmpresas {
  return Object.fromEntries(
    EMPRESAS_ENVIO.map((empresa) => {
      const t = zona?.tarifas.find((x) => x.empresa === empresa);
      const ofrecer = zona ? Boolean(t) : empresa === EMPRESAS_ENVIO[0];
      return [
        empresa,
        { ofrecer, precio: t ? precioEnCampo(t.precio) : "", plazo: t?.plazoEstimado ?? "" },
      ];
    }),
  ) as ValoresEmpresas;
}

/** Crear o editar una zona de envío. */
export function FormularioZona({
  zona,
  acciones,
}: {
  /** Null para una zona nueva. */
  zona: ZonaPanel | null;
  acciones: Pick<AccionesZonas, "crear" | "editar" | "borrar" | "pausar">;
}) {
  const router = useRouter();
  const id = useId();
  const [enCurso, iniciar] = useTransition();
  const [nombre, setNombre] = useState(zona?.nombre ?? "");
  const [empresas, setEmpresas] = useState<ValoresEmpresas>(() => valoresDe(zona));
  const [erroresEmpresas, setErroresEmpresas] = useState<ErroresEmpresas>({});
  const [provincias, setProvincias] = useState<string[]>(zona?.provincias ?? []);
  const [codigos, setCodigos] = useState(zona?.codigosPostales.join(", ") ?? "");
  const [activa, setActiva] = useState(zona?.activa ?? true);
  const [errores, setErrores] = useState<Errores>({});
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [borrando, setBorrando] = useState(false);
  /** El servidor no la deja borrar porque tiene pedidos: se ofrece pausarla. */
  const [conPedidos, setConPedidos] = useState<string | null>(null);

  const enfocarError = () =>
    requestAnimationFrame(() =>
      document
        .querySelector<HTMLElement>(
          `#${CSS.escape(id)} [aria-invalid="true"], #${CSS.escape(id)} fieldset[data-error] input`,
        )
        ?.focus(),
    );

  function alternar(p: string) {
    setProvincias((l) =>
      l.includes(p) ? l.filter((x) => x !== p) : PROVINCIAS.filter((x) => x === p || l.includes(x)),
    );
  }

  function enviar() {
    setError(null);
    setAviso(null);
    const e: Errores = {};
    const ee: ErroresEmpresas = {};
    const ofrecidas = EMPRESAS_ENVIO.filter((k) => empresas[k].ofrecer);
    const precios = Object.fromEntries(
      ofrecidas.map((k) => [k, leerPrecio(empresas[k].precio)]),
    ) as Partial<Record<EmpresaEnvio, number | null>>;
    const leidos = leerCodigosPostales(codigos);
    if (!nombre.trim()) e.nombre = "Escribí el nombre de la zona.";
    if (ofrecidas.length === 0) e.empresas = "Ofrecé al menos una empresa en la zona.";
    for (const k of ofrecidas)
      if (precios[k] === null)
        ee[k] = { precio: "Escribí el precio, por ejemplo 2.700. Si es gratis, 0." };
    if (provincias.length === 0 && leidos.codigos.length === 0)
      e.provincias = "Elegí al menos una provincia, o cargá códigos postales.";
    if (leidos.invalidos.length > 0)
      e.codigosPostales = `No entendimos ${leidos.invalidos.map((c) => `“${c}”`).join(", ")}. Cada código tiene 4 números (4000) o es un rango (4000-4199).`;
    setErrores(e);
    setErroresEmpresas(ee);
    if (Object.keys(e).length > 0 || Object.keys(ee).length > 0) {
      setError("Revisá los campos marcados.");
      enfocarError();
      return;
    }
    const tarifas: TarifaEnvio[] = ofrecidas.map((empresa) => ({
      empresa,
      precio: precios[empresa] ?? 0,
      plazoEstimado: empresas[empresa].plazo.trim(),
    }));
    const datos: DatosZonaEntrada = {
      nombre: nombre.trim(),
      tarifas,
      provincias,
      codigosPostales: leidos.codigos,
      activa,
    };
    iniciar(async () => {
      const r = await (zona ? acciones.editar(zona.id, datos) : acciones.crear(datos)).catch(
        () => null,
      );
      if (!r) return setError("Algo falló de nuestro lado. Probá de nuevo en un rato.");
      if (!r.ok) {
        const campo = CAMPO_DEL_ERROR[r.error];
        if ((campo === "precio" || campo === "plazoEstimado") && r.empresa) {
          setErrores({});
          setErroresEmpresas({
            [r.empresa]: { [campo === "precio" ? "precio" : "plazo"]: r.mensaje },
          });
        } else if (campo === "precio" || campo === "plazoEstimado" || campo === "empresas") {
          setErrores({ empresas: r.mensaje });
        } else setErrores(campo ? { [campo]: r.mensaje } : {});
        setError(campo ? "Revisá los campos marcados." : r.mensaje);
        enfocarError();
        return;
      }
      if (!zona) {
        router.push(hrefZona(r.zona.id));
        return;
      }
      setCodigos(r.zona.codigosPostales.join(", "));
      setAviso("Listo: guardaste la zona.");
      router.refresh();
    });
  }

  function borrar() {
    if (!zona) return;
    iniciar(async () => {
      const r = await acciones.borrar(zona.id).catch(() => null);
      if (r && !r.ok && r.error === "tiene_pedidos") {
        setConPedidos(r.mensaje);
        return;
      }
      if (!r || !r.ok) {
        setBorrando(false);
        setError(r?.mensaje ?? "No pudimos borrar la zona. Probá de nuevo.");
        return;
      }
      router.push(hrefZonas);
    });
  }

  function cerrarDialogo() {
    setBorrando(false);
    setConPedidos(null);
  }

  function pausar() {
    if (!zona) return;
    iniciar(async () => {
      const r = await acciones.pausar(zona.id).catch(() => null);
      cerrarDialogo();
      if (!r || !r.ok) {
        setError(r?.mensaje ?? "No pudimos pausar la zona. Probá de nuevo.");
        return;
      }
      setActiva(false);
      setAviso("Listo: la zona quedó pausada.");
      router.refresh();
    });
  }

  const titulo = zona ? zona.nombre : "Nueva zona";
  const botonGuardar = (
    <Boton type="submit" form={id} disabled={enCurso}>
      {enCurso ? "Guardando…" : zona ? "Guardar zona" : "Crear zona"}
    </Boton>
  );

  return (
    <div className="mx-auto max-w-4xl px-4 pt-4 md:px-10 md:pt-8">
      <Link href={hrefZonas} className="text-sm font-extrabold">
        ← Zonas de envío
      </Link>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-extrabold tracking-wide text-texto-suave uppercase">
            {zona ? "Editar zona" : "Cargar zona"}
          </p>
          <h1 className="text-[1.75rem] md:text-4xl">{titulo}</h1>
        </div>
        <div className="hidden md:block">{botonGuardar}</div>
      </div>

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
          <Campo
            etiqueta="Nombre"
            value={nombre}
            onChange={(ev) => setNombre(ev.target.value)}
            error={errores.nombre}
            placeholder="Norte"
            maxLength={60}
            required
          />
        </Tarjeta>

        <Tarjeta className="p-4 md:p-5">
          <EnvioPorEmpresa
            valores={empresas}
            cambiar={(k, cambio: Partial<ValorEmpresa>) =>
              setEmpresas((v) => ({ ...v, [k]: { ...v[k], ...cambio } }))
            }
            errores={erroresEmpresas}
            errorGeneral={errores.empresas}
          />
        </Tarjeta>

        <Tarjeta className="p-4 md:p-5">
          <fieldset
            id={`${id}-provincias`}
            data-error={errores.provincias ? "" : undefined}
            aria-describedby={`${id}-provincias-ayuda`}
          >
            <legend className="mb-2 font-extrabold">
              Provincias · {provincias.length === 1 ? "1 elegida" : `${provincias.length} elegidas`}
            </legend>
            <div className="flex flex-wrap gap-2">
              {PROVINCIAS.map((p) => (
                <label
                  key={p}
                  className="flex min-h-10 cursor-pointer items-center rounded-full px-3.5 text-sm font-extrabold contorno-interno has-checked:bg-oscuro has-checked:text-sobre-oscuro has-[:focus-visible]:anillo-foco"
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={provincias.includes(p)}
                    onChange={() => alternar(p)}
                  />
                  {p}
                </label>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 text-sm">
              <button
                type="button"
                className="font-extrabold underline"
                onClick={() => setProvincias([...PROVINCIAS])}
              >
                Elegir todas
              </button>
              <button
                type="button"
                className="font-extrabold underline"
                onClick={() => setProvincias([])}
              >
                Sacar todas
              </button>
            </div>
            {errores.provincias ? (
              <p className="mt-2 text-sm font-bold text-error">{errores.provincias}</p>
            ) : null}
            <p id={`${id}-provincias-ayuda`} className="mt-2 text-sm text-texto-suave">
              Si una provincia está en dos zonas, gana la que está más arriba en la lista.
            </p>
          </fieldset>
        </Tarjeta>

        <Tarjeta className="flex flex-col gap-2 p-4 md:p-5">
          <label htmlFor={`${id}-codigos`} className="font-extrabold">
            Códigos postales <span className="font-normal text-texto-suave">(opcional)</span>
          </label>
          <textarea
            id={`${id}-codigos`}
            value={codigos}
            onChange={(ev) => setCodigos(ev.target.value)}
            rows={2}
            placeholder="4000, 4107"
            aria-invalid={errores.codigosPostales ? true : undefined}
            aria-describedby={`${id}-codigos-ayuda${errores.codigosPostales ? ` ${id}-codigos-error` : ""}`}
            className="w-full rounded-campo border-2 border-contorno bg-fondo px-3.5 py-2.5 text-base aria-[invalid=true]:border-error aria-[invalid=true]:bg-error-claro"
          />
          {errores.codigosPostales ? (
            <p id={`${id}-codigos-error`} className="text-sm font-bold text-error">
              {errores.codigosPostales}
            </p>
          ) : null}
          <p id={`${id}-codigos-ayuda`} className="text-sm text-texto-suave">
            Separados por coma. Sirven para sumar localidades de otra provincia. Si un código postal
            está en otra zona, gana el código postal.
          </p>
        </Tarjeta>

        <Tarjeta className="p-4 md:p-5">
          <Interruptor
            etiqueta="Zona activa"
            ayuda="Si la pausás, esas provincias no pueden comprar con envío."
            activo={activa}
            cambiar={setActiva}
          />
        </Tarjeta>

        {zona ? (
          <button
            type="button"
            onClick={() => setBorrando(true)}
            className="self-start font-extrabold text-error underline"
          >
            Borrar zona
          </button>
        ) : null}
      </form>

      <div className="sticky bottom-[calc(4.6rem+env(safe-area-inset-bottom))] z-30 -mx-4 mt-4 border-t-2 border-banda bg-fondo px-4 py-3 md:hidden">
        <div className="flex [&>*]:flex-1">{botonGuardar}</div>
      </div>

      <Dialogo
        abierto={borrando}
        alCerrar={cerrarDialogo}
        titulo={conPedidos ? `No se puede borrar ${titulo}` : `¿Borrar ${titulo}?`}
      >
        {conPedidos ? (
          <p role="alert" className="mt-2 leading-relaxed">
            {conPedidos}
          </p>
        ) : (
          <>
            <p className="mt-2 leading-relaxed">
              Esas provincias dejan de tener envío si ninguna otra zona las cubre. Los pedidos que
              ya se hicieron no cambian.
            </p>
            <p className="mt-2 text-sm text-texto-suave">
              Si solo querés frenarla un tiempo, pausala con “Zona activa”.
            </p>
          </>
        )}
        <div className="mt-5 flex flex-col gap-2 md:flex-row-reverse">
          {conPedidos ? (
            <Boton onClick={pausar} disabled={enCurso || !activa} className="md:flex-1">
              {enCurso ? "Pausando…" : activa ? "Pausar la zona" : "Ya está pausada"}
            </Boton>
          ) : (
            <Boton onClick={borrar} disabled={enCurso} className="md:flex-1">
              {enCurso ? "Borrando…" : "Sí, borrar la zona"}
            </Boton>
          )}
          <Boton variante="contorno" onClick={cerrarDialogo} className="md:flex-1">
            Volver
          </Boton>
        </div>
      </Dialogo>
    </div>
  );
}
