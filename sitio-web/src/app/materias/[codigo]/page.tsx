import { notFound } from "next/navigation";
import { crearMetadataOpenGraph } from "@/lib/metadata";
import { getCatedrasMateria } from "@/server/db/queries/catedras";
import { getMateria, getMateriasVigentes } from "@/server/db/queries/materias";
import { DetalleCatedra } from "./_componentes/detalle-catedra";

export async function generateMetadata({ params }: PageProps<"/materias/[codigo]">) {
  const { codigo } = await params;
  const materia = await getMateria(codigo);
  if (!materia) notFound();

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

/** Sin cátedra elegida se muestra la primera del listado. */
export default async function Page({ params }: PageProps<"/materias/[codigo]">) {
  const { codigo } = await params;
  const [primera] = await getCatedrasMateria(codigo);

  if (!primera) {
    return <p className="p-4">Todavía no hay cátedras para esta materia.</p>;
  }

  return <DetalleCatedra codigo={primera.codigo} />;
}
