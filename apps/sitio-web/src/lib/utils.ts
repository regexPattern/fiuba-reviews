export function normalizar(texto: string) {
  return texto.normalize("NFD").replace(/\p{M}/gu, "").replace(/\s+/g, " ").trim().toLowerCase();
}

const FORMATO_PUNTAJE = new Intl.NumberFormat("es-AR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1
});

export function formatearPuntaje(puntaje: number) {
  return FORMATO_PUNTAJE.format(puntaje);
}

export const MIN_DURACION_ENVIO = 500;

export async function conDuracionMinima<T>(promesa: Promise<T>, ms = MIN_DURACION_ENVIO) {
  const [resultado] = await Promise.all([
    promesa,
    new Promise((resolve) => setTimeout(resolve, ms))
  ]);
  return resultado;
}

/**
 * En producción, Next oculta el mensaje de error de los Server Components. El `digest` permite
 * encontrar el error en los logs del servidor.
 */
export function esErrorDelServidor(error: unknown) {
  return error instanceof Error && "digest" in error;
}
