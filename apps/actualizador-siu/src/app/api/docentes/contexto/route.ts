import { SchemaPedidoContexto } from "@/model/revision/contexto";
import { getContextoDocentes } from "@/server/db/queries/docentes";
import { logger } from "@/server/logger";

export async function POST(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return Response.json({ mensaje: "Se esperaba JSON." }, { status: 415 });
  }
  const pedido = SchemaPedidoContexto.safeParse(await request.json().catch(() => null));
  if (!pedido.success) {
    return Response.json({ mensaje: "Pedido inválido." }, { status: 400 });
  }
  try {
    const { nombreSiu, codigos } = pedido.data;
    return Response.json({ docentes: await getContextoDocentes(nombreSiu, codigos) });
  } catch (err) {
    logger.error({ err }, "no se pudo leer el contexto de los docentes");
    return Response.json({ mensaje: "No se pudo leer el contexto." }, { status: 500 });
  }
}
