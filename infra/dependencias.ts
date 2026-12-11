import type { PrismaClient } from "@/generated/prisma/client";
import type { DependenciasCatalogo } from "@/core/catalogo/casos-de-uso";
import { registrarDescargas } from "@/core/descargas/casos-de-uso";
import {
  avisarNoahPorEmail,
  avisarPedido,
  type DependenciasEmails,
} from "@/core/emails/casos-de-uso";
import type { EnviadorEmails } from "@/core/emails/puertos";
import { CotizadorPorZonas } from "@/core/envios/casos-de-uso";
import type { DependenciasPedidos } from "@/core/pedidos/casos-de-uso";
import type { DependenciasPanel } from "@/core/pedidos/panel";
import {
  ConfiguracionCatalogoPrisma,
  RepositorioCatalogoPrisma,
} from "./prisma/repositorio-catalogo";
import { RepositorioDescargasPrisma } from "./prisma/repositorio-descargas";
import { RepositorioPedidosPrisma } from "./prisma/repositorio-pedidos";
import { RepositorioZonasPrisma } from "./prisma/repositorio-zonas";
import { cliente } from "@/cliente";
import { plantillasPedido } from "@/emails/plantillas";
import { plantillasAvisos } from "@/emails/plantillas-avisos";
import { enviadorDelEntorno } from "./emails/enviadores";
import { ColaEmailsPrisma } from "./prisma/cola-emails";
import { ConsultasPanelPrisma } from "./prisma/consultas-panel";
import { ConfiguracionTransferenciaPrisma } from "./prisma/configuracion-transferencia";
import { RUTAS, urlPublica } from "./rutas";
import { generadorTokens, relojDelSistema } from "./sistema";

/**
 * Arma los casos de uso de core con sus implementaciones de infra/. Recibe el cliente de
 * Prisma para que los tests de integración puedan pasar el del esquema de pruebas. Los emails
 * salen por Resend si hay RESEND_API_KEY; si no, solo quedan en el log.
 */
export function crearDependencias(db: PrismaClient, opciones: { enviador?: EnviadorEmails } = {}) {
  const catalogo: DependenciasCatalogo = {
    repositorio: new RepositorioCatalogoPrisma(db),
    configuracion: new ConfiguracionCatalogoPrisma(db),
    reloj: relojDelSistema,
  };
  const cotizador = new CotizadorPorZonas(new RepositorioZonasPrisma(db));
  const descargas = new RepositorioDescargasPrisma(db);
  const repositorioPedidos = new RepositorioPedidosPrisma(db);
  const consultasPanel = new ConsultasPanelPrisma(db);
  const emails: DependenciasEmails = {
    cola: new ColaEmailsPrisma(db),
    enviador: opciones.enviador ?? enviadorDelEntorno(cliente.nombre),
    plantillas: plantillasPedido,
    pedidos: repositorioPedidos,
    transferencia: new ConfiguracionTransferenciaPrisma(db),
    reloj: relojDelSistema,
    tienda: {
      nombre: cliente.nombre,
      prefijoPedido: cliente.prefijoPedido,
      linkPedido: (token) => `${urlPublica()}${RUTAS.seguimiento(token)}`,
    },
    // Avisos a Noah por email, a ConfigTienda.emailAvisos (si está cargado).
    avisos: {
      destinatario: async () =>
        (await db.configTienda.findUnique({ where: { id: 1 }, select: { emailAvisos: true } }))
          ?.emailAvisos ?? "",
      umbralStockBajo: () => consultasPanel.umbralStockBajo(),
      stock: async (productoIds) =>
        (
          await db.formatoFisico.findMany({
            where: { productoId: { in: [...productoIds] } },
            select: { productoId: true, stock: true, producto: { select: { nombre: true } } },
          })
        ).map((f) => ({ productoId: f.productoId, nombre: f.producto.nombre, stock: f.stock })),
      plantillas: plantillasAvisos,
      linkPanel: (id) => `${urlPublica()}${RUTAS.panelPedido(id)}`,
    },
  };
  const pedidos: DependenciasPedidos = {
    repositorio: repositorioPedidos,
    reloj: relojDelSistema,
    catalogo,
    cotizador,
    tokens: generadorTokens,
    // Al pagarse, el pedido queda con acceso a los archivos de sus productos digitales.
    alPagar: (pedido) => registrarDescargas({ repositorio: descargas }, pedido),
    // Emails al comprador: se encolan y se intentan mandar en el momento (ver core/emails).
    avisar: (pedido, tipo) => avisarPedido(emails, pedido, tipo),
    // Avisos a Noah: hoy solo por email; WhatsApp y push se suman como otros CanalAvisos.
    avisarNoah: (pedido, tipo) => avisarNoahPorEmail(emails, pedido, tipo),
  };
  const panel: DependenciasPanel = {
    consultas: consultasPanel,
    repositorio: repositorioPedidos,
    reloj: relojDelSistema,
    prefijoPedido: cliente.prefijoPedido,
  };
  return { catalogo, cotizador, pedidos, descargas, emails, panel };
}
