import type { Preparacion } from "@/model/preparacion/preparacion";
import type { ReactNode } from "react";
import { CheckCircle } from "@withicons/react/line";

export function ResumenPreparacion({
  estadisticas,
  soloNombres
}: {
  estadisticas: Preparacion["estadisticas"];
  soloNombres: number;
}) {
  const { ofertasEnUso, sinMateriasEnUso, materias, catedras, docentes } = estadisticas;

  return (
    <ul aria-label="Resultados de la preparación" className="space-y-2">
      <Indicador>{contar(ofertasEnUso, "oferta en uso", "ofertas en uso")}</Indicador>
      {sinMateriasEnUso > 0 && (
        <Indicador>
          {contar(sinMateriasEnUso, "oferta sin materias en uso", "ofertas sin materias en uso")}
        </Indicador>
      )}
      <Indicador>{contar(materias, "materia para revisar", "materias para revisar")}</Indicador>
      {soloNombres > 0 && (
        <Indicador>
          {contar(
            soloNombres,
            "materia que no está en ninguna oferta y tiene nombres de docentes para completar",
            "materias que no están en ninguna oferta y tienen nombres de docentes para completar"
          )}
        </Indicador>
      )}
      <Indicador>
        {contar(catedras, "cátedra agrupada", "cátedras agrupadas")} y{" "}
        {contar(docentes, "docente distinto encontrado", "docentes distintos encontrados")}
      </Indicador>
    </ul>
  );
}

function contar(valor: number, singular: string, plural: string) {
  return (
    <>
      <span className="font-mono tabular-nums">{valor}</span> {valor === 1 ? singular : plural}
    </>
  );
}

function Indicador({ children }: { children: ReactNode }) {
  return (
    <li className="flex items-center gap-2 text-base/5 text-green-700">
      <CheckCircle size={20} aria-hidden className="shrink-0" />
      <span>{children}</span>
    </li>
  );
}
