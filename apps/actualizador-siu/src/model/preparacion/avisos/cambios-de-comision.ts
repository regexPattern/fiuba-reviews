import type { AvisoRevisionDe } from "@/model/preparacion/avisos";
import { normalizarNombre } from "@/model/nombres";
import { esInternacional } from "@/model/preparacion/comisiones";
import { describirSuperposiciones } from "@/model/preparacion/horarios";
import { carrerasDe, clasesDe, docentesDe, type ComisionPublicada } from "./publicadas";

export function avisarCambiosDeComision(
  publicadas: ComisionPublicada[]
): AvisoRevisionDe<"cambio-de-comision">[] {
  const ordinarias = publicadas.filter((p) => !esInternacional(p.nombre));
  const docentes = new Map(
    ordinarias.flatMap(docentesDe).map((d) => [normalizarNombre(d.nombre), d.nombre])
  );
  const avisos = [...docentes].flatMap(([clave, nombreSiu]) => {
    const cruces = buscarCruces(clave, ordinarias);
    if (cruces.length === 0) {
      return [];
    }
    const ubicaciones = [...new Set(cruces.flat())].map((publicada) => ({
      comision: publicada.nombre,
      carreras: carrerasQueUbican(clave, publicada)
    }));
    const superposiciones = cruces.flatMap(([a, b]) =>
      describirSuperposiciones(clasesDe(a), clasesDe(b))
    );
    return [
      {
        tipo: "cambio-de-comision" as const,
        nombreSiu,
        ubicaciones,
        superposiciones: [...new Set(superposiciones)]
      }
    ];
  });
  return avisos.toSorted(
    (a, b) => Number(b.superposiciones.length > 0) - Number(a.superposiciones.length > 0)
  );
}

function buscarCruces(claveDocente: string, ordinarias: ComisionPublicada[]) {
  const suyas = ordinarias.filter((p) => carrerasQueUbican(claveDocente, p).length > 0);
  return suyas.flatMap((a, i) =>
    suyas
      .slice(i + 1)
      .filter((b) => pudoCambiarDeComision(claveDocente, a, b))
      .map((b) => [a, b] as const)
  );
}

function pudoCambiarDeComision(claveDocente: string, a: ComisionPublicada, b: ComisionPublicada) {
  const enA = new Set(carrerasQueUbican(claveDocente, a));
  const enB = new Set(carrerasQueUbican(claveDocente, b));
  const publicanB = new Set(carrerasDe(b));
  const publicanAmbas = carrerasDe(a).filter((c) => publicanB.has(c));
  return (
    publicanAmbas.some((c) => enA.has(c)) &&
    publicanAmbas.some((c) => enB.has(c)) &&
    !publicanAmbas.some((c) => enA.has(c) && enB.has(c))
  );
}

function carrerasQueUbican(claveDocente: string, { versiones }: ComisionPublicada) {
  return carrerasDe({
    versiones: versiones.filter((v) =>
      v.docentes.some((d) => normalizarNombre(d.nombre) === claveDocente)
    )
  });
}
