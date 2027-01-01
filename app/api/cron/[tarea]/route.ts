import { autorizado, esTareaCron } from "@/infra/cron/tareas";
import { ejecutarCron } from "@/infra/servidor";

/**
 * Tareas programadas: /api/cron/vencer-reservas, /api/cron/recordatorios, /api/cron/entregas,
 * /api/cron/emails, /api/cron/intentos, /api/cron/arrepentimientos y /api/cron/todas. Las dispara Vercel Cron (o un cron externo) con
 * `Authorization: Bearer <CRON_SECRET>`. Se pueden correr varias veces sin efectos dobles.
 */
export async function GET(request: Request, ctx: RouteContext<"/api/cron/[tarea]">) {
  if (!autorizado(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ error: "no_autorizado" }, { status: 401 });
  }
  const { tarea } = await ctx.params;
  if (!esTareaCron(tarea)) {
    return Response.json({ error: "tarea_desconocida" }, { status: 404 });
  }
  const resultado = await ejecutarCron(tarea);
  const fallo = Object.values(resultado).some((r) => r && "error" in r);
  return Response.json({ tarea, resultado }, { status: fallo ? 500 : 200 });
}
