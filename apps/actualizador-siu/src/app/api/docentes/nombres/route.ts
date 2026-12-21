import { SchemaPedidoNombres } from "@/model/revision/nombres-generados";
import { generarNombresDocentes } from "@/server/asistente";
import { logger } from "@/server/logger";

export async function POST(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return Response.json({ mensaje: "Se esperaba JSON." }, { status: 415 });
  }
  const pedido = SchemaPedidoNombres.safeParse(await request.json().catch(() => null));
  if (!pedido.success) {
    return Response.json({ mensaje: "Pedido inválido." }, { status: 400 });
  }
  try {
    return Response.json({ nombres: await generarNombresDocentes(pedido.data.nombresSiu) });
  } catch (err) {
    logger.error({ err }, "no se pudieron generar los nombres");
    return Response.json({ mensaje: "No se pudieron generar los nombres." }, { status: 502 });
  }
}
