import type { Catedra } from "@/model/ofertas";
import { describe, expect, it } from "vitest";
import { cambiaCatedras, planificarCatedras, type CatedraRegistrada } from "./catedras";

function catedra(...docentes: [string, string?][]): Catedra {
  return {
    docentes: docentes.map(([nombre, rol]) => ({ nombre, rol: rol ?? null })),
    comisiones: ["CURSO 01"],
    carreras: ["Ingeniería en Informática"]
  };
}

function registrada(codigo: string, activa: boolean, ...docentes: string[]): CatedraRegistrada {
  return { codigo, activa, docentes: docentes.map((d) => ({ codigo: d, rol: null })) };
}

const codigos = new Map([
  ["PEREZ JUAN", "d1"],
  ["GOMEZ ANA", "d2"],
  ["LOPEZ LUIS", "d3"]
]);

describe("planificarCatedras", () => {
  it("junta las cátedras que resultan iguales y se queda con el rol de mayor prioridad", () => {
    const planificacion = planificarCatedras(
      [catedra(["PEREZ JUAN", "Ayudante"]), catedra(["PEREZ J", "JTP"])],
      new Map([...codigos, ["PEREZ J", "d1"]]),
      []
    );
    expect(planificacion.crear).toEqual([
      { docentes: [{ codigo: "d1", rol: "jefe de trabajos prácticos" }] }
    ]);
  });

  it("falla si queda un docente sin resolver", () => {
    expect(() => planificarCatedras([catedra(["NUEVO DOCENTE"])], codigos, [])).toThrow(
      "NUEVO DOCENTE"
    );
  });

  it("reutiliza la cátedra con los mismos docentes aunque cambien los nombres o el orden", () => {
    const planificacion = planificarCatedras(
      [catedra(["Gómez  Ana", "Ayudante"], ["PEREZ JUAN", "Profesor Titular"])],
      codigos,
      [registrada("c1", false, "d1", "d2")]
    );
    expect(planificacion).toEqual({
      activar: [
        {
          codigo: "c1",
          docentes: [
            { codigo: "d2", rol: "ayudante" },
            { codigo: "d1", rol: "profesor titular" }
          ]
        }
      ],
      crear: [],
      desactivar: []
    });
  });

  it("crea la cátedra si cambió algún docente y desactiva la anterior", () => {
    const planificacion = planificarCatedras([catedra(["PEREZ JUAN"], ["LOPEZ LUIS"])], codigos, [
      registrada("c1", true, "d1", "d2")
    ]);
    expect(planificacion.activar).toEqual([]);
    expect(planificacion.crear).toEqual([
      {
        docentes: [
          { codigo: "d1", rol: null },
          { codigo: "d3", rol: null }
        ]
      }
    ]);
    expect(planificacion.desactivar).toEqual(["c1"]);
  });

  it("no reutiliza una cátedra que tiene un docente de más", () => {
    const planificacion = planificarCatedras([catedra(["PEREZ JUAN"])], codigos, [
      registrada("c1", false, "d1", "d2")
    ]);
    expect(planificacion.activar).toEqual([]);
    expect(planificacion.crear).toHaveLength(1);
  });

  it("conserva el rol registrado en esa cátedra si el SIU no publica uno conocido", () => {
    const planificacion = planificarCatedras(
      [
        catedra(["PEREZ JUAN", "Rol Nuevo"], ["GOMEZ ANA"]),
        catedra(["PEREZ JUAN", "Rol Nuevo"], ["LOPEZ LUIS", "JTP"])
      ],
      codigos,
      [
        {
          codigo: "c1",
          activa: true,
          docentes: [
            { codigo: "d1", rol: "profesor adjunto" },
            { codigo: "d2", rol: "ayudante" }
          ]
        }
      ]
    );
    expect(planificacion.activar[0]!.docentes).toEqual([
      { codigo: "d1", rol: "profesor adjunto" },
      { codigo: "d2", rol: "ayudante" }
    ]);
    expect(planificacion.crear[0]!.docentes).toEqual([
      { codigo: "d1", rol: null },
      { codigo: "d3", rol: "jefe de trabajos prácticos" }
    ]);
  });

  it("prefiere la activa entre cátedras repetidas de la base", () => {
    const planificacion = planificarCatedras([catedra(["PEREZ JUAN"])], codigos, [
      registrada("c1", false, "d1"),
      registrada("c2", true, "d1")
    ]);
    expect(planificacion.activar.map((c) => c.codigo)).toEqual(["c2"]);
    expect(planificacion.desactivar).toEqual([]);
  });
});

describe("cambiaCatedras", () => {
  const cambia = (ofertadas: Catedra[], registradas: CatedraRegistrada[]) =>
    cambiaCatedras(planificarCatedras(ofertadas, codigos, registradas), registradas);
  const perezAyudante: CatedraRegistrada = {
    codigo: "c1",
    activa: true,
    docentes: [{ codigo: "d1", rol: "ayudante" }]
  };

  it("no hay cambios si las activas son las de la oferta, con los mismos roles", () => {
    expect(
      cambia([catedra(["PEREZ JUAN", "Ayudante"])], [perezAyudante, registrada("c2", false, "d2")])
    ).toBe(false);
  });

  it("un rol que no se reconoce no cuenta como cambio", () => {
    expect(cambia([catedra(["PEREZ JUAN", "Rol Nuevo"])], [perezAyudante])).toBe(false);
    expect(cambia([catedra(["PEREZ JUAN"])], [perezAyudante])).toBe(false);
  });

  it.each<[string, Catedra[], CatedraRegistrada[]]>([
    [
      "se crea una cátedra",
      [catedra(["PEREZ JUAN", "Ayudante"]), catedra(["GOMEZ ANA"])],
      [perezAyudante]
    ],
    [
      "se desactiva una cátedra",
      [catedra(["PEREZ JUAN", "Ayudante"])],
      [perezAyudante, registrada("c2", true, "d2")]
    ],
    [
      "se reactiva una cátedra",
      [catedra(["PEREZ JUAN", "Ayudante"])],
      [{ ...perezAyudante, activa: false }]
    ],
    ["cambia un rol", [catedra(["PEREZ JUAN", "JTP"])], [perezAyudante]]
  ])("hay cambios si %s", (_, ofertadas, registradas) => {
    expect(cambia(ofertadas, registradas)).toBe(true);
  });
});
