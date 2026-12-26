import type { MateriaEnRevision } from "@/model/revision/revision";
import type { ReactNode } from "react";
import { HelpCircle } from "@withicons/react/duo";
import { CheckCircle, ChevronRight } from "@withicons/react/line";
import { useId, useState } from "react";

const ALTO_TRES_MATERIAS = "max-h-39.25";

export function ListaMaterias({
  porActualizar,
  alDia,
  codigoActivo,
  revisadas,
  conAvisos,
  onSelect
}: {
  porActualizar: MateriaEnRevision[];
  alDia: MateriaEnRevision[];
  codigoActivo: string | undefined;
  revisadas: Set<string>;
  conAvisos: Set<string>;
  onSelect: (codigo: string) => void;
}) {
  const renderMateria = (materia: MateriaEnRevision) => (
    <li key={materia.codigo}>
      <button
        type="button"
        onClick={() => onSelect(materia.codigo)}
        aria-current={materia.codigo === codigoActivo ? "true" : undefined}
        className="item-lista w-full cursor-pointer text-left hover:bg-stone-100 hover:text-stone-900 aria-current:item-lista-activo"
      >
        <span className="flex h-6 shrink-0 items-center font-mono text-stone-600">
          {materia.codigo}
        </span>
        <span className="min-w-0 flex-1 text-base/6 tracking-tight">{materia.nombre}</span>
        {conAvisos.has(materia.codigo) && (
          <span
            className="flex h-6 shrink-0 items-center text-amber-500"
            title="Tiene nombres sin confirmar"
          >
            <HelpCircle size={20} aria-hidden="true" />
            <span className="sr-only">Tiene nombres sin confirmar</span>
          </span>
        )}
        {revisadas.has(materia.codigo) && (
          <span className="flex h-6 shrink-0 items-center text-green-700">
            <CheckCircle size={20} aria-hidden="true" />
            <span className="sr-only">Revisada</span>
          </span>
        )}
      </button>
    </li>
  );

  return (
    <nav aria-label="Materias" className="flex min-h-0 flex-1 flex-col">
      {porActualizar.length > 0 && (
        <Vista
          titulo="Por actualizar"
          cantidad={porActualizar.length}
          abiertaPorDefecto
          clasesAbierta="flex-1"
        >
          {porActualizar.map(renderMateria)}
        </Vista>
      )}
      {alDia.length > 0 && (
        <Vista titulo="Al día" cantidad={alDia.length} clasesLista={ALTO_TRES_MATERIAS}>
          {alDia.map(renderMateria)}
        </Vista>
      )}
    </nav>
  );
}

function Vista({
  titulo,
  cantidad,
  abiertaPorDefecto = false,
  clasesAbierta = "",
  clasesLista = "",
  children
}: {
  titulo: string;
  cantidad: number;
  abiertaPorDefecto?: boolean;
  clasesAbierta?: string;
  clasesLista?: string;
  children: ReactNode;
}) {
  const [estaAbierta, setEstaAbierta] = useState(abiertaPorDefecto);
  const idLista = useId();

  return (
    <section className={`flex min-h-0 flex-col ${estaAbierta ? clasesAbierta : "shrink-0"}`}>
      <h2 className="shrink-0 border-t border-stone-200">
        <button
          type="button"
          aria-expanded={estaAbierta}
          aria-controls={idLista}
          onClick={() => setEstaAbierta(!estaAbierta)}
          className="group flex w-full cursor-pointer items-center gap-1.5 py-2 pr-6 rotulo font-medium text-stone-500 outline-none hover:text-stone-900 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-fiuba"
        >
          <ChevronRight
            size={14}
            aria-hidden="true"
            className="shrink-0 text-stone-400 group-aria-expanded:rotate-90 motion-safe:transition-transform"
          />
          {titulo}
          <span className="ml-auto font-mono tracking-normal tabular-nums">{cantidad}</span>
        </button>
      </h2>
      <ul
        id={idLista}
        hidden={!estaAbierta}
        className={`relative -ml-2.5 min-h-0 flex-1 scrollbar-gutter-stable space-y-1.5 overflow-y-auto overscroll-contain pr-5 pb-4 pl-0.5 ${clasesLista}`}
      >
        {children}
      </ul>
    </section>
  );
}
