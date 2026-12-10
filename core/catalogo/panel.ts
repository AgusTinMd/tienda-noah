import type { Centavos } from "../compartido/dinero";
import {
  ARCHIVOS_DIGITALES,
  rutaArchivoDigital,
  tipoArchivoDigital,
  validarArchivoDigital,
} from "../descargas/reglas";
import { BYTES_PARA_DETECTAR } from "../pagos/tipo-archivo";
import type {
  AdminCatalogo,
  CambioCatalogo,
  CambiosProducto,
  CategoriaAdmin,
  DependenciasPanelCatalogo,
  FiltroProductosAdmin,
  ProductoAdmin,
} from "./panel-tipos";
import {
  FOTOS,
  LARGOS,
  slugDesde,
  slugLibre,
  slugValido,
  tipoDeFoto,
  validarCategoria,
  validarProducto,
  type ProblemaProducto,
} from "./panel-reglas";

/*
 * Casos de uso del panel de catálogo (solo admin). Los productos del mail club no se ven ni se
 * tocan desde acá: tienen su propio panel. Cada cambio deja un registro de auditoría.
 */

export type ErrorPanelCatalogo =
  | ProblemaProducto
  | "no_existe"
  | "slug_invalido"
  | "slug_en_uso"
  | "categoria_inexistente"
  | "archivado"
  | "tiene_pedidos"
  | "archivo_en_pedidos"
  | "lista_invalida"
  | "limite_fotos"
  | "ruta_invalida"
  | "sin_archivo"
  | "tipo_invalido"
  | "muy_grande"
  | "nombre_invalido"
  | "sin_formato_digital"
  | "categoria_con_productos";

type Fallo = { ok: false; error: ErrorPanelCatalogo };
const fallo = (error: ErrorPanelCatalogo): Fallo => ({ ok: false, error });

export type ResultadoProductoAdmin = { ok: true; producto: ProductoAdmin } | Fallo;
export type ResultadoCategoriaAdmin = { ok: true; categoria: CategoriaAdmin } | Fallo;
export type ResultadoSimple = { ok: true } | Fallo;

export interface LimitesSubida {
  tiposPermitidos: readonly string[];
  tamanioMaximoBytes: number;
}
export type ResultadoPreparacionSubida =
  { ok: true; ruta: string; urlSubida: string; limites: LimitesSubida } | Fallo;

type Deps = DependenciasPanelCatalogo;

// ───────────────────────────── Ayudas ─────────────────────────────

const normalizar = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

const pesos = (c: Centavos) => `$${(c / 100).toLocaleString("es-AR")}`;

async function registrar(
  deps: Deps,
  admin: AdminCatalogo,
  entidad: CambioCatalogo["entidad"],
  entidadId: string,
  accion: string,
  detalle: string,
) {
  await deps.repositorio.registrarCambio({
    entidad,
    entidadId,
    accion,
    detalle,
    admin,
    en: deps.reloj.ahora(),
  });
}

/** Un producto normal (no del mail club), o null. */
async function productoNormal(deps: Deps, id: string): Promise<ProductoAdmin | null> {
  const p = await deps.repositorio.obtenerProducto(id);
  return p && p.tipo === "normal" ? p : null;
}

/** Misma lista, sin repetidos ni faltantes. */
const mismaLista = (ids: readonly string[], esperados: readonly string[]) =>
  ids.length === esperados.length &&
  new Set(ids).size === ids.length &&
  ids.every((id) => esperados.includes(id));

/** Borra del bucket sin cortar la operación: un archivo huérfano no rompe nada. */
const borrarSinFallar = (deps: Deps, bucket: "imagenes" | "privado", ruta: string) =>
  deps.almacen.borrar(bucket, ruta).catch(() => {});

async function categoriaExiste(deps: Deps, id: string | null | undefined) {
  if (!id) return true;
  return (await deps.repositorio.listarCategorias()).some((c) => c.id === id);
}

// ───────────────────────────── Productos ─────────────────────────────

/** Por defecto, los no archivados; por orden. */
export async function listarProductosAdmin(
  deps: Deps,
  filtro: FiltroProductosAdmin = {},
): Promise<ProductoAdmin[]> {
  const estado = filtro.estado ?? "no_archivados";
  const texto = normalizar(filtro.texto ?? "");
  return (await deps.repositorio.listarProductos()).filter((p) => {
    if (p.tipo !== "normal") return false;
    const archivado = p.archivadoEn !== null;
    if (estado === "archivados" && !archivado) return false;
    if (estado !== "archivados" && estado !== "todos" && archivado) return false;
    if (estado === "publicados" && !p.visible) return false;
    if (estado === "ocultos" && p.visible) return false;
    if (filtro.categoriaId !== undefined && p.categoriaId !== filtro.categoriaId) return false;
    if (texto && !normalizar(p.nombre).includes(texto) && !p.slug.includes(texto)) return false;
    return true;
  });
}

export async function verProductoAdmin(deps: Deps, id: string): Promise<ResultadoProductoAdmin> {
  const p = await productoNormal(deps, id);
  return p ? { ok: true, producto: p } : fallo("no_existe");
}

export interface DatosProductoPanel {
  nombre: string;
  /** Vacío o ausente: se genera del nombre. */
  slug?: string;
  descripcion: string;
  categoriaId: string | null;
  visible: boolean;
  destacado: boolean;
  fisico: { precio: Centavos; stock: number } | null;
  digital: { precio: Centavos } | null;
}

async function slugParaProducto(
  deps: Deps,
  pedido: string | undefined,
  nombre: string,
  exceptoId?: string,
) {
  const enUso = (s: string) => deps.repositorio.slugDeProductoEnUso(s, exceptoId);
  if (pedido === undefined || pedido.trim() === "") {
    return { ok: true as const, slug: await slugLibre(slugDesde(nombre), enUso) };
  }
  if (!slugValido(pedido)) return fallo("slug_invalido");
  if (await enUso(pedido)) return fallo("slug_en_uso");
  return { ok: true as const, slug: pedido };
}

export async function crearProducto(
  deps: Deps,
  datos: DatosProductoPanel,
  admin: AdminCatalogo,
): Promise<ResultadoProductoAdmin> {
  const problema = validarProducto(datos);
  if (problema) return fallo(problema);
  if (!(await categoriaExiste(deps, datos.categoriaId))) return fallo("categoria_inexistente");
  const slug = await slugParaProducto(deps, datos.slug, datos.nombre);
  if (!slug.ok) return slug;

  const todos = await deps.repositorio.listarProductos();
  const orden = todos.length ? Math.max(...todos.map((p) => p.orden)) + 1 : 0;
  const producto = await deps.repositorio.crearProducto({
    slug: slug.slug,
    nombre: datos.nombre.trim(),
    descripcion: datos.descripcion,
    categoriaId: datos.categoriaId,
    visible: datos.visible,
    destacado: datos.destacado,
    orden,
    fisico: datos.fisico,
    digital: datos.digital,
  });
  await registrar(deps, admin, "producto", producto.id, "crear", producto.nombre);
  return { ok: true, producto };
}

/** Qué cambió, en palabras, para la auditoría. */
function describirCambios(antes: ProductoAdmin, c: CambiosProducto): string {
  const partes: string[] = [];
  if (c.nombre !== undefined && c.nombre.trim() !== antes.nombre)
    partes.push(`nombre "${antes.nombre}" → "${c.nombre.trim()}"`);
  if (c.slug !== undefined && c.slug !== antes.slug) partes.push(`slug ${antes.slug} → ${c.slug}`);
  if (c.descripcion !== undefined && c.descripcion !== antes.descripcion)
    partes.push("descripción");
  if (c.categoriaId !== undefined && c.categoriaId !== antes.categoriaId) partes.push("categoría");
  if (c.destacado !== undefined && c.destacado !== antes.destacado) {
    partes.push(c.destacado ? "destacado" : "no destacado");
  }
  if (c.fisico !== undefined) {
    const a = antes.fisico;
    if (!c.fisico) {
      if (a) partes.push("quitó el formato físico");
    } else if (!a) {
      partes.push(`agregó formato físico (${pesos(c.fisico.precio)}, stock ${c.fisico.stock})`);
    } else {
      if (a.precio !== c.fisico.precio)
        partes.push(`precio físico ${pesos(a.precio)} → ${pesos(c.fisico.precio)}`);
      if (a.stock !== c.fisico.stock)
        partes.push(`stock ${a.stock ?? "sin límite"} → ${c.fisico.stock}`);
    }
  }
  if (c.digital !== undefined) {
    const a = antes.digital;
    if (!c.digital) {
      if (a) partes.push("quitó el formato digital");
    } else if (!a) {
      partes.push(`agregó formato digital (${pesos(c.digital.precio)})`);
    } else if (a.precio !== c.digital.precio) {
      partes.push(`precio del formato digital ${pesos(a.precio)} → ${pesos(c.digital.precio)}`);
    }
  }
  return `${antes.nombre}: ${partes.join(", ") || "sin cambios"}`;
}

/** Edita datos y formatos. Publicar, ocultar y archivar tienen su propia acción. */
export async function editarProducto(
  deps: Deps,
  id: string,
  cambios: Omit<CambiosProducto, "visible" | "archivadoEn">,
  admin: AdminCatalogo,
): Promise<ResultadoProductoAdmin> {
  const antes = await productoNormal(deps, id);
  if (!antes) return fallo("no_existe");

  const fisico =
    cambios.fisico !== undefined
      ? cambios.fisico
      : antes.fisico && { precio: antes.fisico.precio, stock: antes.fisico.stock ?? 0 };
  const digital =
    cambios.digital !== undefined
      ? cambios.digital
      : antes.digital && { precio: antes.digital.precio };
  const problema = validarProducto({
    nombre: cambios.nombre ?? antes.nombre,
    descripcion: cambios.descripcion ?? antes.descripcion,
    fisico,
    digital,
  });
  if (problema) return fallo(problema);
  if (cambios.categoriaId !== undefined && !(await categoriaExiste(deps, cambios.categoriaId))) {
    return fallo("categoria_inexistente");
  }
  const limpios: CambiosProducto = { ...cambios };
  if (cambios.slug !== undefined && cambios.slug !== antes.slug) {
    const slug = await slugParaProducto(deps, cambios.slug, cambios.nombre ?? antes.nombre, id);
    if (!slug.ok) return slug;
    limpios.slug = slug.slug;
  }
  if (cambios.nombre !== undefined) limpios.nombre = cambios.nombre.trim();

  const quitaDigital = cambios.digital === null && antes.digital !== null;
  if (quitaDigital && antes.digital!.archivos.some((a) => a.enPedidos > 0)) {
    return fallo("archivo_en_pedidos");
  }

  const producto = await deps.repositorio.actualizarProducto(id, limpios);
  if (quitaDigital) {
    for (const a of antes.digital!.archivos) await borrarSinFallar(deps, "privado", a.ruta);
  }
  await registrar(deps, admin, "producto", id, "editar", describirCambios(antes, limpios));
  return { ok: true, producto };
}

export async function cambiarVisibilidad(
  deps: Deps,
  id: string,
  visible: boolean,
  admin: AdminCatalogo,
): Promise<ResultadoProductoAdmin> {
  const antes = await productoNormal(deps, id);
  if (!antes) return fallo("no_existe");
  if (visible && antes.archivadoEn) return fallo("archivado");
  if (antes.visible === visible) return { ok: true, producto: antes };
  const producto = await deps.repositorio.actualizarProducto(id, { visible });
  await registrar(deps, admin, "producto", id, visible ? "publicar" : "ocultar", antes.nombre);
  return { ok: true, producto };
}

/** Lo saca de la tienda y de la lista normal del panel; se guarda por sus pedidos. */
export async function archivarProducto(
  deps: Deps,
  id: string,
  admin: AdminCatalogo,
): Promise<ResultadoProductoAdmin> {
  const antes = await productoNormal(deps, id);
  if (!antes) return fallo("no_existe");
  if (antes.archivadoEn) return { ok: true, producto: antes };
  const producto = await deps.repositorio.actualizarProducto(id, {
    visible: false,
    archivadoEn: deps.reloj.ahora(),
  });
  await registrar(deps, admin, "producto", id, "archivar", antes.nombre);
  return { ok: true, producto };
}

/** Lo vuelve a la lista normal, oculto: para que vuelva a la tienda hay que publicarlo. */
export async function restaurarProducto(
  deps: Deps,
  id: string,
  admin: AdminCatalogo,
): Promise<ResultadoProductoAdmin> {
  const antes = await productoNormal(deps, id);
  if (!antes) return fallo("no_existe");
  if (!antes.archivadoEn) return { ok: true, producto: antes };
  const producto = await deps.repositorio.actualizarProducto(id, { archivadoEn: null });
  await registrar(deps, admin, "producto", id, "restaurar", antes.nombre);
  return { ok: true, producto };
}

/** Borra un producto que nunca se pidió, con sus fotos y archivos. Con pedidos, se archiva. */
export async function borrarProducto(
  deps: Deps,
  id: string,
  admin: AdminCatalogo,
): Promise<ResultadoSimple> {
  const p = await productoNormal(deps, id);
  if (!p) return fallo("no_existe");
  if (p.enPedidos > 0) return fallo("tiene_pedidos");
  await deps.repositorio.borrarProducto(id);
  for (const i of p.imagenes) await borrarSinFallar(deps, "imagenes", i.ruta);
  for (const a of p.digital?.archivos ?? []) await borrarSinFallar(deps, "privado", a.ruta);
  await registrar(deps, admin, "producto", id, "borrar", p.nombre);
  return { ok: true };
}

/** Recibe todos los productos no archivados, en el orden en que se ven en la tienda. */
export async function ordenarProductos(
  deps: Deps,
  ids: readonly string[],
  admin: AdminCatalogo,
): Promise<ResultadoSimple> {
  const actuales = (await listarProductosAdmin(deps)).map((p) => p.id);
  if (!mismaLista(ids, actuales)) return fallo("lista_invalida");
  await deps.repositorio.ordenarProductos(ids);
  await registrar(deps, admin, "producto", "", "ordenar", `${ids.length} productos`);
  return { ok: true };
}

// ───────────────────────────── Fotos ─────────────────────────────

const LIMITES_FOTOS: LimitesSubida = {
  tiposPermitidos: FOTOS.tiposPermitidos,
  tamanioMaximoBytes: FOTOS.tamanioMaximoBytes,
};

const carpetaFotos = (productoId: string) => `${FOTOS.carpeta}/${productoId}/`;

/** Paso 1: URL firmada para que el navegador suba una foto al bucket `imagenes`. */
export async function prepararFoto(deps: Deps, id: string): Promise<ResultadoPreparacionSubida> {
  const p = await productoNormal(deps, id);
  if (!p) return fallo("no_existe");
  if (p.imagenes.length >= FOTOS.maximoPorProducto) return fallo("limite_fotos");
  const ruta = `${carpetaFotos(id)}${deps.aleatorio()}`;
  return {
    ok: true,
    ruta,
    urlSubida: await deps.almacen.urlDeSubida("imagenes", ruta),
    limites: LIMITES_FOTOS,
  };
}

/** Paso 2: valida la foto subida (tipo por contenido y tamaño) y la agrega al final. */
export async function confirmarFoto(
  deps: Deps,
  id: string,
  ruta: string,
  alt: string,
  admin: AdminCatalogo,
): Promise<ResultadoProductoAdmin> {
  const p = await productoNormal(deps, id);
  if (!p) return fallo("no_existe");
  const carpeta = carpetaFotos(id);
  if (!ruta.startsWith(carpeta) || !/^[A-Za-z0-9_-]+$/.test(ruta.slice(carpeta.length))) {
    return fallo("ruta_invalida");
  }
  if (p.imagenes.some((i) => i.ruta === ruta)) return { ok: true, producto: p };

  const archivo = await deps.almacen.leerInicio("imagenes", ruta, BYTES_PARA_DETECTAR);
  if (!archivo) return fallo("sin_archivo");
  const descartar = async (error: ErrorPanelCatalogo) => {
    await borrarSinFallar(deps, "imagenes", ruta);
    return fallo(error);
  };
  if (p.imagenes.length >= FOTOS.maximoPorProducto) return descartar("limite_fotos");
  if (!tipoDeFoto(archivo.inicio)) return descartar("tipo_invalido");
  if (archivo.tamanioBytes > FOTOS.tamanioMaximoBytes) return descartar("muy_grande");

  await deps.repositorio.agregarImagen(id, { ruta, alt: alt.trim().slice(0, LARGOS.alt) });
  await registrar(deps, admin, "producto", id, "agregar_foto", p.nombre);
  return verProductoAdmin(deps, id);
}

/** Recibe todas las fotos del producto en el orden nuevo: la primera es la portada. */
export async function ordenarFotos(
  deps: Deps,
  id: string,
  ids: readonly string[],
  admin: AdminCatalogo,
): Promise<ResultadoProductoAdmin> {
  const p = await productoNormal(deps, id);
  if (!p) return fallo("no_existe");
  if (
    !mismaLista(
      ids,
      p.imagenes.map((i) => i.id),
    )
  )
    return fallo("lista_invalida");
  await deps.repositorio.ordenarImagenes(id, ids);
  await registrar(deps, admin, "producto", id, "ordenar_fotos", p.nombre);
  return verProductoAdmin(deps, id);
}

export async function quitarFoto(
  deps: Deps,
  id: string,
  imagenId: string,
  admin: AdminCatalogo,
): Promise<ResultadoProductoAdmin> {
  const p = await productoNormal(deps, id);
  const imagen = p?.imagenes.find((i) => i.id === imagenId);
  if (!p || !imagen) return fallo("no_existe");
  await deps.repositorio.quitarImagen(imagenId);
  await borrarSinFallar(deps, "imagenes", imagen.ruta);
  await registrar(deps, admin, "producto", id, "quitar_foto", p.nombre);
  return verProductoAdmin(deps, id);
}

// ───────────────────────────── Archivos digitales ─────────────────────────────

const LIMITES_ARCHIVOS: LimitesSubida = {
  tiposPermitidos: ARCHIVOS_DIGITALES.tiposPermitidos,
  tamanioMaximoBytes: ARCHIVOS_DIGITALES.tamanioMaximoBytes,
};

const carpetaArchivos = (productoId: string) => `${ARCHIVOS_DIGITALES.carpeta}/${productoId}/`;

/** Paso 1: URL firmada para subir un archivo del formato digital al bucket privado. */
export async function prepararArchivo(
  deps: Deps,
  id: string,
  nombre: string,
): Promise<ResultadoPreparacionSubida> {
  const p = await productoNormal(deps, id);
  if (!p) return fallo("no_existe");
  if (!p.digital) return fallo("sin_formato_digital");
  if (!nombre.trim() || nombre.length > LARGOS.alt) return fallo("nombre_invalido");
  const ruta = rutaArchivoDigital(id, deps.aleatorio(), nombre);
  return {
    ok: true,
    ruta,
    urlSubida: await deps.almacen.urlDeSubida("privado", ruta),
    limites: LIMITES_ARCHIVOS,
  };
}

/** Paso 2: valida el archivo subido (tipo por contenido y tamaño) y lo suma al formato digital. */
export async function confirmarArchivo(
  deps: Deps,
  id: string,
  ruta: string,
  nombre: string,
  admin: AdminCatalogo,
): Promise<ResultadoProductoAdmin> {
  const p = await productoNormal(deps, id);
  if (!p) return fallo("no_existe");
  const carpeta = carpetaArchivos(id);
  if (
    !ruta.startsWith(carpeta) ||
    !/^[A-Za-z0-9_-]+(\.[a-z0-9]+)?$/.test(ruta.slice(carpeta.length))
  ) {
    return fallo("ruta_invalida");
  }
  if (!p.digital) return fallo("sin_formato_digital");
  if (p.digital.archivos.some((a) => a.ruta === ruta)) return { ok: true, producto: p };

  const archivo = await deps.almacen.leerInicio("privado", ruta, BYTES_PARA_DETECTAR);
  if (!archivo) return fallo("sin_archivo");
  const tipoMime = tipoArchivoDigital(archivo.inicio);
  const problema = validarArchivoDigital({
    nombre,
    tipoMime: tipoMime ?? "",
    tamanioBytes: archivo.tamanioBytes,
  });
  if (problema) {
    await borrarSinFallar(deps, "privado", ruta);
    return fallo(
      problema === "nombre_invalido"
        ? "nombre_invalido"
        : problema === "tipo_invalido" || archivo.tamanioBytes === 0
          ? "tipo_invalido"
          : "muy_grande",
    );
  }
  await deps.repositorio.agregarArchivo(id, {
    nombre: nombre.trim(),
    ruta,
    tamanioBytes: archivo.tamanioBytes,
  });
  await registrar(deps, admin, "producto", id, "agregar_archivo", `${p.nombre}: ${nombre.trim()}`);
  return verProductoAdmin(deps, id);
}

/** Quita un archivo que todavía no compró nadie. Si ya está en pedidos, no. */
export async function quitarArchivo(
  deps: Deps,
  id: string,
  archivoId: string,
  admin: AdminCatalogo,
): Promise<ResultadoProductoAdmin> {
  const p = await productoNormal(deps, id);
  const archivo = p?.digital?.archivos.find((a) => a.id === archivoId);
  if (!p || !archivo) return fallo("no_existe");
  if (archivo.enPedidos > 0) return fallo("archivo_en_pedidos");
  await deps.repositorio.quitarArchivo(archivoId);
  await borrarSinFallar(deps, "privado", archivo.ruta);
  await registrar(deps, admin, "producto", id, "quitar_archivo", `${p.nombre}: ${archivo.nombre}`);
  return verProductoAdmin(deps, id);
}

// ───────────────────────────── Categorías ─────────────────────────────

export function listarCategoriasAdmin(deps: Deps): Promise<CategoriaAdmin[]> {
  return deps.repositorio.listarCategorias();
}

async function slugParaCategoria(
  deps: Deps,
  pedido: string | undefined,
  nombre: string,
  exceptoId?: string,
) {
  const enUso = (s: string) => deps.repositorio.slugDeCategoriaEnUso(s, exceptoId);
  if (pedido === undefined || pedido.trim() === "") {
    return { ok: true as const, slug: await slugLibre(slugDesde(nombre, "categoria"), enUso) };
  }
  if (!slugValido(pedido)) return fallo("slug_invalido");
  if (await enUso(pedido)) return fallo("slug_en_uso");
  return { ok: true as const, slug: pedido };
}

export async function crearCategoria(
  deps: Deps,
  datos: { nombre: string; slug?: string; visible?: boolean },
  admin: AdminCatalogo,
): Promise<ResultadoCategoriaAdmin> {
  const problema = validarCategoria(datos);
  if (problema) return fallo(problema);
  const slug = await slugParaCategoria(deps, datos.slug, datos.nombre);
  if (!slug.ok) return slug;
  const todas = await deps.repositorio.listarCategorias();
  const categoria = await deps.repositorio.crearCategoria({
    nombre: datos.nombre.trim(),
    slug: slug.slug,
    visible: datos.visible ?? true,
    orden: todas.length ? Math.max(...todas.map((c) => c.orden)) + 1 : 0,
  });
  await registrar(deps, admin, "categoria", categoria.id, "crear", categoria.nombre);
  return { ok: true, categoria };
}

export async function editarCategoria(
  deps: Deps,
  id: string,
  cambios: { nombre?: string; slug?: string; visible?: boolean },
  admin: AdminCatalogo,
): Promise<ResultadoCategoriaAdmin> {
  const antes = (await deps.repositorio.listarCategorias()).find((c) => c.id === id);
  if (!antes) return fallo("no_existe");
  if (cambios.nombre !== undefined) {
    const problema = validarCategoria({ nombre: cambios.nombre });
    if (problema) return fallo(problema);
  }
  const limpios: { nombre?: string; slug?: string; visible?: boolean } = {};
  if (cambios.nombre !== undefined) limpios.nombre = cambios.nombre.trim();
  if (cambios.visible !== undefined) limpios.visible = cambios.visible;
  if (cambios.slug !== undefined && cambios.slug !== antes.slug) {
    const slug = await slugParaCategoria(deps, cambios.slug, limpios.nombre ?? antes.nombre, id);
    if (!slug.ok) return slug;
    limpios.slug = slug.slug;
  }
  const categoria = await deps.repositorio.actualizarCategoria(id, limpios);
  const partes = [
    limpios.nombre !== undefined &&
      limpios.nombre !== antes.nombre &&
      `nombre "${antes.nombre}" → "${limpios.nombre}"`,
    limpios.slug !== undefined && `slug ${antes.slug} → ${limpios.slug}`,
    limpios.visible !== undefined &&
      limpios.visible !== antes.visible &&
      (limpios.visible ? "visible" : "oculta"),
  ].filter(Boolean);
  await registrar(
    deps,
    admin,
    "categoria",
    id,
    "editar",
    `${antes.nombre}: ${partes.join(", ") || "sin cambios"}`,
  );
  return { ok: true, categoria };
}

/** Solo si no tiene productos (ni archivados ni del mail club). */
export async function borrarCategoria(
  deps: Deps,
  id: string,
  admin: AdminCatalogo,
): Promise<ResultadoSimple> {
  const c = (await deps.repositorio.listarCategorias()).find((x) => x.id === id);
  if (!c) return fallo("no_existe");
  if (c.productos > 0) return fallo("categoria_con_productos");
  await deps.repositorio.borrarCategoria(id);
  await registrar(deps, admin, "categoria", id, "borrar", c.nombre);
  return { ok: true };
}

/** Recibe todas las categorías, en el orden del menú de la tienda. */
export async function ordenarCategorias(
  deps: Deps,
  ids: readonly string[],
  admin: AdminCatalogo,
): Promise<ResultadoSimple> {
  const actuales = (await deps.repositorio.listarCategorias()).map((c) => c.id);
  if (!mismaLista(ids, actuales)) return fallo("lista_invalida");
  await deps.repositorio.ordenarCategorias(ids);
  await registrar(deps, admin, "categoria", "", "ordenar", `${ids.length} categorías`);
  return { ok: true };
}
