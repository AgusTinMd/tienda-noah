import type { PrismaClient } from "@/generated/prisma/client";
import { asignarAdmin } from "@/core/cuentas/casos-de-uso";
import { RepositorioUsuariosPrisma } from "../prisma/repositorio-usuarios";

/** Emails de ADMIN_EMAILS (separados por coma o espacio). */
export const emailsAdmin = (valor: string | undefined) =>
  (valor ?? "")
    .split(/[\s,;]+/)
    .map((e) => e.trim())
    .filter(Boolean);

const MOTIVOS = {
  no_existe:
    "no hay ninguna cuenta con ese email: tiene que registrarse o entrar con Google primero",
  email_no_verificado:
    "la cuenta no tiene el email verificado: que entre una vez con Google (o usá --aunque-no-este-verificado si estás seguro de que la cuenta es suya)",
};

/** Asigna el rol admin a cada email y devuelve una línea por email para mostrar. */
export async function asignarAdmins(
  db: PrismaClient,
  emails: string[],
  opciones: { aunqueNoEsteVerificado?: boolean } = {},
): Promise<{ ok: boolean; linea: string }[]> {
  const deps = { usuarios: new RepositorioUsuariosPrisma(db) };
  const resultado = [];
  for (const email of emails) {
    const r = await asignarAdmin(deps, email, opciones);
    resultado.push(
      r.ok
        ? { ok: true, linea: `${r.usuario.email}: admin` }
        : { ok: false, linea: `${email}: no se asignó (${MOTIVOS[r.error]})` },
    );
  }
  return resultado;
}
