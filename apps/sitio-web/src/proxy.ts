/*
 * Next guarda en el caché del `GET` lo que responda cualquier método. Sin este filtro, un `POST` o
 * un preflight de CORS que llegue con la respuesta vencida deja cacheado un 405 o un 204 para
 * todos.
 */
export function proxy(req: Request) {
  if (req.method === "GET" || req.method === "HEAD") {
    return;
  }

  return new Response(null, {
    status: req.method === "OPTIONS" ? 204 : 405,
    headers: {
      Allow: "GET, HEAD, OPTIONS",
      "Access-Control-Allow-Methods": "GET, HEAD",
      "Access-Control-Allow-Headers": "*"
    }
  });
}

export const config = { matcher: "/api/v1/:path*" };
