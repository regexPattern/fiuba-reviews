import { env } from "@/env";
import { getMateria } from "@/server/db/queries/materias";

/**
 * Rutas `/materia/<codigo>/...` del sitio anterior. Si la materia sigue vigente se redirige
 * permanentemente a `/materias/<codigo>` (sin la cátedra, porque cambian entre cuatrimestres); si
 * no, se responde 410 para que los buscadores la saquen del índice.
 */
export async function GET(_req: Request, { params }: RouteContext<"/materia/[...ruta]">) {
  const [codigo] = (await params).ruta;
  const materia = codigo ? await getMateria(decodeURIComponent(codigo).toUpperCase()) : null;

  if (materia) {
    const destino = new URL(`/materias/${materia.codigo}`, env.NEXT_PUBLIC_BASE_URL);
    return new Response(null, { status: 301, headers: { Location: destino.toString() } });
  }

  return new Response("Esta materia ya no existe.", {
    status: 410,
    headers: { "Content-Type": "text/plain; charset=utf-8", "X-Robots-Tag": "noindex" }
  });
}
