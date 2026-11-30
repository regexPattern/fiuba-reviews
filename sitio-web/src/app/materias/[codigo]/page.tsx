import { getCatedrasMateria } from "@/server/db/queries/catedras";
import { getMateriasVigentes } from "@/server/db/queries/materias";
import { DetalleCatedra } from "./_componentes/detalle-catedra";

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
