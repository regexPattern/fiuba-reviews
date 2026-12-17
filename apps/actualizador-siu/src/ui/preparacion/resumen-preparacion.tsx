import type { AporteOferta } from "@/model/preparacion/unificacion";
import { CheckCircle } from "@withicons/react/line";
import {
  Code,
  Cpu,
  Factory,
  FlaskConical,
  Fuel,
  GraduationCap,
  HardHat,
  Settings
} from "@withicons/react/plush";
import { createElement, type ReactNode } from "react";
import { type MateriaListada, type Resolucion, formatearCuatrimestre } from "@/model/ofertas";
import { calcularEstadisticasConsolidacion } from "@/model/preparacion/estadisticas";
import { ICONOS_RESOLUCION } from "@/ui/shared/iconos-resolucion";

const CLASES_CHIP =
  "inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-full border border-stone-200 bg-stone-50 px-3 py-1 text-sm";

export const CLASES_DESCARTADO =
  "text-stone-400 line-through decoration-stone-300 grayscale opacity-80";

function clasesChip(descartado?: boolean) {
  return `${CLASES_CHIP} ${descartado ? CLASES_DESCARTADO : "text-stone-700"}`;
}

const ICONOS_POR_CARRERA = new Map([
  ["Ingeniería Civil", HardHat],
  ["Ingeniería Electrónica", Cpu],
  ["Ingeniería en Informática", Code],
  ["Ingeniería Industrial", Factory],
  ["Ingeniería Mecánica", Settings],
  ["Ingeniería Química", FlaskConical],
  ["Ingeniería en Petróleo", Fuel]
]);

const ESTRATEGIAS = {
  unica: "Oferta más reciente única",
  iguales: "Ofertas más recientes iguales",
  union: "Unión de ofertas",
  conflicto: "Unión con conflictos"
} satisfies Record<Resolucion, string>;

export function ResumenPreparacion({
  ofertas,
  materias
}: {
  ofertas: AporteOferta[];
  materias: MateriaListada[];
}) {
  const { ofertasEnUso, ofertasSinUso, estrategias, catedras, docentes, sinCatedras } =
    calcularEstadisticasConsolidacion({ ofertas, materias });
  return (
    <div className="space-y-4 text-sm text-stone-600">
      <Grupo
        titulo={contar(ofertasEnUso.length, "oferta en uso", "ofertas en uso")}
        descripcion="Ofertas de las que sale al menos una materia. De cada materia se toma la oferta del cuatrimestre más reciente."
      >
        <Ofertas ofertas={ofertasEnUso} />
      </Grupo>
      {ofertasSinUso.length > 0 && (
        <Grupo
          titulo={contar(
            ofertasSinUso.length,
            "oferta sin materias en uso",
            "ofertas sin materias en uso"
          )}
          descripcion="Cada una de sus materias se toma de la oferta de un cuatrimestre más reciente."
        >
          <ul className="flex list-none flex-wrap gap-2">
            {ofertasSinUso.map((oferta) => (
              <ChipCarrera
                key={`${oferta.carrera} ${formatearCuatrimestre(oferta.cuatrimestre)}`}
                carrera={oferta.carrera}
                descartado
              >
                <span className="font-mono tabular-nums">
                  {formatearCuatrimestre(oferta.cuatrimestre)}
                </span>
              </ChipCarrera>
            ))}
          </ul>
        </Grupo>
      )}
      <Grupo
        titulo={contar(materias.length, "materia para revisar", "materias para revisar")}
        descripcion="Cómo se combinaron las ofertas de cada materia cuando la ofrece más de una carrera."
      >
        <ul aria-label="Estadísticas por estrategia" className="flex list-none flex-wrap gap-2">
          {estrategias.map(({ resolucion, materias, catedras }) => {
            const Icono = ICONOS_RESOLUCION[resolucion];
            return (
              <li key={resolucion} className={clasesChip()}>
                <span className="inline-flex items-center gap-2">
                  <Icono size={16} aria-hidden className="shrink-0" />
                  {ESTRATEGIAS[resolucion]}
                </span>
                <span className="border-l border-stone-300 pl-2">
                  <Numero valor={materias} /> {materias === 1 ? "materia" : "materias"}
                </span>
                <span className="border-l border-stone-300 pl-2">
                  <Numero valor={catedras} /> {catedras === 1 ? "cátedra" : "cátedras"}
                </span>
              </li>
            );
          })}
        </ul>
      </Grupo>
      <Grupo
        titulo={`${contar(catedras, "cátedra agrupada", "cátedras agrupadas")} y ${contar(docentes, "docente distinto", "docentes distintos")}`}
        descripcion="Las comisiones de cada materia se agrupan en cátedras según sus docentes."
      >
        {sinCatedras.length > 0 && (
          <div className="space-y-1">
            <p className="text-stone-500">Materias sin cátedras</p>
            <ul className="flex list-none flex-wrap gap-2">
              {sinCatedras.map((m) => (
                <li key={m.codigo} className={clasesChip()}>
                  <span className="font-mono">{m.codigo}</span>
                  <span className="border-l border-stone-300 pl-2">{m.nombre}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Grupo>
    </div>
  );
}

function contar(valor: number, singular: string, plural: string) {
  return `${valor} ${valor === 1 ? singular : plural}`;
}

function Numero({ valor }: { valor: number }) {
  return <span className="font-mono tabular-nums">{valor}</span>;
}

function Grupo({
  titulo,
  descripcion,
  children
}: {
  titulo: string;
  descripcion: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <h2 className="flex items-center gap-2 text-base/5 text-green-700">
        <CheckCircle size={20} aria-hidden className="shrink-0" />
        {titulo
          .split(/(\d+)/)
          .map((parte, i) => (i % 2 === 0 ? parte : <Numero key={i} valor={Number(parte)} />))}
      </h2>
      <div className="space-y-2 pl-7">
        <p className="text-base text-stone-600">{descripcion}</p>
        {children}
      </div>
    </div>
  );
}

function Ofertas({ ofertas }: { ofertas: AporteOferta[] }) {
  const porCuatrimestre = Map.groupBy(ofertas, (oferta) =>
    formatearCuatrimestre(oferta.cuatrimestre)
  );
  return (
    <div className="space-y-3">
      {[...porCuatrimestre].map(([cuatrimestre, delCuatrimestre]) => (
        <section key={cuatrimestre} className="space-y-1.5">
          <h4 className="font-mono text-xs text-stone-500 tabular-nums">{cuatrimestre}</h4>
          <ul
            aria-label={`Ofertas en uso de ${cuatrimestre}`}
            className="flex list-none flex-wrap gap-2"
          >
            {delCuatrimestre.map((oferta) => (
              <ChipCarrera key={oferta.carrera} carrera={oferta.carrera}>
                <span className="font-mono tabular-nums">{oferta.materias}</span>{" "}
                {oferta.materias === 1 ? "materia" : "materias"}
              </ChipCarrera>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function ChipCarrera({
  carrera,
  children,
  descartado
}: {
  carrera: string;
  children: ReactNode;
  descartado?: boolean;
}) {
  return (
    <li className={clasesChip(descartado)}>
      <span className="inline-flex min-w-0 items-center gap-2">
        {createElement(ICONOS_POR_CARRERA.get(carrera) ?? GraduationCap, {
          size: 16,
          "aria-hidden": true,
          className: "shrink-0"
        })}
        <span>{carrera}</span>
      </span>
      <span className="border-l border-stone-300 pl-2">{children}</span>
    </li>
  );
}
