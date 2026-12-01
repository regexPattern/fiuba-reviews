import type { EventoPreparacion } from "@/lib/preparacion";
import { logger } from "@/server/logger";
import { preparar } from "@/server/preparacion";

const encoder = new TextEncoder();

/**
 * Corre la preparación y transmite el progreso y el resultado como NDJSON. Es `POST` porque
 * modifica la base.
 */
export function POST(request: Request) {
  const origen = request.headers.get("origin");
  if (origen && origen !== new URL(request.url).origin) {
    return new Response("Origen no permitido.", { status: 403 });
  }
  let cancelada = false;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const enviar = (evento: EventoPreparacion) => {
        if (!cancelada) controller.enqueue(encoder.encode(`${JSON.stringify(evento)}\n`));
      };

      try {
        const resumen = await preparar((pasos) => enviar({ tipo: "progreso", pasos }));
        enviar({ tipo: "resultado", resumen });
      } catch (err) {
        logger.error({ err }, "No se pudo completar la preparación.");
        enviar({ tipo: "error", mensaje: `No se pudo completar la preparación: ${String(err)}` });
      }
      if (!cancelada) controller.close();
    },
    cancel() {
      cancelada = true;
    }
  });

  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson" } });
}
