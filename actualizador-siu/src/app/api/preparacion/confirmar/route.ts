import { RevisionInvalida, SchemaConfirmacion } from "@/lib/revision";
import { logger } from "@/server/logger";
import { confirmarRevision } from "@/server/revision";

export async function POST(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return Response.json({ mensaje: "Se esperaba JSON." }, { status: 415 });
  }
  const datos = SchemaConfirmacion.safeParse(await request.json().catch(() => null));
  if (!datos.success) return Response.json({ mensaje: "Decisiones inválidas." }, { status: 400 });
  try {
    const materias = await confirmarRevision(datos.data);
    return Response.json({ materias });
  } catch (err) {
    if (err instanceof RevisionInvalida)
      return Response.json({ mensaje: err.message }, { status: 409 });
    logger.error({ err }, "No se pudo confirmar la preparación.");
    return Response.json(
      {
        mensaje:
          "No se pudo confirmar la preparación. Revisá el log del servidor antes de reintentar."
      },
      { status: 500 }
    );
  }
}
