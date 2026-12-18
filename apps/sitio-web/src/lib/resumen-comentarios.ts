export const MAX_LARGO_COMENTARIO = 500;

export const MIN_VOLUMEN_RESUMEN = 1000;

export const FRACCION_VOLUMEN_PENDIENTE = 0.5;

export const MAX_VOLUMEN_PENDIENTE = 3000;

export function calcularVolumen(largos: number[]): number {
  return largos.reduce((total, largo) => total + Math.min(largo, MAX_LARGO_COMENTARIO), 0);
}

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
