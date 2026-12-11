"use client";

import { FormMisDatos } from "@/app/(tienda)/_cuenta/FormMisDatos";
import {
  AvisoConfirmarEmail,
  FormPedirRecuperacion,
  FormRestablecer,
} from "@/app/(tienda)/_cuenta/Recuperar";

// Acciones simuladas de cuentas. Con ?falla responden con el error de cada una.

const esperar = () => new Promise((r) => setTimeout(r, 400));
const falla = () => location.search.includes("falla");

export function PedirDePrueba() {
  return (
    <FormPedirRecuperacion
      pedir={async () => (
        await esperar(),
        falla()
          ? {
              ok: false,
              error: "demasiados_intentos",
              mensaje: "Pediste muchos links seguidos. Esperá un rato y probá de nuevo.",
            }
          : { ok: true }
      )}
    />
  );
}

export function RestablecerDePrueba() {
  return (
    <FormRestablecer
      token="prueba"
      restablecer={async () => {
        await esperar();
        return { ok: false, error: "token_invalido", mensaje: "Este link ya no sirve." };
      }}
    />
  );
}

export function AvisoDePrueba() {
  return (
    <div className="grid md:grid-cols-2">
      <AvisoConfirmarEmail
        usuario={{ email: "lucia@ejemplo.com" }}
        pedir={async () => (
          await esperar(),
          falla()
            ? {
                ok: false,
                error: "no_se_pudo_enviar",
                mensaje: "No pudimos mandar el email. Probá de nuevo en un rato.",
              }
            : { ok: true }
        )}
      />
    </div>
  );
}

/**
 * "Mis datos" con acciones simuladas. La contraseña actual "incorrecta" da ese error; con ?falla,
 * guardar el nombre responde que no es válido.
 */
export function MisDatosDePrueba({ tieneContrasenia }: { tieneContrasenia: boolean }) {
  return (
    <FormMisDatos
      nombre="Camila Ruiz"
      email="cami@ejemplo.com"
      tieneContrasenia={tieneContrasenia}
      acciones={{
        cambiarNombre: async (nombre) => (
          await esperar(),
          falla()
            ? {
                ok: false,
                error: "nombre_invalido",
                campo: "nombre",
                mensaje: "Ese nombre no se puede usar. Probá con otro.",
              }
            : { ok: true, nombre }
        ),
        cambiarContrasenia: async ({ actual }) => (
          await esperar(),
          actual === "incorrecta"
            ? {
                ok: false,
                error: "contrasenia_incorrecta",
                campo: "actual",
                mensaje: "La contraseña actual no es esa. Revisala y probá de nuevo.",
              }
            : { ok: true }
        ),
      }}
    />
  );
}
