import type { Clase, Comision, Materia, Oferta, Subcomision } from "@fiuba-reviews/parser-siu";
import { describe, expect, it } from "vitest";
import {
  agruparCatedras,
  compararCuatrimestres,
  determinarResolucion,
  quitarCoordinadores,
  juntarSubcomisiones,
  unificarOfertas,
  type ComisionOfertada
} from "./ofertas";

function comision(nombre: string, docentes: string[], subcomisiones: Subcomision[] = []): Comision {
  return {
    nombre,
    docentes: docentes.map((d) => ({ nombre: d, rol: null })),
    clases: [],
    subcomisiones
  };
}

function subcomision(nombre: string, docentes: string[], dias: string[] = []): Subcomision {
  return {
    nombre,
    docentes: docentes.map((d) => ({ nombre: d, rol: null })),
    clases: dias.map(clase)
  };
}

function clase(dia: string): Clase {
  return { tipo: "Teórica", dia, inicio: "19:00", fin: "22:00", aula: null };
}

function oferta(
  carrera: string,
  cuatrimestre: `${1 | 2}C${number}` | `V${number}`,
  materias: Materia[]
): Oferta {
  if (cuatrimestre.startsWith("V")) {
    const anio = Number(cuatrimestre.slice(1));
    return { carrera, cuatrimestre: { numero: "verano", anio }, materias };
  }
  const [numero, anio] = cuatrimestre.split("C").map(Number);
  return { carrera, cuatrimestre: { numero: numero === 1 ? 1 : 2, anio: anio! }, materias };
}

function ofertada(carrera: string, comision: Comision): ComisionOfertada {
  return { ...comision, carrera, variantes: [] };
}

function materia(codigo: string, comisiones: Comision[]): Materia {
  return { codigo, nombre: `Materia ${codigo}`, comisiones };
}

describe("compararCuatrimestres", () => {
  it("ordena por año y después por número", () => {
    const cuatrimestres = [
      { numero: 1, anio: 2026 },
      { numero: 2, anio: 2025 },
      { numero: 2, anio: 2026 },
      { numero: 1, anio: 2025 }
    ] as const;

    expect(cuatrimestres.toSorted(compararCuatrimestres)).toEqual([
      { numero: 1, anio: 2025 },
      { numero: 2, anio: 2025 },
      { numero: 1, anio: 2026 },
      { numero: 2, anio: 2026 }
    ]);
  });
});

describe("unificarOfertas", () => {
  it("se queda con la oferta más reciente de cada materia", () => {
    const materias = unificarOfertas([
      oferta("Informática", "2C2026", [materia("CB002", [comision("CURSO 2", ["B"])])]),
      oferta("Civil", "1C2026", [
        materia("CB002", [comision("CURSO 1", ["A"])]),
        materia("CB001", [comision("CURSO 1", ["C"])])
      ]),
      oferta("Química", "2C2025", [materia("CB002", [comision("CURSO 0", ["Z"])])])
    ]);

    expect(materias.map((m) => [m.codigo, m.cuatrimestre, m.carreras])).toEqual([
      ["CB001", { numero: 1, anio: 2026 }, ["Civil"]],
      ["CB002", { numero: 2, anio: 2026 }, ["Informática"]]
    ]);
    expect(materias[1]?.comisiones.map((c) => c.nombre)).toEqual(["CURSO 2"]);
  });

  it("junta las comisiones de las carreras que ofrecen la materia en el mismo cuatrimestre", () => {
    const [materiaUnificada] = unificarOfertas([
      oferta("Civil", "1C2026", [
        materia("CB002", [comision("CURSO 1", ["A"]), comision("CURSO 2", ["B"])])
      ]),
      oferta("Química", "1C2026", [materia("CB002", [comision("CURSO 2", ["C"])])])
    ]);

    expect(materiaUnificada?.carreras).toEqual(["Civil", "Química"]);
    expect(materiaUnificada?.comisiones.map((c) => [c.nombre, c.carrera])).toEqual([
      ["CURSO 1", "Civil"],
      ["CURSO 2", "Civil"],
      ["CURSO 2", "Química"]
    ]);
  });

  it("descarta por código las tesis, los trabajos finales y Legislación y Ejercicio Profesional", () => {
    const codigos = [
      "TA018",
      "TA019",
      "TA052",
      "TA053",
      "TA076",
      "TA122",
      "TA125",
      "TA170",
      "TA207",
      "TA208",
      "TC002",
      "TA020",
      "TC001"
    ];
    const materias = unificarOfertas([
      oferta(
        "Industrial",
        "1C2026",
        codigos.map((codigo) => materia(codigo, []))
      )
    ]);

    expect(materias.map((m) => m.codigo)).toEqual(["TA020", "TC001"]);
  });

  it("descarta los cursos de verano", () => {
    const materias = unificarOfertas([
      oferta("Informática", "2C2026", [materia("CB002", [comision("CURSO 1", ["A"])])]),
      oferta("Informática", "V2027", [
        materia("CB002", [comision("CURSO V", ["B"])]),
        materia("CB003", [comision("CURSO V", ["C"])])
      ])
    ]);

    expect(materias.map((m) => [m.codigo, m.cuatrimestre])).toEqual([
      ["CB002", { numero: 2, anio: 2026 }]
    ]);
  });

  it("descarta las comisiones de cuatrimestres anteriores aunque aparezcan después", () => {
    const [materiaUnificada] = unificarOfertas([
      oferta("Petróleo", "1C2026", [materia("CB002", [comision("CURSO 1", ["A"])])]),
      oferta("Petróleo", "2C2025", [materia("CB002", [comision("CURSO 9", ["Z"])])])
    ]);

    expect(materiaUnificada?.comisiones.map((c) => c.nombre)).toEqual(["CURSO 1"]);
    expect(materiaUnificada?.carreras).toEqual(["Petróleo"]);
  });

  it("descarta las comisiones de otras carreras de un cuatrimestre anterior aunque tengan más cátedras", () => {
    const [materiaUnificada] = unificarOfertas([
      oferta("Civil", "1C2026", [
        materia(
          "CB002",
          ["A", "B", "C", "D", "E", "F", "G", "H"].map((d, i) => comision(`CURSO ${i}`, [d]))
        )
      ]),
      oferta("Informática", "2C2026", [
        materia("CB002", [comision("CURSO 1", ["A"]), comision("CURSO 2", ["B"])])
      ])
    ]);

    expect(materiaUnificada?.cuatrimestre).toEqual({ numero: 2, anio: 2026 });
    expect(materiaUnificada?.carreras).toEqual(["Informática"]);
    expect(materiaUnificada?.comisiones.map((c) => [c.nombre, c.carrera])).toEqual([
      ["CURSO 1", "Informática"],
      ["CURSO 2", "Informática"]
    ]);
  });

  it("junta las subcomisiones de cada comisión", () => {
    const [materiaUnificada] = unificarOfertas([
      oferta("Informática", "2C2026", [
        materia("TA048", [
          comision(
            "CURSO 01",
            [],
            [subcomision("CURSO 01A", ["B"]), subcomision("CURSO 01", ["A"])]
          )
        ])
      ])
    ]);

    expect(
      materiaUnificada?.comisiones.map((c) => [c.nombre, c.docentes.map((d) => d.nombre)])
    ).toEqual([["CURSO 01", ["B", "A"]]]);
  });
});

describe("quitarCoordinadores", () => {
  const conRoles = (docentes: [string, string][]) => ({
    ...comision("CURSO 01", []),
    docentes: docentes.map(([nombre, rol]) => ({ nombre, rol }))
  });

  it("quita a los docentes que solo figuran como coordinadores", () => {
    expect(
      quitarCoordinadores(
        conRoles([
          ["RUIZ MARIA", "Profesor/a Adjunto/a"],
          ["SARALEGUI ANDREA", "Coordinador/a"]
        ])
      ).docentes.map((d) => d.nombre)
    ).toEqual(["RUIZ MARIA"]);
  });

  it("deja al coordinador que también tiene otro rol en la comisión", () => {
    expect(
      quitarCoordinadores(
        conRoles([
          ["SARALEGUI ANDREA", "Coordinador/a"],
          ["Saralegui Andrea", "Profesor/a Adjunto/a"]
        ])
      ).docentes.map((d) => d.rol)
    ).toEqual(["Coordinador/a", "Profesor/a Adjunto/a"]);
  });

  it("se aplica al unificar, después de juntar las subcomisiones", () => {
    const [materiaUnificada] = unificarOfertas([
      oferta("Química", "1C2026", [
        materia("CB040", [
          {
            ...comision("CURSO 01", [], [subcomision("CURSO 01", ["A"])]),
            subcomisiones: [
              {
                ...subcomision("CURSO 01", []),
                docentes: [
                  { nombre: "A", rol: "Profesor/a Adjunto/a" },
                  { nombre: "C", rol: "Coordinador/a" }
                ]
              }
            ]
          }
        ])
      ])
    ]);
    expect(materiaUnificada?.comisiones[0]?.docentes.map((d) => d.nombre)).toEqual(["A"]);
  });
});

describe("juntarSubcomisiones", () => {
  it("deja igual una comisión sin subcomisiones", () => {
    const sinSubcomisiones = comision("CURSO 01", ["A"]);

    expect(juntarSubcomisiones(sinSubcomisiones)).toEqual({ ...sinSubcomisiones, variantes: [] });
  });

  it("junta la teórica común y las variantes de práctica en una sola comisión", () => {
    const pastor = comision(
      "CURSO 09 - PASTOR",
      [],
      [
        subcomision(
          "CURSO 09A - PASTOR/ROHDENBURG",
          ["PASTOR", "MAZZON", "ROHDENBURG"],
          ["Martes"]
        ),
        subcomision("CURSO 09B - PASTOR/GARCIA", ["PASTOR", "GARCIA", "LUCCHESI"], ["Jueves"]),
        subcomision("CURSO 09 - PASTOR", [], ["Viernes"])
      ]
    );

    const juntada = juntarSubcomisiones(pastor);

    expect(juntada.nombre).toBe("CURSO 09 - PASTOR");
    expect(juntada.docentes.map((d) => d.nombre)).toEqual([
      "PASTOR",
      "MAZZON",
      "ROHDENBURG",
      "PASTOR",
      "GARCIA",
      "LUCCHESI"
    ]);
    expect(juntada.clases.map((c) => c.dia)).toEqual(["Martes", "Jueves", "Viernes"]);
    expect(juntada.subcomisiones).toEqual([]);
    expect(juntada.variantes).toEqual([
      "CURSO 09A - PASTOR/ROHDENBURG",
      "CURSO 09B - PASTOR/GARCIA"
    ]);
  });

  it("no cuenta como variantes a la teórica común con una sola práctica", () => {
    const centeno = comision(
      "CURSO 12- CENTENO",
      [],
      [
        subcomision("CURSO 12A - CENTENO/SILVESTRE", ["SILVESTRE"]),
        subcomision("CURSO 12 - CENTENO", ["CENTENO"])
      ]
    );

    expect(juntarSubcomisiones(centeno).variantes).toEqual([]);
  });
});

describe("determinarResolucion", () => {
  function resolver(...ofertas: Oferta[]) {
    const [materiaUnificada] = unificarOfertas(ofertas);
    return materiaUnificada && determinarResolucion(materiaUnificada);
  }

  it("toma la oferta más reciente si la ofrece una sola carrera en ese cuatrimestre", () => {
    expect(
      resolver(
        oferta("Civil", "2C2026", [materia("CB002", [comision("CURSO 1", ["A"])])]),
        oferta("Química", "1C2026", [materia("CB002", [comision("CURSO 1", ["B"])])])
      )
    ).toBe("oferta-mas-reciente");
  });

  it("indica que coinciden si todas las carreras ven las mismas cátedras", () => {
    expect(
      resolver(
        oferta("Civil", "1C2026", [
          materia("CB002", [comision("CURSO 1", ["A"]), comision("CONDICIONALES", ["A", "B"])])
        ]),
        oferta("Química", "1C2026", [materia("CB002", [comision("CURSO 7", ["A"])])])
      )
    ).toBe("coincidentes");
  });

  it("indica una unión si las carreras ven cátedras distintas", () => {
    expect(
      resolver(
        oferta("Civil", "1C2026", [
          materia("CB002", [comision("CURSO 1", ["A"]), comision("CURSO 2", ["B"])])
        ]),
        oferta("Química", "1C2026", [materia("CB002", [comision("CURSO 1", ["A"])])])
      )
    ).toBe("union");
  });

  it("indica discrepancias si una comisión tiene docentes distintos según la carrera", () => {
    expect(
      resolver(
        oferta("Civil", "1C2026", [materia("CB002", [comision("CURSO 1", ["A"])])]),
        oferta("Química", "1C2026", [materia("CB002", [comision("CURSO 1", ["A", "B"])])])
      )
    ).toBe("discrepancias");
  });
});

describe("agruparCatedras", () => {
  const docente = (nombre: string) => ({ nombre, rol: null });

  it("junta las comisiones con los mismos docentes sin importar el orden", () => {
    const catedras = agruparCatedras([
      ofertada("Civil", comision("CURSO 1 MARTES", ["A", "B"])),
      ofertada("Civil", comision("CURSO 2", ["C"])),
      ofertada("Civil", comision("CURSO 1 MIÉRCOLES", ["B", "A"]))
    ]);

    expect(catedras).toEqual([
      {
        docentes: [docente("A"), docente("B")],
        comisiones: ["CURSO 1 MARTES", "CURSO 1 MIÉRCOLES"],
        carreras: ["Civil"],
        variantes: []
      },
      { docentes: [docente("C")], comisiones: ["CURSO 2"], carreras: ["Civil"], variantes: [] }
    ]);
  });

  it("junta la misma cátedra aunque cada carrera la llame distinto", () => {
    const catedras = agruparCatedras([
      ofertada("Civil", comision("CURSO 04", ["A", "B"])),
      ofertada("Química", comision("CURSO 07", ["A", "B"])),
      ofertada("Petróleo", comision("CURSO 04", ["A", "B"]))
    ]);

    expect(catedras).toEqual([
      {
        docentes: [docente("A"), docente("B")],
        comisiones: ["CURSO 04", "CURSO 07"],
        carreras: ["Civil", "Química", "Petróleo"],
        variantes: []
      }
    ]);
  });

  it("separa una comisión que tiene docentes distintos según la carrera", () => {
    const catedras = agruparCatedras([
      ofertada("Civil", comision("CURSO 04", ["A"])),
      ofertada("Química", comision("CURSO 04", ["A", "B"]))
    ]);

    expect(catedras).toEqual([
      { docentes: [docente("A")], comisiones: ["CURSO 04"], carreras: ["Civil"], variantes: [] },
      {
        docentes: [docente("A"), docente("B")],
        comisiones: ["CURSO 04"],
        carreras: ["Química"],
        variantes: []
      }
    ]);
  });

  it("no separa las cátedras por un cambio de mayúsculas o acentos en un nombre", () => {
    const catedras = agruparCatedras([
      ofertada("Civil", comision("CURSO 1", ["LOPEZ JUAN", "NUÑEZ ANA"])),
      ofertada("Química", comision("CURSO 1", ["López JUAN", "NUNEZ ANA"]))
    ]);

    expect(catedras).toHaveLength(1);
    expect(catedras[0]?.carreras).toEqual(["Civil", "Química"]);
  });

  it("separa las comisiones que comparten solo algunos docentes", () => {
    const catedras = agruparCatedras([
      ofertada("Civil", comision("CURSO 1", ["A", "B"])),
      ofertada("Civil", comision("CURSO 2", ["A"]))
    ]);

    expect(catedras).toHaveLength(2);
  });

  it("descarta las comisiones de condicionales y las que no tienen docentes", () => {
    const catedras = agruparCatedras([
      ofertada("Civil", comision("CONDICIONALES", ["A", "B", "C"])),
      ofertada("Civil", comision("Curso Único", [])),
      ofertada("Civil", comision("CURSO 1", ["A"]))
    ]);

    expect(catedras).toEqual([
      { docentes: [docente("A")], comisiones: ["CURSO 1"], carreras: ["Civil"], variantes: [] }
    ]);
  });

  it("no repite a un docente listado dos veces en la misma comisión", () => {
    const [catedra] = agruparCatedras([ofertada("Civil", comision("CURSO 1", ["A", "a"]))]);

    expect(catedra?.docentes).toEqual([docente("A")]);
  });
});
