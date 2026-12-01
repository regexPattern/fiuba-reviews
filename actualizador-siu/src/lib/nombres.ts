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
