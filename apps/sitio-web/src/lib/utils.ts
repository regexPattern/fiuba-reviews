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
 * Indica si el error viene del servidor. Los errores de Server Components llegan con `digest`, un
 * hash que genera Next para no mandarle al navegador el mensaje real del error. Con ese hash se lo
 * encuentra en los logs del servidor.
 */
export function esErrorDelServidor(error: unknown) {
  return error instanceof Error && "digest" in error;
}
