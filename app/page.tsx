import { cliente } from "@/cliente";

// Página provisoria: la portada real la construye el chat visual.
export default function Inicio() {
  return (
    <main className="flex flex-1 items-center justify-center p-8">
      <h1 className="text-2xl">{cliente.nombre}</h1>
    </main>
  );
}
