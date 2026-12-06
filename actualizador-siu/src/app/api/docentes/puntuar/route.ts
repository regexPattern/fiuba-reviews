import { puntuarPares, SchemaPedidoPuntuacion } from "@/lib/puntuacion";
import { crearAsistente } from "@/server/asistente";
import { logger } from "@/server/logger";

const asistente = crearAsistente();

export async function POST(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return Response.json({ mensaje: "Se esperaba JSON." }, { status: 415 });
  }
  if (!asistente) {
    return Response.json({ mensaje: "Falta configurar OPENAI_API_KEY." }, { status: 503 });
  }
  const pedido = SchemaPedidoPuntuacion.safeParse(await request.json().catch(() => null));
  if (!pedido.success) return Response.json({ mensaje: "Pedido inválido." }, { status: 400 });
  try {
    return Response.json({ probabilidades: await puntuarPares(pedido.data, asistente) });
  } catch (err) {
    logger.error({ err, materia: pedido.data.materia.codigo }, "No se pudieron puntuar los pares.");
    return Response.json(
      { mensaje: "La Decisions API no respondió. Se muestran los candidatos por parecido." },
      { status: 502 }
    );
  }
}
