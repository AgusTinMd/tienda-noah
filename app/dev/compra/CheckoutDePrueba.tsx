"use client";

import { FormularioCheckout } from "@/app/(tienda)/_compra/FormularioCheckout";
import type { CotizacionEnvio } from "@/app/(tienda)/_compra/opciones-envio";
import { PROVINCIAS } from "@/core/envios/zonas";

const lineas = [
  { clave: "1", nombre: "Print café", detalle: "A4 · 1 u.", subtotal: 600000 },
  { clave: "2", nombre: "Sticker sol", detalle: "2 u.", subtotal: 300000 },
];

/**
 * Cotización de prueba según el código postal: 4000 trae dos empresas, 5000 solo Andreani, 9999
 * ninguna (no llegamos) y cualquier otro, las dos con Correo Argentino más barato.
 */
async function cotizar({ codigoPostal }: { codigoPostal: string }): Promise<CotizacionEnvio> {
  await new Promise((r) => setTimeout(r, 500));
  const base = { ok: true as const, requiereEnvio: true as const, nombreZona: "Norte" };
  if (codigoPostal === "9999")
    return { ok: false, error: "sin_envio", mensaje: "No llegamos a esa dirección." };
  if (codigoPostal === "5000")
    return {
      ...base,
      costo: 520000,
      plazoEstimado: "3 a 5 días hábiles",
      opciones: [{ empresa: "andreani", costo: 520000, plazoEstimado: "3 a 5 días hábiles" }],
    };
  return {
    ...base,
    costo: 410000,
    plazoEstimado: "",
    opciones: [
      { empresa: "andreani", costo: 520000, plazoEstimado: "3 a 5 días hábiles" },
      { empresa: "correo_argentino", costo: 410000, plazoEstimado: "5 a 8 días hábiles" },
    ],
  };
}

async function crear(): Promise<never> {
  throw new Error("Vista previa: no se crean pedidos.");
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
