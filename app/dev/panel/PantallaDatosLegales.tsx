"use client";

import type { VistaDatosLegales } from "@/app/acciones/tipos";
import { FormularioDatosLegales } from "@/app/panel/datos-legales/FormularioDatosLegales";
import { datosLegalesPorDefecto } from "@/cliente/legales";

// Datos legales de ejemplo. Guardar está simulado: con ?falla responde con el error del CUIT;
// con ?nuevo arranca sin ningún guardado (los textos por defecto de la tienda).

const fecha = new Date("2026-12-17T17:30:00Z");

export function DatosLegalesDePrueba({ nuevo }: { nuevo: boolean }) {
  const vista: VistaDatosLegales = nuevo
    ? {
        datos: { ...datosLegalesPorDefecto, actualizadas: null },
        preliminar: true,
        actualizadaEn: null,
        editadoPor: null,
      }
    : {
        datos: {
          ...datosLegalesPorDefecto,
          cuit: "20-12345678-6",
          actualizadas: "17 de diciembre de 2026",
        },
        preliminar: true,
        actualizadaEn: fecha,
        editadoPor: "noah@ejemplo.com",
      };
  return (
    <FormularioDatosLegales
      vista={vista}
      guardar={async (entrada) => {
        await new Promise((r) => setTimeout(r, 400));
        if (location.search.includes("falla")) {
          return {
            ok: false,
            error: "cuit_invalido",
            campo: "cuit",
            mensaje: "Revisá el CUIT: va con guiones (20-12345678-6) y algún número no coincide.",
          };
        }
        const ahora = new Date();
        return {
          ok: true,
          datos: {
            ...vista.datos,
            ...entrada.datos,
            actualizadas: new Intl.DateTimeFormat("es-AR", { dateStyle: "long" }).format(ahora),
          },
          preliminar: entrada.preliminar,
          actualizadaEn: ahora,
          editadoPor: "noah@ejemplo.com",
        };
      }}
    />
  );
}
