import { env } from "@/env";

/**
 * Rutas `/materia/<codigo>/...` del sitio anterior que no redirige `next.config.ts`, que cubre las
 * materias vigentes al momento del build. `next start` compara esas redirecciones sin distinguir
 * mayúsculas, pero por si la CDN no, un código con minúsculas se redirige a su versión en
 * mayúsculas. Si no, la materia ya no existe y se responde 410 para que la saquen del índice.
 */
export async function GET(_req: Request, { params }: RouteContext<"/materia/[...ruta]">) {
  const [segmento] = (await params).ruta;
  const codigo = segmento ? decodeURIComponent(segmento) : "";

  if (/^[a-z0-9]+$/i.test(codigo) && codigo !== codigo.toUpperCase()) {
    const destino = new URL(`/materia/${codigo.toUpperCase()}`, env.NEXT_PUBLIC_BASE_URL);
    return new Response(null, { status: 301, headers: { Location: destino.toString() } });
  }

  return new Response("Esta materia ya no existe.", {
    status: 410,
    headers: { "Content-Type": "text/plain; charset=utf-8", "X-Robots-Tag": "noindex" }
  });
}
