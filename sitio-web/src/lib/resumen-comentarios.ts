/**
 * Tope de caracteres que aporta cada comentario al volumen, para que un único comentario largo no
 * alcance para generar un resumen (resumir una sola opinión sería parafrasearla).
 */
export const MAX_LARGO_COMENTARIO = 500;

/**
 * Volumen mínimo para generar el primer resumen. Un resumen ronda los 500 caracteres, así que con
 * menos del doble leer los comentarios lleva lo mismo que leer el resumen.
 */
export const MIN_VOLUMEN_RESUMEN = 1000;

/** Fracción del volumen ya resumido que tiene que sumarse para regenerar el resumen. */
export const FRACCION_VOLUMEN_PENDIENTE = 0.5;

/**
 * Tope del volumen nuevo, desde el último resumen, que hace falta para regenerarlo. Limita al
 * umbral proporcional y no al volumen total: sin este tope, los docentes con mucho texto tardarían
 * decenas de comentarios en actualizar su resumen. Después de regenerar, el volumen de referencia
 * pasa a ser el actual, así que hay que volver a acumular este volumen para el siguiente.
 */
export const MAX_VOLUMEN_PENDIENTE = 3000;

/** Devuelve el volumen de texto de los comentarios de un docente a partir de sus largos. */
export function calcularVolumen(largos: number[]): number {
  return largos.reduce((total, largo) => total + Math.min(largo, MAX_LARGO_COMENTARIO), 0);
}

/**
 * Indica si hay que generar o regenerar el resumen de comentarios de un docente.
 * `volumenUltimoResumen` es `null` si el docente todavía no tiene resumen.
 */
export function debeResumirse({
  volumen,
  volumenUltimoResumen
}: {
  volumen: number;
  volumenUltimoResumen: number | null;
}): boolean {
  if (volumenUltimoResumen === null) {
    return volumen >= MIN_VOLUMEN_RESUMEN;
  }

  const volumenPendiente = volumen - volumenUltimoResumen;
  const umbral = Math.min(volumenUltimoResumen * FRACCION_VOLUMEN_PENDIENTE, MAX_VOLUMEN_PENDIENTE);

  return volumenPendiente > 0 && volumenPendiente >= umbral;
}
