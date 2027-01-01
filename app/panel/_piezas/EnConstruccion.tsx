import { Boton } from "@/componentes/Boton";
import { GatoAsomado } from "@/componentes/GatoAsomado";
import { Tarjeta } from "@/componentes/Tarjeta";
import { hrefPanel } from "../navegacion";

/** Sección del panel que todavía no está armada. */
export function EnConstruccion({ titulo }: { titulo: string }) {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-5 md:px-10 md:pt-8">
      <h1 className="text-[1.6rem] md:text-4xl">{titulo}</h1>
      <Tarjeta tono="banda" className="mx-auto mt-16 max-w-md px-5 py-6 text-center">
        <GatoAsomado gato="gris" lado="centro" ancho={86} className="-top-13" />
        <h2 className="text-2xl">Lo estamos armando</h2>
        <p className="mt-2 mb-4 leading-relaxed">
          Esta parte del panel todavía no está lista. Por ahora, si necesitás cambiar algo de acá,
          pedíselo a quien administra la tienda.
        </p>
        <Boton href={hrefPanel} variante="contorno">
          Volver al inicio
        </Boton>
      </Tarjeta>
    </div>
  );
}
