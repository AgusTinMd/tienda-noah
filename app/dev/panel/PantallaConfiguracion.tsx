"use client";

import { FormularioConfiguracion } from "@/app/panel/configuracion/FormularioConfiguracion";
import type { ConfiguracionPanel } from "@/app/panel/configuracion/tipos";

// Configuración de ejemplo. Guardar está simulado: con ?falla responde con un error.

const configuracion: ConfiguracionPanel = {
  transferencia: {
    alias: "noahs.space.mp",
    cbu: "0000003100012345678901",
    titular: "Noah de ejemplo",
    banco: "Mercado Pago",
  },
  avisos: { email: "noah@ejemplo.com", whatsapp: true, telefono: "3815550100" },
  umbralStockBajo: 3,
};

export function ConfiguracionDePrueba() {
  return (
    <FormularioConfiguracion
      configuracion={configuracion}
      admins={[{ nombre: "Noah", email: "noah@ejemplo.com" }]}
      guardar={async (datos) => {
        await new Promise((r) => setTimeout(r, 400));
        return location.search.includes("falla")
          ? {
              ok: false,
              mensaje: "Error de prueba: no se guardó nada.",
              campos: { cbu: "Ese CBU no existe." },
            }
          : { ok: true, configuracion: datos };
      }}
    />
  );
}
