import { z } from "zod";
import { generarNombres } from "@/model/revision/nombres-generados";
import { crearDecisorPartes, crearFormateador } from "@/server/asistente";
import { logger } from "@/server/logger";

const servicios = { decidirPartes: crearDecisorPartes(), formatear: crearFormateador() };
const SchemaPedido = z.object({ nombresSiu: z.array(z.string().min(1)).min(1) });

export async function POST(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return Response.json({ mensaje: "Se esperaba JSON." }, { status: 415 });
  }
  const pedido = SchemaPedido.safeParse(await request.json().catch(() => null));
  if (!pedido.success) {
    return Response.json({ mensaje: "Pedido inválido." }, { status: 400 });
  }
  try {
    return Response.json({ nombres: await generarNombres(pedido.data.nombresSiu, servicios) });
  } catch (err) {
    logger.error({ err }, "no se pudieron generar los nombres");
    return Response.json({ mensaje: "No se pudieron generar los nombres." }, { status: 502 });
  }
}
