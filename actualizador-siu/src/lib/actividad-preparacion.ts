import type { Etapa, InformarPaso, PasoPreparacion, ResumenPreparacion } from "./preparacion";

type Oyente = (pasos: PasoPreparacion[]) => void;

/** Comparte la ejecución en curso y entrega los pasos ya registrados a los oyentes tardíos. */
export function compartirPreparacion(
  ejecutar: (informar: InformarPaso) => Promise<ResumenPreparacion>
) {
  let enCurso:
    | {
        pasos: Map<Etapa, PasoPreparacion>;
        oyentes: Set<Oyente>;
        resultado: Promise<ResumenPreparacion>;
      }
    | undefined;
  return function preparar(oyente: Oyente) {
    if (!enCurso) {
      const pasos = new Map<Etapa, PasoPreparacion>();
      const oyentes = new Set<Oyente>();
      const resultado = ejecutar((paso) => {
        pasos.set(paso.etapa, paso);
        const actividad = [...pasos.values()];
        for (const informar of oyentes) informar(actividad);
      }).finally(() => {
        enCurso = undefined;
      });
      enCurso = { pasos, oyentes, resultado };
    }
    const { pasos, oyentes, resultado } = enCurso;
    oyentes.add(oyente);
    oyente([...pasos.values()]);
    return resultado.finally(() => oyentes.delete(oyente));
  };
}
