"use client";

import { FormularioConfiguracion } from "@/app/panel/configuracion/FormularioConfiguracion";
import type { Configuracion } from "@/app/panel/configuracion/tipos";

// Configuración de ejemplo. Guardar está simulado: con ?falla responde con el error del CBU.

const configuracion: Configuracion = {
  alias: "noahs.space.mp",
  cbu: "2850590940090418135201",
  titular: "Noah de ejemplo",
  banco: "Mercado Pago",
  umbralStockBajo: 3,
  diaCorteMailClub: 20,
  emailAvisos: "noah@ejemplo.com",
  telefonoAvisos: "3815550100",
  avisosWhatsapp: false,
};

export function ConfiguracionDePrueba() {
  return (
    <FormularioConfiguracion
      configuracion={configuracion}
      admins={[
        { nombre: "Noah", email: "noah@ejemplo.com", sosVos: true },
        { nombre: null, email: "ayuda@ejemplo.com", sosVos: false },
      ]}
      guardar={async (datos) => {
        await new Promise((r) => setTimeout(r, 400));
        return location.search.includes("falla")
          ? {
              ok: false,
              error: "cbu_invalido",
              campo: "cbu",
              mensaje: "Revisá el CBU o CVU: tiene que tener 22 números y alguno no coincide.",
            }
          : { ok: true, configuracion: { ...configuracion, ...datos } };
      }}
    />
  );
}
