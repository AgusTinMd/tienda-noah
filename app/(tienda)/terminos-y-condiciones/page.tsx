import type { Metadata } from "next";
import Link from "next/link";
import { cliente } from "@/cliente";
import { Dato, EmailContacto, PaginaLegal } from "../_legales/piezas";
import { hrefArrepentimiento, hrefCambios, hrefPrivacidad } from "../navegacion";

export const metadata: Metadata = {
  title: "Términos y condiciones",
  description: `Condiciones de compra en ${cliente.nombre}.`,
};

export default function Terminos() {
  const tienda = cliente.nombre;
  return (
    <PaginaLegal
      titulo="Términos y condiciones"
      bajada={`Las reglas para comprar en ${tienda}: quién vende, cómo se paga, cómo llegan los pedidos y qué derechos tenés.`}
      claves={["razonSocial", "cuit", "localidad", "emailContacto"]}
      secciones={[
        {
          id: "quien-vende",
          titulo: "Quién vende",
          contenido: (
            <>
              <p>
                {tienda} es una tienda online de <Dato clave="razonSocial" />, CUIT{" "}
                <Dato clave="cuit" />, con domicilio en <Dato clave="localidad" />, Argentina.
              </p>
              <p>
                Para cualquier consulta escribinos a <EmailContacto />.
              </p>
            </>
          ),
        },
        {
          id: "aceptacion",
          titulo: "Aceptación",
          contenido: (
            <p>
              Al comprar en la tienda aceptás estos términos. Nada de lo que dicen limita los
              derechos que te dan la Ley 24.240 de Defensa del Consumidor y el Código Civil y
              Comercial: si algo no coincide, valen esas leyes.
            </p>
          ),
        },
        {
          id: "productos",
          titulo: "Productos",
          contenido: (
            <>
              <p>Vendemos dos tipos de productos:</p>
              <ul>
                <li>
                  <strong>Físicos</strong> (stickers, prints, pins, llaveros y otros), que te
                  mandamos a la dirección que indiques.
                </li>
                <li>
                  <strong>Digitales</strong> (dibujos en PNG), que descargás desde el link del
                  pedido una vez acreditado el pago.
                </li>
              </ul>
              <p>
                Las fotos muestran el producto lo más fiel posible, pero los colores pueden variar
                un poco según la pantalla. Todo está sujeto a stock: si algo se agota mientras
                comprás, te avisamos antes de confirmar.
              </p>
            </>
          ),
        },
        {
          id: "precios-y-pagos",
          titulo: "Precios y pagos",
          contenido: (
            <>
              <p>
                Los precios están en pesos argentinos. El precio que vale es el que ves al confirmar
                el pedido, con el envío sumado aparte.
              </p>
              <ul>
                <li>
                  <strong>Mercado Pago:</strong> pagás en su sitio con tarjeta, débito o dinero en
                  cuenta.
                </li>
                <li>
                  <strong>Transferencia bancaria:</strong> te reservamos los productos por 48 horas
                  para que transfieras y subas el comprobante. Si no llega a tiempo, la reserva
                  vence y el pedido se cancela solo.
                </li>
              </ul>
              <p>El pedido se prepara cuando el pago está acreditado.</p>
            </>
          ),
        },
        {
          id: "envios",
          titulo: "Envíos",
          contenido: (
            <>
              <p>
                Enviamos a todo el país con las empresas que llegan a tu dirección (por ejemplo
                Andreani o Correo Argentino). Al comprar ves cuáles hay, cuánto cuesta y cuánto
                tarda cada una, y elegís.
              </p>
              <p>
                Los plazos son estimados y corren desde que despachamos. Cuando sale el pedido te
                mandamos el número de seguimiento por email.
              </p>
            </>
          ),
        },
        {
          id: "digitales",
          titulo: "Productos digitales",
          contenido: (
            <p>
              Los archivos son para uso personal: no se pueden revender, compartir ni usar con fines
              comerciales sin permiso. El link de descarga es tuyo; no lo publiques.
            </p>
          ),
        },
        {
          id: "arrepentimiento",
          titulo: "Arrepentimiento, cambios y devoluciones",
          contenido: (
            <p>
              Tenés 10 días corridos para arrepentirte de la compra, sin dar motivos (artículo 34 de
              la Ley 24.240). Lo pedís con el{" "}
              <Link href={hrefArrepentimiento}>botón de arrepentimiento</Link>. Los detalles, y qué
              pasa con los archivos digitales, están en{" "}
              <Link href={hrefCambios}>Cambios y devoluciones</Link>.
            </p>
          ),
        },
        {
          id: "cuenta",
          titulo: "Tu cuenta",
          contenido: (
            <p>
              Podés comprar sin cuenta. Si creás una, cuidá tu contraseña: lo que se haga con tu
              cuenta queda a tu nombre. Si ves algo raro, escribinos.
            </p>
          ),
        },
        {
          id: "propiedad-intelectual",
          titulo: "Dibujos y propiedad intelectual",
          contenido: (
            <p>
              Los dibujos, textos e imágenes de la tienda son obra propia y están protegidos por la
              Ley 11.723 de Propiedad Intelectual. Comprar un producto no da derecho a reproducir el
              dibujo.
            </p>
          ),
        },
        {
          id: "resenas",
          titulo: "Reseñas",
          contenido: (
            <p>
              Las reseñas las escriben quienes compraron. Antes de publicarlas las revisamos: no
              publicamos las que tengan insultos, datos personales o nada que ver con el producto.
            </p>
          ),
        },
        {
          id: "datos",
          titulo: "Datos personales",
          contenido: (
            <p>
              Cómo usamos y cuidamos tus datos está en la{" "}
              <Link href={hrefPrivacidad}>Política de privacidad</Link>.
            </p>
          ),
        },
        {
          id: "ley-aplicable",
          titulo: "Ley aplicable y reclamos",
          contenido: (
            <p>
              Estos términos se rigen por las leyes de la República Argentina. Si tenés un problema,
              escribinos primero y lo resolvemos. Siempre podés reclamar ante la autoridad de
              Defensa del Consumidor de tu jurisdicción.
            </p>
          ),
        },
      ]}
    />
  );
}
