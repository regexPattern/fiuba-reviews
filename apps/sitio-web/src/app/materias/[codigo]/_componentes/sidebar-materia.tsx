import { notFound } from "next/navigation";
import { getCatedrasMateria } from "@/server/db/queries/catedras";
import { getMateria } from "@/server/db/queries/materias";
import { DescripcionMateria } from "./descripcion-materia";
import { ListaCatedras } from "./lista-catedras";

export async function TituloMateria({ params }: Pick<LayoutProps<"/materias/[codigo]">, "params">) {
  const { codigo } = await params;
  const materia = await getMateria(codigo);

  if (!materia) {
    notFound();
  }

  return (
    <span className="flex items-baseline gap-2">
      <span className="min-w-0 flex-1 truncate text-base/5 font-medium tracking-tight">
        {materia.nombre}
      </span>
      <span className="shrink-0 font-mono text-sm/5">{materia.codigo}</span>
    </span>
  );
}

export async function SidebarMateria({
  params
}: Pick<LayoutProps<"/materias/[codigo]">, "params">) {
  const { codigo } = await params;
  const [materia, catedras] = await Promise.all([getMateria(codigo), getCatedrasMateria(codigo)]);

  if (!materia) {
    notFound();
  }

  return (
    <>
      <header className="shrink-0 divide-y divide-stone-200 border-b border-stone-200">
        <h1 className="flex items-baseline gap-2 px-4 py-4.5 text-stone-900 md:px-6">
          <span className="min-w-0 flex-1 text-base/5 font-medium tracking-tight">
            {materia.nombre}
          </span>
          <span className="shrink-0 font-mono text-sm/5">{materia.codigo}</span>
        </h1>
        <DescripcionMateria
          cuatrimestre={materia.cuatrimestre}
          codigosEquivalencias={materia.equivalencias.map((e) => e.codigo)}
        />
      </header>
      <ListaCatedras codigoMateria={codigo} catedras={catedras} />
    </>
  );
}
