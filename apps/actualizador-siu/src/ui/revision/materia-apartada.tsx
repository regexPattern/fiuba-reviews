import type { MotivoApartada } from "@/model/preparacion/apartadas";
import type { MateriaConOferta } from "@/model/revision/materia-con-oferta";
import type { ReactNode } from "react";
import { AlertTriangle, ChevronRight } from "@withicons/react/line";
import { formatearCuatrimestre } from "@/model/ofertas";
import { nombrarCatedra } from "@/model/revision/destinos";
import { Seccion } from "./seccion";
import { abreviarCarrera, describirComision } from "./textos";

export function MateriaApartada({
  materia,
  motivo
}: {
  materia: MateriaConOferta;
  motivo: MotivoApartada;
}) {
  return (
    <div className="flex items-start gap-2 rounded-md border-[1.5px] border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
      <AlertTriangle size={18} aria-hidden="true" className="mt-px shrink-0" />
      <div className="min-w-0 space-y-2">{EXPLICACIONES[motivo](materia)}</div>
    </div>
  );
}

const EXPLICACIONES = {
  "sin-catedras": ({ ultimaActualizacion }) => (
    <p>
      No encontramos comisiones con docentes.{" "}
      {ultimaActualizacion
        ? "Conservamos la última oferta aplicada."
        : "Todavía no aplicamos ninguna oferta de esta materia. El sitio sigue sin cambios."}
    </p>
  ),
  "error-lectura": ({ erroresLectura, aportes, carreras }) => (
    <>
      <p>
        No pudimos leer la lista de docentes de estas comisiones. Conservamos las cátedras activas
        hasta que revises el texto de la oferta.
      </p>
      <ul className="list-disc space-y-0.5 pl-4">
        {erroresLectura.map(({ carrera, comision, subcomision }) => (
          <li key={[carrera, comision, subcomision].join("\n")}>
            {abreviarCarrera(carrera)} · {describirComision(comision)}
            {subcomision && ` · Subcomisión ${describirComision(subcomision)}`}
          </li>
        ))}
      </ul>
      {aportes.length > carreras.length && (
        <p>Si elegís otro envío que se haya leído completo, la materia vuelve a la revisión.</p>
      )}
    </>
  ),
  "oferta-anterior": ({ cuatrimestre, ultimaActualizacion }) => (
    <p>
      Esta oferta es del {formatearCuatrimestre(cuatrimestre)}. Ya aplicamos una oferta posterior
      {ultimaActualizacion && `, del ${formatearCuatrimestre(ultimaActualizacion)}`}. Conservamos
      las cátedras activas.
    </p>
  )
} satisfies Record<MotivoApartada, (materia: MateriaConOferta) => ReactNode>;

export function CatedrasConservadas({ materia }: { materia: MateriaConOferta }) {
  const activas = materia.catedrasRegistradas.filter((c) => c.activa);
  if (activas.length === 0) {
    return null;
  }
  return (
    <Seccion titulo="Cátedras que se conservan">
      <ul className="space-y-3">
        {activas.map((catedra) => (
          <li key={catedra.codigo} className="flex items-start gap-2">
            <ChevronRight
              size={14}
              aria-hidden="true"
              className="mt-[5px] shrink-0 text-stone-400"
            />
            <span className="text-base tracking-tight wrap-anywhere text-stone-900 uppercase">
              {nombrarCatedra(catedra)}
            </span>
          </li>
        ))}
      </ul>
    </Seccion>
  );
}
