import type { CatedraRegistrada } from "@/model/aplicacion/catedras";
import type { DocenteEmparejado, DocenteRegistrado, DocenteVinculado } from "@/model/docentes";
import type {
  Clase,
  Comision,
  Docente,
  Materia,
  Metadata,
  Oferta,
  Subcomision
} from "@fiuba-reviews/parser-siu";
import { describe, expect, it } from "vitest";
import { consolidarOfertas, estaAlDia, materiasSoloNombres } from "./preparacion";

function docente(nombre: string, rol: string | null = null): Docente {
  return { nombre, rol };
}

function clase(dia: string): Clase {
  return { tipo: "Teórica", dia, inicio: "19:00", fin: "22:00", aula: null };
}

function subcomision(
  nombre: string,
  docentes: (string | Docente)[],
  dias: string[] = []
): Subcomision {
  return {
    nombre,
    docentes: docentes.map((d) => (typeof d === "string" ? docente(d) : d)),
    clases: dias.map(clase)
  };
}

function comision(
  nombre: string,
  docentes: (string | Docente)[],
  subcomisiones: Subcomision[] = []
): Comision {
  return {
    nombre,
    docentes: docentes.map((d) => (typeof d === "string" ? docente(d) : d)),
    clases: [],
    subcomisiones
  };
}

function materia(codigo: string, comisiones: Comision[]): Materia {
  return { codigo, nombre: `MATERIA ${codigo}`, comisiones };
}

function oferta(
  carrera: string,
  cuatrimestre: Metadata["cuatrimestre"],
  materias: Materia[]
): Oferta {
  return { carrera, cuatrimestre, materias };
}

function ofertaSimple(
  carrera: string,
  cuatrimestre: Metadata["cuatrimestre"],
  codigos: string[],
  docentes: Docente[] = [docente("VARGAS GABRIELA", "Profesor/a Adjunto/a")]
): Oferta {
  return oferta(
    carrera,
    cuatrimestre,
    codigos.map((codigo) => materia(codigo, [comision("CURSO: 01", docentes)]))
  );
}

describe("consolidarOfertas", () => {
  it("descarta los cursos de verano y conserva el primer y el segundo cuatrimestre", () => {
    const { materias, ofertas } = consolidarOfertas([
      ofertaSimple("Ingeniería en Informática", { numero: 1, anio: 2026 }, ["CB001"]),
      ofertaSimple("Ingeniería en Informática", { numero: 2, anio: 2026 }, ["CB002"]),
      ofertaSimple("Ingeniería en Informática", { numero: "verano", anio: 2027 }, ["CB003"])
    ]);

    expect(materias.map((m) => m.codigo)).toEqual(["CB001", "CB002"]);
    expect(ofertas.map((o) => o.cuatrimestre)).toEqual([
      { numero: 1, anio: 2026 },
      { numero: 2, anio: 2026 }
    ]);
  });

  it("excluye las materias que no corresponden al sitio", () => {
    const { materias, ofertas, estadisticas } = consolidarOfertas([
      ofertaSimple("Ingeniería Industrial", { numero: 1, anio: 2026 }, ["CB001", "TA018", "TC002"])
    ]);

    expect(materias.map((m) => m.codigo)).toEqual(["CB001"]);
    expect(ofertas).toEqual([
      { carrera: "Ingeniería Industrial", cuatrimestre: { numero: 1, anio: 2026 }, materias: 1 }
    ]);
    expect(estadisticas.materias).toBe(1);
  });

  it("junta las comisiones de las carreras que ofrecen la materia en el mismo cuatrimestre", () => {
    const {
      materias: [unificada]
    } = consolidarOfertas([
      oferta("Civil", { numero: 1, anio: 2026 }, [
        materia("CB002", [comision("CURSO 1", ["A"]), comision("CURSO 2", ["B"])])
      ]),
      oferta("Química", { numero: 1, anio: 2026 }, [materia("CB002", [comision("CURSO 2", ["C"])])])
    ]);

    expect(unificada?.carreras).toEqual(["Civil", "Química"]);
    expect(unificada?.comisiones.map((c) => [c.nombre, c.carrera])).toEqual([
      ["CURSO 1", "Civil"],
      ["CURSO 2", "Civil"],
      ["CURSO 2", "Química"]
    ]);
  });

  it("se queda con la oferta más reciente de cada materia y las ordena por código", () => {
    const { materias } = consolidarOfertas([
      oferta("Informática", { numero: 2, anio: 2026 }, [
        materia("CB002", [comision("CURSO 2", ["B"])])
      ]),
      oferta("Civil", { numero: 1, anio: 2026 }, [
        materia("CB002", [comision("CURSO 1", ["A"])]),
        materia("CB001", [comision("CURSO 1", ["C"])])
      ]),
      oferta("Química", { numero: 2, anio: 2025 }, [materia("CB002", [comision("CURSO 0", ["Z"])])])
    ]);

    expect(materias.map((m) => [m.codigo, m.cuatrimestre, m.carreras])).toEqual([
      ["CB001", { numero: 1, anio: 2026 }, ["Civil"]],
      ["CB002", { numero: 2, anio: 2026 }, ["Informática"]]
    ]);
    expect(materias[1]?.comisiones.map((c) => c.nombre)).toEqual(["CURSO 2"]);
  });

  it("descarta las comisiones de cuatrimestres anteriores aunque aparezcan después", () => {
    const {
      materias: [unificada]
    } = consolidarOfertas([
      oferta("Petróleo", { numero: 1, anio: 2026 }, [
        materia("CB002", [comision("CURSO 1", ["A"])])
      ]),
      oferta("Petróleo", { numero: 2, anio: 2025 }, [
        materia("CB002", [comision("CURSO 9", ["Z"])])
      ])
    ]);

    expect(unificada?.comisiones.map((c) => c.nombre)).toEqual(["CURSO 1"]);
    expect(unificada?.carreras).toEqual(["Petróleo"]);
  });

  it("descarta las comisiones de otras carreras de un cuatrimestre anterior aunque tengan más cátedras", () => {
    const {
      materias: [unificada]
    } = consolidarOfertas([
      oferta("Civil", { numero: 1, anio: 2026 }, [
        materia(
          "CB002",
          ["A", "B", "C", "D", "E", "F", "G", "H"].map((d, i) => comision(`CURSO ${i}`, [d]))
        )
      ]),
      oferta("Informática", { numero: 2, anio: 2026 }, [
        materia("CB002", [comision("CURSO 1", ["A"]), comision("CURSO 2", ["B"])])
      ])
    ]);

    expect(unificada?.cuatrimestre).toEqual({ numero: 2, anio: 2026 });
    expect(unificada?.carreras).toEqual(["Informática"]);
    expect(unificada?.comisiones.map((c) => [c.nombre, c.carrera])).toEqual([
      ["CURSO 1", "Informática"],
      ["CURSO 2", "Informática"]
    ]);
  });

  it("junta en una comisión los docentes y las clases de sus subcomisiones de teórica y práctica", () => {
    const {
      materias: [unificada]
    } = consolidarOfertas([
      oferta("Informática", { numero: 2, anio: 2026 }, [
        materia("TA048", [
          comision(
            "CURSO 01",
            [],
            [
              subcomision("CURSO 01A", ["ALVAREZ HAMELIN", "LOPEZ PECORA"], ["Martes"]),
              subcomision("CURSO 01B", ["ALVAREZ HAMELIN", "BALBIANO"], ["Jueves"]),
              subcomision("CURSO 01", ["ALVAREZ HAMELIN"], ["Viernes"])
            ]
          )
        ])
      ])
    ]);

    expect(unificada?.comisiones[0]?.clases.map((c) => c.dia)).toEqual([
      "Martes",
      "Jueves",
      "Viernes"
    ]);
    expect(unificada?.comisiones[0]?.subcomisiones).toEqual([]);
    expect(unificada?.catedras).toEqual([
      {
        docentes: [docente("ALVAREZ HAMELIN"), docente("LOPEZ PECORA"), docente("BALBIANO")],
        comisiones: ["CURSO 01"],
        carreras: ["Informática"]
      }
    ]);
  });

  it("quita a los docentes que solo figuran como coordinadores", () => {
    const {
      materias: [unificada]
    } = consolidarOfertas([
      oferta("Informática", { numero: 2, anio: 2026 }, [
        materia("TA048", [
          comision(
            "CURSO 01",
            [
              docente("RUIZ MARIA", "Profesor/a Adjunto/a"),
              docente("SARALEGUI ANDREA", "Coordinador/a")
            ],
            [subcomision("CURSO 01A", [docente("PEREZ JUAN", "Ayudante 1ro")])]
          ),
          comision("CURSO 02", [docente("SOLO COORDINADOR", "Coordinador/a")])
        ])
      ])
    ]);

    expect(unificada?.catedras).toEqual([
      {
        docentes: [
          docente("RUIZ MARIA", "Profesor/a Adjunto/a"),
          docente("PEREZ JUAN", "Ayudante 1ro")
        ],
        comisiones: ["CURSO 01"],
        carreras: ["Informática"]
      }
    ]);
  });

  it("conserva el rol docente y descarta el de coordinador aunque coordinador figure primero", () => {
    const {
      materias: [unificada]
    } = consolidarOfertas([
      oferta("Informática", { numero: 2, anio: 2026 }, [
        materia("CB002", [
          comision("CURSO 01", [
            docente("SARALEGUI ANDREA", "Coordinador/a"),
            docente("Saralegui Andrea", "Profesor/a Adjunto/a")
          ])
        ])
      ])
    ]);

    expect(unificada?.catedras[0]?.docentes).toEqual([
      docente("Saralegui Andrea", "Profesor/a Adjunto/a")
    ]);
  });

  it("conserva el rol de mayor prioridad cuando un docente aparece en varias subcomisiones", () => {
    const {
      materias: [unificada]
    } = consolidarOfertas([
      oferta("Informática", { numero: 2, anio: 2026 }, [
        materia("CB002", [
          comision(
            "CURSO 01",
            [],
            [
              subcomision("CURSO 01A", [
                docente("ALVAREZ HAMELIN", "Ayudante 1ro"),
                docente("LOPEZ PECORA", null)
              ]),
              subcomision("CURSO 01B", [
                docente("ALVAREZ HAMELIN", "Profesor/a Titular"),
                docente("LOPEZ PECORA", "Profesor/a Adjunto/a")
              ])
            ]
          )
        ])
      ])
    ]);

    expect(unificada?.catedras[0]?.docentes).toEqual([
      docente("ALVAREZ HAMELIN", "Profesor/a Titular"),
      docente("LOPEZ PECORA", "Profesor/a Adjunto/a")
    ]);
  });

  it("conserva el rol de mayor prioridad cuando la misma cátedra aparece en dos comisiones", () => {
    const {
      materias: [unificada]
    } = consolidarOfertas([
      oferta("Civil", { numero: 1, anio: 2026 }, [
        materia("CB002", [
          comision("CURSO 1", [
            docente("PASTOR VERONICA", null),
            docente("RUIZ MARIA", "Ayudante 1ro")
          ])
        ])
      ]),
      oferta("Química", { numero: 1, anio: 2026 }, [
        materia("CB002", [
          comision("CURSO 7", [
            docente("RUIZ MARIA", "Profesor/a Adjunto/a"),
            docente("PASTOR VERONICA", "Profesor/a Titular")
          ])
        ])
      ])
    ]);

    expect(unificada?.catedras).toEqual([
      {
        docentes: [
          docente("PASTOR VERONICA", "Profesor/a Titular"),
          docente("RUIZ MARIA", "Profesor/a Adjunto/a")
        ],
        comisiones: ["CURSO 1", "CURSO 7"],
        carreras: ["Civil", "Química"]
      }
    ]);
  });

  it("agrupa las comisiones en cátedras según sus docentes normalizados e ignora condicionales y vacías", () => {
    const {
      materias: [unificada]
    } = consolidarOfertas([
      oferta("Civil", { numero: 1, anio: 2026 }, [
        materia("CB002", [
          comision("CURSO 1 MARTES", ["LOPEZ JUAN", "NUÑEZ ANA"]),
          comision("CURSO 1 JUEVES", ["NUÑEZ ANA", "LOPEZ JUAN"]),
          comision("CURSO 2", ["LOPEZ JUAN", "GARCIA PEDRO"]),
          comision("CONDICIONALES", ["LOPEZ JUAN", "OTRO DOCENTE"]),
          comision("CURSO 3", [])
        ])
      ]),
      oferta("Química", { numero: 1, anio: 2026 }, [
        materia("CB002", [comision("CURSO 7", ["López JUAN", "NUNEZ ANA"])])
      ])
    ]);

    expect(
      unificada?.catedras.map((c) => ({
        docentes: c.docentes.map((d) => d.nombre),
        comisiones: c.comisiones,
        carreras: c.carreras
      }))
    ).toEqual([
      {
        docentes: ["LOPEZ JUAN", "NUÑEZ ANA"],
        comisiones: ["CURSO 1 MARTES", "CURSO 1 JUEVES", "CURSO 7"],
        carreras: ["Civil", "Química"]
      },
      {
        docentes: ["LOPEZ JUAN", "GARCIA PEDRO"],
        comisiones: ["CURSO 2"],
        carreras: ["Civil"]
      }
    ]);
  });

  it("separa una comisión que cada carrera ve con docentes distintos y marca la resolución como conflicto", () => {
    const {
      materias: [unificada]
    } = consolidarOfertas([
      oferta("Civil", { numero: 1, anio: 2026 }, [
        materia("CB002", [comision("CURSO 04", ["PASTOR VERONICA"])])
      ]),
      oferta("Química", { numero: 1, anio: 2026 }, [
        materia("CB002", [comision("CURSO 04", ["PASTOR VERONICA", "RUIZ MARIA"])])
      ])
    ]);

    expect(unificada?.resolucion).toBe("conflicto");
    expect(
      unificada?.catedras.map((c) => ({
        docentes: c.docentes.map((d) => d.nombre),
        comisiones: c.comisiones,
        carreras: c.carreras
      }))
    ).toEqual([
      { docentes: ["PASTOR VERONICA"], comisiones: ["CURSO 04"], carreras: ["Civil"] },
      {
        docentes: ["PASTOR VERONICA", "RUIZ MARIA"],
        comisiones: ["CURSO 04"],
        carreras: ["Química"]
      }
    ]);
  });

  it("determina la resolución para materias de una carrera, ofertas iguales y unión", () => {
    const { materias } = consolidarOfertas([
      oferta("Civil", { numero: 1, anio: 2026 }, [
        materia("CB001", [comision("CURSO 1", ["A"])]),
        materia("CB002", [comision("CURSO 1", ["A"]), comision("CONDICIONALES", ["A", "B"])]),
        materia("CB003", [comision("CURSO 1", ["A"]), comision("CURSO 2", ["B"])])
      ]),
      oferta("Química", { numero: 1, anio: 2026 }, [
        materia("CB002", [comision("CURSO 7", ["A"])]),
        materia("CB003", [comision("CURSO 1", ["A"])])
      ])
    ]);

    expect(materias.map((m) => [m.codigo, m.resolucion])).toEqual([
      ["CB001", "unica"],
      ["CB002", "iguales"],
      ["CB003", "union"]
    ]);
  });

  it("le cuenta a cada oferta las materias que aporta y las que comparte en el mismo cuatrimestre", () => {
    const { ofertas } = consolidarOfertas([
      ofertaSimple("Ingeniería Química", { numero: 2, anio: 2026 }, ["CB001", "CB002"]),
      ofertaSimple("Ingeniería en Informática", { numero: 2, anio: 2026 }, ["CB002", "CB003"]),
      ofertaSimple("Ingeniería Industrial", { numero: 1, anio: 2026 }, ["CB002", "CB004"])
    ]);

    expect(ofertas).toEqual([
      { carrera: "Ingeniería Química", cuatrimestre: { numero: 2, anio: 2026 }, materias: 2 },
      {
        carrera: "Ingeniería en Informática",
        cuatrimestre: { numero: 2, anio: 2026 },
        materias: 2
      },
      { carrera: "Ingeniería Industrial", cuatrimestre: { numero: 1, anio: 2026 }, materias: 1 }
    ]);
  });

  it("calcula las estadísticas de consolidación incluyendo ofertas sin uso, resoluciones, docentes distintos y materias sin cátedras", () => {
    const { estadisticas } = consolidarOfertas([
      oferta("Civil", { numero: 2, anio: 2026 }, [
        materia("CB001", [comision("CURSO 1", ["LOPEZ JUAN"])]),
        materia("CB002", [comision("CURSO 1", ["López JUAN", "RUIZ MARIA"])]),
        materia("CB003", [comision("CURSO 1", [])])
      ]),
      oferta("Química", { numero: 2, anio: 2026 }, [
        materia("CB002", [comision("CURSO 7", ["LOPEZ JUAN", "RUIZ MARIA"])])
      ]),
      ofertaSimple("Industrial", { numero: 1, anio: 2026 }, ["CB001"])
    ]);

    expect(estadisticas).toEqual({
      ofertasEnUso: [
        { carrera: "Civil", cuatrimestre: { numero: 2, anio: 2026 }, materias: 3 },
        { carrera: "Química", cuatrimestre: { numero: 2, anio: 2026 }, materias: 1 }
      ],
      ofertasSinUso: [
        { carrera: "Industrial", cuatrimestre: { numero: 1, anio: 2026 }, materias: 0 }
      ],
      resoluciones: [
        { resolucion: "unica", materias: 2, catedras: 1 },
        { resolucion: "iguales", materias: 1, catedras: 1 }
      ],
      materias: 3,
      catedras: 2,
      docentes: 2,
      sinCatedras: [{ codigo: "CB003", nombre: "MATERIA CB003" }]
    });
  });
});

describe("materiasSoloNombres", () => {
  const vinculado = (codigo: string, codigoMateria: string, apellidos?: string) => ({
    materia: { codigo: codigoMateria, nombre: `MATERIA ${codigoMateria}` },
    docente: {
      codigo,
      nombre: "Pérez",
      nombreSiu: "perez juan",
      codigoMateria,
      nombreCompleto: apellidos ? { apellidos, nombres: "Juan" } : undefined
    }
  });

  it("junta por materia a los docentes sin nombre completo de las que no están en ninguna oferta", () => {
    const vinculados = [
      vinculado("d1", "TB053"),
      vinculado("d2", "TA099"),
      vinculado("d3", "TA099"),
      vinculado("d4", "TA099", "Pérez"),
      vinculado("d5", "TA103", "Pérez"),
      vinculado("d6", "CB001")
    ];

    const materias = materiasSoloNombres(
      [{ codigo: "CB001", nombre: "MATERIA CB001" }],
      vinculados
    );

    expect(materias.map((m) => [m.codigo, m.nombre, m.docentes.map((d) => d.codigo)])).toEqual([
      ["TA099", "MATERIA TA099", ["d2", "d3"]],
      ["TB053", "MATERIA TB053", ["d1"]]
    ]);
  });
});

describe("estaAlDia", () => {
  const perez: DocenteRegistrado = {
    codigo: "d1",
    nombre: "Pérez",
    nombreSiu: "PEREZ JUAN",
    codigoMateria: "CB001",
    nombreCompleto: { nombres: "Juan", apellidos: "Pérez" }
  };
  const emparejado: DocenteEmparejado = {
    nombreSiu: "PEREZ JUAN",
    rol: "ayudante",
    rolesSiu: ["Ayudante"],
    estado: "registrado",
    docente: perez
  };
  const pendiente: DocenteEmparejado = {
    nombreSiu: "PEREZ JUAN",
    rol: "ayudante",
    rolesSiu: ["Ayudante"],
    estado: "nuevo",
    motivo: "sin-vinculo",
    candidatos: []
  };
  const ausente: DocenteVinculado = {
    ...perez,
    codigo: "d2",
    nombreSiu: "GOMEZ ANA",
    nombreCompleto: undefined
  };
  const catedras: CatedraRegistrada[] = [
    { codigo: "c1", activa: true, docentes: [{ codigo: "d1", rol: "ayudante" }] }
  ];
  const ofertada = {
    cuatrimestre: { numero: 1 as const, anio: 2027 },
    catedras: [
      { docentes: [docente("PEREZ JUAN", "Ayudante")], comisiones: ["Curso 1"], carreras: [] }
    ]
  };
  const ultimaActualizacion = { numero: 1, anio: 2027 };

  it("está al día si ya se aplicó su última oferta y no le falta nada", () => {
    expect(estaAlDia(ofertada, [emparejado], [], { ultimaActualizacion, catedras })).toBe(true);
  });

  type Cambio = {
    docentes?: DocenteEmparejado[];
    ausentes?: DocenteVinculado[];
    ultimaActualizacion?: { numero: number; anio: number };
    catedras?: CatedraRegistrada[];
  };

  it.each<[string, Cambio]>([
    ["nunca se actualizó", { ultimaActualizacion: undefined }],
    ["la oferta es de otro cuatrimestre", { ultimaActualizacion: { numero: 2, anio: 2026 } }],
    ["hay un docente sin vincular", { docentes: [pendiente] }],
    [
      "a un docente le falta el nombre completo",
      { docentes: [{ ...emparejado, docente: { ...perez, nombreCompleto: undefined } }] }
    ],
    ["a un docente que ya no figura le falta el nombre completo", { ausentes: [ausente] }],
    ["cambian las cátedras", { catedras: [] }]
  ])("no está al día si %s", (_, cambio) => {
    const caso = { docentes: [emparejado], ausentes: [], ultimaActualizacion, catedras, ...cambio };
    expect(estaAlDia(ofertada, caso.docentes, caso.ausentes, caso)).toBe(false);
  });
});
