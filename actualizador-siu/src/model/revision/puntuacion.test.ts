import type { Candidato, DocenteEmparejado } from "@/model/docentes";
import { describe, expect, it, vi } from "vitest";
import {
  anotarProbabilidades,
  aplicarProbabilidades,
  clavePar,
  DOCENTE_NUEVO,
  MAX_PREGUNTAS,
  preseleccionar,
  puntuarPares,
  type Asistente,
  type PedidoPuntuacion,
  type Probabilidades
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
    asistente
      .mockClear()
      .mockResolvedValueOnce(pares.map(() => 0.9))
      .mockRejectedValueOnce(new Error("Sin respuesta"));
    await expect(puntuarPares(pedido, asistente)).rejects.toThrow("Sin respuesta");
  });
});

describe("anotarProbabilidades", () => {
  it("anota la probabilidad de cada candidato y la de que el docente sea nuevo", () => {
    const [anotado] = anotarProbabilidades(
      [nuevo("RUIZ MARIA", [candidato("d1"), candidato("d2")])],
      {
        [clavePar("RUIZ MARIA", "d1")]: 0.8,
        [clavePar("RUIZ MARIA", "d2")]: 0.1
      }
    );

    expect(anotado).toMatchObject({
      candidatos: [{ probabilidad: 0.8 }, { probabilidad: 0.1 }],
      probabilidadNuevo: expect.closeTo(0.2)
    });
  });

  it("no calcula la probabilidad de nuevo si falta o es inválida la de algún candidato", () => {
    const [anotado] = anotarProbabilidades(
      [nuevo("RUIZ MARIA", [candidato("d1"), candidato("d2")])],
      {
        [clavePar("RUIZ MARIA", "d1")]: 1.5,
        [clavePar("RUIZ MARIA", "d2")]: null
      }
    );

    expect(anotado).toMatchObject({
      candidatos: [{ probabilidad: undefined }, { probabilidad: undefined }],
      probabilidadNuevo: undefined
    });
  });

  it("conserva los candidatos en su orden", () => {
    const docentes = [nuevo("RUIZ MARIA", [candidato("d1", 0.4), candidato("d2")])];

    expect(
      codigos(anotarProbabilidades(docentes, { [clavePar("RUIZ MARIA", "d2")]: 0.9 }))
    ).toEqual([["d1", "d2"]]);
  });
});

describe("preseleccionar", () => {
  const docentes = [
    nuevo("RUIZ MARIA", [candidato("d1", 0.4), candidato("d2")]),
    nuevo("RUIZ JUAN", [candidato("d1")]),
    nuevo("PEREZ ANA", [])
  ];
  const respuestas = {
    [clavePar("RUIZ MARIA", "d1")]: 0.8,
    [clavePar("RUIZ MARIA", "d2")]: 0.7,
    [clavePar("RUIZ JUAN", "d1")]: 0.9
  };

  function preseleccionarCon(probabilidades: Probabilidades, selecciones?: Record<string, string>) {
    return preseleccionar("CB001", anotarProbabilidades(docentes, probabilidades), selecciones);
  }

  it("elige el candidato más probable sin repetirlo y propone nuevo cuando no hay candidatos", () => {
    expect(preseleccionarCon(respuestas)).toEqual({
      "RUIZ MARIA": "d2",
      "RUIZ JUAN": "d1",
      "PEREZ ANA": DOCENTE_NUEVO
    });
  });

  it("propone nuevo si ningún candidato es probable", () => {
    expect(
      preseleccionarCon({ ...respuestas, [clavePar("RUIZ JUAN", "d1")]: 0.2 })["RUIZ JUAN"]
    ).toBe(DOCENTE_NUEVO);
  });

  it.each([{}, { ...respuestas, [clavePar("RUIZ MARIA", "d2")]: null }])(
    "no preselecciona nada con una respuesta parcial, ni siquiera a los que no tienen candidatos",
    (parcial) => {
      expect(preseleccionarCon(parcial)).toEqual({});
    }
  );

  it("respeta las selecciones manuales y no propone nuevo solo por un conflicto", () => {
    expect(preseleccionarCon(respuestas, { "RUIZ MARIA": "d1" })).toEqual({
      "PEREZ ANA": DOCENTE_NUEVO
    });
  });
});

describe("aplicarProbabilidades", () => {
  it("sin probabilidades conserva los candidatos y deja todo pendiente", () => {
    const docentes = [nuevo("RUIZ MARIA", [candidato("d1")]), nuevo("PEREZ ANA", [])];

    const manual = aplicarProbabilidades("CB001", docentes, null);

    expect(codigos(manual.docentes)).toEqual([["d1"], []]);
    expect(manual.preseleccionados).toEqual({});
  });
});
