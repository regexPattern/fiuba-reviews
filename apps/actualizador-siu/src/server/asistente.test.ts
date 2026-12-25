import type { Partes } from "@/model/revision/nombres-generados";
import { describe, expect, it, vi } from "vitest";
import { clavePar, type PedidoPuntuacion } from "@/model/revision/puntuacion";
import { generarNombresDocentes, puntuarDocentes, type ClienteOpenAI } from "./asistente";
import { getComentariosDocentes } from "./db/queries/docentes";

vi.mock("./db/queries/docentes", () => ({
  getComentariosDocentes: vi.fn(async () => new Map())
}));

function pedidoConPares(cantidad: number): PedidoPuntuacion {
  return {
    materia: { codigo: "CB001", nombre: "Análisis Matemático II" },
    docentesSiu: ["RUIZ MARIA"],
    pares: Array.from({ length: cantidad }, (_, i) => ({
      nombreSiu: "RUIZ MARIA",
      rolesSiu: ["Titular"],
      candidato: {
        codigo: `d${i}`,
        nombre: `Docente ${i}`,
        nombreSiu: null,
        codigoMateria: "CB001",
        colegas: [],
        menciones: []
      }
    }))
  };
}

function respuestaEleccion(name: string, elegida: string, opciones: string[], probabilidad = 0.95) {
  return {
    type: "choice" as const,
    name,
    choice: elegida,
    confidence: probabilidad,
    probabilities: opciones.map((value) => ({
      value,
      probability: value === elegida ? probabilidad : (1 - probabilidad) / (opciones.length - 1)
    }))
  };
}

function formatearTanda(input: string) {
  const tanda = JSON.parse(input) as Partes[];
  return {
    output_parsed: {
      nombres: tanda.map(({ apellidos, nombres }) => ({
        apellidos: apellidos
          .split(" ")
          .map((p) => (p === "PEREZ" ? "Pérez" : `${p[0]}${p.slice(1).toLowerCase()}`))
          .join(" "),
        nombres: nombres
          .split(" ")
          .filter(Boolean)
          .map((p) => (p === "MARIA" ? "María" : `${p[0]}${p.slice(1).toLowerCase()}`))
          .join(" ")
      }))
    }
  };
}

function crearClienteMock(
  overrides?: Partial<{
    decisionsCreate: ClienteOpenAI["decisions"]["create"];
    responsesParse: ClienteOpenAI["responses"]["parse"];
  }>
) {
  const decisionsCreate = vi.fn<ClienteOpenAI["decisions"]["create"]>(
    overrides?.decisionsCreate ?? (async () => ({ answers: [] }))
  );
  const responsesParse = vi.fn<ClienteOpenAI["responses"]["parse"]>(
    overrides?.responsesParse ?? (async ({ input }) => formatearTanda(input))
  );
  const cliente: ClienteOpenAI = {
    decisions: { create: decisionsCreate },
    responses: { parse: responsesParse }
  };
  return { cliente, decisionsCreate, responsesParse };
}

describe("puntuarDocentes", () => {
  it("divide más de 400 pares en tandas, alinea respuestas por nombre y convierte rechazos en null", async () => {
    const { cliente, decisionsCreate } = crearClienteMock({
      decisionsCreate: async ({ questions }) => {
        const answers = questions
          .map((pregunta, i) => {
            if (i === 0) {
              return { type: "refusal" as const, name: pregunta.name ?? null };
            }
            if (i === 1) {
              return {
                type: "score" as const,
                name: pregunta.name ?? null,
                score: 4,
                confidence: 0.9,
                probabilities: []
              };
            }
            return {
              type: "predicate" as const,
              name: pregunta.name ?? null,
              probability: 0.75
            };
          })
          .reverse();
        return { answers };
      }
    });

    const probabilidades = await puntuarDocentes(pedidoConPares(401), cliente);

    expect(decisionsCreate.mock.calls.map(([body]) => body.questions.length)).toEqual([400, 1]);
    expect(probabilidades[clavePar("RUIZ MARIA", "d0")]).toBeNull();
    expect(probabilidades[clavePar("RUIZ MARIA", "d1")]).toBeNull();
    expect(probabilidades[clavePar("RUIZ MARIA", "d2")]).toBe(0.75);
    expect(probabilidades[clavePar("RUIZ MARIA", "d400")]).toBeNull();
  });

  it("propaga el error si falla alguna tanda", async () => {
    const { cliente, decisionsCreate } = crearClienteMock();
    decisionsCreate
      .mockResolvedValueOnce({
        answers: Array.from({ length: 400 }, (_, i) => ({
          type: "predicate" as const,
          name: `par_${i}`,
          probability: 0.9
        }))
      })
      .mockRejectedValueOnce(new Error("Sin respuesta"));

    await expect(puntuarDocentes(pedidoConPares(401), cliente)).rejects.toThrow("Sin respuesta");
  });
});

describe("generarNombresDocentes", () => {
  it("usa solo las posibles menciones de cada docente para elegir y formatear su nombre", async () => {
    const { cliente, decisionsCreate, responsesParse } = crearClienteMock();
    vi.mocked(getComentariosDocentes).mockResolvedValueOnce(
      new Map([
        ["d1", [{ contenido: "Muy claro Pérez." }]],
        ["d2", [{ contenido: "Vero explica bien." }, { contenido: "Se aprende mucho." }]],
        ["d3", [{ contenido: "Otra vez con Vero." }]]
      ])
    );

    await generarNombresDocentes(
      {
        nombresSiu: ["PEREZ JUAN", "pastor veronica estela", "RUIZ ANA MARIA", "SOSA MARINA"],
        codigosPorNombreSiu: {
          "PEREZ JUAN": "d1",
          "pastor veronica estela": "d2",
          "RUIZ ANA MARIA": "d3"
        }
      },
      cliente
    );

    expect(getComentariosDocentes).toHaveBeenCalledWith(["d1", "d2", "d3"]);
    const conMenciones = [
      { type: "input_text", text: expect.stringContaining("PASTOR VERONICA ESTELA") },
      { type: "input_json", data: { menciones: ["Vero explica bien."] } }
    ];
    expect(decisionsCreate.mock.calls[0]![0].questions.map((q) => q.instructions)).toEqual([
      conMenciones,
      conMenciones,
      expect.stringContaining("RUIZ ANA MARIA"),
      expect.stringContaining("RUIZ ANA MARIA")
    ]);
    expect(JSON.parse(responsesParse.mock.calls[0]![0].input)).toEqual([
      { apellidos: "PEREZ", nombres: "JUAN", menciones: ["Muy claro Pérez."] },
      { apellidos: "PASTOR", nombres: "VERONICA ESTELA", menciones: ["Vero explica bien."] },
      { apellidos: "RUIZ", nombres: "ANA MARIA" },
      { apellidos: "SOSA", nombres: "MARINA" }
    ]);
  });

  it("omite el contexto en ambos pedidos cuando los comentarios no tienen menciones", async () => {
    const { cliente, decisionsCreate, responsesParse } = crearClienteMock();
    vi.mocked(getComentariosDocentes).mockResolvedValueOnce(
      new Map([["d1", [{ contenido: "Muy buena clase." }]]])
    );

    await generarNombresDocentes(
      {
        nombresSiu: ["PEREZ JUAN CARLOS"],
        codigosPorNombreSiu: { "PEREZ JUAN CARLOS": "d1" }
      },
      cliente
    );

    expect(JSON.stringify(decisionsCreate.mock.calls[0]![0])).not.toContain("menciones");
    expect(responsesParse.mock.calls[0]![0].instructions).not.toContain("menciones");
    expect(JSON.parse(responsesParse.mock.calls[0]![0].input)).toEqual([
      { apellidos: "PEREZ", nombres: "JUAN CARLOS" }
    ]);
  });

  it("alinea respuestas desordenadas por nombre y probabilidades por valor", async () => {
    const { cliente, decisionsCreate, responsesParse } = crearClienteMock({
      decisionsCreate: async () => ({
        answers: [
          {
            type: "choice",
            name: "nombre_0",
            choice: "MARIA",
            confidence: 0.95,
            probabilities: [
              { value: "MARIA", probability: 0.95 },
              { value: "GOMEZ", probability: 0.05 }
            ]
          },
          {
            type: "choice",
            name: "apellido_0",
            choice: "PEREZ",
            confidence: 0.9,
            probabilities: [
              { value: "PEREZ GOMEZ", probability: 0.1 },
              { value: "PEREZ", probability: 0.9 }
            ]
          }
        ]
      })
    });

    const resultado = await generarNombresDocentes(
      { nombresSiu: ["PEREZ JUAN", "PEREZ GOMEZ MARIA"] },
      cliente
    );

    expect(decisionsCreate).toHaveBeenCalledTimes(1);
    expect(decisionsCreate.mock.calls[0]?.[0].questions.map((q) => q.name)).toEqual([
      "apellido_0",
      "nombre_0"
    ]);
    expect(responsesParse).toHaveBeenCalledTimes(1);
    expect(resultado["PEREZ JUAN"]).toEqual({
      nombre: { apellidos: "Pérez", nombres: "Juan" },
      confianza: 1,
      motivos: []
    });
    expect(resultado["PEREZ GOMEZ MARIA"]).toEqual({
      nombre: { apellidos: "Pérez", nombres: "María" },
      confianza: expect.closeTo(0.855),
      motivos: []
    });
  });

  it("divide más de 200 nombres ambiguos para decidir partes y más de 100 para formatear", async () => {
    const nombresSiu = Array.from({ length: 201 }, (_, i) => `PEREZ GOMEZ MARIA${i}`);
    const { cliente, decisionsCreate, responsesParse } = crearClienteMock({
      decisionsCreate: async ({ questions }) => ({
        answers: questions.map((pregunta) => {
          const opciones =
            pregunta.type === "choice" ? pregunta.choices.map((c) => String(c.value)) : [];
          const elegida = pregunta.name?.startsWith("apellido_")
            ? opciones[0]!
            : opciones[opciones.length - 1]!;
          return respuestaEleccion(pregunta.name ?? "", elegida, opciones);
        })
      })
    });

    const resultado = await generarNombresDocentes({ nombresSiu }, cliente);

    expect(decisionsCreate.mock.calls.map(([body]) => body.questions.length)).toEqual([400, 2]);
    expect(
      responsesParse.mock.calls.map(([body]) => (JSON.parse(body.input) as Partes[]).length)
    ).toEqual([100, 100, 1]);
    expect(resultado["PEREZ GOMEZ MARIA200"]).toEqual({
      nombre: { apellidos: "Pérez", nombres: "Maria200" },
      confianza: expect.closeTo(0.9025),
      motivos: []
    });
  });

  it("recurre a la regla si falta una respuesta o no es de tipo choice", async () => {
    const { cliente } = crearClienteMock({
      decisionsCreate: async () => ({
        answers: [
          { type: "refusal", name: "apellido_0" },
          respuestaEleccion("nombre_0", "MARIA", ["IORIO", "IORIO MARIA", "MARIA"]),
          respuestaEleccion("apellido_1", "PEREZ", ["PEREZ", "PEREZ JUAN"])
        ]
      })
    });

    const resultado = await generarNombresDocentes(
      { nombresSiu: ["DI IORIO MARIA", "PEREZ JUAN CARLOS"] },
      cliente
    );

    expect(resultado["DI IORIO MARIA"]).toEqual({
      nombre: { apellidos: "Di Iorio", nombres: "María" },
      confianza: null,
      motivos: ["por-regla"]
    });
    expect(resultado["PEREZ JUAN CARLOS"]).toEqual({
      nombre: { apellidos: "Pérez", nombres: "Juan Carlos" },
      confianza: null,
      motivos: ["por-regla"]
    });
  });

  it("capitaliza localmente y marca sin-formato si el formateador devuelve distinta cantidad o null", async () => {
    const nombresSiu = Array.from({ length: 101 }, (_, i) => `PEREZ JUAN${i}`);
    const { cliente, responsesParse } = crearClienteMock();
    responsesParse
      .mockResolvedValueOnce({
        output_parsed: { nombres: [{ apellidos: "Pérez", nombres: "Juan0" }] }
      })
      .mockResolvedValueOnce({ output_parsed: null });

    const resultado = await generarNombresDocentes({ nombresSiu }, cliente);

    expect(resultado["PEREZ JUAN0"]).toEqual({
      nombre: { apellidos: "Perez", nombres: "Juan0" },
      confianza: 1,
      motivos: ["sin-formato"]
    });
    expect(resultado["PEREZ JUAN100"]).toEqual({
      nombre: { apellidos: "Perez", nombres: "Juan100" },
      confianza: 1,
      motivos: ["sin-formato"]
    });
  });
});
