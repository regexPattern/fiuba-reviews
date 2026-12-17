export class ConflictoReasignacion extends Error {}

export function filtrarReasignaciones(
  elegidos: Record<string, Record<string, string>>,
  reasignaciones: Record<string, Record<string, string>>
): Record<string, Record<string, string>> {
  return Object.fromEntries(
    Object.entries(reasignaciones).flatMap(([codigo, porNombre]) => {
      const vigentes = Object.entries(porNombre).filter(
        ([nombreSiu, valor]) => elegidos[codigo]?.[nombreSiu] === valor
      );
      return vigentes.length ? [[codigo, Object.fromEntries(vigentes)]] : [];
    })
  );
}
