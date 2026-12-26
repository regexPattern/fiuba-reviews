import type { AvisoRevisionDe } from "@/model/preparacion/avisos";
import type { Subcomision } from "@fiuba-reviews/parser-siu";
import {
  claveComision,
  esInternacional,
  firmarDocentes,
  motivoIdentidadDudosa,
  numeroDeCurso
} from "@/model/preparacion/comisiones";
import { describirHorarios, seSuperponen } from "@/model/preparacion/horarios";
import {
  carrerasDe,
  citar,
  clasesDe,
  compartenDocentes,
  docentesDe,
  type ComisionPublicada
} from "./publicadas";

export function avisarIdentidadesDudosas(
  publicadas: ComisionPublicada[]
): AvisoRevisionDe<"identidad-dudosa">[] {
  return publicadas.flatMap(({ versiones }) => {
    const motivo = motivoIdentidadDudosa(versiones);
    if (!motivo) {
      return [];
    }
    return [
      {
        tipo: "identidad-dudosa" as const,
        motivo,
        versiones: versiones.map(({ nombre, carrera, clases, docentes }) => ({
          nombre,
          carrera,
          horarios: describirHorarios(clases),
          docentes: docentes.map((d) => d.nombre)
        }))
      }
    ];
  });
}

export function avisarPosiblesCorrespondencias(
  publicadas: ComisionPublicada[]
): AvisoRevisionDe<"posible-correspondencia">[] {
  const ordinarias = publicadas.filter((p) => !esInternacional(p.nombre));
  return [...Map.groupBy(ordinarias, (p) => numeroDeCurso(p.nombre))].flatMap(([numero, grupo]) => {
    const carreras = grupo.flatMap(carrerasDe);
    const algunaPublicaVarias = new Set(carreras).size < carreras.length;
    if (!numero || grupo.length === 1 || algunaPublicaVarias) {
      return [];
    }
    const equipos = grupo.map((p) => firmarDocentes(docentesDe(p)));
    return [
      {
        tipo: "posible-correspondencia" as const,
        comisiones: grupo.map(citar),
        estanAgrupadas: equipos.every((equipo) => equipo && equipo === equipos[0])
      }
    ];
  });
}

export function avisarEstructurasDistintas(
  publicadas: ComisionPublicada[]
): AvisoRevisionDe<"estructura-distinta">[] {
  return publicadas.flatMap((publicada) => {
    const anidadas = publicada.versiones.filter((v) => v.subcomisiones.length > 0);
    const anidadaEn = carrerasDe({ versiones: anidadas });
    const practicas = anidadas
      .flatMap((v) => v.subcomisiones)
      .filter((s) => claveComision(s.nombre) !== publicada.clave);
    const separadas = publicadas.flatMap((otra) => {
      const versiones = otra.versiones.filter((v) => !anidadaEn.includes(v.carrera));
      const esPractica = practicas.some((p) => sonLaMismaPractica(p, { ...otra, versiones }));
      return esPractica ? [{ ...otra, versiones }] : [];
    });
    if (separadas.length === 0) {
      return [];
    }
    return [
      {
        tipo: "estructura-distinta" as const,
        comision: publicada.nombre,
        anidadaEn,
        separadaEn: [...new Set(separadas.flatMap(carrerasDe))],
        subcomisiones: separadas.map((s) => s.nombre)
      }
    ];
  });
}

// La numeración sola no alcanza: otra carrera puede usar 01A para una comisión sin relación.
function sonLaMismaPractica(practica: Subcomision, separada: ComisionPublicada) {
  const compartenEquipo = compartenDocentes(practica.docentes, docentesDe(separada));
  if (claveComision(practica.nombre) === separada.clave) {
    return compartenEquipo || seSuperponen(practica.clases, clasesDe(separada));
  }
  const numero = numeroDeCurso(practica.nombre);
  return compartenEquipo && !!numero && numero === numeroDeCurso(separada.nombre);
}
