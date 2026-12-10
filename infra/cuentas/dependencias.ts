import type { PrismaClient } from "@/generated/prisma/client";
import type { DependenciasCuentas } from "@/core/cuentas/casos-de-uso";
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
