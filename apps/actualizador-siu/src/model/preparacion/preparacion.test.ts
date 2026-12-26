import type { CatedraRegistrada } from "@/model/aplicacion/catedras";
import type { DocenteEmparejado, DocenteRegistrado, DocenteVinculado } from "@/model/docentes";
import type { Cuatrimestre } from "@/model/ofertas";
import type { Docente, Metadata } from "@fiuba-reviews/parser-siu";
import { describe, expect, it } from "vitest";
import { motivoApartada } from "./apartadas";
import {
  clase,
  comision,
  comisionDividida,
  docente,
  materia,
  oferta,
  subcomision
} from "./constructores-prueba";
import {
  consolidarOfertas,
  estaAlDia,
  materiasSoloNombres,
  reconocerAportesAplicados,
  type MateriaDeducida,
  type OfertaRecibida
} from "./preparacion";

function ofertaSimple(
  carrera: string,
  cuatrimestre: Metadata["cuatrimestre"],
  codigos: string[],
  docentes: Docente[] = [docente("VARGAS GABRIELA", "Profesor/a Adjunto/a")]
): OfertaRecibida {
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
    expect(unificada?.codigosCarreras).toHaveLength(2);
    expect(unificada?.comisiones.map((c) => [c.nombre, c.versiones.map((v) => v.carrera)])).toEqual(
      [
        ["CURSO 1", ["Civil"]],
        ["CURSO 2", ["Civil", "Química"]]
      ]
    );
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
    expect(unificada?.aportes.map((a) => a.carrera)).toEqual(["Informática"]);
    expect(unificada?.comisiones.map((c) => c.nombre)).toEqual(["CURSO 1", "CURSO 2"]);
  });

  it("junta en una comisión los docentes y las clases de sus subcomisiones de teórica y práctica", () => {
    const {
      materias: [unificada]
    } = consolidarOfertas([
      oferta("Informática", { numero: 2, anio: 2026 }, [
        materia("TA048", [
          comisionDividida("CURSO 01", [
            subcomision("CURSO 01A", ["ALVAREZ HAMELIN", "LOPEZ PECORA"], [clase("Martes")]),
            subcomision("CURSO 01B", ["ALVAREZ HAMELIN", "BALBIANO"], [clase("Jueves")]),
            subcomision("CURSO 01", ["ALVAREZ HAMELIN"], [clase("Viernes")])
          ])
        ])
      ])
    ]);

    const [version] = unificada!.comisiones[0]!.versiones;
    expect(version?.clases.map((c) => c.dia)).toEqual(["Martes", "Jueves", "Viernes"]);
    expect(version?.subcomisiones.map((s) => s.nombre)).toEqual([
      "CURSO 01A",
      "CURSO 01B",
      "CURSO 01"
    ]);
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
            [],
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
          comisionDividida("CURSO 01", [
            subcomision("CURSO 01A", [
              docente("ALVAREZ HAMELIN", "Ayudante 1ro"),
              docente("LOPEZ PECORA", null)
            ]),
            subcomision("CURSO 01B", [
              docente("ALVAREZ HAMELIN", "Profesor/a Titular"),
              docente("LOPEZ PECORA", "Profesor/a Adjunto/a")
            ])
          ])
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

  it("une los docentes de una comisión que cada carrera ve distinta y marca la resolución como conflicto", () => {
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
      {
        docentes: ["PASTOR VERONICA", "RUIZ MARIA"],
        comisiones: ["CURSO 04"],
        carreras: ["Civil", "Química"]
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

  it("no pide elegir entre aportes que solo difieren en condicionales o coordinadores", () => {
    const primero = comision("CURSO 01", [docente("RUIZ MARIA", "Profesor/a Adjunto/a")]);
    const segundo = comision("CURSO 01", [
      docente("RUIZ MARIA", "Profesor/a Adjunto/a"),
      docente("SARALEGUI ANDREA", "Coordinador/a")
    ]);

    const {
      materias: [unificada]
    } = consolidarOfertas([
      oferta("Petróleo", { numero: 1, anio: 2026 }, [materia("CB020", [primero])]),
      oferta("Petróleo", { numero: 1, anio: 2026 }, [
        materia("CB020", [segundo, comision("CONDICIONALES", ["LOPEZ JUAN"])])
      ])
    ]);

    expect(unificada?.carrerasSinElegir).toEqual([]);
  });

  it("cuenta una sola vez las copias equivalentes de una misma carrera", () => {
    const cuatrimestre = { numero: 1 as const, anio: 2026 };
    const {
      materias: [unificada]
    } = consolidarOfertas([
      oferta("Petróleo", cuatrimestre, [
        materia("CB002", [comision("CURSO 1", ["LOPEZ JUAN", "RUIZ ANA"]), comision("CURSO 2", [])])
      ]),
      oferta("Petróleo", cuatrimestre, [
        materia("CB002", [comision("CURSO 2", []), comision("CURSO 1", ["RUIZ ANA", "López Juan"])])
      ])
    ]);

    expect(unificada?.aportes).toHaveLength(1);
    expect(unificada?.carrerasSinElegir).toEqual([]);
    expect(unificada?.resolucion).toBe("unica");
  });

  it("deja elegir entre las versiones distintas de una misma carrera sin unirlas", () => {
    const cuatrimestre = { numero: 1 as const, anio: 2026 };
    const {
      materias: [cambiada, igual]
    } = consolidarOfertas([
      oferta("Petróleo", cuatrimestre, [
        materia("CB020", [comision("CURSO 04", ["AGUIRRE", "AULIEL"])]),
        materia("CB021", [comision("CURSO 01", ["DURIEZ"])])
      ]),
      oferta("Petróleo", cuatrimestre, [
        materia("CB020", [comision("CURSO 04", ["AGUIRRE"])]),
        materia("CB021", [comision("CURSO 01", ["DURIEZ"])])
      ])
    ]);

    expect(cambiada?.carreras).toEqual(["Petróleo"]);
    expect(cambiada?.aportes).toHaveLength(2);
    expect(cambiada?.carrerasSinElegir).toEqual(["Petróleo"]);
    expect(cambiada?.catedras).toHaveLength(1);
    expect(igual?.carrerasSinElegir).toEqual([]);
  });

  it("aplica las grafías ya decididas de cada materia", () => {
    const cuatrimestre = { numero: 1 as const, anio: 2026 };
    const ortiz = [
      oferta("Civil", cuatrimestre, [materia("CB040", [comision("CURSO 02", ["ORTIZ AYLEN"])])]),
      oferta("Industrial", cuatrimestre, [
        materia("CB040", [comision("CURSO 02", ["ORTIZ AYELEN"])])
      ])
    ];
    const decision = {
      grafias: ["ORTIZ AYLEN", "ORTIZ AYELEN"] as [string, string],
      conservada: "ORTIZ AYELEN"
    };

    const { materias } = consolidarOfertas(ortiz, new Map([["CB040", [decision]]]));

    expect(materias[0]?.decisiones.grafias).toEqual([decision]);
    expect(materias[0]?.catedras.map((c) => c.docentes)).toEqual([[docente("ORTIZ AYELEN")]]);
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

function consolidar(...ofertas: OfertaRecibida[]) {
  return consolidarOfertas(ofertas).materias[0]!;
}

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
  const ultimaActualizacion: Cuatrimestre = { numero: 1, anio: 2027 };
  const ofertada = consolidar(
    oferta("Civil", ultimaActualizacion, [
      materia("CB001", [comision("Curso 1", [docente("PEREZ JUAN", "Ayudante")])])
    ])
  );

  it("está al día si ya se aplicó su última oferta y no le falta nada", () => {
    expect(estaAlDia(ofertada, [emparejado], [], { ultimaActualizacion, catedras })).toBe(true);
  });

  type Cambio = {
    materia?: Partial<MateriaDeducida>;
    docentes?: DocenteEmparejado[];
    ausentes?: DocenteVinculado[];
    ultimaActualizacion?: Cuatrimestre | null;
    catedras?: CatedraRegistrada[];
  };

  it.each<[string, Cambio]>([
    ["nunca se actualizó", { ultimaActualizacion: null }],
    ["la oferta es de otro cuatrimestre", { ultimaActualizacion: { numero: 2, anio: 2026 } }],
    ["hay un docente sin vincular", { docentes: [pendiente] }],
    [
      "a un docente le falta el nombre completo",
      { docentes: [{ ...emparejado, docente: { ...perez, nombreCompleto: undefined } }] }
    ],
    ["a un docente que ya no figura le falta el nombre completo", { ausentes: [ausente] }],
    ["cambian las cátedras", { catedras: [] }],
    ["falta elegir el envío de una carrera", { materia: { carrerasSinElegir: ["Civil"] } }],
    [
      "no se pudo leer un campo de docentes",
      { materia: { erroresLectura: [{ carrera: "Civil", comision: "Curso 1" }] } }
    ]
  ])("no está al día si %s", (_, cambio) => {
    const caso = { docentes: [emparejado], ausentes: [], ultimaActualizacion, catedras, ...cambio };
    expect(estaAlDia({ ...ofertada, ...caso.materia }, caso.docentes, caso.ausentes, caso)).toBe(
      false
    );
  });

  describe("con dos grafías de una persona", () => {
    const publicadas = [
      oferta("Civil", ultimaActualizacion, [
        materia("CB001", [comision("Curso 1", ["PEREZ JUAN"])])
      ]),
      oferta("Mecánica", ultimaActualizacion, [
        materia("CB001", [comision("Curso 1", ["PERES JUAN"])])
      ])
    ];
    const docentes: DocenteEmparejado[] = [
      { ...emparejado, rol: null },
      { ...pendiente, nombreSiu: "PERES JUAN", rol: null }
    ];
    const registrada = {
      ultimaActualizacion,
      catedras: [{ codigo: "c1", activa: true, docentes: [{ codigo: "d1", rol: null }] }]
    };

    it("no está al día mientras falte decidir si son la misma", () => {
      expect(estaAlDia(consolidar(...publicadas), docentes, [], registrada)).toBe(false);
    });

    it("está al día si la decisión guardada reproduce lo aplicado", () => {
      const {
        materias: [decidida]
      } = consolidarOfertas(
        publicadas,
        new Map([["CB001", [{ grafias: ["PEREZ JUAN", "PERES JUAN"], conservada: "PEREZ JUAN" }]]])
      );
      expect(estaAlDia(decidida!, docentes, [], registrada)).toBe(true);
    });
  });
});

describe("motivoApartada", () => {
  const cuatrimestre: Cuatrimestre = { numero: 1, anio: 2026 };
  const conCatedras = consolidar(
    oferta("Civil", cuatrimestre, [materia("CB001", [comision("CURSO 01", ["PEREZ JUAN"])])])
  );

  it.each<[string, Cuatrimestre | null]>([
    ["nunca se aplicó", null],
    ["es del mismo cuatrimestre", cuatrimestre],
    ["es posterior", { numero: 2, anio: 2025 }]
  ])("no aparta una oferta con cátedras que %s", (_, ultimaActualizacion) => {
    expect(motivoApartada(conCatedras, ultimaActualizacion)).toBeNull();
  });

  it("aparta una oferta anterior a la última aplicada", () => {
    expect(motivoApartada(conCatedras, { numero: 2, anio: 2026 })).toBe("oferta-anterior");
  });

  it.each([
    ["no trae comisiones", []],
    ["solo trae condicionales", [comision("CONDICIONALES", ["PEREZ JUAN"])]],
    ["no publica docentes", [comision("CURSO 01", [])]],
    ["solo tiene docentes por designar", [comision("CURSO 01", ["PEREYRA A DESIGNAR"])]]
  ])("aparta una materia que %s", (_, comisiones) => {
    const vacia = consolidar(oferta("Civil", cuatrimestre, [materia("CB001", comisiones)]));
    expect(motivoApartada(vacia, null)).toBe("sin-catedras");
  });

  it("aparta una materia con un campo de docentes ilegible aunque tenga otras cátedras", () => {
    const ilegible = consolidar(
      oferta("Civil", cuatrimestre, [
        materia("CB001", [comision("CURSO 01", ["PEREZ JUAN"]), comisionDividida("CURSO 02", [])])
      ])
    );
    expect(ilegible.catedras).toHaveLength(1);
    expect(motivoApartada(ilegible, null)).toBe("error-lectura");
  });
});

describe("reconocerAportesAplicados", () => {
  const cuatrimestre: Cuatrimestre = { numero: 1, anio: 2026 };
  const conDosEnvios = consolidar(
    oferta("Petróleo", cuatrimestre, [materia("CB020", [comision("CURSO 04", ["AGUIRRE"])])]),
    oferta("Petróleo", cuatrimestre, [
      materia("CB020", [comision("CURSO 04", ["AGUIRRE", "SANCHEZ"])])
    ]),
    oferta("Civil", cuatrimestre, [materia("CB020", [comision("CURSO 04", ["AGUIRRE"])])])
  );

  it("recupera la elección que reproduce lo aplicado", () => {
    const reconocida = reconocerAportesAplicados(
      conDosEnvios,
      (m) => m.catedras[0]?.docentes.length === 2
    );
    expect(reconocida.decisiones.aportes).toEqual({ Petróleo: 1 });
    expect(reconocida.carrerasSinElegir).toEqual([]);
    expect(reconocida.catedras[0]?.docentes).toEqual([docente("AGUIRRE"), docente("SANCHEZ")]);
  });

  it("deja la materia sin elegir si ningún envío coincide con lo aplicado", () => {
    expect(reconocerAportesAplicados(conDosEnvios, () => false)).toBe(conDosEnvios);
  });
});
