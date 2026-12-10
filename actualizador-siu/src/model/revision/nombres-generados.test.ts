import { describe, expect, it } from "vitest";
import {
  capitalizar,
  elegirPartes,
  generarNombres,
  MIN_CONFIANZA,
  opcionesApellido,
  opcionesNombre,
  partesPorDefecto,
  proponerNombre,
  type DecisorPartes,
  type Formateador
} from "./nombres-generados";

const conAcentos: Formateador = async (partes) =>
  partes.map(({ apellidos, nombres }) => ({
    apellidos: capitalizar(apellidos).replace("Perez", "Pérez"),
    nombres: capitalizar(nombres).replace("Maria", "María")
  }));

function probabilidades(opciones: string[], elegida: string, probabilidad: number) {
  return opciones.map((o) =>
    o === elegida ? probabilidad : (1 - probabilidad) / (opciones.length - 1)
  );
}

function eligiendo(apellido: string, nombre: string, probabilidad: number): DecisorPartes {
  return async (pedidos) =>
    pedidos.map(({ apellidos, nombres }) => ({
      apellidos: probabilidades(apellidos, apellido, probabilidad),
      nombres: probabilidades(nombres, nombre, probabilidad)
    }));
}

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
  it("toma el primer apellido junto con los conectores que lo preceden (de, la, van…)", () => {
    expect(partesPorDefecto("PEREZ JUAN CARLOS")).toEqual({
      apellidos: "PEREZ",
      nombres: "JUAN CARLOS"
    });
    expect(partesPorDefecto("DE LA FUENTE ANA").apellidos).toBe("DE LA FUENTE");
  });
});

describe("capitalizar", () => {
  it("deja en minúscula los conectores de apellidos que no abren el texto", () => {
    expect(capitalizar("DI IORIO")).toBe("Di Iorio");
    expect(capitalizar("FERNANDEZ DE LA FUENTE")).toBe("Fernandez de la Fuente");
    expect(capitalizar("O'BRIEN GARCIA-LOPEZ")).toBe("O'Brien Garcia-Lopez");
  });
});

describe("elegirPartes", () => {
  const opciones = (nombreSiu: string) => ({
    apellidos: opcionesApellido(nombreSiu).map((t) => t.texto),
    nombres: opcionesNombre(nombreSiu).map((t) => t.texto)
  });

  function elegirConProbabilidad(
    nombreSiu: string,
    apellido: string,
    nombre: string,
    probabilidad: number
  ) {
    const { apellidos, nombres } = opciones(nombreSiu);
    return elegirPartes(nombreSiu, {
      apellidos: probabilidades(apellidos, apellido, probabilidad),
      nombres: probabilidades(nombres, nombre, probabilidad)
    });
  }

  it("elige el apellido y el nombre más probables, con el producto como confianza", () => {
    const elegidas = elegirConProbabilidad("PEREZ GOMEZ MARIA LAURA", "PEREZ", "MARIA", 0.9);

    expect(elegidas.partes).toEqual({ apellidos: "PEREZ", nombres: "MARIA" });
    expect(elegidas.confianza).toBeCloseTo(0.81);
  });

  it("no necesita probabilidades si el nombre tiene una o dos palabras", () => {
    expect(elegirPartes("PEREZ JUAN", null)).toEqual({
      partes: { apellidos: "PEREZ", nombres: "JUAN" },
      confianza: 1
    });
  });

  it("usa la regla si no hay probabilidades", () => {
    expect(elegirPartes("DI IORIO MARIA", null)).toEqual({
      partes: { apellidos: "DI IORIO", nombres: "MARIA" },
      confianza: null
    });
  });

  it("usa la regla si el nombre elegido se superpone con el apellido", () => {
    expect(elegirConProbabilidad("DI IORIO MARIA", "DI IORIO", "IORIO MARIA", 0.95)).toEqual({
      partes: { apellidos: "DI IORIO", nombres: "MARIA" },
      confianza: null
    });
  });
});

describe("proponerNombre", () => {
  const partes = { apellidos: "PEREZ", nombres: "MARIA" };
  const formateado = { apellidos: "Pérez", nombres: "María" };

  it("usa el formato del modelo si solo cambia mayúsculas y acentos", () => {
    expect(proponerNombre(partes, 0.95, formateado)).toEqual({
      nombre: formateado,
      confianza: 0.95,
      motivos: []
    });
  });

  it("capitaliza las partes si el formato cambia algo más o no llegó", () => {
    const capitalizado = { apellidos: "Perez", nombres: "Maria" };

    expect(proponerNombre(partes, 1, { apellidos: "Pérez", nombres: "María Laura" })).toEqual({
      nombre: capitalizado,
      confianza: 1,
      motivos: ["sin-formato"]
    });
    expect(proponerNombre(partes, 1, null).nombre).toEqual(capitalizado);
  });

  it("deja para revisar los nombres por regla o con poca confianza", () => {
    expect(proponerNombre(partes, null, formateado).motivos).toEqual(["por-regla"]);
    expect(proponerNombre(partes, MIN_CONFIANZA - 0.1, formateado).motivos).toEqual(["dudoso"]);
  });
});

describe("generarNombres", () => {
  it("usa las partes que elige la Decisions API y el formato del modelo", async () => {
    const nombres = await generarNombres(["PEREZ GOMEZ MARIA LAURA"], {
      decidirPartes: eligiendo("PEREZ", "MARIA", 0.95),
      formatear: conAcentos
    });

    expect(nombres["PEREZ GOMEZ MARIA LAURA"]).toMatchObject({
      nombre: { apellidos: "Pérez", nombres: "María" },
      motivos: []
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
      motivos: ["por-regla"]
    });
  });

  it("capitaliza las partes si el formateador falla", async () => {
    const nombres = await generarNombres(["PEREZ JUAN"], {
      decidirPartes: eligiendo("PEREZ", "JUAN", 0.95),
      formatear: async () => {
        throw new Error("sin conexión");
      }
    });

    expect(nombres["PEREZ JUAN"]).toEqual({
      nombre: { apellidos: "Perez", nombres: "Juan" },
      confianza: 1,
      motivos: ["sin-formato"]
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
