/** Normaliza el texto removiendo tildes, mayúsculas y espacios de más. */
export function normalizar(texto: string) {
  return texto.normalize("NFD").replace(/\p{M}/gu, "").replace(/\s+/g, " ").trim().toLowerCase();
}

const FORMATO_PUNTAJE = new Intl.NumberFormat("es-AR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1
});

/** Formatea un puntaje con coma decimal y siempre un decimal. */
export function formatearPuntaje(puntaje: number) {
  return FORMATO_PUNTAJE.format(puntaje);
}

/** Tiempo mínimo que se muestra el estado de carga de un envío, para que no parpadee. */
export const MIN_DURACION_ENVIO = 500;

/** Devuelve el resultado de la promise, esperando al menos `ms` milisegundos. */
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
