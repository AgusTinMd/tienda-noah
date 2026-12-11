"use client";

import { ConfirmarEmail } from "@/app/(tienda)/_cuenta/ConfirmarEmail";
import { FormMisDatos } from "@/app/(tienda)/_cuenta/FormMisDatos";
import { ResenasDePedido } from "@/app/(tienda)/_resenas/ResenasDePedido";
import type { ProductoParaResenar } from "@/componentes/resenas";
import {
  AvisoConfirmarEmail,
  FormPedirRecuperacion,
  FormRestablecer,
} from "@/app/(tienda)/_cuenta/Recuperar";

// Acciones simuladas de cuentas. Con ?falla responden con el error de cada una.

const esperar = () => new Promise((r) => setTimeout(r, 400));
const falla = () => location.search.includes("falla");

export function ConfirmarDePrueba() {
  return (
    <ConfirmarEmail
      token="prueba"
      confirmar={async () => (
        await esperar(),
        falla()
          ? {
              ok: false,
              error: "token_invalido",
              mensaje: "El link venció o ya se usó.",
            }
          : { ok: true }
      )}
    />
  );
}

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
 * "Mis datos" con acciones simuladas. La contraseña actual "incorrecta" da ese error; con
 * `google`, la cuenta no tiene contraseña (y cambiarla respondería sin_contrasenia); con ?falla,
 * guardar el nombre responde que no es válido.
 */
export function MisDatosDePrueba({ google }: { google: boolean }) {
  return (
    <FormMisDatos
      nombre="Camila Ruiz"
      email="cami@ejemplo.com"
      tieneContrasenia={!google}
      acciones={{
        cambiarNombre: async ({ nombre }) => (
          await esperar(),
          falla()
            ? {
                ok: false,
                error: "nombre_invalido",
                mensaje: "Ese nombre no se puede usar. Probá con otro.",
              }
            : {
                ok: true,
                usuario: {
                  nombre,
                  email: "cami@ejemplo.com",
                  rol: "cliente",
                  imagen: null,
                  esAdmin: false,
                  emailVerificado: true,
                  tieneContrasenia: !google,
                },
              }
        ),
        cambiarContrasenia: async ({ actual }) => {
          await esperar();
          if (google) {
            return {
              ok: false,
              error: "sin_contrasenia",
              mensaje: "Tu cuenta entra con Google y no tiene contraseña.",
            };
          }
          return actual === "incorrecta"
            ? {
                ok: false,
                error: "contrasenia_incorrecta",
                campo: "actual",
                mensaje: "La contraseña actual no es esa. Revisala y probá de nuevo.",
              }
            : { ok: true };
        },
      }}
    />
  );
}

/** El aviso de "Mis pedidos" para quien todavía no confirmó el email. */
export function AvisoPedidosDePrueba() {
  return (
    <AvisoConfirmarEmail
      usuario={{ email: "cami@ejemplo.com" }}
      titulo="¿Compraste sin cuenta?"
      texto="Confirmá tu email para ver esos pedidos acá."
      className=""
      pedir={async () => (await esperar(), { ok: true })}
    />
  );
}

/** "Dejar una reseña" de un pedido, con la acción simulada. ?falla: el texto no es válido. */
export function ResenasDePrueba({
  pedidoToken,
  productos,
}: {
  pedidoToken: string;
  productos: ProductoParaResenar[];
}) {
  return (
    <ResenasDePedido
      pedidoToken={pedidoToken}
      productos={productos}
      dejar={async () => (
        await esperar(),
        falla()
          ? {
              ok: false,
              error: "datos_invalidos",
              campo: "texto",
              mensaje: "Revisá el texto: tiene que tener entre 10 y 1000 caracteres.",
            }
          : { ok: true }
      )}
    />
  );
}
