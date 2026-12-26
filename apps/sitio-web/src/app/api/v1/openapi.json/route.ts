import { env } from "@/env";
import { crearDocumentoOpenApi } from "@/lib/api/openapi";

export function GET() {
  return Response.json(crearDocumentoOpenApi(env.NEXT_PUBLIC_BASE_URL));
}
