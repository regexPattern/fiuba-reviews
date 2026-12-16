import "server-only";
import { headers } from "next/headers";
import { env } from "@/env";
import { logger } from "@/server/logger";

const URL_SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/*
 * Límite que documenta Cloudflare para los tokens:
 * https://developers.cloudflare.com/turnstile/get-started/server-side-validation/
 */
const MAX_CARACTERES_TOKEN = 2048;

const log = logger.child({ scope: "turnstile" });

/**
 * Indica si el token de Turnstile es válido. Cada token se puede verificar una sola vez, así que
 * después el cliente tiene que generar otro.
 */
export async function esTokenTurnstileValido(token: unknown): Promise<boolean> {
  if (typeof token !== "string" || token === "" || token.length > MAX_CARACTERES_TOKEN) {
    return false;
  }

  const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET_KEY, response: token });

  /* En Vercel, el primer valor es la IP del cliente. */
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim();
  if (ip) {
    body.set("remoteip", ip);
  }

  try {
    const respuesta = await fetch(URL_SITEVERIFY, {
      method: "POST",
      body,
      signal: AbortSignal.timeout(10_000)
    });
    const resultado = (await respuesta.json()) as { success: boolean; "error-codes": string[] };

    if (!resultado.success) {
      log.warn({ errores: resultado["error-codes"] }, "Token de Turnstile rechazado.");
    }

    return resultado.success;
  } catch (error) {
    log.error({ err: error }, "Error al verificar el token de Turnstile.");
    return false;
  }
}
