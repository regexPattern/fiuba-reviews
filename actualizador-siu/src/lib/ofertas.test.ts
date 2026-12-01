import type { Clase, Comision, Materia, Oferta, Subcomision } from "@fiuba-reviews/parser-siu";
import { describe, expect, it } from "vitest";
import {
  agruparCatedras,
  compararCuatrimestres,
  determinarResolucion,
  quitarCoordinadores,
  separarSubcomisiones,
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
  return { ...comision, carrera };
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

  it("separa las subcomisiones de práctica en comisiones", () => {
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

    expect(materiaUnificada?.comisiones.map((c) => [c.nombre, c.carrera])).toEqual([
      ["CURSO 01A", "Informática"]
    ]);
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

describe("separarSubcomisiones", () => {
  function separar(comisionConSubcomisiones: Comision) {
    return separarSubcomisiones(comisionConSubcomisiones).map((c) => ({
      nombre: c.nombre,
      docentes: c.docentes.map((d) => d.nombre),
      dias: c.clases.map((cl) => cl.dia)
    }));
  }

  it("deja igual una comisión sin subcomisiones", () => {
    const sinSubcomisiones = comision("CURSO 01", ["A"]);

    expect(separarSubcomisiones(sinSubcomisiones)).toEqual([sinSubcomisiones]);
  });

  it("suma la subcomisión común a cada práctica", () => {
    const redes = comision(
      "CURSO 01 - ALVAREZ HAMELIN",
      [],
      [
        subcomision("CURSO 01A - ALVAREZ HAMELIN / LOPEZ PECORA", ["HAMELIN", "LOPEZ"], ["Martes"]),
        subcomision("CURSO 01B - ALVAREZ HAMELIN / BALBIANO", ["HAMELIN", "BALBIANO"], ["Jueves"]),
        subcomision("CURSO 01 - ALVAREZ HAMELIN", ["HAMELIN"], ["Viernes"])
      ]
    );

    expect(separar(redes)).toEqual([
      {
        nombre: "CURSO 01A - ALVAREZ HAMELIN / LOPEZ PECORA",
        docentes: ["HAMELIN", "HAMELIN", "LOPEZ"],
        dias: ["Viernes", "Martes"]
      },
      {
        nombre: "CURSO 01B - ALVAREZ HAMELIN / BALBIANO",
        docentes: ["HAMELIN", "HAMELIN", "BALBIANO"],
        dias: ["Viernes", "Jueves"]
      }
    ]);
  });

  it("reconoce la común aunque el SIU cambie los espacios del nombre", () => {
    const analisis = comision(
      "CURSO 12- CENTENO",
      [],
      [
        subcomision("CURSO 12A - CENTENO/SILVESTRE", ["SILVESTRE"]),
        subcomision("CURSO 12 - CENTENO", ["CENTENO"])
      ]
    );

    expect(separar(analisis).map((c) => c.docentes)).toEqual([["CENTENO", "SILVESTRE"]]);
  });

  it("descarta las prácticas sin docentes", () => {
    const analisis = comision(
      "CURSO 05 - MAULHARDT",
      [],
      [
        subcomision("CURSO 05A - MAULHARDT/MIGUEL", ["MIGUEL"]),
        subcomision("CURSO 05B - MAULHARDT/MONZON", []),
        subcomision("CURSO 05 - MAULHARDT", ["MAULHARDT"])
      ]
    );

    expect(separar(analisis).map((c) => c.nombre)).toEqual(["CURSO 05A - MAULHARDT/MIGUEL"]);
  });

  it("deja solo la común si ninguna práctica tiene docentes", () => {
    const analisis = comision(
      "CURSO 05 - MAULHARDT",
      [],
      [subcomision("CURSO 05B", []), subcomision("CURSO 05 - MAULHARDT", ["MAULHARDT"], ["Lunes"])]
    );

    expect(separar(analisis)).toEqual([
      { nombre: "CURSO 05 - MAULHARDT", docentes: ["MAULHARDT"], dias: ["Lunes"] }
    ]);
  });

  it("toma cada subcomisión como una cátedra si ninguna es la común", () => {
    const sinComun = comision(
      "CURSO 03",
      [],
      [subcomision("CURSO 03A", ["A"]), subcomision("CURSO 03B", ["B"])]
    );

    expect(separar(sinComun).map((c) => c.docentes)).toEqual([["A"], ["B"]]);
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
        carreras: ["Civil"]
      },
      { docentes: [docente("C")], comisiones: ["CURSO 2"], carreras: ["Civil"] }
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
        carreras: ["Civil", "Química", "Petróleo"]
      }
    ]);
  });

  it("separa una comisión que tiene docentes distintos según la carrera", () => {
    const catedras = agruparCatedras([
      ofertada("Civil", comision("CURSO 04", ["A"])),
      ofertada("Química", comision("CURSO 04", ["A", "B"]))
    ]);

    expect(catedras).toEqual([
      { docentes: [docente("A")], comisiones: ["CURSO 04"], carreras: ["Civil"] },
      { docentes: [docente("A"), docente("B")], comisiones: ["CURSO 04"], carreras: ["Química"] }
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
      { docentes: [docente("A")], comisiones: ["CURSO 1"], carreras: ["Civil"] }
    ]);
  });

  it("no repite a un docente listado dos veces en la misma comisión", () => {
    const [catedra] = agruparCatedras([ofertada("Civil", comision("CURSO 1", ["A", "a"]))]);

    expect(catedra?.docentes).toEqual([docente("A")]);
  });
});
