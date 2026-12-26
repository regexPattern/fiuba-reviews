import type { AvisoRevisionDe } from "@/model/preparacion/avisos";
import { normalizarNombre } from "@/model/nombres";
import { claveComision } from "@/model/preparacion/comisiones";
import { docentesDe, type ComisionPublicada } from "./publicadas";

export function avisarFaltanDocentes(
  publicadas: ComisionPublicada[]
): AvisoRevisionDe<"faltan-docentes">[] {
  return publicadas.flatMap((publicada) => {
    const quedaVacia = docentesDe(publicada).length === 0;
    const faltaEnComision =
      quedaVacia &&
      publicada.versiones.some(
        (v) => v.subcomisiones.length === 0 && v.campoDocentes === "sin-docentes"
      );
    const incompletas = subcomisionesSinDocentes(publicada, publicadas).map((subcomision) => ({
      tipo: "faltan-docentes" as const,
      comision: publicada.nombre,
      subcomision,
      quedaVacia
    }));
    return faltaEnComision
      ? [
          { tipo: "faltan-docentes" as const, comision: publicada.nombre, quedaVacia },
          ...incompletas
        ]
      : incompletas;
  });
}

function subcomisionesSinDocentes({ versiones }: ComisionPublicada, todas: ComisionPublicada[]) {
  const subcomisiones = versiones.flatMap((v) => v.subcomisiones);
  const clavesConDocentes = new Set([
    ...subcomisiones.filter((s) => s.docentes.length > 0).map((s) => claveComision(s.nombre)),
    ...todas
      .filter((p) => p.versiones.some((v) => !v.subcomisiones.length && v.docentes.length > 0))
      .map((p) => p.clave)
  ]);
  const faltantes = subcomisiones.filter(
    (s) => s.campoDocentes === "sin-docentes" && !clavesConDocentes.has(claveComision(s.nombre))
  );
  return [...new Map(faltantes.map((s) => [claveComision(s.nombre), s.nombre])).values()];
}

export function avisarPorDesignar(
  publicadas: ComisionPublicada[]
): AvisoRevisionDe<"por-designar">[] {
  const entradas = publicadas.flatMap(({ nombre, versiones }) =>
    versiones.flatMap((v) => v.porDesignar.map((texto) => ({ texto, comision: nombre })))
  );
  return [...Map.groupBy(entradas, (e) => normalizarNombre(e.texto)).values()].map((grupo) => ({
    tipo: "por-designar",
    texto: grupo[0]!.texto,
    comisiones: [...new Set(grupo.map((e) => e.comision))]
  }));
}
