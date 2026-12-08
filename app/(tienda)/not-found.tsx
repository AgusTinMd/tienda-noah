import { Boton } from "@/componentes/Boton";
import { GatoAsomado } from "@/componentes/GatoAsomado";

export default function NoEncontrada() {
  return (
    <div className="mx-auto max-w-xl px-4 pt-24 pb-10">
      <section className="relative rounded-grande bg-fondo p-6 text-center contorno">
        <GatoAsomado gato="gris" lado="centro" ancho={80} />
        <h1 className="text-3xl">No encontramos esta página</h1>
        <p className="mt-3 leading-relaxed">
          Puede que el producto ya no esté a la venta o que el enlace tenga un error.
        </p>
        <Boton href="/tienda" className="mt-5">
          Ir a la tienda
        </Boton>
      </section>
    </div>
  );
}
