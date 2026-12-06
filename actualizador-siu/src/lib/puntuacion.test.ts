import type { Candidato, DocenteEmparejado } from "./docentes";
import { describe, expect, it, vi } from "vitest";
import {
  aplicarProbabilidades,
  clavePar,
  DOCENTE_NUEVO,
  MAX_PREGUNTAS,
  puntuarPares,
  type Asistente,
  type PedidoPuntuacion
} from "./puntuacion";

function candidato(codigo: string, puntaje = 1, codigoMateria = "CB001"): Candidato {
  return { codigo, nombre: codigo, nombreSiu: null, codigoMateria, puntaje };
}

function nuevo(nombreSiu: string, candidatos: Candidato[]): DocenteEmparejado {
  return { nombreSiu, rol: null, rolesSiu: [], estado: "nuevo", candidatos };
}

function codigos(docentes: DocenteEmparejado[]) {
  return docentes.map((d) => (d.estado === "nuevo" ? d.candidatos.map((c) => c.codigo) : []));
}

describe("puntuarPares", () => {
  it("parte los pares en tandas que entran en un request y devuelve la probabilidad de cada uno", async () => {
    const pares = Array.from({ length: MAX_PREGUNTAS + 1 }, (_, i) => ({
      nombreSiu: "RUIZ MARIA",
      rolesSiu: [],
      candidato: { ...candidato(`d${i}`), nombreSiu: null, colegas: [], menciones: [] }
    }));
    const pedido: PedidoPuntuacion = {
      materia: { codigo: "CB001", nombre: "Materia" },
      docentesSiu: ["RUIZ MARIA"],
      pares
    };
    const asistente = vi.fn<Asistente>(async ({ pares }) =>
      pares.map((_, i) => (i === 0 ? null : 0.5))
    );

    const probabilidades = await puntuarPares(pedido, asistente);

    expect(asistente.mock.calls.map(([p]) => p.pares.length)).toEqual([MAX_PREGUNTAS, 1]);
    expect(asistente.mock.calls[1]?.[0].docentesSiu).toEqual(["RUIZ MARIA"]);
    expect(probabilidades[clavePar("RUIZ MARIA", "d0")]).toBeNull();
    expect(probabilidades[clavePar("RUIZ MARIA", "d1")]).toBe(0.5);
    expect(probabilidades[clavePar("RUIZ MARIA", `d${MAX_PREGUNTAS}`)]).toBeNull();
  });
});

describe("aplicarProbabilidades", () => {
  it("ordena por probabilidad sin descartar los improbables y preselecciona el único muy probable", () => {
    const { docentes, preseleccionados } = aplicarProbabilidades(
      "CB001",
      [nuevo("RUIZ MARIA", [candidato("d1"), candidato("d2"), candidato("d3")])],
      {
        [clavePar("RUIZ MARIA", "d1")]: 0.4,
        [clavePar("RUIZ MARIA", "d2")]: 0.95,
        [clavePar("RUIZ MARIA", "d3")]: 0.1
      }
    );
    expect(codigos(docentes)).toEqual([["d2", "d1", "d3"]]);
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

  it("preselecciona docente nuevo si es muy probable que no sea ningún candidato", () => {
    const { docentes, preseleccionados } = aplicarProbabilidades(
      "CB001",
      [nuevo("RUIZ MARIA", [candidato("d1"), candidato("d2")])],
      { [clavePar("RUIZ MARIA", "d1")]: 0.05, [clavePar("RUIZ MARIA", "d2")]: 0.02 }
    );
    expect(codigos(docentes)).toEqual([["d1", "d2"]]);
    expect(docentes[0]).toMatchObject({ probabilidadNuevo: 0.95 });
    expect(preseleccionados).toEqual({ "RUIZ MARIA": DOCENTE_NUEVO });
  });

  it("no preselecciona docente nuevo si algún candidato es dudoso", () => {
    const { docentes, preseleccionados } = aplicarProbabilidades(
      "CB001",
      [nuevo("RUIZ MARIA", [candidato("d1"), candidato("d2")])],
      { [clavePar("RUIZ MARIA", "d1")]: 0.05, [clavePar("RUIZ MARIA", "d2")]: 0.3 }
    );
    expect(docentes[0]).toMatchObject({ probabilidadNuevo: 0.7 });
    expect(preseleccionados).toEqual({});
  });

  it("no preselecciona docente nuevo si falta la respuesta de algún candidato", () => {
    const { docentes, preseleccionados } = aplicarProbabilidades(
      "CB001",
      [nuevo("RUIZ MARIA", [candidato("d1"), candidato("d2")])],
      { [clavePar("RUIZ MARIA", "d1")]: 0.01, [clavePar("RUIZ MARIA", "d2")]: null }
    );
    expect(docentes[0]).toMatchObject({ probabilidadNuevo: undefined });
    expect(preseleccionados).toEqual({});
  });

  it("preselecciona docente nuevo a los que no tienen candidatos solo después de resolver", () => {
    const docentes = [nuevo("RUIZ MARIA", [])];
    expect(aplicarProbabilidades("CB001", docentes, {}).preseleccionados).toEqual({
      "RUIZ MARIA": DOCENTE_NUEVO
    });
    expect(aplicarProbabilidades("CB001", docentes, null).preseleccionados).toEqual({});
  });

  describe("con el respaldo de la cátedra", () => {
    const respaldado = (codigo: string, puntaje = 1) => ({
      ...candidato(codigo, puntaje),
      colegas: ["PEREZ JUAN"]
    });

    it("lo ordena primero, pero solo lo preselecciona al resolver", () => {
      const docentes = [nuevo("GONZALEZ RAFAEL", [candidato("d1"), respaldado("d2")])];
      const sinResolver = aplicarProbabilidades("CB001", docentes, null);
      expect(codigos(sinResolver.docentes)).toEqual([["d2", "d1"]]);
      expect(sinResolver.preseleccionados).toEqual({});
      expect(aplicarProbabilidades("CB001", docentes, {}).preseleccionados).toEqual({
        "GONZALEZ RAFAEL": "d2"
      });
    });

    it("no lo respalda si el nombre no se parece lo suficiente, pero lo muestra", () => {
      const { docentes, preseleccionados } = aplicarProbabilidades(
        "CB001",
        [nuevo("GONZALEZ RAFAEL", [respaldado("d1", 0.4)])],
        {}
      );
      expect(codigos(docentes)).toEqual([["d1"]]);
      expect(preseleccionados).toEqual({});
    });

    it("no preselecciona si respalda a dos candidatos del mismo docente", () => {
      const { preseleccionados } = aplicarProbabilidades(
        "CB001",
        [nuevo("GONZALEZ RAFAEL", [respaldado("d1"), respaldado("d2")])],
        {}
      );
      expect(preseleccionados).toEqual({});
    });

    it("la API lo refuerza con una probabilidad intermedia y lo veta con una baja", () => {
      const docentes = [nuevo("GONZALEZ RAFAEL", [respaldado("d1")])];
      const clave = clavePar("GONZALEZ RAFAEL", "d1");
      expect(aplicarProbabilidades("CB001", docentes, { [clave]: 0.6 }).preseleccionados).toEqual({
        "GONZALEZ RAFAEL": "d1"
      });
      expect(aplicarProbabilidades("CB001", docentes, { [clave]: 0.05 }).preseleccionados).toEqual(
        {}
      );
    });
  });

  it("entre varios muy probables, prefiere el nombre de la base más parecido al de la materia", () => {
    const er = { ...candidato("er"), nombre: "Er", nombreSiu: "er maria gabriela" };
    const groer = { ...candidato("groer", 1, "61.08"), nombre: "Gröer" };
    const { preseleccionados } = aplicarProbabilidades(
      "CB002",
      [nuevo("GRÖER MARIA GABRIELA", [{ ...er, codigoMateria: "CB002" }, groer])],
      {
        [clavePar("GRÖER MARIA GABRIELA", "er")]: 0.99,
        [clavePar("GRÖER MARIA GABRIELA", "groer")]: 0.99
      }
    );
    expect(preseleccionados).toEqual({ "GRÖER MARIA GABRIELA": "groer" });
  });

  it("muestra los poco parecidos solo si la API los cree probables", () => {
    const { docentes } = aplicarProbabilidades(
      "CB001",
      [nuevo("RUIZ MARIA", [candidato("d1", 0.4), candidato("d2", 0.4)])],
      { [clavePar("RUIZ MARIA", "d1")]: 0, [clavePar("RUIZ MARIA", "d2")]: 0.5 }
    );
    expect(codigos(docentes)).toEqual([["d2"]]);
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
