import type { Metadata, Oferta } from "@fiuba-reviews/parser-siu";
import { describe, expect, it } from "vitest";
import { consolidarOfertas, resumirMaterias } from "./preparacion";

function oferta(
  carrera: string,
  cuatrimestre: Metadata["cuatrimestre"],
  codigos: string[],
  docentes = [{ nombre: "VARGAS GABRIELA", rol: "Profesor/a Adjunto/a" }]
): Oferta {
  return {
    carrera,
    cuatrimestre,
    materias: codigos.map((codigo) => ({
      codigo,
      nombre: `MATERIA ${codigo}`,
      comisiones: [{ nombre: "CURSO: 01", docentes, clases: [], subcomisiones: [] }]
    }))
  };
}

describe("consolidarOfertas", () => {
  it("se queda con la oferta más reciente de cada materia e informa cuántas aporta cada oferta", () => {
    const { materias, ofertas } = consolidarOfertas([
      oferta("Ingeniería en Informática", { numero: 2, anio: 2026 }, ["CB001", "CB002"]),
      oferta("Ingeniería Civil", { numero: 1, anio: 2026 }, ["CB003"])
    ]);

    expect(materias.map((m) => m.codigo)).toEqual(["CB001", "CB002", "CB003"]);
    expect(ofertas).toEqual([
      {
        carrera: "Ingeniería en Informática",
        cuatrimestre: { numero: 2, anio: 2026 },
        materias: 2
      },
      { carrera: "Ingeniería Civil", cuatrimestre: { numero: 1, anio: 2026 }, materias: 1 }
    ]);
  });

  it("no le cuenta materias a las ofertas que tienen todas una oferta más nueva", () => {
    const { ofertas } = consolidarOfertas([
      oferta("Ingeniería en Informática", { numero: 2, anio: 2026 }, ["CB002"]),
      oferta("Ingeniería Civil", { numero: 1, anio: 2026 }, ["CB002"])
    ]);

    expect(ofertas.map((o) => [o.carrera, o.materias])).toEqual([
      ["Ingeniería en Informática", 1],
      ["Ingeniería Civil", 0]
    ]);
  });

  it("descarta los cursos de verano", () => {
    const { materias, ofertas } = consolidarOfertas([
      oferta("Ingeniería en Informática", { numero: 2, anio: 2026 }, ["CB002"]),
      oferta("Ingeniería en Informática", { numero: "verano", anio: 2027 }, ["CB003"])
    ]);

    expect(materias.map((m) => m.codigo)).toEqual(["CB002"]);
    expect(ofertas.map((o) => o.cuatrimestre)).toEqual([{ numero: 2, anio: 2026 }]);
  });
});

describe("resumirMaterias", () => {
  it("informa las materias sin comisiones de cursada con docentes", () => {
    const { materias } = consolidarOfertas([
      oferta("Ingeniería en Informática", { numero: 1, anio: 2026 }, ["CB002"], [])
    ]);

    expect(resumirMaterias(materias).sinCatedras).toEqual([
      { codigo: "CB002", nombre: "MATERIA CB002" }
    ]);
  });
});
