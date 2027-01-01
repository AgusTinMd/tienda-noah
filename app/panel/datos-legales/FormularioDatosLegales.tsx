"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition, type ReactNode } from "react";
import {
  NOMBRES_CAMPOS_LEGALES,
  type CampoLegal,
  type EntradaDatosLegales,
  type ResultadoGuardarDatosLegales,
  type VistaDatosLegales,
} from "@/app/acciones/tipos";
import { Boton } from "@/componentes/Boton";
import { Campo, CampoTexto } from "@/componentes/Campo";
import { Tarjeta } from "@/componentes/Tarjeta";
import { Dialogo } from "../_piezas/Dialogo";
import { Interruptor } from "../_piezas/Interruptor";
import {
  camposVacios,
  entradaDe,
  esParrafo,
  fechaYHora,
  GRUPOS_LEGALES,
  INFO_CAMPOS,
  marcadorDe,
  revisarDatosLegales,
  textoContador,
  textosDe,
  type ErroresLegales,
  type TextosLegales,
} from "./campos";

const PAGINAS = [
  { texto: "Términos y condiciones", href: "/terminos-y-condiciones" },
  { texto: "Privacidad", href: "/privacidad" },
  { texto: "Cambios y devoluciones", href: "/cambios-y-devoluciones" },
];

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  const id = useId();
  return (
    <Tarjeta como="section" aria-labelledby={id} className="flex flex-col gap-4 p-4 md:p-6">
      <h2 id={id} className="text-xl md:text-2xl">
        {titulo}
      </h2>
      {children}
    </Tarjeta>
  );
}

/** Lo que va debajo de cada campo: su ayuda, el contador y, si está vacío, qué muestra la página. */
function Ayuda({ campo, texto }: { campo: CampoLegal; texto: string }) {
  const { ayuda } = INFO_CAMPOS[campo];
  return (
    <>
      {ayuda ? <span className="block">{ayuda}</span> : null}
      <span className="block">
        {textoContador(campo, texto)}
        {texto.trim() ? null : (
          <>
            {" "}
            · Vacío: la página muestra <span className="font-bold">{marcadorDe(campo)}</span>
          </>
        )}
      </span>
    </>
  );
}

/**
 * Datos de las páginas legales (términos, privacidad, cambios y devoluciones): los 14 textos que
 * completa Noah, el interruptor de versión preliminar y cuándo se guardó por última vez.
 */
export function FormularioDatosLegales({
  vista: inicial,
  guardar,
}: {
  vista: VistaDatosLegales;
  guardar: (entrada: EntradaDatosLegales) => Promise<ResultadoGuardarDatosLegales>;
}) {
  const router = useRouter();
  const idForm = useId();
  const [enCurso, iniciar] = useTransition();
  const [vista, setVista] = useState(inicial);
  const [textos, setTextos] = useState<TextosLegales>(() => textosDe(inicial.datos));
  const [preliminar, setPreliminar] = useState(inicial.preliminar);
  const [confirmarApagado, setConfirmarApagado] = useState(false);
  const [errores, setErrores] = useState<ErroresLegales>({});
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  /** Lleva el foco al primer campo marcado, cuando React ya lo pintó. */
  const enfocarError = () => {
    requestAnimationFrame(() => {
      document.querySelector<HTMLElement>(`#${CSS.escape(idForm)} [aria-invalid="true"]`)?.focus();
    });
  };

  function cambiarPreliminar(activo: boolean) {
    if (activo) setPreliminar(true);
    else setConfirmarApagado(true);
  }

  function enviar() {
    setError(null);
    setAviso(null);
    const e = revisarDatosLegales(textos);
    setErrores(e);
    if (Object.keys(e).length > 0) {
      setError("Revisá los campos marcados.");
      enfocarError();
      return;
    }
    iniciar(async () => {
      const r = await guardar(entradaDe(textos, preliminar)).catch(() => null);
      if (!r) return setError("Algo falló de nuestro lado. Probá de nuevo en un rato.");
      if (!r.ok) {
        const campo = r.campo && r.campo !== "preliminar" ? r.campo : undefined;
        setErrores(campo ? { [campo]: r.mensaje } : {});
        setError(campo ? "Revisá los campos marcados." : r.mensaje);
        enfocarError();
        return;
      }
      setVista(r);
      setTextos(textosDe(r.datos));
      setPreliminar(r.preliminar);
      setAviso(
        r.sinCambios
          ? "No había cambios para guardar."
          : "Listo: guardaste los datos legales. Las páginas ya muestran lo nuevo.",
      );
      router.refresh();
    });
  }

  const vacios = camposVacios(textos);
  const botonGuardar = (
    <Boton type="submit" form={idForm} disabled={enCurso}>
      {enCurso ? "Guardando…" : "Guardar cambios"}
    </Boton>
  );

  return (
    <div className="mx-auto max-w-6xl px-4 pt-5 md:px-10 md:pt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[1.6rem] md:text-4xl">Datos legales</h1>
        <div className="hidden md:block">{botonGuardar}</div>
      </div>
      <p className="mt-2 max-w-3xl leading-relaxed text-texto-suave">
        Los textos de{" "}
        {PAGINAS.map((p, i) => (
          <span key={p.href}>
            {i > 0 ? (i === PAGINAS.length - 1 ? " y " : ", ") : null}
            <Link href={p.href} target="_blank" className="font-extrabold text-texto underline">
              {p.texto}
            </Link>
          </span>
        ))}
        . Se abren en otra pestaña.
      </p>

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
        id={idForm}
        noValidate
        onSubmit={(ev) => {
          ev.preventDefault();
          enviar();
        }}
        className="mt-4 grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_320px] md:gap-6"
      >
        <div className="flex flex-col gap-4 md:gap-6">
          {GRUPOS_LEGALES.map((g) => (
            <Seccion key={g.titulo} titulo={g.titulo}>
              {g.campos.map((campo) => {
                const comun = {
                  etiqueta: INFO_CAMPOS[campo].etiqueta,
                  name: campo,
                  value: textos[campo],
                  onChange: (ev: { target: { value: string } }) => {
                    setTextos((t) => ({ ...t, [campo]: ev.target.value }));
                    // Al corregirlo, deja de marcarse; se vuelve a revisar al guardar.
                    if (errores[campo]) setErrores((e) => ({ ...e, [campo]: undefined }));
                  },
                  error: errores[campo],
                  ayuda: <Ayuda campo={campo} texto={textos[campo]} />,
                };
                return esParrafo(campo) ? (
                  <CampoTexto key={campo} {...comun} rows={4} />
                ) : (
                  <Campo
                    key={campo}
                    {...comun}
                    autoComplete="off"
                    {...(campo === "emailContacto"
                      ? { type: "email", inputMode: "email" as const, spellCheck: false }
                      : campo === "cuit"
                        ? // Texto común: el teclado numérico del celular no tiene guion.
                          { placeholder: "20-12345678-6" }
                        : {})}
                  />
                );
              })}
            </Seccion>
          ))}
        </div>

        <div className="flex flex-col gap-4 md:sticky md:top-6 md:gap-6">
          <Seccion titulo="Estado">
            <Interruptor
              etiqueta="Versión preliminar"
              ayuda="Mientras esté prendido, las páginas muestran el aviso «Versión preliminar, pendiente de confirmación»."
              activo={preliminar}
              cambiar={cambiarPreliminar}
            />
            {preliminar !== vista.preliminar ? (
              <p className="rounded-campo bg-banda px-3 py-2 text-sm leading-relaxed font-bold">
                {preliminar
                  ? "El aviso vuelve a aparecer cuando guardes."
                  : "El aviso se quita cuando guardes."}
              </p>
            ) : null}
            {vacios.length > 0 ? (
              <p className="rounded-tarjeta bg-acento-claro px-4 py-3 text-sm leading-relaxed">
                <strong>
                  {vacios.length === 1 ? "Falta 1 dato" : `Faltan ${vacios.length} datos`}:
                </strong>{" "}
                {vacios.map((c) => NOMBRES_CAMPOS_LEGALES[c]).join(", ")}. Mientras falten, las
                páginas muestran «Contenido pendiente de revisión».
              </p>
            ) : (
              <p className="text-sm leading-relaxed text-texto-suave">
                Están todos los datos completos.
              </p>
            )}
          </Seccion>

          <Seccion titulo="Último guardado">
            {vista.actualizadaEn ? (
              <p className="leading-relaxed">
                {fechaYHora(new Date(vista.actualizadaEn))}
                {vista.editadoPor ? (
                  <>
                    , por <span className="break-all font-extrabold">{vista.editadoPor}</span>
                  </>
                ) : null}
                .
              </p>
            ) : (
              <p className="leading-relaxed">
                Todavía no se guardó: las páginas usan los textos de la tienda por defecto.
              </p>
            )}
            <p className="text-sm leading-relaxed text-texto-suave">
              «Última actualización» en las páginas:{" "}
              <span className="font-bold text-texto">
                {vista.datos.actualizadas ?? marcadorDe("actualizadas")}
              </span>
              . Se pone sola con la fecha de cada guardado; no se edita.
            </p>
          </Seccion>
        </div>
      </form>

      <div className="sticky bottom-[calc(4.6rem+env(safe-area-inset-bottom))] z-30 -mx-4 mt-4 border-t-2 border-banda bg-fondo px-4 py-3 md:hidden">
        <div className="flex [&>*]:flex-1">{botonGuardar}</div>
      </div>

      <Dialogo
        abierto={confirmarApagado}
        alCerrar={() => setConfirmarApagado(false)}
        titulo="¿Quitar el aviso de versión preliminar?"
      >
        <p className="mt-2 leading-relaxed">
          Las páginas legales dejan de decir que son una versión pendiente de confirmación. Hacelo
          solo si ya revisaste todos los textos. Se aplica cuando guardes.
        </p>
        <div className="mt-5 flex flex-col gap-2 md:flex-row-reverse">
          <Boton
            onClick={() => {
              setPreliminar(false);
              setConfirmarApagado(false);
            }}
            className="md:flex-1"
          >
            Sí, quitar el aviso
          </Boton>
          <Boton
            variante="contorno"
            onClick={() => setConfirmarApagado(false)}
            className="md:flex-1"
          >
            Cancelar
          </Boton>
        </div>
      </Dialogo>
    </div>
  );
}
