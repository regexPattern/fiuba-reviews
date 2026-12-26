import type { VersionComision } from "@/model/ofertas";
import type { ComisionCitada } from "@/model/preparacion/avisos";
import { normalizarNombre } from "@/model/nombres";
import { claveComision } from "@/model/preparacion/comisiones";

/** Una comisión con todas las versiones de las carreras que la publican bajo el mismo nombre. */
export type ComisionPublicada = { clave: string; nombre: string; versiones: VersionComision[] };

export function agruparPublicadas(versiones: VersionComision[]): ComisionPublicada[] {
  return [...Map.groupBy(versiones, (v) => claveComision(v.nombre))].map(([clave, grupo]) => ({
    clave,
    nombre: grupo[0]!.nombre,
    versiones: grupo
  }));
}

export function carrerasDe({ versiones }: Pick<ComisionPublicada, "versiones">) {
  return [...new Set(versiones.map((v) => v.carrera))];
}

export function docentesDe({ versiones }: Pick<ComisionPublicada, "versiones">) {
  return versiones.flatMap((v) => v.docentes);
}

export function clasesDe({ versiones }: Pick<ComisionPublicada, "versiones">) {
  return versiones.flatMap((v) => v.clases);
}

export function citar(publicada: Omit<ComisionPublicada, "clave">): ComisionCitada {
  const docentes = new Map(
    docentesDe(publicada).map((d) => [normalizarNombre(d.nombre), d.nombre])
  );
  return {
    nombre: publicada.nombre,
    carreras: carrerasDe(publicada),
    docentes: [...docentes.values()]
  };
}

export function compartenDocentes(a: { nombre: string }[], b: { nombre: string }[]) {
  const nombres = new Set(a.map((d) => normalizarNombre(d.nombre)));
  return b.some((d) => nombres.has(normalizarNombre(d.nombre)));
}
