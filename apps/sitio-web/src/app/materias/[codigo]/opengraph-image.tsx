import { notFound } from "next/navigation";
import { crearImagenOpenGraph, TAMANO_IMAGEN } from "@/components/opengraph";
import { getMateria, getMateriasVigentes } from "@/server/db/queries/materias";

export const alt = "Código y nombre de la materia en FIUBA Reviews";
export const size = TAMANO_IMAGEN;
export const contentType = "image/png";

export async function generateStaticParams() {
  const materias = await getMateriasVigentes();

  return materias.map(({ codigo }) => ({ codigo }));
}

export default async function Image({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  const materia = await getMateria(codigo);
  if (!materia) {
    notFound();
  }

  return crearImagenOpenGraph(materia);
}
