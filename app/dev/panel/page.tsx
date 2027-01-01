import type { Metadata } from "next";
import { Suspense } from "react";
import { cliente } from "@/cliente";
import { Contador, MarcoPanel } from "@/app/panel/_piezas/MarcoPanel";
import { pendientesDe, ResumenInicio } from "@/app/panel/_piezas/ResumenInicio";
import { DetalleDePrueba } from "./PantallasPedidos";
import { ListaArrepentimientos } from "@/app/panel/arrepentimientos/ListaArrepentimientos";
import { leerVista as leerVistaArrepentimientos } from "@/app/panel/arrepentimientos/vista";
import { arrepentimientosDePrueba, paginaDePrueba } from "./arrepentimientos";
import { ArrepentimientoDePrueba } from "./PantallasArrepentimientos";
import { leerVista } from "@/app/panel/pedidos/filtros";
import { ListaPedidos } from "@/app/panel/pedidos/ListaPedidos";
import { ListaProductos } from "@/app/panel/productos/ListaProductos";
import { filtrarProductos, leerVistaProductos } from "@/app/panel/productos/vista";
import { ListaEdiciones } from "@/app/panel/mail-club/ListaEdiciones";
import { edicionesDePrueba } from "./mail-club";
import { EdicionDePrueba } from "./PantallasMailClub";
import { ConfiguracionDePrueba } from "./PantallaConfiguracion";
import { DatosLegalesDePrueba } from "./PantallaDatosLegales";
import { ZonaDePrueba, ZonasDePrueba } from "./PantallasZonas";
import { CategoriasDePrueba, FormularioDePrueba, OrdenDePrueba } from "./PantallasProductos";
import { categoriasDePrueba, productoDePrueba, productosDePrueba } from "./productos";
import {
  detallesDePrueba,
  listaDePrueba,
  listaVacia,
  resumenDePrueba,
  resumenVacio,
} from "./datos";

// Vista previa del panel con datos de prueba, sin sesión. No está enlazada y no se indexa.
export const metadata: Metadata = {
  title: "Panel (vista previa)",
  robots: { index: false, follow: false },
};

type Parametros = Awaited<PageProps<"/dev/panel">["searchParams"]>;

function Pantalla({ p }: { p: Parametros }) {
  const pantalla = typeof p.pantalla === "string" ? p.pantalla : "inicio";
  if (pantalla === "pedidos") {
    const vista = leerVista(p);
    return (
      <ListaPedidos lista={p.vacia !== undefined ? listaVacia : listaDePrueba} vista={vista} />
    );
  }
  if (pantalla === "productos") {
    const vista = leerVistaProductos(p);
    const todos = p.vacia !== undefined ? [] : productosDePrueba;
    return (
      <ListaProductos
        productos={filtrarProductos(todos, vista)}
        categorias={categoriasDePrueba}
        vista={vista}
        hayProductos={todos.length > 0}
      />
    );
  }
  if (pantalla === "producto" || pantalla === "producto-nuevo") {
    return (
      <FormularioDePrueba
        producto={pantalla === "producto" ? productoDePrueba : null}
        categorias={categoriasDePrueba}
      />
    );
  }
  if (pantalla === "mail-club") {
    return <ListaEdiciones ediciones={p.vacia !== undefined ? [] : edicionesDePrueba} />;
  }
  if (pantalla === "edicion" || pantalla === "edicion-nueva") {
    return (
      <EdicionDePrueba
        edicion={
          pantalla === "edicion"
            ? (edicionesDePrueba.find((e) => e.id === p.id) ?? edicionesDePrueba[0])
            : null
        }
      />
    );
  }
  if (pantalla === "zonas") return <ZonasDePrueba vacia={p.vacia !== undefined} />;
  if (pantalla === "zona" || pantalla === "zona-nueva")
    return <ZonaDePrueba nueva={pantalla === "zona-nueva"} />;
  if (pantalla === "configuracion") return <ConfiguracionDePrueba />;
  if (pantalla === "datos-legales") return <DatosLegalesDePrueba nuevo={p.nuevo !== undefined} />;
  if (pantalla === "arrepentimientos") {
    const vista = leerVistaArrepentimientos(p);
    return (
      <ListaArrepentimientos
        vista={vista}
        lista={paginaDePrueba(vista.estado, vista.pagina, p.vacia !== undefined)}
      />
    );
  }
  if (pantalla === "arrepentimiento")
    return <ArrepentimientoDePrueba id={typeof p.id === "string" ? p.id : "arr-1"} />;
  if (pantalla === "orden") return <OrdenDePrueba productos={productosDePrueba} />;
  if (pantalla === "categorias") return <CategoriasDePrueba categorias={categoriasDePrueba} />;
  const detalle = detallesDePrueba[pantalla];
  if (detalle) return <DetalleDePrueba pedido={detalle} />;
  return (
    <ResumenInicio
      resumen={p.vacio !== undefined ? resumenVacio : resumenDePrueba}
      arrepentimientos={
        p.vacio !== undefined
          ? 0
          : arrepentimientosDePrueba.filter((s) => s.estado === "pendiente").length
      }
      nombre="Noah"
      fecha="Miércoles 9 de diciembre"
    />
  );
}

async function Vista({ searchParams }: Pick<PageProps<"/dev/panel">, "searchParams">) {
  const p = await searchParams;
  const pantalla = typeof p.pantalla === "string" ? p.pantalla : "inicio";
  return (
    <MarcoPanel
      nombreTienda={cliente.nombre}
      contador={(className) => (
        <Contador cantidad={pendientesDe(resumenDePrueba)} className={className} />
      )}
      contadorArrepentimientos={(className) => (
        <Contador
          cantidad={arrepentimientosDePrueba.filter((s) => s.estado === "pendiente").length}
          className={className}
        />
      )}
      salir={<span className="font-extrabold text-texto-suave">Salir</span>}
      ruta={
        pantalla === "inicio"
          ? "/panel"
          : pantalla === "categorias"
            ? "/panel/categorias"
            : pantalla === "mail-club" || pantalla.startsWith("edicion")
              ? "/panel/mail-club"
              : pantalla.startsWith("zona")
                ? "/panel/zonas"
                : pantalla.startsWith("arrepentimiento")
                  ? "/panel/arrepentimientos"
                  : pantalla === "configuracion" || pantalla === "datos-legales"
                    ? `/panel/${pantalla}`
                    : ["productos", "producto", "producto-nuevo", "orden"].includes(pantalla)
                      ? "/panel/productos"
                      : "/panel/pedidos"
      }
    >
      <Pantalla p={p} />
    </MarcoPanel>
  );
}

/**
 * ?pantalla=inicio (con ?vacio), pedidos (con ?vacia, ?ver=, ?q=), revision, camino o
 * mercado-pago; productos (con ?vacia, ?q=, ?categoria=), producto,
 * producto-nuevo, orden o categorias (con ?falla, las acciones de prueba fallan); configuracion;
 * datos-legales (con ?nuevo, sin guardar nunca; con ?falla, el guardado marca el CUIT). Las acciones de pedidos llaman al servidor de verdad: sin sesión de admin muestran el error.
 */
export default function VistaPanel({ searchParams }: PageProps<"/dev/panel">) {
  return (
    <Suspense>
      <Vista searchParams={searchParams} />
    </Suspense>
  );
}
