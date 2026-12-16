import "server-only";
import { headers } from "next/headers";
import { logger } from "@/server/logger";

const PAIS_PERMITIDO = "AR";

export const MENSAJE_ERROR_PAIS = "Por ahora solo se puede participar desde Argentina.";

const log = logger.child({ scope: "geo" });

/**
 * Indica si el cliente se conecta desde Argentina, según la geolocalización de su IP que hace
 * Vercel. Si no se conoce el país se lo rechaza, salvo en desarrollo, donde Vercel no agrega el
 * header.
 */
export async function esPaisPermitido(): Promise<boolean> {
  if (process.env.NODE_ENV === "development") {
    return true;
  }

  const h = await headers();
  const pais = h.get("x-vercel-ip-country");

  if (pais === PAIS_PERMITIDO) {
    return true;
  }

  log.info({ pais, region: h.get("x-vercel-ip-country-region") }, "Envío rechazado por país.");

  return false;
}
