import type { Metadata } from "next";
import { cliente } from "@/cliente";
import { Dato, EmailContacto, PaginaLegal } from "../_legales/piezas";

export const metadata: Metadata = {
  title: "Política de privacidad",
  description: `Qué datos guarda ${cliente.nombre}, para qué y cómo pedir que los borremos.`,
};

export default function Privacidad() {
  return (
    <PaginaLegal
      titulo="Política de privacidad"
      bajada="Qué datos tuyos guardamos, para qué los usamos, con quién los compartimos y cómo pedir verlos, corregirlos o borrarlos."
      claves={[
        "razonSocial",
        "cuit",
        "localidad",
        "emailContacto",
        "analitica",
        "conservacionDatos",
        "plazoArrepentimientos",
      ]}
      secciones={[
        {
          id: "responsable",
          titulo: "Quién es responsable",
          contenido: (
            <p>
              Los datos los trata <Dato clave="razonSocial" />, CUIT <Dato clave="cuit" />, con
              domicilio en <Dato clave="localidad" />, Argentina, según la Ley 25.326 de Protección
              de Datos Personales. Contacto: <EmailContacto />.
            </p>
          ),
        },
        {
          id: "que-datos",
          titulo: "Qué datos guardamos",
          contenido: (
            <ul>
              <li>
                <strong>Al comprar:</strong> nombre, email, teléfono (si lo das), dirección de
                envío, lo que compraste y cómo pagaste. Si pagás por transferencia, el comprobante
                que subís.
              </li>
              <li>
                <strong>Si creás una cuenta:</strong> nombre, email y la contraseña guardada cifrada
                (nunca la vemos). Si entrás con Google, recibimos tu nombre, email y foto de perfil.
              </li>
              <li>
                <strong>Si te suscribís a las novedades:</strong> email y, si querés, tu nombre.
              </li>
              <li>
                <strong>Si usás el botón de arrepentimiento:</strong> el número de pedido, tu
                nombre, tu email y el motivo (si lo escribiste).
              </li>
              <li>
                <strong>Si dejás una reseña:</strong> el puntaje, el texto y el nombre que se
                publica.
              </li>
              <li>
                <strong>Al navegar:</strong> cookies necesarias para que funcionen el carrito y la
                sesión.
              </li>
            </ul>
          ),
        },
        {
          id: "para-que",
          titulo: "Para qué los usamos",
          contenido: (
            <ul>
              <li>Preparar, cobrar y mandar tu pedido, y avisarte cómo va.</li>
              <li>Darte acceso a tu cuenta y a tus descargas.</li>
              <li>
                Mandarte novedades, solo si te suscribiste. Te das de baja desde cualquier email.
              </li>
              <li>Cumplir obligaciones legales, como guardar los datos de las ventas.</li>
            </ul>
          ),
        },
        {
          id: "con-quien",
          titulo: "Con quién los compartimos",
          contenido: (
            <>
              <p>No vendemos tus datos. Solo los compartimos con quienes nos ayudan a venderte:</p>
              <ul>
                <li>Mercado Pago, si pagás con Mercado Pago.</li>
                <li>
                  La empresa de envío que elegiste (Andreani o Correo Argentino): nombre, dirección
                  y teléfono.
                </li>
                <li>
                  Los servicios donde funciona la tienda: Vercel (sitio web), Supabase (base de
                  datos y archivos) y Resend (envío de emails).
                </li>
                <li>Google, solo si elegís entrar con tu cuenta de Google.</li>
              </ul>
            </>
          ),
        },
        {
          id: "cookies",
          titulo: "Cookies y analítica",
          contenido: (
            <>
              <p>
                Usamos solo cookies necesarias para el carrito y la sesión: sin ellas la tienda no
                funciona.
              </p>
              <p>
                <Dato clave="analitica" />
              </p>
              <p>
                Si más adelante sumamos analítica o publicidad, te vamos a pedir permiso antes en el
                aviso de cookies, y si no aceptás no se activa ninguna.
              </p>
            </>
          ),
        },
        {
          id: "cuanto-tiempo",
          titulo: "Cuánto tiempo los guardamos",
          contenido: (
            <>
              <p>
                <Dato clave="conservacionDatos" />
              </p>
              <p>
                Las solicitudes de arrepentimiento se guardan con tu nombre y tu email, junto con el
                número de pedido y el motivo, durante <Dato clave="plazoArrepentimientos" />.
              </p>
              <p>La suscripción a novedades dura hasta que te des de baja.</p>
            </>
          ),
        },
        {
          id: "tus-derechos",
          titulo: "Tus derechos",
          contenido: (
            <>
              <p>
                Podés pedir ver tus datos, corregirlos o borrarlos escribiendo a <EmailContacto />.
                Para ver tus datos el pedido es gratis cada seis meses, salvo que tengas un motivo
                legítimo para pedirlo antes (artículo 14 de la Ley 25.326).
              </p>
              <p>
                La Agencia de Acceso a la Información Pública, como órgano de control de la Ley
                25.326, atiende las denuncias y reclamos de quienes vean afectados sus derechos
                sobre sus datos personales.
              </p>
            </>
          ),
        },
        {
          id: "seguridad",
          titulo: "Seguridad",
          contenido: (
            <p>
              La tienda funciona con conexión segura (HTTPS), las contraseñas se guardan cifradas y
              solo la cuenta de administración ve los datos de los pedidos.
            </p>
          ),
        },
        {
          id: "cambios",
          titulo: "Cambios en esta política",
          contenido: <p>Si la cambiamos, actualizamos la fecha de arriba.</p>,
        },
      ]}
    />
  );
}
