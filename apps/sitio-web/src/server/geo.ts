import "server-only";
import { headers } from "next/headers";
import { logger } from "@/server/logger";

const PAIS_PERMITIDO = "AR";

export const MENSAJE_ERROR_PAIS = "Por ahora solo se puede participar desde Argentina.";

const log = logger.child({ scope: "geo" });

export async function esPaisPermitido(): Promise<boolean> {
  // En desarrollo Vercel no agrega el header de país.
  if (process.env.NODE_ENV === "development") {
    return true;
  }

  const h = await headers();
  const pais = h.get("x-vercel-ip-country");

  if (pais === PAIS_PERMITIDO) {
    return true;
  }

  log.info({ pais, region: h.get("x-vercel-ip-country-region") }, "envío rechazado por país");

  return false;
}
