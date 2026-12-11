import { after } from "next/server";
import type { PrismaClient } from "@/generated/prisma/client";
import { cliente } from "@/cliente";
import type { DependenciasCuentas } from "@/core/cuentas/casos-de-uso";
import type { DependenciasTokensCuenta } from "@/core/cuentas/tokens";
import { plantillasCuenta } from "@/emails/plantillas-cuenta";
import { enviadorDelEntorno } from "../emails/enviadores";
import { TokensCuentaPrisma } from "../prisma/tokens-cuenta";
import { RUTAS, urlPublica } from "../rutas";
import { generadorTokensCuenta } from "./tokens";
import { RegistroIntentosPrisma, RepositorioUsuariosPrisma } from "../prisma/repositorio-usuarios";
import { relojDelSistema } from "../sistema";
import { hasheadorBcrypt } from "./hasheador";

export function crearDependenciasCuentas(db: PrismaClient): DependenciasCuentas {
  return {
    usuarios: new RepositorioUsuariosPrisma(db),
    intentos: new RegistroIntentosPrisma(db),
    hasheador: hasheadorBcrypt(),
    reloj: relojDelSistema,
  };
}

/** Lo de cuentas más los links por email (recuperar contraseña y verificar email). */
export function crearDependenciasTokensCuenta(db: PrismaClient): DependenciasTokensCuenta {
  return {
    ...crearDependenciasCuentas(db),
    tokens: new TokensCuentaPrisma(db),
    generador: generadorTokensCuenta,
    enviador: enviadorDelEntorno(cliente.nombre),
    plantillas: plantillasCuenta,
    links: {
      recuperar: (token) => `${urlPublica()}${RUTAS.recuperarContrasenia(token)}`,
      verificar: (token) => `${urlPublica()}${RUTAS.verificarEmail(token)}`,
    },
    tienda: cliente.nombre,
    // Después de responder: el tiempo de respuesta no depende del envío del email.
    enSegundoPlano: (tarea) => after(tarea),
  };
}
