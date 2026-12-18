import "server-only";
import { after } from "next/server";
import { cliente } from "@/cliente";
import {
  solicitarArrepentimiento,
  type DatosArrepentimiento,
  type DependenciasArrepentimiento,
} from "@/core/arrepentimiento/arrepentimiento";
import { plantillasArrepentimiento } from "@/emails/plantillas-arrepentimiento";
import {
  cambiarEstadoArrepentimiento,
  detalleArrepentimiento,
  listarArrepentimientos,
  type ActorPanel,
  type DependenciasPanelArrepentimiento,
  type EstadoArrepentimiento,
  type FiltroArrepentimientos,
} from "@/core/arrepentimiento/panel";
import type { PrismaClient } from "@/generated/prisma/client";
import { codigoDeTramite } from "./codigo-tramite";
import { enviadorDelEntorno } from "./emails/enviadores";
import {
  ArrepentimientosPrisma,
  PanelArrepentimientosPrisma,
  PedidosParaArrepentimientoPrisma,
} from "./prisma/arrepentimientos";
import { obtenerPrisma } from "./prisma/cliente";
import { RegistroIntentosPrisma } from "./prisma/repositorio-usuarios";
import { RUTAS, urlPublica } from "./rutas";
import { relojDelSistema } from "./sistema";

/** Botón de arrepentimiento (ver core/arrepentimiento). También lo usa el cron para reintentar. */
export function crearDependenciasArrepentimiento(
  db: PrismaClient,
  enSegundoPlano: DependenciasArrepentimiento["enSegundoPlano"] = (tarea) => after(tarea),
): DependenciasArrepentimiento {
  return {
    repositorio: new ArrepentimientosPrisma(db),
    pedidos: new PedidosParaArrepentimientoPrisma(db),
    intentos: new RegistroIntentosPrisma(db),
    reloj: relojDelSistema,
    generarCodigo: codigoDeTramite,
    enviador: enviadorDelEntorno(cliente.nombre),
    plantillas: plantillasArrepentimiento,
    // El mismo email de avisos que los pedidos (ConfigTienda.emailAvisos).
    destinatarioNoah: async () =>
      (await db.configTienda.findUnique({ where: { id: 1 }, select: { emailAvisos: true } }))
        ?.emailAvisos ?? "",
    tienda: { nombre: cliente.nombre, prefijoPedido: cliente.prefijoPedido, url: urlPublica() },
    linkPanel: (id) => `${urlPublica()}${RUTAS.panelPedido(id)}`,
    linkPanelArrepentimientos: `${urlPublica()}${RUTAS.panelArrepentimientos}`,
    enSegundoPlano,
  };
}

export const arrepentimiento = {
  solicitar: (datos: DatosArrepentimiento, ip: string | null) =>
    solicitarArrepentimiento(crearDependenciasArrepentimiento(obtenerPrisma()), datos, ip),
};

const depsPanel = (): DependenciasPanelArrepentimiento => ({
  repositorio: new PanelArrepentimientosPrisma(obtenerPrisma()),
  reloj: relojDelSistema,
  prefijoPedido: cliente.prefijoPedido,
});

/** Las solicitudes en el panel. No chequea la sesión: lo hacen las acciones de app/acciones/panel/. */
export const panelArrepentimientos = {
  listar: (filtro: FiltroArrepentimientos) => listarArrepentimientos(depsPanel(), filtro),
  detalle: (id: string) => detalleArrepentimiento(depsPanel(), id),
  cambiarEstado: (
    id: string,
    cambio: { estado: EstadoArrepentimiento; nota: string },
    actor: ActorPanel,
  ) => cambiarEstadoArrepentimiento(depsPanel(), id, cambio, actor),
};
