import type { PrismaClient } from "@/generated/prisma/client";
import type { DependenciasCatalogo } from "@/core/catalogo/casos-de-uso";
import { registrarDescargas } from "@/core/descargas/casos-de-uso";
import { CotizadorPorZonas } from "@/core/envios/casos-de-uso";
import type { DependenciasPedidos } from "@/core/pedidos/casos-de-uso";
import {
  ConfiguracionCatalogoPrisma,
  RepositorioCatalogoPrisma,
} from "./prisma/repositorio-catalogo";
import { RepositorioDescargasPrisma } from "./prisma/repositorio-descargas";
import { RepositorioPedidosPrisma } from "./prisma/repositorio-pedidos";
import { RepositorioZonasPrisma } from "./prisma/repositorio-zonas";
import { generadorTokens, relojDelSistema } from "./sistema";

/**
 * Arma los casos de uso de core con sus implementaciones de infra/. Recibe el cliente de
 * Prisma para que los tests de integración puedan pasar el del esquema de pruebas.
 */
export function crearDependencias(db: PrismaClient) {
  const catalogo: DependenciasCatalogo = {
    repositorio: new RepositorioCatalogoPrisma(db),
    configuracion: new ConfiguracionCatalogoPrisma(db),
    reloj: relojDelSistema,
  };
  const cotizador = new CotizadorPorZonas(new RepositorioZonasPrisma(db));
  const descargas = new RepositorioDescargasPrisma(db);
  const pedidos: DependenciasPedidos = {
    repositorio: new RepositorioPedidosPrisma(db),
    reloj: relojDelSistema,
    catalogo,
    cotizador,
    tokens: generadorTokens,
    // Al pagarse, el pedido queda con acceso a los archivos de sus productos digitales.
    alPagar: (pedido) => registrarDescargas({ repositorio: descargas }, pedido),
  };
  return { catalogo, cotizador, pedidos, descargas };
}
