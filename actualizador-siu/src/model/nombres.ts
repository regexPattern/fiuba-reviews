/**
 * Normaliza un nombre para compararlo. El SIU a veces cambia las mayúsculas, los acentos o los
 * espacios.
 */
export function normalizarNombre(nombre: string) {
  return nombre
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleUpperCase("es");
}

/**
 * Indica si el `nombre_siu` guardado es un recorte del actual, ya normalizados. El SIU viejo cortaba
 * el final (`palacios patricia elizabe`), mostraba solo el primer nombre (`wilk bernardo`) o perdía
 * el comienzo del apellido (`er maria gabriela` por GRÖER).
 */
export function esRecorte(guardado: string, actual: string) {
  return guardado.includes(" ") && (actual.startsWith(guardado) || actual.endsWith(guardado));
}
