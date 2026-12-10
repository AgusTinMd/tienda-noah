export function Cargando({ texto = "Cargando…" }: { texto?: string }) {
  return <p className="px-4 pt-8 text-texto-suave md:px-10">{texto}</p>;
}

export function ErrorCarga({ mensaje }: { mensaje: string }) {
  return (
    <p role="alert" className="px-4 pt-8 font-bold text-error md:px-10">
      {mensaje}
    </p>
  );
}
