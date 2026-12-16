import { notFound } from "next/navigation";
import { Suspense } from "react";
import { crearMetadataOpenGraph } from "@/lib/metadata";
import { getCatedrasMateria } from "@/server/db/queries/catedras";
import { getMateria, getMateriasVigentes } from "@/server/db/queries/materias";
import { DetalleCatedra } from "./_componentes/detalle-catedra";
import { SkeletonCatedra } from "./_componentes/skeleton-catedra";

export async function generateMetadata({ params }: PageProps<"/materias/[codigo]">) {
  const { codigo } = await params;
  const materia = await getMateria(codigo);
  if (!materia) {
    notFound();
  }

  const titulo = `${materia.codigo} • ${materia.nombre}`;
  return {
    title: titulo,
    ...crearMetadataOpenGraph(
      `${titulo} | FIUBA Reviews`,
      `Consultá las cátedras de ${materia.nombre} (${materia.codigo}) en la FIUBA. Leé comentarios y puntajes de sus docentes antes de elegir con quién cursar.`,
      `/materias/${materia.codigo}`
    )
  };
}

export async function generateStaticParams() {
  const materias = await getMateriasVigentes();

  return materias.map(({ codigo }) => ({ codigo }));
}

export default function Page({ params }: PageProps<"/materias/[codigo]">) {
  return (
    <Suspense fallback={<SkeletonCatedra />}>
      <PrimeraCatedra params={params} />
    </Suspense>
  );
}

/** Sin cátedra elegida se muestra la primera del listado. */
async function PrimeraCatedra({ params }: Pick<PageProps<"/materias/[codigo]">, "params">) {
  const { codigo } = await params;
  const [primera] = await getCatedrasMateria(codigo);

  if (!primera) {
    return <p className="p-4">Todavía no hay cátedras para esta materia.</p>;
  }

  return <DetalleCatedra codigo={primera.codigo} />;
}
