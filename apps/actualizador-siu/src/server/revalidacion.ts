import "server-only";
import { env } from "@/env";
import { logger } from "./logger";

const log = logger.child({ scope: "revalidacion" });

const TIEMPO_LIMITE_MS = 5000;

/** El sitio guarda en caché el estado de las ofertas que muestra en `/planes`. */
export async function revalidarOfertasSitio(): Promise<"revalidado" | "sin-configurar" | "fallo"> {
  const { SITIO_WEB_URL, REVALIDATE_SECRET } = env;
  if (!SITIO_WEB_URL || !REVALIDATE_SECRET) {
    log.warn("faltan SITIO_WEB_URL o REVALIDATE_SECRET para revalidar las ofertas del sitio");
    return "sin-configurar";
  }
  try {
    const respuesta = await fetch(new URL("/api/revalidate", SITIO_WEB_URL), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${REVALIDATE_SECRET}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ ofertas: true }),
      signal: AbortSignal.timeout(TIEMPO_LIMITE_MS)
    });
    if (!respuesta.ok) {
      log.warn({ estado: respuesta.status }, "el sitio rechazó la revalidación de las ofertas");
      return "fallo";
    }
  } catch (err) {
    log.warn({ err }, "no se pudieron revalidar las ofertas del sitio");
    return "fallo";
  }
  log.info("ofertas del sitio revalidadas");
  return "revalidado";
}
