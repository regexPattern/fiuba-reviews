export function normalizarNombre(nombre: string) {
  return nombre
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleUpperCase("es");
}

export function esRecorte(guardado: string, actual: string) {
  return guardado.includes(" ") && (actual.startsWith(guardado) || actual.endsWith(guardado));
}
