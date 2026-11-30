import "server-only";
import { cacheLife } from "next/cache";
import { env } from "@/env";
import { logger } from "@/server/logger";

const log = logger.child({ scope: "github" });

/**
 * Devuelve la cantidad de estrellas del repo del proyecto en GitHub, o `null` si la API falla.
 *
 * El resultado define cada cuánto se regeneran las páginas que lo muestran, por eso se cachea por
 * días. Sin token, la API permite 60 requests por hora por IP.
 */
export async function getEstrellasGithub(): Promise<number | null> {
  "use cache";

  try {
    const res = await fetch(`https://api.github.com/repos/${env.NEXT_PUBLIC_CONTACTO_GITHUB}`, {
      headers: { Accept: "application/vnd.github+json" }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const { stargazers_count: estrellas } = (await res.json()) as { stargazers_count: unknown };
    if (typeof estrellas !== "number") throw new Error("Respuesta sin `stargazers_count`.");

    cacheLife("days");
    return estrellas;
  } catch (error) {
    log.warn({ error }, "No se pudieron obtener las estrellas del repo.");
    cacheLife("hours");
    return null;
  }
}
