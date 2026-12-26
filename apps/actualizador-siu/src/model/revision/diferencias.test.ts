import type { AporteCarrera, VersionComision } from "@/model/ofertas";
import { describe, expect, it } from "vitest";
import { compararAportes, compararGrafias, compararVersiones, type Segmento } from "./diferencias";

describe("compararGrafias", () => {
  const marcar = (segmentos: Segmento[]) =>
    segmentos.map((s) => (s.esDiferencia ? `[${s.texto}]` : s.texto)).join("");

  it.each([
    [
      "ORTIZ TATIANA AYLEN",
      "ORTIZ TATIANA AYELEN",
      "ORTIZ TATIANA AYLEN",
      "ORTIZ TATIANA AY[E]LEN"
    ],
    ["RUIZ MARIA", "RUIZ MARIO", "RUIZ MARI[A]", "RUIZ MARI[O]"],
    ["GOMEZ BRAIN", "GOMEZ BRIAN", "GOMEZ BR[AI]N", "GOMEZ BR[IA]N"],
    ["GOMMEZ ANA", "GÓMEZ ANA", "GOM[M]EZ ANA", "GÓMEZ ANA"]
  ])("resalta lo que distingue a %s de %s", (a, b, marcadaA, marcadaB) => {
    expect(compararGrafias(a, b).map(marcar)).toEqual([marcadaA, marcadaB]);
  });
});

describe("compararVersiones", () => {
  function version(carrera: string, docentes: string[]): VersionComision {
    return {
      carrera,
      nombre: "CURSO 1",
      docentes: docentes.map((nombre) => ({ nombre, rol: null })),
      clases: [],
      clasesPropias: [],
      subcomisiones: [],
      campoDocentes: "publicado",
      porDesignar: []
    };
  }

  it("junta a las carreras con la misma lista y destaca lo que no publican todas", () => {
    const listas = compararVersiones({
      nombre: "CURSO 1",
      docentes: [],
      versiones: [
        version("Civil", ["GOMEZ ANA", "STAGNANI LEO"]),
        version("Mecánica", ["GOMEZ ANA", "ARGÜELLES SOL"]),
        version("Petróleo", ["STAGNANI LEO", "GÓMEZ ANA"]),
        version("Química", [])
      ],
      tieneDiferencias: true,
      tieneVersionCompleta: false
    });

    expect(listas).toEqual([
      {
        carreras: ["Civil", "Petróleo"],
        docentes: [
          { texto: "GOMEZ ANA", esDiferencia: false },
          { texto: "STAGNANI LEO", esDiferencia: true }
        ]
      },
      {
        carreras: ["Mecánica"],
        docentes: [
          { texto: "GOMEZ ANA", esDiferencia: false },
          { texto: "ARGÜELLES SOL", esDiferencia: true }
        ]
      },
      { carreras: ["Química"], docentes: [] }
    ]);
  });
});

describe("compararAportes", () => {
  function aporte(
    ...comisiones: [nombre: string, docentes: string[], inicio?: string][]
  ): AporteCarrera {
    return {
      carrera: "Petróleo",
      comisiones: comisiones.map(([nombre, docentes, inicio = "09:00"]) => ({
        nombre,
        campoDocentes: "publicado",
        docentes: docentes.map((d) => ({ nombre: d, rol: null })),
        clases: [{ tipo: "Teórica", dia: "Lunes", inicio, fin: "11:00", aula: null }],
        subcomisiones: []
      }))
    };
  }

  it("deja solo las comisiones que cambian, con los docentes y horarios propios de cada envío", () => {
    const [primero, segundo] = compararAportes([
      aporte(["CURSO: 01", ["GOMEZ ANA"]], ["CURSO 2", ["RUIZ LEO"]], ["CURSO 3", ["SOSA EVA"]]),
      aporte(["CURSO 01", ["GOMEZ ANA"]], ["CURSO 2", ["RUIZ LEO", "LUNA LUIS"], "10:00"])
    ]);

    expect(primero).toEqual({
      partes: [
        {
          comision: "CURSO 2",
          subcomision: undefined,
          campoDocentes: "publicado",
          docentes: [{ texto: "RUIZ LEO", esDiferencia: false }],
          horarios: [{ texto: "Lunes de 09:00 a 11:00", esDiferencia: true }]
        },
        {
          comision: "CURSO 3",
          subcomision: undefined,
          campoDocentes: "publicado",
          docentes: [{ texto: "SOSA EVA", esDiferencia: false }],
          horarios: [{ texto: "Lunes de 09:00 a 11:00", esDiferencia: false }]
        }
      ],
      faltantes: []
    });
    expect(segundo?.faltantes).toEqual(["CURSO 3"]);
    expect(segundo?.partes[0]?.docentes).toEqual([
      { texto: "RUIZ LEO", esDiferencia: false },
      { texto: "LUNA LUIS", esDiferencia: true }
    ]);
  });
});
