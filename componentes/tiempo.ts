/** Partes de un tiempo restante en milisegundos (negativo cuenta como cero). */
export function partesRestantes(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return {
    horas: Math.floor(total / 3600),
    minutos: Math.floor((total % 3600) / 60),
    segundos: total % 60,
    terminado: total === 0,
  };
}

const dos = (n: number) => String(n).padStart(2, "0");

/** "47:12:05". */
export function relojRestante(ms: number): string {
  const { horas, minutos, segundos } = partesRestantes(ms);
  return `${dos(horas)}:${dos(minutos)}:${dos(segundos)}`;
}

/** "Quedan 47 horas y 12 minutos", para lectores de pantalla. */
export function textoRestante(ms: number): string {
  const { horas, minutos, terminado } = partesRestantes(ms);
  if (terminado) return "Se terminó el tiempo";
  const h = horas === 1 ? "1 hora" : `${horas} horas`;
  const m = minutos === 1 ? "1 minuto" : `${minutos} minutos`;
  if (horas === 0) return `Quedan ${m}`;
  return `Quedan ${h} y ${m}`;
}

/** "3 de diciembre" (hora de Argentina). */
export function fechaCorta(fecha: Date): string {
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "long",
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(fecha);
}

/** "3 de diciembre a las 18:40" (hora de Argentina). */
export function fechaConHora(fecha: Date): string {
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(fecha);
}

/** "Miércoles 9 de diciembre" (hora de Argentina), para encabezar el día. */
export function diaConFecha(fecha: Date): string {
  const texto = new Intl.DateTimeFormat("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "America/Argentina/Buenos_Aires",
  })
    .format(fecha)
    .replace(",", "");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
