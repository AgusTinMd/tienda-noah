import type { Metadata } from "next";
import Image from "next/image";
import { cliente } from "@/cliente";
import { ilustraciones } from "@/cliente/ilustraciones";
import { Boton } from "@/componentes/Boton";
import { IconoInstagram } from "@/componentes/iconos";

export const metadata: Metadata = {
  title: "Sobre mí",
  description: cliente.marca.eslogan,
};

export default function SobreMi() {
  const { instagram, sobreMi } = cliente.marca;
  return (
    <div className="mx-auto grid max-w-6xl items-start gap-6 px-4 pt-4 md:grid-cols-[400px_minmax(0,1fr)] md:gap-14 md:px-8 md:pt-10">
      <div className="flex h-44 justify-center overflow-hidden rounded-grande bg-retrato contorno md:h-[340px]">
        <Image
          src={ilustraciones.retrato.src}
          alt={ilustraciones.retrato.alt}
          preload
          sizes="(min-width: 768px) 380px, 250px"
          className="h-auto w-[250px] self-start md:w-[380px]"
        />
      </div>
      <div className="px-1.5">
        <h1 className="text-[1.9rem] md:text-5xl">Sobre mí</h1>
        <div className="mt-3 max-w-[600px] space-y-3 leading-relaxed md:text-lg">
          {sobreMi.map((parrafo) => (
            <p key={parrafo}>{parrafo}</p>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <Boton href="/tienda" variante="oscuro">
            Ver la tienda
          </Boton>
          {instagram ? (
            <Boton
              href={`https://www.instagram.com/${instagram}/`}
              variante="contorno"
              icono={<IconoInstagram />}
            >
              Seguime en Instagram
            </Boton>
          ) : null}
        </div>
      </div>
    </div>
  );
}
