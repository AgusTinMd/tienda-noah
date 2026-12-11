"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition, type ReactNode } from "react";
import { Boton } from "@/componentes/Boton";
import { Campo, CampoSelector } from "@/componentes/Campo";
import { IconoArchivo, IconoCerrar, IconoSumar } from "@/componentes/iconos";
import { Tarjeta } from "@/componentes/Tarjeta";
import { Dialogo } from "../_piezas/Dialogo";
import { Interruptor } from "../_piezas/Interruptor";
import { ListaOrdenable } from "../_piezas/ListaOrdenable";
import { AGOTADO, ESPERAS, conTiempo } from "../_piezas/subida";
import { subirDirecto, type ResultadoSubida } from "./subir";
import type {
  AccionesProducto,
  CategoriaPanel,
  DatosFormulario,
  FotoPanel,
  ProductoPanel,
} from "./tipos";
import {
  hrefProducto,
  hrefProductos,
  leerPrecio,
  precioEnCampo,
  revisarDatos,
  tamanio,
  type ErroresProducto,
} from "./vista";

const TIPOS_FOTO = "image/jpeg,image/png,image/webp";
const TIPOS_ARCHIVO = "image/png,image/jpeg,image/webp,application/pdf,application/zip,.zip";
const FALLA = "Algo falló de nuestro lado. Probá de nuevo en un rato.";
const DEMORA =
  "Tardó demasiado y no sabemos si quedó hecho. Fijate en la lista; si no está, probá de nuevo.";

/** Para quitar y ordenar: si no responden a tiempo, la pantalla vuelve a leer el producto. */
async function aTiempo(accion: Promise<ResultadoSubida>): Promise<ResultadoSubida> {
  const r = await conTiempo(accion, ESPERAS.confirmar);
  return r === AGOTADO ? { ok: false, mensaje: DEMORA, sinConfirmar: true } : r;
}

type Zona = "fotos" | "archivos";
type Confirmacion = "borrar" | "archivar" | null;

function Seccion({ titulo, children }: { titulo?: string; children: ReactNode }) {
  return (
    <Tarjeta className="flex flex-col gap-4 p-4 md:p-5">
      {titulo ? <h2 className="text-lg md:text-xl">{titulo}</h2> : null}
      {children}
    </Tarjeta>
  );
}

function ErrorZona({ texto }: { texto: string | undefined }) {
  return texto ? (
    <p role="alert" className="text-sm font-bold text-error">
      {texto}
    </p>
  ) : null;
}

/**
 * Formulario para crear o editar un producto. Los datos se guardan con el botón; las fotos y
 * los archivos se guardan en el momento (por eso en un producto nuevo aparecen después de crearlo).
 */
export function FormularioProducto({
  producto: inicial,
  categorias,
  acciones,
}: {
  /** Null para un producto nuevo. */
  producto: ProductoPanel | null;
  categorias: CategoriaPanel[];
  acciones: AccionesProducto;
}) {
  const router = useRouter();
  const idForm = useId();
  const [producto, setProducto] = useState(inicial);
  const [enCurso, iniciar] = useTransition();
  const [nombre, setNombre] = useState(inicial?.nombre ?? "");
  const [descripcion, setDescripcion] = useState(inicial?.descripcion ?? "");
  const [categoriaId, setCategoriaId] = useState(inicial?.categoriaId ?? "");
  const [visible, setVisible] = useState(inicial?.visible ?? true);
  const [destacado, setDestacado] = useState(inicial?.destacado ?? false);
  const [conFisico, setConFisico] = useState(inicial ? inicial.fisico !== null : true);
  const [precioFisico, setPrecioFisico] = useState(
    inicial?.fisico ? precioEnCampo(inicial.fisico.precio) : "",
  );
  const [stock, setStock] = useState(
    inicial?.fisico?.stock != null ? String(inicial.fisico.stock) : "",
  );
  const [conDigital, setConDigital] = useState(inicial?.digital != null);
  const [precioDigital, setPrecioDigital] = useState(
    inicial?.digital ? precioEnCampo(inicial.digital.precio) : "",
  );
  const [errores, setErrores] = useState<ErroresProducto>({});
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<Zona | null>(null);
  const [errorZona, setErrorZona] = useState<Partial<Record<Zona, string>>>({});
  const [confirmacion, setConfirmacion] = useState<Confirmacion>(null);
  const [fotos, setFotos] = useState<FotoPanel[]>(inicial?.fotos ?? []);
  const inputFotos = useRef<HTMLInputElement>(null);
  const inputArchivos = useRef<HTMLInputElement>(null);

  const archivado = producto?.estado === "archivado";
  const archivos = producto?.digital?.archivos ?? [];
  const maximoFotos = producto?.maximoFotos ?? 10;
  const digitalFijo = Boolean(producto?.digital && !producto.sePuedeQuitarDigital);

  function actualizar(p: ProductoPanel) {
    setProducto(p);
    setFotos(p.fotos);
  }

  /** Vuelve a leer el producto cuando no sabemos si la última acción quedó hecha. */
  async function releer(id: string) {
    if (!acciones.ver) return;
    const r = await conTiempo(acciones.ver(id), ESPERAS.preparar).catch(() => null);
    if (r && r !== AGOTADO && r.ok) actualizar(r.producto);
  }

  /**
   * Corre una acción de fotos o archivos y muestra el resultado en su zona. Siempre libera la
   * zona al terminar; si el resultado quedó en duda, relee el producto antes de liberarla.
   */
  async function enZona(zona: Zona, accion: () => Promise<ResultadoSubida>) {
    setErrorZona((e) => ({ ...e, [zona]: undefined }));
    setOcupado(zona);
    try {
      const r = await accion().catch(() => null);
      if (!r || !r.ok) {
        const texto = r ? r.mensaje : FALLA;
        setErrorZona((e) => ({ ...e, [zona]: texto }));
        if (producto && r && "sinConfirmar" in r && r.sinConfirmar) await releer(producto.id);
        return false;
      }
      actualizar(r.producto);
      return true;
    } finally {
      setOcupado(null);
    }
  }

  async function subirFotos(lista: FileList | null) {
    if (!producto || !lista?.length) return;
    const id = producto.id;
    for (const archivo of Array.from(lista)) {
      const ok = await enZona("fotos", () =>
        subirDirecto(
          archivo,
          () => acciones.prepararFoto(id),
          (ruta) => acciones.confirmarFoto(id, ruta),
          acciones.enviarArchivo,
        ),
      );
      if (!ok) break;
    }
  }

  async function subirArchivos(lista: FileList | null) {
    if (!producto || !lista?.length) return;
    const id = producto.id;
    for (const archivo of Array.from(lista)) {
      const ok = await enZona("archivos", () =>
        subirDirecto(
          archivo,
          () => acciones.prepararArchivo(id, archivo.name),
          (ruta) => acciones.confirmarArchivo(id, ruta, archivo.name),
          acciones.enviarArchivo,
        ),
      );
      if (!ok) break;
    }
  }

  function datos(): DatosFormulario {
    return {
      nombre: nombre.trim(),
      descripcion: descripcion.trim(),
      categoriaId: categoriaId || null,
      visible,
      destacado,
      fisico: conFisico
        ? { precio: leerPrecio(precioFisico) ?? 0, stock: Number(stock.trim()) || 0 }
        : null,
      digital: conDigital ? { precio: leerPrecio(precioDigital) ?? 0 } : null,
    };
  }

  function enviar() {
    setError(null);
    setAviso(null);
    const d = datos();
    const e = revisarDatos(d, { precioFisico, stock, precioDigital });
    setErrores(e);
    if (Object.keys(e).length > 0) return setError("Revisá los campos marcados.");
    iniciar(async () => {
      try {
        if (!producto) {
          const r = await acciones.crear(d);
          if (!r.ok) return setError(r.mensaje);
          router.push(hrefProducto(r.producto.id));
          return;
        }
        const { visible: quiereVisible, ...cambios } = d;
        let r = await acciones.editar(producto.id, cambios);
        if (r.ok && quiereVisible !== r.producto.visible) {
          r = await (quiereVisible ? acciones.publicar : acciones.ocultar)(producto.id);
        }
        if (!r.ok) return setError(r.mensaje);
        actualizar(r.producto);
        setVisible(r.producto.visible);
        setAviso("Listo: guardaste los cambios.");
        router.refresh();
      } catch {
        setError(FALLA);
      }
    });
  }

  function confirmar() {
    if (!producto || !confirmacion) return;
    const id = producto.id;
    iniciar(async () => {
      try {
        if (confirmacion === "borrar") {
          const r = await acciones.borrar(id);
          if (!r.ok) {
            setConfirmacion(null);
            setError(r.mensaje);
            return;
          }
          router.push(hrefProductos());
          return;
        }
        const r = await acciones.archivar(id);
        setConfirmacion(null);
        if (!r.ok) return setError(r.mensaje);
        actualizar(r.producto);
        setVisible(false);
        setAviso("Listo: el producto quedó archivado.");
        router.refresh();
      } catch {
        setConfirmacion(null);
        setError(FALLA);
      }
    });
  }

  function restaurar() {
    if (!producto) return;
    const id = producto.id;
    setError(null);
    iniciar(async () => {
      const r = await acciones.restaurar(id).catch(() => null);
      if (!r) return setError(FALLA);
      if (!r.ok) return setError(r.mensaje);
      actualizar(r.producto);
      setVisible(r.producto.visible);
      setAviso("Listo: el producto volvió a la lista. Está oculto hasta que lo publiques.");
      router.refresh();
    });
  }

  const titulo = producto ? producto.nombre : "Nuevo producto";
  const botonGuardar = (
    <Boton type="submit" form={idForm} disabled={enCurso || ocupado !== null}>
      {enCurso ? "Guardando…" : producto ? "Guardar cambios" : "Crear producto"}
    </Boton>
  );

  return (
    <div className="mx-auto max-w-6xl px-4 pt-4 md:px-10 md:pt-8">
      <Link href={hrefProductos()} className="text-sm font-extrabold">
        ← Productos
      </Link>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-extrabold tracking-wide text-texto-suave uppercase">
            {producto ? "Editar producto" : "Cargar producto"}
          </p>
          <h1 className="text-[1.75rem] md:text-4xl">{titulo}</h1>
        </div>
        <div className="hidden gap-2 md:flex">
          {producto && producto.estado === "publicado" ? (
            <Boton
              href={`/tienda/${encodeURIComponent(producto.slug)}`}
              variante="contorno"
              target="_blank"
            >
              Ver en la tienda
            </Boton>
          ) : null}
          {botonGuardar}
        </div>
      </div>

      {archivado ? (
        <Tarjeta tono="banda" className="mt-4 flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <p className="flex-1 leading-relaxed">
            <strong>Este producto está archivado.</strong> No se ve en la tienda ni en la lista,
            pero los pedidos que lo tienen no cambian.
          </p>
          <Boton variante="oscuro" tamano="chico" onClick={restaurar} disabled={enCurso}>
            Restaurar
          </Boton>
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
        id={idForm}
        noValidate
        onSubmit={(ev) => {
          ev.preventDefault();
          enviar();
        }}
        className="mt-4 grid items-start gap-4 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]"
      >
        <div className="flex flex-col gap-4">
          <Seccion titulo="Fotos">
            {!producto ? (
              <p className="leading-relaxed text-texto-suave">
                Primero creá el producto con su nombre y precio. Después vas a poder sumarle fotos.
              </p>
            ) : (
              <>
                {fotos.length > 0 ? (
                  <ListaOrdenable
                    elementos={fotos}
                    clave={(f) => f.id}
                    nombre={(f) => `la foto ${fotos.indexOf(f) + 1}`}
                    cambiar={setFotos}
                    alSoltar={(finales) => {
                      void enZona("fotos", () =>
                        aTiempo(
                          acciones.ordenarFotos(
                            producto.id,
                            finales.map((f) => f.id),
                          ),
                        ),
                      ).then((ok) => {
                        if (!ok) setFotos(producto.fotos);
                      });
                    }}
                    horizontal
                    className="flex flex-wrap gap-3"
                  >
                    {(f, i, manija) => (
                      <div className="relative size-24 md:size-28">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={f.url}
                          alt={f.alt || `Foto ${i + 1} de ${titulo}`}
                          className="size-full rounded-tarjeta object-cover contorno-interno"
                        />
                        <span className="absolute top-1 right-1 scale-75">{manija}</span>
                        <button
                          type="button"
                          disabled={ocupado !== null}
                          onClick={() =>
                            void enZona("fotos", () =>
                              aTiempo(acciones.quitarFoto(producto.id, f.id)),
                            )
                          }
                          aria-label={`Quitar la foto ${i + 1}`}
                          className="absolute top-1 left-1 flex size-11 scale-75 items-center justify-center rounded-full bg-fondo contorno-interno"
                        >
                          <IconoCerrar tamano={18} />
                        </button>
                        {i === 0 ? (
                          <span className="absolute bottom-1.5 left-1.5 rounded-full bg-fondo px-2 py-0.5 text-xs font-extrabold contorno-interno">
                            Portada
                          </span>
                        ) : null}
                      </div>
                    )}
                  </ListaOrdenable>
                ) : null}
                {fotos.length < maximoFotos ? (
                  <>
                    <input
                      ref={inputFotos}
                      type="file"
                      accept={TIPOS_FOTO}
                      multiple
                      className="sr-only"
                      tabIndex={-1}
                      aria-hidden="true"
                      onChange={(ev) => {
                        void subirFotos(ev.target.files);
                        ev.target.value = "";
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => inputFotos.current?.click()}
                      disabled={ocupado !== null}
                      onDragOver={(ev) => ev.preventDefault()}
                      onDrop={(ev) => {
                        ev.preventDefault();
                        void subirFotos(ev.dataTransfer.files);
                      }}
                      className="flex min-h-24 w-full flex-col items-center justify-center gap-1 rounded-tarjeta px-4 py-3 text-sm font-extrabold contorno-punteado hover:bg-banda disabled:opacity-60"
                    >
                      <IconoSumar />
                      {ocupado === "fotos" ? "Un momento…" : "Sumar fotos"}
                      <span className="font-normal text-texto-suave">
                        JPG, PNG o WebP de hasta 5 MB. En la compu también podés soltarlas acá.
                      </span>
                    </button>
                  </>
                ) : (
                  <p className="text-sm font-bold">
                    Llegaste al máximo de {maximoFotos} fotos. Quitá una para sumar otra.
                  </p>
                )}
                <ErrorZona texto={errorZona.fotos} />
                <p className="text-sm text-texto-suave">
                  {fotos.length > 1
                    ? "Arrastrá las fotos para cambiar el orden. La primera es la portada. Los cambios de fotos se guardan solos."
                    : "La primera foto es la portada. Los cambios de fotos se guardan solos."}
                </p>
              </>
            )}
          </Seccion>

          <Seccion>
            <Campo
              etiqueta="Nombre"
              value={nombre}
              onChange={(ev) => setNombre(ev.target.value)}
              error={errores.nombre}
              required
              maxLength={120}
            />
            <div>
              <label htmlFor={`${idForm}-descripcion`} className="mb-1.5 block font-extrabold">
                Descripción <span className="font-normal text-texto-suave">(opcional)</span>
              </label>
              <textarea
                id={`${idForm}-descripcion`}
                value={descripcion}
                onChange={(ev) => setDescripcion(ev.target.value)}
                rows={4}
                maxLength={2000}
                className="w-full rounded-campo border-2 border-contorno bg-fondo px-3.5 py-2.5 text-base"
              />
            </div>
            <CampoSelector
              etiqueta="Categoría"
              value={categoriaId}
              onChange={(ev) => setCategoriaId(ev.target.value)}
              opciones={[
                { valor: "", texto: "Sin categoría" },
                ...categorias.map((c) => ({
                  valor: c.id,
                  texto: c.visible ? c.nombre : `${c.nombre} (oculta)`,
                })),
              ]}
            />
          </Seccion>

          <Seccion>
            <Interruptor
              etiqueta="Visible en la tienda"
              ayuda={archivado ? "Restauralo para poder publicarlo." : undefined}
              activo={visible}
              cambiar={setVisible}
              deshabilitado={archivado}
            />
            <Interruptor
              etiqueta="Destacado en el inicio"
              ayuda="Aparece en la portada de la tienda."
              activo={destacado}
              cambiar={setDestacado}
            />
          </Seccion>
        </div>

        <div className="flex flex-col gap-4">
          {errores.formatos ? (
            <p role="alert" className="rounded-campo bg-error-claro px-4 py-3 font-bold text-error">
              {errores.formatos}
            </p>
          ) : null}
          <Seccion>
            <Interruptor
              etiqueta="Formato físico"
              ayuda="Se envía por Andreani."
              activo={conFisico}
              cambiar={setConFisico}
            />
            {conFisico ? (
              <div className="grid grid-cols-2 gap-3">
                <Campo
                  etiqueta="Precio ($)"
                  inputMode="decimal"
                  placeholder="6.500"
                  value={precioFisico}
                  onChange={(ev) => setPrecioFisico(ev.target.value)}
                  error={errores.precioFisico}
                  required
                />
                <Campo
                  etiqueta="Stock"
                  inputMode="numeric"
                  placeholder="0"
                  value={stock}
                  onChange={(ev) => setStock(ev.target.value)}
                  error={errores.stock}
                  required
                />
              </div>
            ) : null}
          </Seccion>

          <Seccion>
            <Interruptor
              etiqueta="Formato digital"
              ayuda={
                digitalFijo
                  ? "No se puede quitar: sus archivos ya están en pedidos."
                  : "Se descarga después de pagar."
              }
              activo={conDigital}
              cambiar={setConDigital}
              deshabilitado={digitalFijo}
            />
            {conDigital ? (
              <>
                <Campo
                  etiqueta="Precio ($)"
                  inputMode="decimal"
                  placeholder="2.500"
                  value={precioDigital}
                  onChange={(ev) => setPrecioDigital(ev.target.value)}
                  error={errores.precioDigital}
                  required
                />
                <div className="flex flex-col gap-2">
                  <h3 className="font-texto text-base font-extrabold">
                    Archivos · {archivos.length}
                  </h3>
                  {!producto?.digital ? (
                    <p className="text-sm leading-relaxed text-texto-suave">
                      {producto
                        ? "Guardá los cambios para activar el formato digital. Después vas a poder sumar los archivos."
                        : "Primero creá el producto. Después vas a poder sumar los archivos."}
                    </p>
                  ) : (
                    <>
                      {archivos.length > 0 ? (
                        <ul className="flex flex-col gap-1.5">
                          {archivos.map((a) => (
                            <li
                              key={a.id}
                              className="flex min-h-12 items-center gap-2.5 rounded-campo py-1 pr-1 pl-3 contorno-interno"
                            >
                              <IconoArchivo />
                              <span className="min-w-0 flex-1 text-sm">
                                <span className="block truncate font-extrabold">{a.nombre}</span>
                                <span className="text-texto-suave">
                                  {tamanio(a.tamanioBytes)}
                                  {a.enPedidos > 0
                                    ? ` · en ${a.enPedidos === 1 ? "1 pedido" : `${a.enPedidos} pedidos`}`
                                    : ""}
                                </span>
                              </span>
                              {a.sePuedeQuitar ? (
                                <button
                                  type="button"
                                  disabled={ocupado !== null}
                                  onClick={() =>
                                    void enZona("archivos", () =>
                                      aTiempo(acciones.quitarArchivo(producto.id, a.id)),
                                    )
                                  }
                                  aria-label={`Quitar ${a.nombre}`}
                                  className="flex size-11 items-center justify-center rounded-full hover:bg-banda"
                                >
                                  <IconoCerrar tamano={18} />
                                </button>
                              ) : null}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                      <input
                        ref={inputArchivos}
                        type="file"
                        accept={TIPOS_ARCHIVO}
                        multiple
                        className="sr-only"
                        tabIndex={-1}
                        aria-hidden="true"
                        onChange={(ev) => {
                          void subirArchivos(ev.target.files);
                          ev.target.value = "";
                        }}
                      />
                      <Boton
                        variante="contorno"
                        tamano="chico"
                        icono={<IconoSumar />}
                        onClick={() => inputArchivos.current?.click()}
                        disabled={ocupado !== null}
                        ancho
                      >
                        {ocupado === "archivos" ? "Subiendo…" : "Agregar archivo"}
                      </Boton>
                      <ErrorZona texto={errorZona.archivos} />
                      <p
                        className={`text-sm ${archivos.length === 0 ? "font-bold text-error" : "text-texto-suave"}`}
                      >
                        {archivos.length === 0
                          ? "Sin archivos, el formato digital no se vende."
                          : "PNG, JPG, WebP, PDF o ZIP de hasta 50 MB. Se descargan todos juntos. Un archivo que ya está en pedidos no se puede quitar."}
                      </p>
                    </>
                  )}
                </div>
              </>
            ) : null}
          </Seccion>

          {producto && !archivado ? (
            producto.sePuedeBorrar ? (
              <button
                type="button"
                onClick={() => setConfirmacion("borrar")}
                className="self-start font-extrabold text-error underline"
              >
                Borrar producto
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmacion("archivar")}
                className="self-start font-extrabold underline"
              >
                Archivar producto
              </button>
            )
          ) : null}
        </div>
      </form>

      <div className="sticky bottom-[calc(4.6rem+env(safe-area-inset-bottom))] z-30 -mx-4 mt-4 border-t-2 border-banda bg-fondo px-4 py-3 md:hidden">
        <div className="flex [&>*]:flex-1">{botonGuardar}</div>
      </div>

      <Dialogo
        abierto={confirmacion !== null}
        alCerrar={() => setConfirmacion(null)}
        titulo={confirmacion === "borrar" ? `¿Borrar ${titulo}?` : `¿Archivar ${titulo}?`}
      >
        {confirmacion === "borrar" ? (
          <>
            <p className="mt-2 leading-relaxed">
              Se borran el producto, sus fotos y sus archivos. Todavía no está en ningún pedido.
            </p>
            <p className="mt-2 font-extrabold">No se puede deshacer.</p>
          </>
        ) : (
          <p className="mt-2 leading-relaxed">
            Ya está en {producto?.enPedidos === 1 ? "1 pedido" : `${producto?.enPedidos} pedidos`},
            así que no se puede borrar. Archivado deja de verse en la tienda y en la lista; quien lo
            compró lo sigue viendo y descargando. Lo podés restaurar cuando quieras.
          </p>
        )}
        <p className="mt-2 text-sm text-texto-suave">
          Si solo querés sacarlo un tiempo, apagá “Visible en la tienda”.
        </p>
        <div className="mt-5 flex flex-col gap-2 md:flex-row-reverse">
          <Boton onClick={confirmar} disabled={enCurso} className="md:flex-1">
            {enCurso
              ? "Un momento…"
              : confirmacion === "borrar"
                ? "Sí, borrar el producto"
                : "Sí, archivarlo"}
          </Boton>
          <Boton variante="contorno" onClick={() => setConfirmacion(null)} className="md:flex-1">
            Volver
          </Boton>
        </div>
      </Dialogo>
    </div>
  );
}
