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
import type {
  ArchivoProducto,
  BorradorProducto,
  CategoriaPanel,
  FotoProducto,
  ProductoEditable,
  ResultadoPanel,
  Subir,
} from "./tipos";
import {
  hrefProducto,
  hrefProductos,
  leerPrecio,
  precioEnCampo,
  revisarBorrador,
  tamanio,
  type ErroresProducto,
} from "./vista";

const TIPOS_FOTO = "image/jpeg,image/png,image/webp";
const TIPOS_ARCHIVO = "image/png";

function Seccion({ titulo, children }: { titulo?: string; children: ReactNode }) {
  return (
    <Tarjeta className="flex flex-col gap-4 p-4 md:p-5">
      {titulo ? <h2 className="text-lg md:text-xl">{titulo}</h2> : null}
      {children}
    </Tarjeta>
  );
}

/** Formulario para crear o editar un producto. Guardar y subir llegan como funciones. */
export function FormularioProducto({
  producto,
  categorias,
  guardar,
  borrar,
  subirFoto,
  subirArchivo,
}: {
  /** Null para un producto nuevo. */
  producto: ProductoEditable | null;
  categorias: CategoriaPanel[];
  guardar: (b: BorradorProducto) => Promise<ResultadoPanel<{ id: string }>>;
  borrar?: () => Promise<ResultadoPanel>;
  subirFoto: Subir<FotoProducto>;
  subirArchivo: Subir<ArchivoProducto>;
}) {
  const router = useRouter();
  const idForm = useId();
  const [enCurso, iniciar] = useTransition();
  const [nombre, setNombre] = useState(producto?.nombre ?? "");
  const [descripcion, setDescripcion] = useState(producto?.descripcion ?? "");
  const [categoriaId, setCategoriaId] = useState(producto?.categoriaId ?? "");
  const [visible, setVisible] = useState(producto?.visible ?? true);
  const [destacado, setDestacado] = useState(producto?.destacado ?? false);
  const [fotos, setFotos] = useState<FotoProducto[]>(producto?.fotos ?? []);
  const [conFisico, setConFisico] = useState(producto ? producto.fisico !== null : true);
  const [precioFisico, setPrecioFisico] = useState(
    producto?.fisico ? precioEnCampo(producto.fisico.precio) : "",
  );
  const [stock, setStock] = useState(producto?.fisico ? String(producto.fisico.stock) : "");
  const [conDigital, setConDigital] = useState(producto?.digital != null);
  const [precioDigital, setPrecioDigital] = useState(
    producto?.digital ? precioEnCampo(producto.digital.precio) : "",
  );
  const [archivos, setArchivos] = useState<ArchivoProducto[]>(producto?.digital?.archivos ?? []);
  const [errores, setErrores] = useState<ErroresProducto>({});
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [subiendo, setSubiendo] = useState<"fotos" | "archivos" | null>(null);
  const [errorSubida, setErrorSubida] = useState<{
    donde: "fotos" | "archivos";
    texto: string;
  } | null>(null);
  const [confirmarBorrado, setConfirmarBorrado] = useState(false);
  const inputFotos = useRef<HTMLInputElement>(null);
  const inputArchivos = useRef<HTMLInputElement>(null);

  const borrador = (): BorradorProducto => ({
    nombre: nombre.trim(),
    descripcion: descripcion.trim(),
    categoriaId: categoriaId || null,
    visible,
    destacado,
    fotos,
    fisico: conFisico
      ? { precio: leerPrecio(precioFisico) ?? 0, stock: Number(stock.trim()) || 0 }
      : null,
    digital: conDigital ? { precio: leerPrecio(precioDigital) ?? 0, archivos } : null,
  });

  async function subir<T>(
    lista: FileList | null,
    donde: "fotos" | "archivos",
    funcion: Subir<T>,
    sumar: (t: T) => void,
  ) {
    if (!lista?.length) return;
    setErrorSubida(null);
    setSubiendo(donde);
    try {
      for (const archivo of Array.from(lista)) {
        const r = await funcion(archivo).catch(() => null);
        if (!r || !r.ok) {
          setErrorSubida({
            donde,
            texto: r?.mensaje ?? `No pudimos subir ${archivo.name}. Probá de nuevo.`,
          });
          break;
        }
        sumar(r.archivo);
      }
    } finally {
      setSubiendo(null);
    }
  }

  function enviar() {
    setError(null);
    setAviso(null);
    const b = borrador();
    const e = revisarBorrador(b, { precioFisico, stock, precioDigital });
    setErrores(e);
    if (Object.keys(e).length > 0) {
      setError("Revisá los campos marcados.");
      return;
    }
    iniciar(async () => {
      const r = await guardar(b).catch(() => null);
      if (!r) return setError("Algo falló de nuestro lado. Probá de nuevo en un rato.");
      if (!r.ok) {
        setErrores((r.campos ?? {}) as ErroresProducto);
        return setError(r.mensaje);
      }
      if (!producto) {
        router.push(hrefProducto(r.id));
        return;
      }
      setAviso("Listo: guardaste los cambios.");
      router.refresh();
    });
  }

  function confirmarBorrar() {
    if (!borrar) return;
    setError(null);
    iniciar(async () => {
      const r = await borrar().catch(() => null);
      if (!r || !r.ok) {
        setConfirmarBorrado(false);
        return setError(r?.mensaje ?? "No pudimos borrar el producto. Probá de nuevo.");
      }
      router.push(hrefProductos());
    });
  }

  const titulo = producto ? producto.nombre : "Nuevo producto";
  const botonGuardar = (
    <Boton type="submit" form={idForm} disabled={enCurso || subiendo !== null}>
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
          {producto ? (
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
            {fotos.length > 0 ? (
              <ListaOrdenable
                elementos={fotos}
                clave={(f) => f.ruta}
                nombre={(f) => `la foto ${fotos.indexOf(f) + 1}`}
                cambiar={setFotos}
                horizontal
                className="flex flex-wrap gap-3"
              >
                {(f, i, manija) => (
                  <div className="relative size-24 md:size-28">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={f.url}
                      alt={f.alt || `Foto ${i + 1} de ${nombre || "este producto"}`}
                      className="size-full rounded-tarjeta object-cover contorno-interno"
                    />
                    <span className="absolute top-1 right-1 scale-75">{manija}</span>
                    <button
                      type="button"
                      onClick={() => setFotos((l) => l.filter((x) => x.ruta !== f.ruta))}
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
            <div>
              <input
                ref={inputFotos}
                type="file"
                accept={TIPOS_FOTO}
                multiple
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(ev) => {
                  void subir(ev.target.files, "fotos", subirFoto, (f) =>
                    setFotos((l) => [...l, f]),
                  );
                  ev.target.value = "";
                }}
              />
              <button
                type="button"
                onClick={() => inputFotos.current?.click()}
                disabled={subiendo !== null}
                onDragOver={(ev) => ev.preventDefault()}
                onDrop={(ev) => {
                  ev.preventDefault();
                  void subir(ev.dataTransfer.files, "fotos", subirFoto, (f) =>
                    setFotos((l) => [...l, f]),
                  );
                }}
                className="flex min-h-24 w-full flex-col items-center justify-center gap-1 rounded-tarjeta px-4 py-3 text-sm font-extrabold contorno-punteado hover:bg-banda disabled:opacity-60"
              >
                <IconoSumar />
                {subiendo === "fotos" ? "Subiendo…" : "Sumar fotos"}
                <span className="font-normal text-texto-suave">
                  JPG, PNG o WebP. En la compu también podés soltarlas acá.
                </span>
              </button>
              {errorSubida?.donde === "fotos" ? (
                <p role="alert" className="mt-2 text-sm font-bold text-error">
                  {errorSubida.texto}
                </p>
              ) : null}
            </div>
            <p className="text-sm text-texto-suave">
              {fotos.length > 1
                ? "Arrastrá las fotos para cambiar el orden. La primera es la portada."
                : "La primera foto es la portada del producto."}
            </p>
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
            <Interruptor etiqueta="Visible en la tienda" activo={visible} cambiar={setVisible} />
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
              etiqueta="Formato digital (PNG)"
              ayuda="Se descarga después de pagar."
              activo={conDigital}
              cambiar={setConDigital}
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
                <div>
                  <h3 className="mb-1.5 font-texto text-base font-extrabold">
                    Archivos · {archivos.length}
                  </h3>
                  {archivos.length > 0 ? (
                    <ul className="mb-2 flex flex-col gap-1.5">
                      {archivos.map((a) => (
                        <li
                          key={a.ruta}
                          className="flex min-h-12 items-center gap-2.5 rounded-campo py-1 pr-1 pl-3 contorno-interno"
                        >
                          <IconoArchivo />
                          <span className="min-w-0 flex-1 text-sm">
                            <span className="block truncate font-extrabold">{a.nombre}</span>
                            <span className="text-texto-suave">{tamanio(a.tamanioBytes)}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setArchivos((l) => l.filter((x) => x.ruta !== a.ruta))}
                            aria-label={`Quitar ${a.nombre}`}
                            className="flex size-11 items-center justify-center rounded-full hover:bg-banda"
                          >
                            <IconoCerrar tamano={18} />
                          </button>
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
                      void subir(ev.target.files, "archivos", subirArchivo, (a) =>
                        setArchivos((l) => [...l, a]),
                      );
                      ev.target.value = "";
                    }}
                  />
                  <Boton
                    variante="contorno"
                    tamano="chico"
                    icono={<IconoSumar />}
                    onClick={() => inputArchivos.current?.click()}
                    disabled={subiendo !== null}
                    ancho
                  >
                    {subiendo === "archivos" ? "Subiendo…" : "Agregar archivo"}
                  </Boton>
                  {errorSubida?.donde === "archivos" ? (
                    <p role="alert" className="mt-2 text-sm font-bold text-error">
                      {errorSubida.texto}
                    </p>
                  ) : null}
                  <p
                    className={`mt-2 text-sm ${archivos.length === 0 ? "font-bold text-error" : "text-texto-suave"}`}
                  >
                    {archivos.length === 0
                      ? "Sin archivos, el formato digital no se vende."
                      : "Se descargan todos juntos."}
                  </p>
                </div>
              </>
            ) : null}
          </Seccion>

          {producto && borrar ? (
            <button
              type="button"
              onClick={() => setConfirmarBorrado(true)}
              className="self-start font-extrabold text-error underline"
            >
              Borrar producto
            </button>
          ) : null}
        </div>
      </form>

      <div className="sticky bottom-[calc(4.6rem+env(safe-area-inset-bottom))] z-30 -mx-4 mt-4 border-t-2 border-banda bg-fondo px-4 py-3 md:hidden">
        <div className="flex [&>*]:flex-1">{botonGuardar}</div>
      </div>

      <Dialogo
        abierto={confirmarBorrado}
        alCerrar={() => setConfirmarBorrado(false)}
        titulo={`¿Borrar ${titulo}?`}
      >
        <p className="mt-2 leading-relaxed">
          Deja de verse en la tienda y se borran sus fotos y archivos. Los pedidos que ya lo tienen
          no cambian.
        </p>
        <p className="mt-2 font-extrabold">No se puede deshacer.</p>
        <p className="mt-2 text-sm text-texto-suave">
          Si solo querés sacarlo un tiempo, apagá “Visible en la tienda”.
        </p>
        <div className="mt-5 flex flex-col gap-2 md:flex-row-reverse">
          <Boton onClick={confirmarBorrar} disabled={enCurso} className="md:flex-1">
            {enCurso ? "Borrando…" : "Sí, borrar el producto"}
          </Boton>
          <Boton
            variante="contorno"
            onClick={() => setConfirmarBorrado(false)}
            className="md:flex-1"
          >
            Volver
          </Boton>
        </div>
      </Dialogo>
    </div>
  );
}
