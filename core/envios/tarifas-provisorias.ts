import type { EmpresaEnvio } from "./tipos";

/*
 * Tarifas provisorias para cargar en zonas que ya existen, con un script idempotente. Solo se
 * agregan las que faltan: una tarifa que ya está (cargada o editada por Noah en el panel) no se
 * pisa nunca.
 */

export interface TarifaProvisoria {
  /** Nombre exacto de la zona, como figura en el panel. */
  zona: string;
  empresa: EmpresaEnvio;
  /** En centavos. */
  precio: number;
  plazoEstimado: string;
}

/** Correo Argentino, provisorio hasta que Noah confirme precios en Panel > Zonas. */
export const TARIFAS_CORREO_ARGENTINO_PROVISORIAS: readonly TarifaProvisoria[] = [
  {
    zona: "Tucumán",
    empresa: "correo_argentino",
    precio: 270000,
    plazoEstimado: "3 a 6 días hábiles",
  },
  { zona: "NOA", empresa: "correo_argentino", precio: 450000, plazoEstimado: "5 a 8 días hábiles" },
  {
    zona: "Resto del país",
    empresa: "correo_argentino",
    precio: 590000,
    plazoEstimado: "6 a 10 días hábiles",
  },
];

export interface ZonaConEmpresas {
  id: string;
  nombre: string;
  /** Empresas que ya tienen tarifa en la zona. */
  empresas: readonly EmpresaEnvio[];
}

export interface PlanTarifas {
  crear: { zonaId: string; empresa: EmpresaEnvio; precio: number; plazoEstimado: string }[];
  /** "Zona: empresa" que ya tenían tarifa y se dejan como están. */
  yaEstaban: string[];
  /** Zonas de la lista que no existen (o están repetidas): no se toca nada de ellas. */
  sinZona: string[];
}

/** Qué tarifas faltan, comparando por nombre de zona (sin distinguir mayúsculas ni espacios). */
export function planTarifas(
  zonas: readonly ZonaConEmpresas[],
  tarifas: readonly TarifaProvisoria[],
): PlanTarifas {
  const clave = (s: string) => s.trim().toLocaleLowerCase("es");
  const plan: PlanTarifas = { crear: [], yaEstaban: [], sinZona: [] };
  for (const t of tarifas) {
    const candidatas = zonas.filter((z) => clave(z.nombre) === clave(t.zona));
    if (candidatas.length !== 1) {
      plan.sinZona.push(
        candidatas.length ? `${t.zona} (hay ${candidatas.length} con ese nombre)` : t.zona,
      );
      continue;
    }
    const zona = candidatas[0];
    if (zona.empresas.includes(t.empresa)) {
      plan.yaEstaban.push(`${zona.nombre}: ${t.empresa}`);
      continue;
    }
    plan.crear.push({
      zonaId: zona.id,
      empresa: t.empresa,
      precio: t.precio,
      plazoEstimado: t.plazoEstimado,
    });
  }
  return plan;
}
