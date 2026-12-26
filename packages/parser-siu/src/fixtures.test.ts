import type { Oferta } from "./tipos";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parsearOfertas } from "./parser";

const FIXTURES = [
  "civil-1C-2026",
  "industrial-1C-2026",
  "informatica-1C-2026",
  "informatica-2C-2026",
  "mecanica-1C-2026",
  "petroleo-2C-2025-y-1C-2026"
];

function leerFixture(nombre: string) {
  return readFileSync(new URL(`./fixtures/${nombre}.txt`, import.meta.url), "utf8");
}

function resumir(oferta: Oferta) {
  const comisiones = oferta.materias.flatMap((m) => m.comisiones);
  const subcomisiones = comisiones.flatMap((c) => c.subcomisiones);
  return {
    carrera: oferta.carrera,
    anio: oferta.cuatrimestre.anio,
    cuatrimestre: oferta.cuatrimestre.numero,
    materias: oferta.materias.length,
    comisiones: comisiones.length,
    subcomisiones: subcomisiones.length,
    clases: [...comisiones, ...subcomisiones].reduce((sum, c) => sum + c.clases.length, 0)
  };
}

describe("ofertas reales", () => {
  it.each([
    ["civil-1C-2026", "Ingeniería Civil", 2026, 1, 73, 183, 0, 407],
    ["industrial-1C-2026", "Ingeniería Industrial", 2026, 1, 57, 231, 0, 486],
    ["informatica-1C-2026", "Ingeniería en Informática", 2026, 1, 41, 166, 0, 359],
    ["informatica-2C-2026", "Ingeniería en Informática", 2026, 2, 43, 166, 59, 323],
    ["mecanica-1C-2026", "Ingeniería Mecánica", 2026, 1, 61, 246, 0, 461]
  ])("%s", (name, carrera, anio, cuatrimestre, materias, comisiones, subcomisiones, clases) => {
    const texto = readFileSync(new URL(`./fixtures/${name}.txt`, import.meta.url), "utf8");

    const ofertas = parsearOfertas(texto);
    const resumen = ofertas.map(resumir);

    expect(resumen).toEqual([
      { carrera, anio, cuatrimestre, materias, comisiones, subcomisiones, clases }
    ]);
  });

  it("petroleo-2C-2025-y-1C-2026", () => {
    const texto = readFileSync(
      new URL("./fixtures/petroleo-2C-2025-y-1C-2026.txt", import.meta.url),
      "utf8"
    );
    const carrera = "Ingeniería en Petróleo";

    const ofertas = parsearOfertas(texto);
    const resumen = ofertas.map(resumir);

    expect(resumen).toEqual([
      {
        carrera,
        anio: 2025,
        cuatrimestre: 2,
        materias: 44,
        comisiones: 160,
        subcomisiones: 0,
        clases: 358
      },
      {
        carrera,
        anio: 2026,
        cuatrimestre: 1,
        materias: 46,
        comisiones: 179,
        subcomisiones: 0,
        clases: 394
      }
    ]);
  });

  it("parsea una comisión con varias clases", () => {
    const texto = readFileSync(
      new URL("./fixtures/informatica-1C-2026.txt", import.meta.url),
      "utf8"
    );

    const [oferta] = parsearOfertas(texto);
    const algebra = oferta?.materias.find((m) => m.codigo === "CB002");

    expect(algebra?.nombre).toBe("ÁLGEBRA LINEAL");
    expect(algebra?.comisiones[0]).toEqual({
      nombre: "CURSO: 01A",
      campoDocentes: "publicado",
      docentes: [
        { nombre: "VARGAS GABRIELA", rol: "Profesor/a Adjunto/a" },
        { nombre: "PALACIOS PATRICIA ELIZABETH", rol: "Jefe/a Trabajos Practicos" },
        { nombre: "SOSA MARINA", rol: "Jefe/a Trabajos Practicos" }
      ],
      clases: [
        { tipo: "Teórica", dia: "Lunes", inicio: "09:00", fin: "11:00", aula: "403 - PC" },
        { tipo: "Práctica", dia: "Lunes", inicio: "11:00", fin: "13:00", aula: "403 - PC" },
        { tipo: "Teórica", dia: "Miércoles", inicio: "09:00", fin: "11:00", aula: "403 - PC" },
        { tipo: "Práctica", dia: "Miércoles", inicio: "11:00", fin: "13:00", aula: "403 - PC" }
      ],
      subcomisiones: []
    });
  });

  it("parsea una comisión sin horario definido (formato en una línea)", () => {
    const texto = readFileSync(new URL("./fixtures/mecanica-1C-2026.txt", import.meta.url), "utf8");

    const [oferta] = parsearOfertas(texto);
    const algebra = oferta?.materias.find((m) => m.codigo === "CB002");

    expect(algebra?.comisiones[0]).toEqual({
      nombre: "CONDICIONALES",
      campoDocentes: "publicado",
      docentes: [
        { nombre: "GIGOLA SILVIA VIVIANA", rol: "Profesor/a Adjunto/a" },
        { nombre: "GRYNBERG SEBASTIAN PABLO", rol: "Profesor/a Adjunto/a" },
        { nombre: "VARGAS GABRIELA", rol: "Profesor/a Adjunto/a" }
      ],
      clases: [],
      subcomisiones: []
    });
  });

  it("parsea una comisión sin docentes", () => {
    const texto = readFileSync(new URL("./fixtures/civil-1C-2026.txt", import.meta.url), "utf8");

    const [oferta] = parsearOfertas(texto);
    const materia = oferta?.materias.find((m) => m.codigo === "TA040");

    expect(materia?.comisiones[0]).toEqual({
      nombre: "CONDICIONALES",
      campoDocentes: "sin-docentes",
      docentes: [],
      clases: [],
      subcomisiones: []
    });
  });

  it("lee todas las listas de docentes de las ofertas de ejemplo", () => {
    const comisiones = FIXTURES.flatMap((nombre) => parsearOfertas(leerFixture(nombre)))
      .flatMap((o) => o.materias)
      .flatMap((m) => m.comisiones);

    const conCampoPropio = comisiones.flatMap((c) =>
      c.subcomisiones.length ? c.subcomisiones : c
    );

    expect(conCampoPropio.filter((c) => c.campoDocentes === "ausente")).toEqual([]);
  });

  it("lee lo mismo si el cupo y los docentes de las subcomisiones vienen en una sola línea", () => {
    const original = leerFixture("informatica-2C-2026");
    const enUnaLinea = original.replace(/^(Cupo \/ insc\.: .*)\n(Docentes: )/gm, "$1 $2");

    expect(enUnaLinea).not.toBe(original);
    expect(parsearOfertas(enUnaLinea)).toEqual(parsearOfertas(original));
  });

  it("ignora las observaciones de las comisiones", () => {
    const texto = readFileSync(new URL("./fixtures/civil-1C-2026.txt", import.meta.url), "utf8");

    const [oferta] = parsearOfertas(texto);
    const comisiones = oferta!.materias.flatMap((m) => m.comisiones);

    expect(JSON.stringify(comisiones)).not.toContain("Observaciones");
  });
});
