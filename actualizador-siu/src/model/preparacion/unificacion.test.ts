import type { ComisionOfertada, OfertaMateria } from "@/model/ofertas";
import type { Clase, Comision, Materia, Oferta, Subcomision } from "@fiuba-reviews/parser-siu";
import { describe, expect, it } from "vitest";
import {
  agruparCatedras,
  determinarResolucion,
  esCuatrimestral,
  unificarSubcomisiones,
  quitarCoordinadores,
  unificarOfertas,
  type OfertaCuatrimestral
} from "./unificacion";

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
  cuatrimestre: `${1 | 2}C${number}`,
  materias: Materia[]
): OfertaCuatrimestral {
  const [numero, anio] = cuatrimestre.split("C").map(Number);
  return { carrera, cuatrimestre: { numero: numero === 1 ? 1 : 2, anio: anio! }, materias };
}

function ofertaDeVerano(carrera: string, anio: number, materias: Materia[]): Oferta {
  return { carrera, cuatrimestre: { numero: "verano", anio }, materias };
}

function ofertada(carrera: string, comision: Comision): ComisionOfertada {
  return { ...comision, carrera };
}

function materia(codigo: string, comisiones: Comision[]): Materia {
  return { codigo, nombre: `Materia ${codigo}`, comisiones };
}

describe("esCuatrimestral", () => {
  it("considera cuatrimestrales al primer y al segundo cuatrimestre, pero no a los cursos de verano", () => {
    expect(esCuatrimestral(oferta("Informática", "1C2027", []))).toBe(true);
    expect(esCuatrimestral(oferta("Informática", "2C2026", []))).toBe(true);
    expect(esCuatrimestral(ofertaDeVerano("Informática", 2027, []))).toBe(false);
  });
});

describe("unificarSubcomisiones", () => {
  it("suma a la comisión los docentes y las clases de sus subcomisiones", () => {
    const unificada = unificarSubcomisiones(
      comision("CURSO 01", ["A"], [subcomision("CURSO 01A", ["B"], ["Lunes"])])
    );

    expect(unificada.docentes.map((d) => d.nombre)).toEqual(["A", "B"]);
    expect(unificada.clases.map((c) => c.dia)).toEqual(["Lunes"]);
    expect(unificada.subcomisiones).toEqual([]);
  });

  it("junta en una comisión las subcomisiones de teórica y de práctica aunque se dicten otros días", () => {
    const unificada = unificarSubcomisiones(
      comision(
        "CURSO 01",
        [],
        [
          subcomision("CURSO 01A", ["ALVAREZ HAMELIN", "LOPEZ PECORA"], ["Martes"]),
          subcomision("CURSO 01B", ["ALVAREZ HAMELIN", "BALBIANO"], ["Jueves"]),
          subcomision("CURSO 01", ["ALVAREZ HAMELIN"], ["Viernes"])
        ]
      )
    );

    expect(unificada.nombre).toBe("CURSO 01");
    expect(unificada.docentes.map((d) => d.nombre)).toEqual([
      "ALVAREZ HAMELIN",
      "LOPEZ PECORA",
      "ALVAREZ HAMELIN",
      "BALBIANO",
      "ALVAREZ HAMELIN"
    ]);
    expect(unificada.clases.map((c) => c.dia)).toEqual(["Martes", "Jueves", "Viernes"]);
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

  /*
   * En la oferta de Petróleo (2C 2025 y 1C 2026), SARALEGUI ANDREA BEATRIZ es coordinadora en casi
   * todas las comisiones y adjunta en CURSO 03.
   */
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
});

describe("agruparCatedras", () => {
  function resumirCatedras(comisiones: ComisionOfertada[]) {
    return agruparCatedras(comisiones).map((c) => ({
      docentes: c.docentes.map((d) => d.nombre),
      comisiones: c.comisiones,
      carreras: c.carreras
    }));
  }

  it("junta en una cátedra los turnos que tienen el mismo equipo docente, aunque estén listados en otro orden", () => {
    expect(
      resumirCatedras([
        ofertada("Civil", comision("CURSO 1 MARTES", ["PASTOR VERONICA", "RUIZ MARIA"])),
        ofertada("Civil", comision("CURSO 1 JUEVES", ["RUIZ MARIA", "PASTOR VERONICA"]))
      ])
    ).toEqual([
      {
        docentes: ["PASTOR VERONICA", "RUIZ MARIA"],
        comisiones: ["CURSO 1 MARTES", "CURSO 1 JUEVES"],
        carreras: ["Civil"]
      }
    ]);
  });

  it("identifica la cátedra por sus docentes y no por el código de la comisión", () => {
    expect(
      resumirCatedras([
        ofertada("Civil", comision("CURSO 04", ["PASTOR VERONICA", "RUIZ MARIA"])),
        ofertada("Química", comision("CURSO 07", ["PASTOR VERONICA", "RUIZ MARIA"]))
      ])
    ).toEqual([
      {
        docentes: ["PASTOR VERONICA", "RUIZ MARIA"],
        comisiones: ["CURSO 04", "CURSO 07"],
        carreras: ["Civil", "Química"]
      }
    ]);
  });

  it("normaliza los nombres de los docentes para identificar la cátedra", () => {
    expect(
      resumirCatedras([
        ofertada("Civil", comision("CURSO 1", ["LOPEZ JUAN", "NUÑEZ ANA"])),
        ofertada("Química", comision("CURSO 1", ["López JUAN", "NUNEZ ANA"]))
      ])
    ).toEqual([
      {
        docentes: ["LOPEZ JUAN", "NUÑEZ ANA"],
        comisiones: ["CURSO 1"],
        carreras: ["Civil", "Química"]
      }
    ]);
  });

  it("separa las comisiones con el mismo titular pero distinto equipo", () => {
    expect(
      resumirCatedras([
        ofertada("Civil", comision("CURSO 1", ["PASTOR VERONICA", "RUIZ MARIA"])),
        ofertada("Civil", comision("CURSO 2", ["PASTOR VERONICA", "GARCIA JUAN"]))
      ])
    ).toEqual([
      { docentes: ["PASTOR VERONICA", "RUIZ MARIA"], comisiones: ["CURSO 1"], carreras: ["Civil"] },
      { docentes: ["PASTOR VERONICA", "GARCIA JUAN"], comisiones: ["CURSO 2"], carreras: ["Civil"] }
    ]);
  });

  it("separa una comisión que cada carrera ve con docentes distintos, porque no se sabe cuál está al día", () => {
    expect(
      resumirCatedras([
        ofertada("Civil", comision("CURSO 04", ["PASTOR VERONICA"])),
        ofertada("Química", comision("CURSO 04", ["PASTOR VERONICA", "RUIZ MARIA"]))
      ])
    ).toEqual([
      { docentes: ["PASTOR VERONICA"], comisiones: ["CURSO 04"], carreras: ["Civil"] },
      {
        docentes: ["PASTOR VERONICA", "RUIZ MARIA"],
        comisiones: ["CURSO 04"],
        carreras: ["Química"]
      }
    ]);
  });

  it("no arma cátedras con las comisiones de condicionales ni con las que no tienen docentes", () => {
    expect(
      resumirCatedras([
        ofertada("Civil", comision("CONDICIONALES", ["PASTOR VERONICA", "GARCIA JUAN"])),
        ofertada("Civil", comision("CURSO 2", [])),
        ofertada("Civil", comision("CURSO 1", ["PASTOR VERONICA"]))
      ])
    ).toEqual([{ docentes: ["PASTOR VERONICA"], comisiones: ["CURSO 1"], carreras: ["Civil"] }]);
  });
});

describe("determinarResolucion", () => {
  function resolverComisiones(...comisiones: ComisionOfertada[]) {
    const materiaUnificada: OfertaMateria = {
      codigo: "CB002",
      nombre: "Materia CB002",
      cuatrimestre: { numero: 1, anio: 2026 },
      carreras: [...new Set(comisiones.map((c) => c.carrera))],
      comisiones
    };
    return determinarResolucion(materiaUnificada);
  }

  it("toma la oferta más reciente si la materia la ofrece una sola carrera", () => {
    expect(resolverComisiones(ofertada("Civil", comision("CURSO 1", ["A"])))).toBe(
      "oferta-mas-reciente"
    );
  });

  it("indica que coinciden si todas las carreras ven las mismas cátedras", () => {
    expect(
      resolverComisiones(
        ofertada("Civil", comision("CURSO 1", ["A"])),
        ofertada("Civil", comision("CONDICIONALES", ["A", "B"])),
        ofertada("Química", comision("CURSO 7", ["A"]))
      )
    ).toBe("coincidentes");
  });

  it("indica una unión si las carreras ven cátedras distintas", () => {
    expect(
      resolverComisiones(
        ofertada("Civil", comision("CURSO 1", ["A"])),
        ofertada("Civil", comision("CURSO 2", ["B"])),
        ofertada("Química", comision("CURSO 1", ["A"]))
      )
    ).toBe("union");
  });

  it("indica discrepancias si una comisión tiene docentes distintos según la carrera", () => {
    expect(
      resolverComisiones(
        ofertada("Civil", comision("CURSO 1", ["A"])),
        ofertada("Química", comision("CURSO 1", ["A", "B"]))
      )
    ).toBe("discrepancias");
  });
});

describe("unificarOfertas", () => {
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

  it("junta las subcomisiones y quita los coordinadores de cada comisión", () => {
    const conCoordinador: Comision = {
      ...comision("CURSO 01", ["A"], [subcomision("CURSO 01A", ["B"])]),
      docentes: [
        { nombre: "A", rol: null },
        { nombre: "C", rol: "Coordinador/a" }
      ]
    };
    const [materiaUnificada] = unificarOfertas([
      oferta("Informática", "2C2026", [materia("TA048", [conCoordinador])])
    ]);

    expect(
      materiaUnificada?.comisiones.map((c) => [c.nombre, c.docentes.map((d) => d.nombre)])
    ).toEqual([["CURSO 01", ["A", "B"]]]);
  });
});
