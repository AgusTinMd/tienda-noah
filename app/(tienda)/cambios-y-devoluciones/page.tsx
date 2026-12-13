import type { Metadata } from "next";
import Link from "next/link";
import { cliente } from "@/cliente";
import { Dato, EmailContacto, PaginaLegal } from "../_legales/piezas";
import { hrefArrepentimiento } from "../navegacion";

export const metadata: Metadata = {
  title: "Cambios y devoluciones",
  description: `Cómo arrepentirte de una compra, cambiar un producto o avisar un problema en ${cliente.nombre}.`,
};

export default function CambiosYDevoluciones() {
  return (
    <PaginaLegal
      titulo="Cambios y devoluciones"
      bajada="Qué hacer si te arrepentís de la compra, si querés cambiar algo o si algo llegó mal."
      claves={["emailContacto", "plazoCambio", "condicionesCambio", "devolucionDigitales"]}
      secciones={[
        {
          id: "arrepentimiento",
          titulo: "Arrepentirte de la compra",
          contenido: (
            <>
              <p>
                Tenés <strong>10 días corridos</strong> para arrepentirte, sin dar motivos y sin
                costo (artículo 34 de la Ley 24.240 y artículo 1110 del Código Civil y Comercial).
                Se cuentan desde que recibís el producto o desde la compra, lo que pase último.
              </p>
              <ul>
                <li>
                  Lo pedís con el <Link href={hrefArrepentimiento}>botón de arrepentimiento</Link>:
                  no hace falta tener cuenta ni llamar a nadie.
                </li>
                <li>Dentro de las 24 horas te mandamos por email un código de trámite.</li>
                <li>
                  El producto tiene que volver como lo recibiste. El envío de vuelta lo pagamos
                  nosotros: te decimos cómo mandarlo.
                </li>
                <li>Te devolvemos el dinero por el mismo medio con que pagaste.</li>
              </ul>
            </>
          ),
        },
        {
          id: "digitales",
          titulo: "Archivos digitales",
          contenido: (
            <>
              <p>
                La ley prevé excepciones al arrepentimiento para los archivos que se descargan y se
                pueden usar en el momento (artículo 1116 del Código Civil y Comercial). En esta
                tienda:
              </p>
              <p>
                <Dato clave="devolucionDigitales" />
              </p>
              <p>
                Si el archivo no se descarga o está dañado, escribinos y te lo mandamos de nuevo.
              </p>
            </>
          ),
        },
        {
          id: "cambios",
          titulo: "Cambios",
          contenido: (
            <>
              <p>
                Si querés cambiar un producto físico por otro, tenés <Dato clave="plazoCambio" />.
              </p>
              <p>
                <Dato clave="condicionesCambio" />
              </p>
              <p>
                Escribinos a <EmailContacto /> con el número de pedido y qué querés cambiar.
              </p>
            </>
          ),
        },
        {
          id: "problemas",
          titulo: "Si algo llegó mal",
          contenido: (
            <>
              <p>
                Si un producto llegó roto, con una falla o no es el que pediste, escribinos a{" "}
                <EmailContacto /> con el número de pedido y una foto. Lo cambiamos o te devolvemos
                el dinero, y el envío corre por nuestra cuenta. Esto es aparte del arrepentimiento y
                vale la garantía legal de la Ley 24.240.
              </p>
              <p>
                Si el envío no llega en el plazo estimado, mirá el seguimiento en la página de tu
                pedido y, si no se mueve, avisanos.
              </p>
            </>
          ),
        },
      ]}
    />
  );
}
