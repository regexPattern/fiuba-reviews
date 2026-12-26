import type { AvisoRevision, AvisoRevisionDe } from "./avisos";
import type { DecisionGrafias } from "./grafias";
import type { AporteCarrera } from "@/model/ofertas";
import { describe, expect, it } from "vitest";
import {
  aporte,
  clase,
  comision,
  comisionDividida,
  docente,
  subcomision
} from "./constructores-prueba";
import { deducirCatedras, SIN_DECISIONES } from "./deduccion";

function avisar<T extends AvisoRevision["tipo"]>(
  tipo: T,
  aportes: AporteCarrera[],
  grafias: DecisionGrafias[] = []
) {
  return deducirCatedras(aportes, { ...SIN_DECISIONES, grafias }).avisos.filter(
    (a): a is AvisoRevisionDe<T> => a.tipo === tipo
  );
}

describe("cambio-de-comision", () => {
  const martes = [clase("Martes", "14:00", "17:00")];
  const lunes = [clase("Lunes", "10:00", "12:00")];

  it("señala a un docente que cada carrera ubica en una comisión distinta", () => {
    expect(
      avisar("cambio-de-comision", [
        aporte("Civil", [
          comision("CURSO: 11", ["A"], martes),
          comision("CURSO: 12", ["B", "Prario"], martes)
        ]),
        aporte("Mecánica", [
          comision("CURSO: 11", ["A", "PRARIO"], martes),
          comision("CURSO: 12", ["B"], martes)
        ])
      ])
    ).toEqual([
      {
        tipo: "cambio-de-comision",
        nombreSiu: "Prario",
        ubicaciones: [
          { comision: "CURSO: 11", carreras: ["Mecánica"] },
          { comision: "CURSO: 12", carreras: ["Civil"] }
        ],
        superposiciones: ["Martes de 14:00 a 17:00"]
      }
    ]);
  });

  it("pone primero los casos con superposición de horarios", () => {
    const avisos = avisar("cambio-de-comision", [
      aporte("Civil", [
        comision("CURSO 01", ["SIN CRUCE", "CON CRUCE"], martes),
        comision("CURSO 02", ["A"], lunes),
        comision("CURSO 03", ["B"], martes)
      ]),
      aporte("Mecánica", [
        comision("CURSO 01", ["C"], martes),
        comision("CURSO 02", ["SIN CRUCE"], lunes),
        comision("CURSO 03", ["CON CRUCE"], martes)
      ])
    ]);
    expect(avisos.map((a) => [a.nombreSiu, a.superposiciones.length])).toEqual([
      ["CON CRUCE", 1],
      ["SIN CRUCE", 0]
    ]);
  });

  it.each<[string, AporteCarrera[]]>([
    [
      "una oferta lo ubica en ambas",
      [
        aporte("Civil", [comision("CURSO 01", ["X"]), comision("CURSO 02", ["A"])]),
        aporte("Mecánica", [comision("CURSO 01", ["B"]), comision("CURSO 02", ["X"])]),
        aporte("Química", [comision("CURSO 01", ["X"]), comision("CURSO 02", ["X"])])
      ]
    ],
    [
      "una carrera no publica una de las comisiones",
      [
        aporte("Civil", [comision("CURSO 01", ["X"])]),
        aporte("Mecánica", [comision("CURSO 01", ["B"]), comision("CURSO 02", ["X"])])
      ]
    ],
    [
      "una de las comisiones es internacional",
      [
        aporte("Civil", [comision("CURSO 01", ["X"]), comision("CURSO 01i", ["A"])]),
        aporte("Mecánica", [comision("CURSO 01", ["B"]), comision("CURSO 01i", ["X"])])
      ]
    ],
    [
      "una carrera omite al docente en vez de ubicarlo en otra",
      [
        aporte("Civil", [comision("CURSO 01", ["X", "A"]), comision("CURSO 02", ["B"])]),
        aporte("Mecánica", [comision("CURSO 01", ["A"]), comision("CURSO 02", ["B"])])
      ]
    ]
  ])("no señala nada si %s", (_, aportes) => {
    expect(avisar("cambio-de-comision", aportes)).toEqual([]);
  });

  it("reconoce al docente con cualquiera de sus grafías ya unificadas", () => {
    const aportes = [
      aporte("Civil", [comision("CURSO 01", ["ORTIZ AYLEN"]), comision("CURSO 02", ["A"])]),
      aporte("Mecánica", [comision("CURSO 01", ["B"]), comision("CURSO 02", ["ORTIZ AYELEN"])])
    ];
    expect(avisar("cambio-de-comision", aportes)).toEqual([]);
    expect(
      avisar("cambio-de-comision", aportes, [
        { grafias: ["ORTIZ AYLEN", "ORTIZ AYELEN"], conservada: "ORTIZ AYLEN" }
      ])
    ).toMatchObject([{ nombreSiu: "ORTIZ AYLEN" }]);
  });
});

describe("identidad-dudosa", () => {
  it("muestra todas las versiones de una comisión repetida con equipos distintos", () => {
    expect(
      avisar("identidad-dudosa", [
        aporte("Civil", [
          comision("CURSO:01", ["A"], [clase("Lunes")]),
          comision("CURSO 01", ["B"], [clase("Lunes")])
        ]),
        aporte("Mecánica", [comision("CURSO 01", ["A"])])
      ])
    ).toEqual([
      {
        tipo: "identidad-dudosa",
        motivo: "repetida",
        versiones: [
          {
            nombre: "CURSO:01",
            carrera: "Civil",
            horarios: ["Lunes de 19:00 a 22:00"],
            docentes: ["A"]
          },
          { nombre: "CURSO 01", carrera: "Mecánica", horarios: [], docentes: ["A"] },
          {
            nombre: "CURSO 01",
            carrera: "Civil",
            horarios: ["Lunes de 19:00 a 22:00"],
            docentes: ["B"]
          }
        ]
      }
    ]);
  });

  it("señala los horarios incompatibles entre carreras", () => {
    expect(
      avisar("identidad-dudosa", [
        aporte("Civil", [comision("CURSO 01", ["A"], [clase("Lunes")])]),
        aporte("Mecánica", [comision("CURSO 01", ["B"], [clase("Martes")])])
      ])
    ).toMatchObject([{ motivo: "horarios-incompatibles" }]);
  });

  it("no avisa si las filas repetidas publican lo mismo", () => {
    expect(
      avisar("identidad-dudosa", [
        aporte("Civil", [comision("CURSO:01", ["A"]), comision("CURSO 01", ["A"])])
      ])
    ).toEqual([]);
  });
});

describe("posible-correspondencia", () => {
  it("relaciona comisiones de distintas carreras que solo comparten el número", () => {
    const avisos = avisar("posible-correspondencia", [
      aporte("Informática", [comision("CURSO: 08-Cavaliere", ["BALZAROTTI"])]),
      aporte("Civil", [comision("CURSO: 08-Balzarotti", ["BALZAROTTI"])])
    ]);
    expect(avisos).toEqual([
      {
        tipo: "posible-correspondencia",
        comisiones: [
          {
            nombre: "CURSO: 08-Cavaliere",
            carreras: ["Informática"],
            docentes: ["BALZAROTTI"]
          },
          { nombre: "CURSO: 08-Balzarotti", carreras: ["Civil"], docentes: ["BALZAROTTI"] }
        ],
        estanAgrupadas: true
      }
    ]);
  });

  it("indica si quedaron en cátedras distintas", () => {
    expect(
      avisar("posible-correspondencia", [
        aporte("Informática", [comision("CURSO 08 X", ["A"])]),
        aporte("Civil", [comision("CURSO 08 Y", ["B"])])
      ])
    ).toMatchObject([{ estanAgrupadas: false }]);
  });

  it.each<[string, string[], string[]]>([
    ["una carrera publica ambos nombres", ["CURSO 1 MARTES", "CURSO 1 JUEVES"], ["CURSO 1 MARTES"]],
    ["cambia el sufijo", ["CURSO 01A"], ["CURSO 01B"]],
    ["una es internacional", ["CURSO 01"], ["CURSO 1 para Estudiantes Internacionales"]],
    ["ninguna tiene número", ["Bacchiega"], ["Guitelman"]]
  ])("no relaciona nada si %s", (_, civil, mecanica) => {
    expect(
      avisar("posible-correspondencia", [
        aporte(
          "Civil",
          civil.map((n) => comision(n, ["A"]))
        ),
        aporte(
          "Mecánica",
          mecanica.map((n) => comision(n, ["A"]))
        )
      ])
    ).toEqual([]);
  });
});

describe("estructura-distinta", () => {
  const anidada = aporte("Informática", [
    comisionDividida("CURSO 01 - RUIZ", [
      subcomision("CURSO 01A - RUIZ/LOPEZ", ["RUIZ", "LOPEZ"]),
      subcomision("CURSO 01B - RUIZ/PEREZ", ["RUIZ", "PEREZ"]),
      subcomision("CURSO 01 - RUIZ", ["RUIZ"])
    ])
  ]);

  it("señala las prácticas que otra carrera publica como comisiones", () => {
    expect(
      avisar("estructura-distinta", [
        anidada,
        aporte("Civil", [
          comision("CURSO: 01A", ["RUIZ", "LOPEZ"]),
          comision("CURSO: 01B", ["RUIZ", "PEREZ"])
        ])
      ])
    ).toEqual([
      {
        tipo: "estructura-distinta",
        comision: "CURSO 01 - RUIZ",
        anidadaEn: ["Informática"],
        separadaEn: ["Civil"],
        subcomisiones: ["CURSO: 01A", "CURSO: 01B"]
      }
    ]);
  });

  it("no infiere parentesco solo por la numeración", () => {
    expect(
      avisar("estructura-distinta", [
        anidada,
        aporte("Civil", [comision("CURSO 01A", ["GOMEZ"]), comision("CURSO 01B", ["DIAZ"])])
      ])
    ).toEqual([]);
  });

  it("no compara a una carrera consigo misma", () => {
    expect(
      avisar("estructura-distinta", [
        aporte("Informática", [...anidada.comisiones, comision("CURSO 01A", ["RUIZ", "LOPEZ"])])
      ])
    ).toEqual([]);
  });
});

describe("faltan-docentes", () => {
  const practicas = (docentesB: string[]) =>
    comisionDividida("CURSO 05", [
      subcomision("CURSO 05A", ["MAULHARDT", "MIGUEL"]),
      subcomision("CURSO 05B", docentesB)
    ]);

  it("señala la práctica sin docentes de una comisión que sí tiene", () => {
    expect(avisar("faltan-docentes", [aporte("Informática", [practicas([])])])).toEqual([
      {
        tipo: "faltan-docentes",
        comision: "CURSO 05",
        subcomision: "CURSO 05B",
        quedaVacia: false
      }
    ]);
  });

  it("señala una sola vez la comisión que ninguna carrera publica con docentes", () => {
    expect(
      avisar("faltan-docentes", [
        aporte("Civil", [comision("CURSO 01", [])]),
        aporte("Mecánica", [comision("CURSO 01", [])])
      ])
    ).toEqual([{ tipo: "faltan-docentes", comision: "CURSO 01", quedaVacia: true }]);
  });

  it.each<[string, AporteCarrera[]]>([
    [
      "otra carrera publica los de la comisión",
      [
        aporte("Civil", [comision("CURSO 01", [])]),
        aporte("Mecánica", [comision("CURSO 01", ["A"])])
      ]
    ],
    [
      "otra carrera publica los de la práctica",
      [aporte("Civil", [practicas([])]), aporte("Mecánica", [practicas(["MONZON"])])]
    ],
    [
      "otra carrera publica la práctica como comisión",
      [aporte("Civil", [practicas([])]), aporte("Mecánica", [comision("CURSO: 05B", ["MONZON"])])]
    ],
    ["es condicional", [aporte("Civil", [comision("CONDICIONALES", [])])]],
    [
      "los de la comisión principal están en las subcomisiones",
      [aporte("Civil", [comision("CURSO 01", [], [], [subcomision("CURSO 01A", ["A"])])])]
    ]
  ])("no avisa si %s", (_, aportes) => {
    expect(avisar("faltan-docentes", aportes)).toEqual([]);
  });
});

describe("por-designar", () => {
  it("junta las comisiones de cada texto publicado", () => {
    expect(
      avisar("por-designar", [
        aporte("Civil", [
          comision("CURSO 07", ["PEREYRA A DESIGNAR", "RUIZ ANA"]),
          comision("CURSO 08A", ["Pereyra a designar"])
        ]),
        aporte("Mecánica", [comision("CURSO 07", ["PEREYRA A DESIGNAR"])])
      ])
    ).toEqual([
      {
        tipo: "por-designar",
        texto: "PEREYRA A DESIGNAR",
        comisiones: ["CURSO 07", "CURSO 08A"]
      }
    ]);
  });
});

describe("comisiones internacionales", () => {
  const sabado = [clase("Sábado", "09:00", "13:00")];

  it("señala un posible cupo si comparte horario y docentes con otra comisión", () => {
    expect(
      avisar("posible-cupo-internacional", [
        aporte("Mecánica", [
          comision("CURSO 01", ["A", "B", "SEISDEDOS"], sabado),
          comision("CURSO 02", ["C"], sabado),
          comision("CURSO 01i", ["A", "B"], sabado)
        ])
      ])
    ).toEqual([
      {
        tipo: "posible-cupo-internacional",
        variante: { nombre: "CURSO 01i", carreras: ["Mecánica"], docentes: ["A", "B"] },
        otras: [{ nombre: "CURSO 01", carreras: ["Mecánica"], docentes: ["A", "B", "SEISDEDOS"] }]
      }
    ]);
  });

  it.each([
    ["el equipo es idéntico", ["A", "SEISDEDOS"], sabado],
    ["el horario es otro", ["A"], [clase("Sábado", "14:00", "18:00")]],
    ["no comparten docentes", ["Z"], sabado]
  ])("no señala un cupo si %s", (_, docentes, clases) => {
    expect(
      avisar("posible-cupo-internacional", [
        aporte("Mecánica", [
          comision("CURSO 01", ["A", "SEISDEDOS"], sabado),
          comision("Curso para Estudiantes Internacionales", docentes, clases)
        ])
      ])
    ).toEqual([]);
  });

  it("señala una posible inscripción común si no tiene horario y reúne varios equipos", () => {
    const [aviso, ...otros] = avisar("posible-inscripcion-comun", [
      aporte("Informática", [
        comision("CURSO: 01", ["PODBEREZSKI", "LUDUEÑO"], sabado),
        comision("CURSO: 02", ["BUCHWALD", "GENENDER"], [clase("Lunes")]),
        comision("CURSO: 03", ["OTRO"], [clase("Lunes")]),
        comision("CURSO: Estudiantes Internacionales", ["BUCHWALD", "PODBEREZSKI"])
      ])
    ]);
    expect(otros).toEqual([]);
    expect(aviso?.variante.docentes).toEqual(["BUCHWALD", "PODBEREZSKI"]);
    expect(aviso?.otras.map((o) => o.nombre)).toEqual(["CURSO: 01", "CURSO: 02"]);
  });

  it("no señala una inscripción común si todos vienen de una misma comisión", () => {
    expect(
      avisar("posible-inscripcion-comun", [
        aporte("Informática", [
          comision("CURSO 01", ["A", "B", "C"]),
          comision("CURSO 02", ["A", "D"]),
          comision("CURSO 01i", ["A", "B"])
        ])
      ])
    ).toEqual([]);
  });

  it("aplica el mismo criterio a las subcomisiones internacionales", () => {
    expect(
      avisar("posible-cupo-internacional", [
        aporte("Informática", [
          comisionDividida("CURSO 01", [
            subcomision("CURSO 01A", ["A", "B"], sabado),
            subcomision("CURSO 01i", ["A"], sabado)
          ])
        ])
      ])
    ).toMatchObject([{ variante: { nombre: "CURSO 01i" }, otras: [{ nombre: "CURSO 01A" }] }]);
  });
});

describe("roles", () => {
  it("señala a un docente con roles distintos según la carrera, de mayor a menor", () => {
    expect(
      avisar("roles-distintos", [
        aporte("Civil", [comision("CURSO 01", [docente("IRIANNI", "Jefe/a Trabajos Practicos")])]),
        aporte("Mecánica", [comision("CURSO 01", [docente("IRIANNI", "Profesor/a Adjunto/a")])])
      ])
    ).toEqual([
      {
        tipo: "roles-distintos",
        nombreSiu: "IRIANNI",
        comision: "CURSO 01",
        roles: [
          { rol: "profesor adjunto", carreras: ["Mecánica"] },
          { rol: "jefe de trabajos prácticos", carreras: ["Civil"] }
        ]
      }
    ]);
  });

  it("no distingue dos formas de publicar el mismo rol ni un rol omitido", () => {
    expect(
      avisar("roles-distintos", [
        aporte("Civil", [comision("CURSO 01", [docente("A", "JTP"), docente("B", "JTP")])]),
        aporte("Mecánica", [
          comision("CURSO 01", [docente("A", "Jefe/a Trabajos Practicos"), docente("B")])
        ])
      ])
    ).toEqual([]);
  });

  it("señala un rol desconocido solo si el docente no tiene otro que se reconozca", () => {
    expect(
      avisar("rol-desconocido", [
        aporte("Civil", [
          comision("CURSO 01", [
            docente("A", "Colaborador/a"),
            docente("B", "Colaborador/a"),
            docente("C", "Coordinador/a"),
            docente("D")
          ]),
          comision("CURSO 02", [docente("B", "JTP")])
        ])
      ])
    ).toEqual([{ tipo: "rol-desconocido", nombreSiu: "A", roles: ["Colaborador/a"] }]);
  });
});
