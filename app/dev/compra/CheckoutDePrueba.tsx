"use client";

import { FormularioCheckout } from "@/app/(tienda)/_compra/FormularioCheckout";
import type {
  DatosCheckout,
  DestinoEntrada,
  OpcionEnvio,
  ResultadoEnvio,
  ResultadoPedidoNuevo,
} from "@/app/acciones/tipos";
import { PROVINCIAS } from "@/core/envios/zonas";

const lineas = [
  { clave: "1", nombre: "Print café", detalle: "A4 · 1 u.", subtotal: 600000 },
  { clave: "2", nombre: "Sticker sol", detalle: "2 u.", subtotal: 300000 },
];

/**
 * Cotización de prueba según el código postal: 4000 trae dos empresas, 5000 solo Andreani, 9999
 * ninguna (no llegamos) y cualquier otro, las dos con Correo Argentino más barato. Confirmar con
 * Andreani simula que esa empresa dejó de enviar ahí.
 */
const andreani: OpcionEnvio = {
  empresa: "andreani",
  nombreEmpresa: "Andreani",
  costo: 520000,
  plazoEstimado: "3 a 5 días hábiles",
};
const correo: OpcionEnvio = {
  empresa: "correo_argentino",
  nombreEmpresa: "Correo Argentino",
  costo: 410000,
  plazoEstimado: "5 a 8 días hábiles",
};

async function cotizar(destino: DestinoEntrada | null): Promise<ResultadoEnvio> {
  const codigoPostal = destino?.codigoPostal ?? "";
  await new Promise((r) => setTimeout(r, 500));
  if (codigoPostal === "9999")
    return { ok: false, error: "sin_envio", mensaje: "No llegamos a esa dirección." };
  const opciones = codigoPostal === "5000" ? [andreani] : [correo, andreani];
  return { ok: true, requiereEnvio: true, nombreZona: "Norte", opciones };
}

/** Con Andreani simula que la tarifa cambió (hay que volver a cotizar); si no, no crea nada. */
async function crear(datos: DatosCheckout): Promise<ResultadoPedidoNuevo> {
  await new Promise((r) => setTimeout(r, 400));
  if (datos.empresaEnvio === "andreani")
    return {
      ok: false,
      error: "empresa_envio_no_disponible",
      mensaje: "Esa empresa ya no envía a tu dirección.",
    };
  return { ok: false, error: "carrito_vacio", mensaje: "Vista previa: no se crean pedidos." };
}

export function CheckoutDePrueba() {
  return (
    <FormularioCheckout
      lineas={lineas}
      subtotal={900000}
      requiereEnvio
      provincias={PROVINCIAS}
      cotizar={cotizar}
      crear={crear}
    />
  );
}
