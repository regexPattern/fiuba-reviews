import type { Candidato, DocenteEmparejado } from "./docentes";
import { describe, expect, it, vi } from "vitest";
import {
  aplicarProbabilidades,
  clavePar,
  MAX_PREGUNTAS,
  puntuarPares,
  type Decidir,
  type PedidoPuntuacion
} from "./puntuacion";

function candidato(codigo: string, puntaje = 1, codigoMateria = "CB001"): Candidato {
  return { codigo, nombre: codigo, nombreSiu: null, codigoMateria, puntaje };
}

function nuevo(nombreSiu: string, candidatos: Candidato[]): DocenteEmparejado {
  return { nombreSiu, rol: null, rolesSiu: [], estado: "nuevo", candidatos };
}

function registrado(nombreSiu: string, candidatos: Candidato[]): DocenteEmparejado {
  const [docente] = candidatos;
  if (!docente) throw new Error("Falta el docente vinculado.");
  return { nombreSiu, rol: null, rolesSiu: [], estado: "registrado", docente, candidatos };
}

function codigos(docentes: DocenteEmparejado[]) {
  return docentes.map((d) => d.candidatos.map((c) => c.codigo));
}

describe("puntuarPares", () => {
  it("parte los pares en tandas que entran en un request y devuelve la probabilidad de cada uno", async () => {
    const pares = Array.from({ length: MAX_PREGUNTAS + 1 }, (_, i) => ({
      nombreSiu: "RUIZ MARIA",
      rolesSiu: [],
      candidato: { ...candidato(`d${i}`), nombreSiu: null }
    }));
    const pedido: PedidoPuntuacion = {
      materia: { codigo: "CB001", nombre: "Materia" },
      docentesSiu: ["RUIZ MARIA"],
      pares
    };
    const decidir = vi.fn<Decidir>(async ({ pares }) =>
      pares.map((_, i) => (i === 0 ? null : 0.5))
    );

    const probabilidades = await puntuarPares(pedido, decidir);

    expect(decidir.mock.calls.map(([p]) => p.pares.length)).toEqual([MAX_PREGUNTAS, 1]);
    expect(decidir.mock.calls[1]?.[0].docentesSiu).toEqual(["RUIZ MARIA"]);
    expect(probabilidades[clavePar("RUIZ MARIA", "d0")]).toBeNull();
    expect(probabilidades[clavePar("RUIZ MARIA", "d1")]).toBe(0.5);
    expect(probabilidades[clavePar("RUIZ MARIA", `d${MAX_PREGUNTAS}`)]).toBeNull();
  });
});

describe("aplicarProbabilidades", () => {
  it("ordena por probabilidad, descarta los improbables y preselecciona el único muy probable", () => {
    const { docentes, preseleccionados } = aplicarProbabilidades(
      "CB001",
      [nuevo("RUIZ MARIA", [candidato("d1"), candidato("d2"), candidato("d3")])],
      {
        [clavePar("RUIZ MARIA", "d1")]: 0.4,
        [clavePar("RUIZ MARIA", "d2")]: 0.95,
        [clavePar("RUIZ MARIA", "d3")]: 0.1
      }
    );
    expect(codigos(docentes)).toEqual([["d2", "d1"]]);
    expect(preseleccionados).toEqual({ "RUIZ MARIA": "d2" });
  });

  it("no preselecciona si un docente tiene dos candidatos muy probables", () => {
    const { preseleccionados } = aplicarProbabilidades(
      "CB001",
      [nuevo("RUIZ MARIA", [candidato("d1"), candidato("d2")])],
      { [clavePar("RUIZ MARIA", "d1")]: 0.95, [clavePar("RUIZ MARIA", "d2")]: 0.92 }
    );
    expect(preseleccionados).toEqual({});
  });

  it("entre varios muy probables, preselecciona el único de la materia", () => {
    const { preseleccionados } = aplicarProbabilidades(
      "CB001",
      [nuevo("RUIZ MARIA", [candidato("d1", 1, "61.03"), candidato("d2")])],
      { [clavePar("RUIZ MARIA", "d1")]: 0.98, [clavePar("RUIZ MARIA", "d2")]: 0.92 }
    );
    expect(preseleccionados).toEqual({ "RUIZ MARIA": "d2" });
  });

  it("no preselecciona un candidato muy probable para dos docentes", () => {
    const { preseleccionados } = aplicarProbabilidades(
      "CB001",
      [nuevo("NUÑEZ NATALIA", [candidato("d1")]), nuevo("NUÑEZ RODRIGO", [candidato("d1")])],
      { [clavePar("NUÑEZ NATALIA", "d1")]: 0.95, [clavePar("NUÑEZ RODRIGO", "d1")]: 0.91 }
    );
    expect(preseleccionados).toEqual({});
  });

  it("sin probabilidades deja los candidatos más parecidos por nombre y no preselecciona", () => {
    const { docentes, preseleccionados } = aplicarProbabilidades(
      "CB001",
      [nuevo("RUIZ MARIA", [candidato("d1", 1), candidato("d2", 0.4)])],
      null
    );
    expect(codigos(docentes)).toEqual([["d1"]]);
    expect(preseleccionados).toEqual({});
  });

  it("deja primero al docente vinculado de un registrado aunque sea improbable", () => {
    const { docentes } = aplicarProbabilidades(
      "CB001",
      [registrado("RUIZ MARIA", [candidato("d1"), candidato("d2")])],
      { [clavePar("RUIZ MARIA", "d1")]: 0.05, [clavePar("RUIZ MARIA", "d2")]: 0.95 }
    );
    expect(codigos(docentes)).toEqual([["d1", "d2"]]);
  });

  it("no preselecciona un docente vinculado a un registrado ni elige por un registrado", () => {
    const { preseleccionados } = aplicarProbabilidades(
      "CB001",
      [
        registrado("SOSA MARINA", [candidato("d1"), candidato("d2")]),
        nuevo("SOSA MARIA", [candidato("d1")])
      ],
      {
        [clavePar("SOSA MARINA", "d1")]: 0.1,
        [clavePar("SOSA MARINA", "d2")]: 0.95,
        [clavePar("SOSA MARIA", "d1")]: 0.95
      }
    );
    expect(preseleccionados).toEqual({});
  });

  it("trata un par sin respuesta como si no hubiera probabilidad", () => {
    const { docentes } = aplicarProbabilidades(
      "CB001",
      [nuevo("RUIZ MARIA", [candidato("d1", 1), candidato("d2", 0.4), candidato("d3")])],
      {
        [clavePar("RUIZ MARIA", "d1")]: null,
        [clavePar("RUIZ MARIA", "d2")]: null,
        [clavePar("RUIZ MARIA", "d3")]: 0.3
      }
    );
    expect(codigos(docentes)).toEqual([["d3", "d1"]]);
  });
});
