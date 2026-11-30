import type { EventoLectura } from "@/lib/ofertas";
import { logger } from "@/server/logger";
import { leerOfertas } from "@/server/ofertas";

const encoder = new TextEncoder();

/** Lee las ofertas recibidas y transmite el progreso y el resultado como NDJSON. */
export function GET() {
  let cancelada = false;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const enviar = (evento: EventoLectura) => {
        if (!cancelada) controller.enqueue(encoder.encode(`${JSON.stringify(evento)}\n`));
      };

      try {
        const materias = await leerOfertas((mensaje) => enviar({ tipo: "progreso", mensaje }));
        enviar({
          tipo: "resultado",
          materias: materias.map(
            ({ codigo, nombre, cuatrimestre, carreras, conflictos, catedras }) => ({
              codigo,
              nombre,
              cuatrimestre,
              carreras,
              conflictos,
              catedras
            })
          )
        });
      } catch (err) {
        logger.error({ err }, "No se pudieron leer las ofertas.");
        enviar({ tipo: "error", mensaje: "No se pudieron leer las ofertas." });
      }
      if (!cancelada) controller.close();
    },
    cancel() {
      cancelada = true;
    }
  });

  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson" } });
}
