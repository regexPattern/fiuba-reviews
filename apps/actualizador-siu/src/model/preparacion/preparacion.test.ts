import type { Metadata, Oferta } from "@fiuba-reviews/parser-siu";
import { describe, expect, it } from "vitest";
import { calcularEstadisticasConsolidacion } from "./estadisticas";
import { consolidarOfertas } from "./preparacion";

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
  it("descarta los cursos de verano", () => {
    const { materias, ofertas } = consolidarOfertas([
      oferta("Ingeniería en Informática", { numero: 2, anio: 2026 }, ["CB002"]),
      oferta("Ingeniería en Informática", { numero: "verano", anio: 2027 }, ["CB003"])
    ]);

    expect(materias.map((m) => m.codigo)).toEqual(["CB002"]);
    expect(ofertas.map((o) => o.cuatrimestre)).toEqual([{ numero: 2, anio: 2026 }]);
  });

  it("le cuenta a cada oferta las materias que aporta", () => {
    const { ofertas } = consolidarOfertas([
      oferta("Ingeniería Química", { numero: 2, anio: 2026 }, ["CB001", "CB002"]),
      oferta("Ingeniería en Informática", { numero: 2, anio: 2026 }, ["CB003"]),
      oferta("Ingeniería Industrial", { numero: 1, anio: 2026 }, ["CB004"])
    ]);

    expect(ofertas).toEqual([
      { carrera: "Ingeniería Química", cuatrimestre: { numero: 2, anio: 2026 }, materias: 2 },
      {
        carrera: "Ingeniería en Informática",
        cuatrimestre: { numero: 2, anio: 2026 },
        materias: 1
      },
      { carrera: "Ingeniería Industrial", cuatrimestre: { numero: 1, anio: 2026 }, materias: 1 }
    ]);
  });

  it("le cuenta la materia a todas las ofertas del cuatrimestre que la comparten", () => {
    const { ofertas } = consolidarOfertas([
      oferta("Ingeniería en Informática", { numero: 2, anio: 2026 }, ["CB002"]),
      oferta("Ingeniería Civil", { numero: 2, anio: 2026 }, ["CB002"])
    ]);

    expect(ofertas.map((o) => [o.carrera, o.materias])).toEqual([
      ["Ingeniería en Informática", 1],
      ["Ingeniería Civil", 1]
    ]);
  });

  it("no le cuenta a una oferta las materias que se toman de una oferta más reciente", () => {
    const { ofertas } = consolidarOfertas([
      oferta("Ingeniería en Informática", { numero: 2, anio: 2026 }, ["CB002"]),
      oferta("Ingeniería Civil", { numero: 1, anio: 2026 }, ["CB002", "CB003"])
    ]);

    expect(ofertas.map((o) => [o.carrera, o.materias])).toEqual([
      ["Ingeniería en Informática", 1],
      ["Ingeniería Civil", 1]
    ]);
  });
});

describe("calcularEstadisticasConsolidacion", () => {
  it("informa las materias sin comisiones de cursada con docentes", () => {
    const consolidadas = consolidarOfertas([
      oferta("Ingeniería en Informática", { numero: 1, anio: 2026 }, ["CB002"], [])
    ]);

    expect(calcularEstadisticasConsolidacion(consolidadas).sinCatedras).toEqual([
      { codigo: "CB002", nombre: "MATERIA CB002" }
    ]);
  });
});
