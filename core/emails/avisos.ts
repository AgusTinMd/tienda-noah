/**
 * Avisos a Noah por email: el primer canal de avisos. Otros canales (WhatsApp, push) implementan
 * el mismo puerto `CanalAvisos` de core/pedidos/puertos.ts.
 */
export { avisarNoahPorEmail, type DependenciasAvisosEmail } from "./casos-de-uso";
export { cruzaronElUmbral, enStockBajo } from "./reglas";
