import type { DocenteEmparejado, MateriaEnRevision } from "./docentes";
import { describe, expect, it } from "vitest";
import { filtrarReasignaciones, leerProgreso, restaurarElegidos } from "./progreso";
import { DOCENTE_NUEVO } from "./puntuacion";

const candidato = (codigo: string) => ({
  codigo,
  nombre: codigo,
  nombreSiu: null,
  codigoMateria: "TA001",
  puntaje: 1
});
const nuevo = (nombreSiu: string, ...candidatos: string[]): DocenteEmparejado => ({
  nombreSiu,
  rol: null,
  rolesSiu: [],
  estado: "nuevo",
  candidatos: candidatos.map(candidato)
});
const registrado = (nombreSiu: string, codigo: string): DocenteEmparejado => ({
  nombreSiu,
  rol: null,
  rolesSiu: [],
  estado: "registrado",
  docente: { codigo, nombre: codigo, nombreSiu, codigoMateria: "TA001" }
});
const materia = (codigo: string, ...docentes: DocenteEmparejado[]) =>
  ({ codigo, docentes }) as unknown as MateriaEnRevision;

describe("restaurarElegidos", () => {
  it("conserva los candidatos y los docentes nuevos elegidos", () => {
    const materias = [materia("TA001", nuevo("PEREZ JUAN", "d1"), nuevo("GOMEZ ANA", "d2"))];
    const elegidos = { TA001: { "PEREZ JUAN": "d1", "GOMEZ ANA": DOCENTE_NUEVO } };
    expect(restaurarElegidos(materias, elegidos)).toEqual(elegidos);
  });

  it("descarta lo que ya no corresponde a un docente pendiente o a uno de sus candidatos", () => {
    const materias = [materia("TA001", nuevo("PEREZ JUAN", "d1"), registrado("GOMEZ ANA", "d2"))];
    const elegidos = {
      TA001: { "PEREZ JUAN": "d9", "GOMEZ ANA": "d2", "LOPEZ LUIS": DOCENTE_NUEVO },
      TA999: { "PEREZ JUAN": "d1" }
    };
    expect(restaurarElegidos(materias, elegidos)).toEqual({});
  });

  it("descarta las elecciones que repiten un docente ya usado en la materia", () => {
    const materias = [
      materia(
        "TA001",
        registrado("GOMEZ ANA", "d2"),
        nuevo("PEREZ JUAN", "d1", "d2"),
        nuevo("PEREZ J", "d1")
      )
    ];
    const elegidos = { TA001: { "PEREZ JUAN": "d2", "PEREZ J": "d1" } };
    expect(restaurarElegidos(materias, elegidos)).toEqual({ TA001: { "PEREZ J": "d1" } });
  });
});

describe("leerProgreso", () => {
  it("devuelve un progreso vacío si lo guardado no se puede leer", () => {
    const vacio = { elegidos: {}, reasignaciones: {}, nombres: {}, probabilidades: {} };
    expect(leerProgreso(null)).toEqual(vacio);
    expect(leerProgreso("{")).toEqual(vacio);
    expect(leerProgreso('{"elegidos": 1}')).toEqual(vacio);
  });
});

describe("filtrarReasignaciones", () => {
  it("descarta las reasignaciones confirmadas para otra elección", () => {
    const elegidos = { TA001: { "PEREZ JUAN": "d1", "GOMEZ ANA": "d3" } };
    const reasignaciones = {
      TA001: { "PEREZ JUAN": "d1", "GOMEZ ANA": "d2" },
      TA002: { "LOPEZ LUIS": DOCENTE_NUEVO }
    };
    expect(filtrarReasignaciones(elegidos, reasignaciones)).toEqual({
      TA001: { "PEREZ JUAN": "d1" }
    });
  });
});
