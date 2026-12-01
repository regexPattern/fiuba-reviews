import type { Comision, Materia, Oferta } from "@fiuba-reviews/parser-siu";
import { describe, expect, it } from "vitest";
import { agruparCatedras, compararCuatrimestres, unificarOfertas } from "./ofertas";

function comision(nombre: string, docentes: string[]): Comision {
  return {
    nombre,
    docentes: docentes.map((d) => ({ nombre: d, rol: null })),
    clases: [],
    subcomisiones: []
  };
}

function oferta(
  carrera: string,
  cuatrimestre: `${1 | 2}C${number}` | `V${number}`,
  materias: Materia[]
): Oferta {
  if (cuatrimestre.startsWith("V")) {
    const anio = Number(cuatrimestre.slice(1));
    return { carrera, cuatrimestre: { numero: "verano", anio }, materias };
  }
  const [numero, anio] = cuatrimestre.split("C").map(Number);
  return { carrera, cuatrimestre: { numero: numero === 1 ? 1 : 2, anio: anio! }, materias };
}

function materia(codigo: string, comisiones: Comision[]): Materia {
  return { codigo, nombre: `Materia ${codigo}`, comisiones };
}

describe("compararCuatrimestres", () => {
  it("ordena por año y después por número", () => {
    const cuatrimestres = [
      { numero: 1, anio: 2026 },
      { numero: 2, anio: 2025 },
      { numero: 2, anio: 2026 },
      { numero: 1, anio: 2025 }
    ] as const;

    expect(cuatrimestres.toSorted(compararCuatrimestres)).toEqual([
      { numero: 1, anio: 2025 },
      { numero: 2, anio: 2025 },
      { numero: 1, anio: 2026 },
      { numero: 2, anio: 2026 }
    ]);
  });
});

describe("unificarOfertas", () => {
  it("se queda con la oferta más reciente de cada materia", () => {
    const materias = unificarOfertas([
      oferta("Informática", "2C2026", [materia("CB002", [comision("CURSO 2", ["B"])])]),
      oferta("Civil", "1C2026", [
        materia("CB002", [comision("CURSO 1", ["A"])]),
        materia("CB001", [comision("CURSO 1", ["C"])])
      ]),
      oferta("Química", "2C2025", [materia("CB002", [comision("CURSO 0", ["Z"])])])
    ]);

    expect(materias.map((m) => [m.codigo, m.cuatrimestre, m.carreras])).toEqual([
      ["CB001", { numero: 1, anio: 2026 }, ["Civil"]],
      ["CB002", { numero: 2, anio: 2026 }, ["Informática"]]
    ]);
    expect(materias[1]?.comisiones.map((c) => c.nombre)).toEqual(["CURSO 2"]);
  });

  it("junta las comisiones de las carreras que ofrecen la materia en el mismo cuatrimestre", () => {
    const [materiaUnificada] = unificarOfertas([
      oferta("Civil", "1C2026", [
        materia("CB002", [comision("CURSO 1", ["A"]), comision("CURSO 2", ["B"])])
      ]),
      oferta("Química", "1C2026", [
        materia("CB002", [comision("CURSO 2", ["B"]), comision("CURSO 3", ["C"])])
      ])
    ]);

    expect(materiaUnificada?.carreras).toEqual(["Civil", "Química"]);
    expect(materiaUnificada?.comisiones.map((c) => c.nombre)).toEqual([
      "CURSO 1",
      "CURSO 2",
      "CURSO 3"
    ]);
    expect(materiaUnificada?.conflictos).toEqual([]);
  });

  it("ante una comisión con docentes distintos se queda con la versión con más docentes", () => {
    const [materiaUnificada] = unificarOfertas([
      oferta("Civil", "1C2026", [materia("CB002", [comision("CURSO 1", ["A"])])]),
      oferta("Química", "1C2026", [materia("CB002", [comision("CURSO 1", ["A", "B"])])]),
      oferta("Petróleo", "1C2026", [materia("CB002", [comision("CURSO 1", ["C"])])])
    ]);

    expect(materiaUnificada?.comisiones).toEqual([comision("CURSO 1", ["A", "B"])]);
    expect(materiaUnificada?.conflictos).toEqual(["CURSO 1"]);
  });

  it("no marca como conflicto un cambio de mayúsculas o acentos en un nombre", () => {
    const [materiaUnificada] = unificarOfertas([
      oferta("Civil", "1C2026", [
        materia("TC002", [comision("CURSO 1", ["LOPEZ JUAN", "NUÑEZ ANA"])])
      ]),
      oferta("Química", "1C2026", [
        materia("TC002", [comision("CURSO 1", ["López JUAN", "NUNEZ ANA"])])
      ])
    ]);

    expect(materiaUnificada?.conflictos).toEqual([]);
  });

  it("descarta los cursos de verano", () => {
    const materias = unificarOfertas([
      oferta("Informática", "2C2026", [materia("CB002", [comision("CURSO 1", ["A"])])]),
      oferta("Informática", "V2027", [
        materia("CB002", [comision("CURSO V", ["B"])]),
        materia("CB003", [comision("CURSO V", ["C"])])
      ])
    ]);

    expect(materias.map((m) => [m.codigo, m.cuatrimestre])).toEqual([
      ["CB002", { numero: 2, anio: 2026 }]
    ]);
  });

  it("descarta las comisiones de cuatrimestres anteriores aunque aparezcan después", () => {
    const [materiaUnificada] = unificarOfertas([
      oferta("Petróleo", "1C2026", [materia("CB002", [comision("CURSO 1", ["A"])])]),
      oferta("Petróleo", "2C2025", [materia("CB002", [comision("CURSO 9", ["Z"])])])
    ]);

    expect(materiaUnificada?.comisiones.map((c) => c.nombre)).toEqual(["CURSO 1"]);
    expect(materiaUnificada?.carreras).toEqual(["Petróleo"]);
  });
});

describe("agruparCatedras", () => {
  it("junta las comisiones con los mismos docentes sin importar el orden", () => {
    const catedras = agruparCatedras([
      comision("CURSO 1 MARTES", ["A", "B"]),
      comision("CURSO 2", ["C"]),
      comision("CURSO 1 MIÉRCOLES", ["B", "A"])
    ]);

    expect(catedras).toEqual([
      {
        docentes: [
          { nombre: "A", rol: null },
          { nombre: "B", rol: null }
        ],
        comisiones: ["CURSO 1 MARTES", "CURSO 1 MIÉRCOLES"]
      },
      { docentes: [{ nombre: "C", rol: null }], comisiones: ["CURSO 2"] }
    ]);
  });

  it("separa las comisiones que comparten solo algunos docentes", () => {
    const catedras = agruparCatedras([comision("CURSO 1", ["A", "B"]), comision("CURSO 2", ["A"])]);

    expect(catedras).toHaveLength(2);
  });

  it("descarta las comisiones de condicionales y las que no tienen docentes", () => {
    const catedras = agruparCatedras([
      comision("CONDICIONALES", ["A", "B", "C"]),
      comision("Curso Único", []),
      comision("CURSO 1", ["A"])
    ]);

    expect(catedras).toEqual([{ docentes: [{ nombre: "A", rol: null }], comisiones: ["CURSO 1"] }]);
  });

  it("no repite a un docente listado dos veces en la misma comisión", () => {
    const [catedra] = agruparCatedras([comision("CURSO 1", ["A", "a"])]);

    expect(catedra?.docentes).toEqual([{ nombre: "A", rol: null }]);
  });
});
