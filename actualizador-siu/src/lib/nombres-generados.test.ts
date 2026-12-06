import { describe, expect, it } from "vitest";
import {
  capitalizar,
  cortePorDefecto,
  cortesPosibles,
  generarNombres,
  type DecisorCortes,
  type Formateador
} from "./nombres-generados";

const conAcentos: Formateador = async (cortes) =>
  cortes.map(({ apellidos, nombres }) => ({
    apellidos: capitalizar(apellidos).replace("Perez", "Pérez"),
    nombres: capitalizar(nombres).replace("Maria", "María")
  }));
/** Elige siempre el corte en la posición dada, con la probabilidad dada. */
const eligiendo =
  (posicion: number, probabilidad: number): DecisorCortes =>
  async (pedidos) =>
    pedidos.map(({ cortes }) =>
      cortes.map((_, i) =>
        i === posicion ? probabilidad : (1 - probabilidad) / (cortes.length - 1)
      )
    );

describe("cortesPosibles", () => {
  it("devuelve un corte por cada lugar entre dos palabras", () => {
    expect(cortesPosibles("DI IORIO MARIA")).toEqual([
      { apellidos: "DI", nombres: "IORIO MARIA" },
      { apellidos: "DI IORIO", nombres: "MARIA" }
    ]);
    expect(cortesPosibles("ZOPPI")).toEqual([{ apellidos: "ZOPPI", nombres: "" }]);
  });
});

describe("cortePorDefecto", () => {
  it("toma el primer apellido junto con las partículas que lo preceden", () => {
    expect(cortePorDefecto("PEREZ JUAN CARLOS").apellidos).toBe("PEREZ");
    expect(cortePorDefecto("DE LA FUENTE ANA").apellidos).toBe("DE LA FUENTE");
  });
});

describe("capitalizar", () => {
  it("deja en minúscula las partículas que no abren el texto", () => {
    expect(capitalizar("DI IORIO")).toBe("Di Iorio");
    expect(capitalizar("FERNANDEZ DE LA FUENTE")).toBe("Fernandez de la Fuente");
    expect(capitalizar("O'BRIEN GARCIA-LOPEZ")).toBe("O'Brien Garcia-Lopez");
  });
});

describe("generarNombres", () => {
  it("usa el corte de la Decisions API y el formato del modelo", async () => {
    const nombres = await generarNombres(["PEREZ MARIA LAURA"], {
      decidirCorte: eligiendo(0, 0.9),
      formatear: conAcentos
    });
    expect(nombres["PEREZ MARIA LAURA"]).toEqual({
      nombre: { apellidos: "Pérez", nombres: "María Laura" },
      confianza: 0.9,
      esRevisable: false
    });
  });

  it("deja para revisar los cortes con poca confianza", async () => {
    const nombres = await generarNombres(["PEREZ MARIA LAURA"], {
      decidirCorte: eligiendo(1, 0.6),
      formatear: conAcentos
    });
    expect(nombres["PEREZ MARIA LAURA"]).toMatchObject({
      nombre: { apellidos: "Pérez Maria", nombres: "Laura" },
      esRevisable: true
    });
  });

  it("descarta el formato que cambia algo más que mayúsculas y acentos", async () => {
    const nombres = await generarNombres(["PEREZ JUAN"], {
      decidirCorte: eligiendo(0, 0.95),
      formatear: async () => [{ apellidos: "Pérez", nombres: "Juan Carlos" }]
    });
    expect(nombres["PEREZ JUAN"]).toEqual({
      nombre: { apellidos: "Perez", nombres: "Juan" },
      confianza: 1,
      esRevisable: true
    });
  });

  it("usa la regla si la Decisions API falla, sin dejar de formatear", async () => {
    const nombres = await generarNombres(["DI IORIO MARIA"], {
      decidirCorte: async () => {
        throw new Error("sin conexión");
      },
      formatear: conAcentos
    });
    expect(nombres["DI IORIO MARIA"]).toEqual({
      nombre: { apellidos: "Di Iorio", nombres: "María" },
      confianza: null,
      esRevisable: true
    });
  });

  it("no consulta la Decisions API por los nombres de una sola palabra", async () => {
    let consultas = 0;
    const nombres = await generarNombres(["ZOPPI"], {
      decidirCorte: async (pedidos) => {
        consultas++;
        return pedidos.map(() => null);
      },
      formatear: conAcentos
    });
    expect(consultas).toBe(0);
    expect(nombres.ZOPPI).toMatchObject({ nombre: { apellidos: "Zoppi", nombres: "" } });
  });
});
