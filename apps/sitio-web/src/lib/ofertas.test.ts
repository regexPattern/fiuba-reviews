import { describe, expect, it } from "vitest";
import { parsearOfertas } from "@fiuba-reviews/parser-siu";
import { buscarOfertaIdentica, leerMetadataOferta, tieneMateriasDelPlan } from "./ofertas";

const ALGEBRA = `Actividad: ÁLGEBRA LINEAL (CB002)
Comisión: CURSO: 01A
Docentes: VARGAS GABRIELA (Profesor/a Adjunto/a)
Teórica\tLunes\t09:00 a 11:00\t403 - PC`;

const ANALISIS = `Actividad: ANÁLISIS MATEMÁTICO II (CB001)
Comisión: CURSO: 02
Docentes: SOSA MARINA (Profesor/a Adjunto/a)`;

const VERANO = `Período lectivo: 2026 - Cursos de Verano 2026-2027\n${ALGEBRA}`;
const SEGUNDO_2025 = `Período lectivo: 2025 - 2do Cuatrimestre\n${ALGEBRA}`;
const PRIMERO_2026 = `Período lectivo: 2026 - 1er Cuatrimestre\n${ANALISIS}`;

function crearContenido(carrera: string, ...bloques: string[]) {
  return [`Propuesta: ${carrera}`, ...bloques].join("\n");
}

function leerMaterias(...bloques: string[]) {
  return parsearOfertas(
    crearContenido("Ingeniería en Petróleo", "Período lectivo: 2026 - 1er Cuatrimestre", ...bloques)
  )[0]!.materias;
}

describe("leerMetadataOferta", () => {
  it.each([
    ["del más viejo al más nuevo", [SEGUNDO_2025, PRIMERO_2026]],
    ["del más nuevo al más viejo", [PRIMERO_2026, SEGUNDO_2025]],
    ["con verano al principio", [VERANO, SEGUNDO_2025, PRIMERO_2026]],
    ["con verano al final", [PRIMERO_2026, SEGUNDO_2025, VERANO]]
  ])("se queda con el último cuatrimestre: %s", (_orden, bloques) => {
    const lectura = leerMetadataOferta(crearContenido("Ingeniería en Petróleo", ...bloques));

    expect(lectura).toEqual({
      metadata: { carrera: "Ingeniería en Petróleo", cuatrimestre: { numero: 1, anio: 2026 } },
      materias: [expect.objectContaining({ codigo: "CB001" })]
    });
  });

  it("elige el segundo cuatrimestre entre dos del mismo año", () => {
    const segundo2026 = `Período lectivo: 2026 - 2do Cuatrimestre\n${ALGEBRA}`;
    const lectura = leerMetadataOferta(
      crearContenido("Ingeniería en Petróleo", segundo2026, PRIMERO_2026)
    );

    expect(lectura).toMatchObject({ metadata: { cuatrimestre: { numero: 2, anio: 2026 } } });
  });

  it("no tiene en cuenta un cuatrimestre más nuevo que no tiene materias", () => {
    const lectura = leerMetadataOferta(
      crearContenido(
        "Ingeniería en Petróleo",
        PRIMERO_2026,
        "Período lectivo: 2026 - 2do Cuatrimestre"
      )
    );

    expect(lectura).toMatchObject({ metadata: { cuatrimestre: { numero: 1, anio: 2026 } } });
  });

  it("rechaza una oferta con cuatrimestres pero sin materias", () => {
    const lectura = leerMetadataOferta(
      crearContenido("Ingeniería en Petróleo", VERANO, "Período lectivo: 2026 - 2do Cuatrimestre")
    );

    expect(lectura).toEqual({ error: expect.stringContaining("no tiene ninguna materia") });
  });

  it("no toma un bimestre como cuatrimestre", () => {
    const bimestre = `Período lectivo: 2026 - 3er Bimestre\n${ALGEBRA}`;

    expect(
      leerMetadataOferta(crearContenido("Ingeniería en Petróleo", SEGUNDO_2025, bimestre))
    ).toMatchObject({ metadata: { cuatrimestre: { numero: 2, anio: 2025 } } });
    expect(leerMetadataOferta(crearContenido("Ingeniería en Petróleo", bimestre))).toEqual({
      error: expect.stringContaining("No reconocemos")
    });
  });

  it("rechaza una oferta que solo tiene cursos de verano", () => {
    const lectura = leerMetadataOferta(crearContenido("Ingeniería en Informática", VERANO));

    expect(lectura).toEqual({ error: expect.stringContaining("cursos de verano") });
  });

  it("rechaza un texto que no es una oferta del SIU", () => {
    expect(leerMetadataOferta("hola")).toEqual({
      error: expect.stringContaining("No reconocemos")
    });
  });
});

describe("buscarOfertaIdentica", () => {
  const informatica = {
    carrera: "Ingeniería en Informática",
    contenido: crearContenido(
      "Ingeniería en Informática",
      SEGUNDO_2025,
      "Período lectivo: 2026 - 2do Cuatrimestre",
      ANALISIS,
      ALGEBRA
    )
  };

  it("encuentra la copia aunque sea de otro cuatrimestre y cambie el orden de las materias", () => {
    expect(buscarOfertaIdentica(leerMaterias(ALGEBRA, ANALISIS), [informatica])).toEqual({
      carrera: "Ingeniería en Informática",
      cuatrimestre: { numero: 2, anio: 2026 }
    });
  });

  it("no toma como copia una oferta que solo comparte algunas materias", () => {
    expect(buscarOfertaIdentica(leerMaterias(ANALISIS), [informatica])).toBeNull();
  });

  it("no toma como copia una oferta con las mismas materias y otras comisiones", () => {
    const otraComision = ALGEBRA.replace("01A", "01B");

    expect(buscarOfertaIdentica(leerMaterias(otraComision, ANALISIS), [informatica])).toBeNull();
  });
});

describe("tieneMateriasDelPlan", () => {
  it("alcanza con que una materia esté en el plan", () => {
    const plan = [{ codigo: "CB002", nombre: "Álgebra Lineal" }];

    expect(tieneMateriasDelPlan(leerMaterias(ALGEBRA, ANALISIS), plan)).toBe(true);
  });

  it("detecta que ninguna materia está en el plan", () => {
    const plan = [{ codigo: "TA045", nombre: "Otra materia" }];

    expect(tieneMateriasDelPlan(leerMaterias(ALGEBRA, ANALISIS), plan)).toBe(false);
  });

  it("reconoce por el nombre a las materias no identificadas del plan", () => {
    const plan = [{ codigo: "XX001", nombre: "Algebra  lineal" }];

    expect(tieneMateriasDelPlan(leerMaterias(ALGEBRA), plan)).toBe(true);
  });

  it("no compara por nombre las materias del plan que ya tienen código", () => {
    const plan = [{ codigo: "TA001", nombre: "Álgebra Lineal" }];

    expect(tieneMateriasDelPlan(leerMaterias(ALGEBRA), plan)).toBe(false);
  });
});
