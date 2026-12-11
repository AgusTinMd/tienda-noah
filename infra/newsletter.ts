import "server-only";
import { after } from "next/server";
import { cliente } from "@/cliente";
import {
  confirmarSuscripcion,
  darDeBaja,
  linkDeConfirmacionValido,
  suscribir,
  suscripcionDeBaja,
  type DependenciasNewsletter,
  type OrigenSuscripcion,
} from "@/core/newsletter/suscripciones";
import { plantillasNewsletter } from "@/emails/plantillas-newsletter";
import { generadorTokensCuenta } from "./cuentas/tokens";
import { enviadorDelEntorno } from "./emails/enviadores";
import { obtenerPrisma } from "./prisma/cliente";
import { RegistroIntentosPrisma } from "./prisma/repositorio-usuarios";
import { SuscriptoresPrisma } from "./prisma/suscriptores";
import { RUTAS, urlPublica } from "./rutas";
import { relojDelSistema } from "./sistema";

/** Newsletter: alta con doble confirmación y baja con un clic (ver core/newsletter). */
function deps(): DependenciasNewsletter {
  const db = obtenerPrisma();
  return {
    suscriptores: new SuscriptoresPrisma(db),
    intentos: new RegistroIntentosPrisma(db),
    reloj: relojDelSistema,
    // 32 bytes al azar; en la base, el SHA-256 (igual que los links de cuenta).
    generador: generadorTokensCuenta,
    enviador: enviadorDelEntorno(cliente.nombre),
    plantillas: plantillasNewsletter,
    links: {
      confirmar: (t) => `${urlPublica()}${RUTAS.confirmarNewsletter(t)}`,
      baja: (t) => `${urlPublica()}${RUTAS.bajaNewsletter(t)}`,
      bajaUnClic: (t) => `${urlPublica()}${RUTAS.bajaNewsletterUnClic(t)}`,
    },
    tienda: cliente.nombre,
    enSegundoPlano: (tarea) => after(tarea),
  };
}

export const newsletter = {
  suscribir: (
    datos: { email: string; nombre?: string | null; origen: OrigenSuscripcion },
    ip: string | null,
  ) => suscribir(deps(), datos, ip),
  linkValido: (token: string) => linkDeConfirmacionValido(deps(), token),
  confirmar: (token: string) => confirmarSuscripcion(deps(), token),
  verBaja: (token: string) => suscripcionDeBaja(deps(), token),
  darDeBaja: (token: string) => darDeBaja(deps(), token),
};
