import type { Candidato, DocenteRegistrado } from "@/lib/docentes";
import { DOCENTE_NUEVO } from "@/lib/puntuacion";

/**
 * Decide si al aplicar se le pasa al docente elegido lo que recibió el del vínculo anterior desde
 * que se vinculó con el nombre del SIU. Sin esto, el anterior solo pierde el vínculo.
 */
export function ReasignarDocente({
  anterior,
  valor,
  candidatos,
  esReasignado,
  onCambiar
}: {
  anterior: DocenteRegistrado;
  valor: string;
  candidatos: Candidato[];
  esReasignado: boolean;
  onCambiar: (esReasignado: boolean) => void;
}) {
  const destino = candidatos.find((c) => c.codigo === valor);
  if (!valor || valor === anterior.codigo || (!destino && valor !== DOCENTE_NUEVO)) return null;
  const nombreDestino = destino
    ? `${destino.nombre} (${destino.codigoMateria})`
    : "el docente nuevo";
  return (
    <label
      className="flex items-start gap-2 text-sm text-stone-600"
      title="Los comentarios y calificaciones anteriores al vínculo quedan donde están."
    >
      <input
        type="checkbox"
        className="mt-1 accent-fiuba"
        checked={esReasignado}
        onChange={(e) => onCambiar(e.target.checked)}
      />
      <span>
        Pasarle a {nombreDestino} los comentarios y calificaciones que {anterior.nombre} recibió
        desde que se vinculó con este nombre.
      </span>
    </label>
  );
}
