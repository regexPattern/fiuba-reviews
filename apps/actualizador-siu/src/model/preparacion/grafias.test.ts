import type { AporteCarrera } from "@/model/ofertas";
import { describe, expect, it } from "vitest";
import { aporte, clase, comision, docente } from "./constructores-prueba";
import { deducirCatedras, SIN_DECISIONES } from "./deduccion";
import { crearRepresentante, sonGrafiasParecidas, type DecisionGrafias } from "./grafias";

const AYLEN = "ORTIZ TATIANA AYLEN";
const AYELEN = "ORTIZ TATIANA AYELEN";

function buscar(aportes: AporteCarrera[], grafias: DecisionGrafias[] = []) {
  return deducirCatedras(aportes, { ...SIN_DECISIONES, grafias }).grafiasDudosas;
}

describe("sonGrafiasParecidas", () => {
  it.each([
    ["una letra de más", AYLEN, AYELEN],
    ["una letra de más al final", "GARCIA JUAN", "GARCIA JUANA"],
    ["una letra cambiada", "PEREZ JUAN", "PERES JUAN"],
    ["dos letras contiguas permutadas", "BRUSATI IGNACIO", "BRUSATI INGACIO"],
    ["mayúsculas y tildes además de una letra", "López Matías", "LOPES MATIAS"]
  ])("señala %s", (_, a, b) => {
    expect(sonGrafiasParecidas(a, b)).toBe(true);
    expect(sonGrafiasParecidas(b, a)).toBe(true);
  });

  it.each([
    ["solo cambian tildes o mayúsculas", "NUÑEZ ANA", "Nunez Ana"],
    ["la palabra es corta", "PEREZ ANA", "PEREZ ADA"],
    ["difieren dos palabras", "PEREZ JUAN", "PERES JUANA"],
    ["difieren dos letras", "GOMEZ PABLO", "GOMEZ PAULA"],
    ["falta una palabra", "GOMEZ PABLO", "GOMEZ PABLO LUIS"]
  ])("no señala si %s", (_, a, b) => {
    expect(sonGrafiasParecidas(a, b)).toBe(false);
  });
});

describe("buscarGrafiasDudosas", () => {
  const aportes = [
    aporte("Civil", [comision("CURSO 02", [docente(AYLEN, "Ayudante 1ro/a"), "RUIZ MARIA"])]),
    aporte("Industrial", [comision("CURSO: 02", [docente(AYELEN, "JTP"), "RUIZ MARIA"])])
  ];

  it("muestra carreras, roles y colegas en común de las dos grafías", () => {
    expect(buscar(aportes)).toEqual([
      {
        grafias: [
          { nombreSiu: AYELEN, carreras: ["Industrial"], roles: ["JTP"] },
          { nombreSiu: AYLEN, carreras: ["Civil"], roles: ["Ayudante 1ro/a"] }
        ],
        comisiones: ["CURSO 02"],
        colegasEnComun: ["RUIZ MARIA"],
        aparecenJuntas: false,
        decision: null
      }
    ]);
  });

  it("señala si las dos grafías aparecen juntas en una misma lista", () => {
    const [dudosas] = buscar([aporte("Civil", [comision("CURSO 02", [AYLEN, AYELEN])])]);
    expect(dudosas?.aparecenJuntas).toBe(true);
  });

  it("no compara nombres de comisiones distintas", () => {
    expect(
      buscar([aporte("Civil", [comision("CURSO 02", [AYLEN]), comision("CURSO 03", [AYELEN])])])
    ).toEqual([]);
  });

  it("compara las versiones de una comisión aunque sus horarios impidan unirlas", () => {
    expect(
      buscar([
        aporte("Civil", [comision("CURSO 02", [AYLEN], [clase("Lunes")])]),
        aporte("Industrial", [comision("CURSO 02", [AYELEN], [clase("Martes")])])
      ])
    ).toHaveLength(1);
  });

  it("conserva las dos grafías junto con la decisión tomada, sin importar su orden", () => {
    const decision: DecisionGrafias = { grafias: [AYLEN, AYELEN], conservada: null };
    const invertida: DecisionGrafias = { grafias: [AYELEN, AYLEN], conservada: null };
    expect(buscar(aportes, [decision])[0]?.decision).toEqual(decision);
    expect(buscar(aportes, [invertida])[0]?.decision).toEqual(invertida);
  });
});

describe("crearRepresentante", () => {
  it("reemplaza solo la grafía descartada", () => {
    const representante = crearRepresentante(
      [{ grafias: [AYLEN, AYELEN], conservada: AYELEN }],
      [AYLEN, AYELEN, "RUIZ MARIA"]
    );
    expect([AYLEN, AYELEN, "RUIZ MARIA"].map(representante)).toEqual([
      AYELEN,
      AYELEN,
      "RUIZ MARIA"
    ]);
  });

  it.each<[string, DecisionGrafias, string[]]>([
    ["son personas distintas", { grafias: [AYLEN, AYELEN], conservada: null }, [AYLEN, AYELEN]],
    ["falta una de las grafías", { grafias: [AYLEN, AYELEN], conservada: AYELEN }, [AYLEN]],
    [
      "la conservada no se publica",
      { grafias: [AYLEN, AYELEN], conservada: "OTRA PERSONA" },
      [AYLEN, AYELEN]
    ]
  ])("no reemplaza nada si %s", (_, decision, publicados) => {
    const representante = crearRepresentante([decision], publicados);
    expect(publicados.map(representante)).toEqual(publicados);
  });

  it("encadena decisiones sobre tres grafías de una persona", () => {
    const publicados = ["PEREZ JUAN", "PERES JUAN", "PEREZ JUHAN"];
    const representante = crearRepresentante(
      [
        { grafias: ["PEREZ JUAN", "PERES JUAN"], conservada: "PEREZ JUAN" },
        { grafias: ["PEREZ JUAN", "PEREZ JUHAN"], conservada: "PEREZ JUHAN" }
      ],
      publicados
    );
    expect(new Set(publicados.map(representante))).toEqual(new Set(["PEREZ JUHAN"]));
  });
});
