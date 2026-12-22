import type { MateriaEnRevision } from "@/model/revision/revision";
import { HelpCircle } from "@withicons/react/duo";
import { CheckCircle } from "@withicons/react/line";

export function ListaMaterias({
  materias,
  codigoActivo,
  revisadas,
  conAvisos,
  onSelect
}: {
  materias: MateriaEnRevision[];
  codigoActivo: string | undefined;
  revisadas: Set<string>;
  conAvisos: Set<string>;
  onSelect: (codigo: string) => void;
}) {
  return (
    <nav
      aria-label="Materias"
      className="-ml-2.5 min-h-0 flex-1 scrollbar-gutter-stable overflow-y-auto overscroll-contain pr-5 pl-0.5"
    >
      <ul className="space-y-1.5 pb-8">
        {materias.map((materia) => (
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
                <span className="relative flex h-6 shrink-0 items-center text-green-700">
                  <CheckCircle size={20} aria-hidden="true" />
                  <span className="sr-only">Revisada</span>
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
