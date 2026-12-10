import type { Candidato, DocenteEmparejado } from "@/model/docentes";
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
    asistente
      .mockClear()
      .mockResolvedValueOnce(pares.map(() => 0.9))
      .mockRejectedValueOnce(new Error("Sin respuesta"));
    await expect(puntuarPares(pedido, asistente)).rejects.toThrow("Sin respuesta");
  });
});

describe("aplicarProbabilidades", () => {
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

  it("en modo manual conserva todos los candidatos en orden y deja todo pendiente", () => {
    const manual = aplicarProbabilidades("CB001", docentes, null);
    expect(codigos(manual.docentes)).toEqual([["d1", "d2"], ["d1"], []]);
    expect(manual.preseleccionados).toEqual({});
  });

  it("elige sin repetir candidatos ni reordenarlos y propone nuevo cuando no hay candidatos", () => {
    const resultado = aplicarProbabilidades("CB001", docentes, respuestas);
    expect(codigos(resultado.docentes)).toEqual(codigos(docentes));
    expect(resultado.preseleccionados).toEqual({
      "RUIZ MARIA": "d2",
      "RUIZ JUAN": "d1",
      "PEREZ ANA": DOCENTE_NUEVO
    });
  });

  it("elige nuevo si ningún candidato es probable, sin ocultarlos", () => {
    const resultado = aplicarProbabilidades("CB001", docentes, {
      ...respuestas,
      [clavePar("RUIZ MARIA", "d1")]: 0.01,
      [clavePar("RUIZ JUAN", "d1")]: 0.2
    });
    expect(resultado.preseleccionados["RUIZ JUAN"]).toBe(DOCENTE_NUEVO);
    expect(codigos(resultado.docentes)).toEqual(codigos(docentes));
  });

  it.each([{}, { ...respuestas, [clavePar("RUIZ MARIA", "d2")]: null }])(
    "una respuesta parcial no genera selecciones, ni siquiera para los que no tienen candidatos",
    (parcial) => {
      expect(aplicarProbabilidades("CB001", docentes, parcial).preseleccionados).toEqual({});
    }
  );

  it("respeta asignaciones manuales y no propone nuevo solo por un conflicto", () => {
    expect(
      aplicarProbabilidades("CB001", docentes, respuestas, {
        "RUIZ MARIA": "d1"
      }).preseleccionados
    ).toEqual({ "PEREZ ANA": DOCENTE_NUEVO });
  });
});
