import { MATERIA_INEXISTENTE } from "@/lib/api/catedras";
import { getCatedrasConHorarios } from "@/server/db/queries/catedras";
import { getMateriasVigentes } from "@/server/db/queries/materias";

export async function generateStaticParams() {
  const materias = await getMateriasVigentes();

  return materias.map(({ codigo }) => ({ codigo }));
}

export async function GET(
  _req: Request,
  { params }: RouteContext<"/api/v1/materias/[codigo]/catedras">
) {
  const { codigo } = await params;
  const catedras = await getCatedrasConHorarios(codigo);

  if (!catedras) {
    return Response.json(MATERIA_INEXISTENTE, { status: 404 });
  }

  return Response.json(catedras);
}
