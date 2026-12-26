import { describe, expect, it, vi } from "vitest";
import { generarNombres, type DecisorPartes, type Formateador } from "./nombres-generados";

const acentos: Record<string, string> = {
  perez: "Pérez",
  maria: "María"
};

function formatearTexto(texto: string) {
  return texto
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((palabra, i) => {
      const minuscula = palabra.toLocaleLowerCase("es");
      if (i > 0 && (minuscula === "de" || minuscula === "la")) {
        return minuscula;
      }
      return acentos[minuscula] ?? `${minuscula[0]!.toLocaleUpperCase("es")}${minuscula.slice(1)}`;
    })
    .join(" ");
}

const conAcentos: Formateador = async (partes) =>
  partes.map(({ apellidos, nombres }) => ({
    apellidos: formatearTexto(apellidos),
    nombres: formatearTexto(nombres)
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

describe("generarNombres", () => {
  it("elige el apellido y el nombre más probables, calcula la confianza y usa el formato del modelo", async () => {
    const nombres = await generarNombres(["PEREZ GOMEZ MARIA LAURA"], {
      decidirPartes: eligiendo("PEREZ", "MARIA", 0.9),
      formatear: conAcentos
    });

    expect(nombres["PEREZ GOMEZ MARIA LAURA"]).toEqual({
      nombre: { apellidos: "Pérez", nombres: "María" },
      confianza: expect.closeTo(0.81),
      motivos: []
    });
  });

  it("arma opciones de apellido por prefijo y de nombre por tramo sin repetir textos", async () => {
    const decidirPartes = vi.fn<DecisorPartes>(async (pedidos) => pedidos.map(() => null));

    await generarNombres(["DI IORIO MARIA", "PEREZ GOMEZ ANA", "PEREZ ANA ANA"], {
      decidirPartes,
      formatear: conAcentos
    });

    expect(decidirPartes).toHaveBeenCalledWith([
      {
        nombreSiu: "DI IORIO MARIA",
        apellidos: ["DI", "DI IORIO"],
        nombres: ["IORIO", "IORIO MARIA", "MARIA"]
      },
      {
        nombreSiu: "PEREZ GOMEZ ANA",
        apellidos: ["PEREZ", "PEREZ GOMEZ"],
        nombres: ["GOMEZ", "GOMEZ ANA", "ANA"]
      },
      {
        nombreSiu: "PEREZ ANA ANA",
        apellidos: ["PEREZ", "PEREZ ANA"],
        nombres: ["ANA", "ANA ANA"]
      }
    ]);
  });

  it("no consulta al decisor por nombres de una o dos palabras", async () => {
    const decidirPartes = vi.fn<DecisorPartes>(async (pedidos) => pedidos.map(() => null));

    const nombres = await generarNombres(["ZOPPI", "PEREZ JUAN"], {
      decidirPartes,
      formatear: conAcentos
    });

    expect(decidirPartes).not.toHaveBeenCalled();
    expect(nombres.ZOPPI).toEqual({
      nombre: { apellidos: "Zoppi", nombres: "" },
      confianza: 1,
      motivos: []
    });
    expect(nombres["PEREZ JUAN"]).toEqual({
      nombre: { apellidos: "Pérez", nombres: "Juan" },
      confianza: 1,
      motivos: []
    });
  });

  it("le pide al modelo en mayúsculas los nombres del SIU que la base guarda en minúscula", async () => {
    const decidirPartes = vi.fn<DecisorPartes>(eligiendo("PEREZ", "MARIA", 0.95));

    const nombres = await generarNombres(["perez maria laura"], {
      decidirPartes,
      formatear: conAcentos
    });

    expect(decidirPartes.mock.calls[0]?.[0][0]?.nombreSiu).toBe("PEREZ MARIA LAURA");
    expect(nombres).toEqual({
      "perez maria laura": {
        nombre: { apellidos: "Pérez", nombres: "María" },
        confianza: expect.closeTo(0.9025),
        motivos: []
      }
    });
  });

  it("marca como dudoso cuando la confianza combinada queda por debajo del umbral", async () => {
    const nombres = await generarNombres(["PEREZ GOMEZ MARIA LAURA"], {
      decidirPartes: eligiendo("PEREZ", "MARIA", 0.8),
      formatear: conAcentos
    });

    expect(nombres["PEREZ GOMEZ MARIA LAURA"]).toEqual({
      nombre: { apellidos: "Pérez", nombres: "María" },
      confianza: expect.closeTo(0.64),
      motivos: ["dudoso"]
    });
  });

  it("ofrece una alternativa si la IA toma como nombre uno de los dos apellidos, aunque esté segura", async () => {
    const nombres = await generarNombres(["PEREZ GOMEZ MARIA LAURA"], {
      decidirPartes: eligiendo("PEREZ", "GOMEZ", 0.95),
      formatear: conAcentos
    });

    expect(nombres["PEREZ GOMEZ MARIA LAURA"]).toEqual({
      nombre: { apellidos: "Pérez", nombres: "Gomez" },
      confianza: expect.closeTo(0.9025),
      motivos: ["contradice-regla"],
      alternativa: { apellidos: "Pérez", nombres: "María" }
    });
  });

  it("ofrece una alternativa si la IA corta un apellido con conectores o lo extiende sobre los nombres", async () => {
    const cortado = await generarNombres(["DE LA FUENTE HERNAN"], {
      decidirPartes: eligiendo("DE", "LA FUENTE", 0.95),
      formatear: conAcentos
    });
    const extendido = await generarNombres(["PEREZ GOMEZ MARIA LAURA"], {
      decidirPartes: eligiendo("PEREZ GOMEZ MARIA", "LAURA", 0.95),
      formatear: conAcentos
    });

    expect(cortado["DE LA FUENTE HERNAN"]?.alternativa).toEqual({
      apellidos: "De la Fuente",
      nombres: "Hernan"
    });
    expect(extendido["PEREZ GOMEZ MARIA LAURA"]?.alternativa).toEqual({
      apellidos: "Pérez",
      nombres: "María"
    });
  });

  it.each([
    ["PEREZ GOMEZ MARIA LAURA", "PEREZ GOMEZ", "MARIA LAURA"],
    ["PEREZ GOMEZ MARIA LAURA", "PEREZ", "LAURA"],
    ["PEREZ GOMEZ MARIA DE LOS ANGELES", "PEREZ", "MARIA DE LOS ANGELES"],
    ["GOMEZ JUAN JUAN PABLO", "GOMEZ", "JUAN"],
    ["PEREZ GOMEZ MARIA", "PEREZ", "GOMEZ"],
    ["CUNEO PAULO CESAR", "CUNEO", "PAULO"]
  ])(
    "no contradice a la IA en %s con apellido %s y nombre %s",
    async (nombreSiu, apellido, nombre) => {
      const nombres = await generarNombres([nombreSiu], {
        decidirPartes: eligiendo(apellido, nombre, 0.95),
        formatear: conAcentos
      });

      expect(nombres[nombreSiu]?.motivos).toEqual([]);
      expect(nombres[nombreSiu]?.alternativa).toBeUndefined();
    }
  );

  it("no desordena los formatos cuando solo algunos nombres tienen alternativa", async () => {
    const nombres = await generarNombres(["PEREZ GOMEZ MARIA LAURA", "ROJAS AGUSTIN"], {
      decidirPartes: eligiendo("PEREZ", "GOMEZ", 0.95),
      formatear: conAcentos
    });

    expect(nombres["PEREZ GOMEZ MARIA LAURA"]?.alternativa).toEqual({
      apellidos: "Pérez",
      nombres: "María"
    });
    expect(nombres["ROJAS AGUSTIN"]).toEqual({
      nombre: { apellidos: "Rojas", nombres: "Agustin" },
      confianza: 1,
      motivos: []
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
      motivos: ["por-regla"]
    });
  });

  it("aplica la regla de conectores si el decisor falla o no devuelve probabilidades, sin dejar de formatear", async () => {
    const nombres = await generarNombres(["PEREZ JUAN CARLOS", "DE LA FUENTE ANA"], {
      decidirPartes: async () => {
        throw new Error("sin conexión");
      },
      formatear: conAcentos
    });

    expect(nombres["PEREZ JUAN CARLOS"]).toEqual({
      nombre: { apellidos: "Pérez", nombres: "Juan Carlos" },
      confianza: null,
      motivos: ["por-regla"]
    });
    expect(nombres["DE LA FUENTE ANA"]).toEqual({
      nombre: { apellidos: "De la Fuente", nombres: "Ana" },
      confianza: null,
      motivos: ["por-regla"]
    });
  });

  it("capitaliza localmente y marca sin-formato si el formateador altera palabras o falla", async () => {
    const nombres = await generarNombres(["PEREZ JUAN"], {
      decidirPartes: eligiendo("PEREZ", "JUAN", 0.95),
      formatear: async () => [{ apellidos: "Pérez", nombres: "Juan Carlos" }]
    });

    expect(nombres["PEREZ JUAN"]).toEqual({
      nombre: { apellidos: "Perez", nombres: "Juan" },
      confianza: 1,
      motivos: ["sin-formato"]
    });

    const sinFormato = await generarNombres(
      ["FERNANDEZ DE LA FUENTE MARIA", "O'BRIEN GARCIA-LOPEZ"],
      {
        decidirPartes: eligiendo("FERNANDEZ DE LA FUENTE", "MARIA", 0.95),
        formatear: async () => {
          throw new Error("sin conexión");
        }
      }
    );

    expect(sinFormato["FERNANDEZ DE LA FUENTE MARIA"]).toEqual({
      nombre: { apellidos: "Fernandez de la Fuente", nombres: "Maria" },
      confianza: expect.closeTo(0.9025),
      motivos: ["sin-formato"]
    });
    expect(sinFormato["O'BRIEN GARCIA-LOPEZ"]).toEqual({
      nombre: { apellidos: "O'Brien", nombres: "Garcia-Lopez" },
      confianza: 1,
      motivos: ["sin-formato"]
    });
  });
});
