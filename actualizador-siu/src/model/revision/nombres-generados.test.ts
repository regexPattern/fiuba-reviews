import { describe, expect, it } from "vitest";
import {
  capitalizar,
  generarNombres,
  opcionesApellido,
  opcionesNombre,
  partesPorDefecto,
  type DecisorPartes,
  type Formateador
} from "./nombres-generados";

const conAcentos: Formateador = async (partes) =>
  partes.map(({ apellidos, nombres }) => ({
    apellidos: capitalizar(apellidos).replace("Perez", "Pérez"),
    nombres: capitalizar(nombres).replace("Maria", "María")
  }));

/** Reparte la probabilidad dada a la opción con ese texto y el resto entre las demás. */
function probabilidades(opciones: string[], elegida: string, probabilidad: number) {
  return opciones.map((o) =>
    o === elegida ? probabilidad : (1 - probabilidad) / (opciones.length - 1)
  );
}

/** Elige siempre el apellido y el nombre dados, con la probabilidad dada para cada uno. */
const eligiendo =
  (apellido: string, nombre: string, probabilidad: number): DecisorPartes =>
  async (pedidos) =>
    pedidos.map(({ apellidos, nombres }) => ({
      apellidos: probabilidades(apellidos, apellido, probabilidad),
      nombres: probabilidades(nombres, nombre, probabilidad)
    }));

describe("opcionesApellido", () => {
  it("devuelve cada comienzo que deja al menos una palabra para el nombre", () => {
    expect(opcionesApellido("DI IORIO MARIA").map((t) => t.texto)).toEqual(["DI", "DI IORIO"]);
    expect(opcionesApellido("ZOPPI").map((t) => t.texto)).toEqual(["ZOPPI"]);
  });
});

describe("opcionesNombre", () => {
  it("devuelve cada tramo después de la primera palabra, sin repetir textos", () => {
    expect(opcionesNombre("PEREZ GOMEZ ANA").map((t) => t.texto)).toEqual([
      "GOMEZ",
      "GOMEZ ANA",
      "ANA"
    ]);
    expect(opcionesNombre("PEREZ ANA ANA").map((t) => t.texto)).toEqual(["ANA", "ANA ANA"]);
  });
});

describe("partesPorDefecto", () => {
  it("toma el primer apellido junto con las partículas que lo preceden", () => {
    expect(partesPorDefecto("PEREZ JUAN CARLOS")).toEqual({
      apellidos: "PEREZ",
      nombres: "JUAN CARLOS"
    });
    expect(partesPorDefecto("DE LA FUENTE ANA").apellidos).toBe("DE LA FUENTE");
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
  it("usa el apellido y el nombre de la Decisions API y el formato del modelo", async () => {
    const nombres = await generarNombres(["PEREZ GOMEZ MARIA LAURA"], {
      decidirPartes: eligiendo("PEREZ", "MARIA", 0.95),
      formatear: conAcentos
    });
    expect(nombres["PEREZ GOMEZ MARIA LAURA"]).toMatchObject({
      nombre: { apellidos: "Pérez", nombres: "María" },
      motivos: []
    });
  });

  it("deja para revisar las elecciones con poca confianza", async () => {
    const nombres = await generarNombres(["PEREZ MARIA LAURA"], {
      decidirPartes: eligiendo("PEREZ", "MARIA", 0.7),
      formatear: conAcentos
    });
    expect(nombres["PEREZ MARIA LAURA"]).toMatchObject({
      nombre: { apellidos: "Pérez", nombres: "María" },
      motivos: ["dudoso"]
    });
  });

  it("usa la regla si el nombre elegido se superpone con el apellido", async () => {
    const nombres = await generarNombres(["DI IORIO MARIA"], {
      decidirPartes: eligiendo("DI IORIO", "IORIO MARIA", 0.95),
      formatear: conAcentos
    });
    expect(nombres["DI IORIO MARIA"]).toEqual({
      nombre: { apellidos: "Di Iorio", nombres: "María" },
      confianza: null,
      motivos: ["porRegla"]
    });
  });

  it("descarta el formato que cambia algo más que mayúsculas y acentos", async () => {
    const nombres = await generarNombres(["PEREZ JUAN"], {
      decidirPartes: eligiendo("PEREZ", "JUAN", 0.95),
      formatear: async () => [{ apellidos: "Pérez", nombres: "Juan Carlos" }]
    });
    expect(nombres["PEREZ JUAN"]).toEqual({
      nombre: { apellidos: "Perez", nombres: "Juan" },
      confianza: 1,
      motivos: ["sinFormato"]
    });
  });

  it("usa la regla si la Decisions API falla, sin dejar de formatear", async () => {
    const nombres = await generarNombres(["DI IORIO MARIA"], {
      decidirPartes: async () => {
        throw new Error("sin conexión");
      },
      formatear: conAcentos
    });
    expect(nombres["DI IORIO MARIA"]).toEqual({
      nombre: { apellidos: "Di Iorio", nombres: "María" },
      confianza: null,
      motivos: ["porRegla"]
    });
  });

  it("no consulta la Decisions API por los nombres de una o dos palabras", async () => {
    let consultas = 0;
    const nombres = await generarNombres(["ZOPPI", "PEREZ JUAN"], {
      decidirPartes: async (pedidos) => {
        consultas++;
        return pedidos.map(() => null);
      },
      formatear: conAcentos
    });
    expect(consultas).toBe(0);
    expect(nombres.ZOPPI).toMatchObject({ nombre: { apellidos: "Zoppi", nombres: "" } });
    expect(nombres["PEREZ JUAN"]).toMatchObject({ motivos: [] });
  });
});
