import type { SincronizacionCodigos } from "@/model/codigos";
import type { Candidato, DocenteEmparejado, DocenteRegistrado } from "@/model/docentes";
import type { Catedra } from "@/model/ofertas";
import type { MateriaPreparada } from "@/model/preparacion/preparacion";
import { describe, expect, it } from "vitest";
import { clavePar } from "./puntuacion";
import {
  aplicarNombresPropuestos,
  aplicarPuntuacionIa,
  deshacerPuntuacionIa,
  DOCENTE_NUEVO,
  editarNombre,
  elegirDocente,
  iniciarRevision,
  marcarReasignacion,
  materiasEnRevision,
  materiasRevisadas,
  planificarAplicacion,
  resolverDecisiones,
  resumenMateria,
  type Confirmacion
} from "./revision";

function uuid(n: number) {
  return `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

function materiaBase(codigo: string) {
  return { codigo, nombre: `Materia ${codigo}` };
}

function registrado(
  n: number,
  nombreSiu: string | null,
  codigoMateria = "TA001",
  nombre = `Docente ${n}`
): DocenteRegistrado {
  return { codigo: uuid(n), nombre, nombreSiu, codigoMateria };
}

function candidato(
  docente: DocenteRegistrado,
  { puntaje = 1, trigramas = puntaje }: { puntaje?: number; trigramas?: number } = {}
): Candidato {
  return {
    ...docente,
    puntaje,
    desglose: { trigramas, cobertura: 1, bonoColegas: 0, bonoMenciones: 0 }
  };
}

function emparejado(nombreSiu: string, docente: DocenteRegistrado): DocenteEmparejado {
  return { nombreSiu, rol: null, rolesSiu: [], estado: "registrado", docente };
}

function nuevo(
  nombreSiu: string,
  candidatos: Candidato[],
  anterior?: DocenteRegistrado
): DocenteEmparejado {
  return {
    nombreSiu,
    rol: null,
    rolesSiu: [],
    estado: "nuevo",
    motivo: anterior
      ? anterior.nombreSiu === nombreSiu
        ? "nombre-distinto"
        : "recortado"
      : "sin-vinculo",
    anterior,
    candidatos
  };
}

function materiaPreparada(
  codigo: string,
  docentesPorCodigo: Record<string, DocenteEmparejado[]>,
  catedras: Catedra[] = [
    { docentes: [{ nombre: "PEREZ JUAN", rol: "Ayudante" }], comisiones: ["Curso 1"], carreras: [] }
  ]
): MateriaPreparada {
  return {
    ...materiaBase(codigo),
    cuatrimestre: { numero: 1, anio: 2027 },
    carreras: ["Ingeniería en Informática"],
    resolucion: "unica",
    catedras,
    docentes: docentesPorCodigo
  };
}

function sincronizacion({
  sinRegistrar = [],
  pendientes = [],
  ambiguos = [],
  fallidos = []
}: {
  sinRegistrar?: string[];
  pendientes?: string[];
  ambiguos?: string[];
  fallidos?: string[];
} = {}): SincronizacionCodigos {
  return {
    sinRegistrar: sinRegistrar.map(materiaBase),
    pendientes: pendientes.map(materiaBase),
    ambiguos: ambiguos.map((c) => ({ ...materiaBase(c), candidatos: ["XX003", "XX004"] })),
    aplicados: [],
    fallidos: fallidos.map((a) => ({ de: "XX005", a, nombre: "Otro nombre", error: "FK" }))
  };
}

const SIN_DECISIONES: Confirmacion = { decisiones: [], apartarConflictos: false };

const perez = { nombres: "Juan", apellidos: "Pérez" };

describe("resolverDecisiones", () => {
  const conPendientes = sincronizacion({
    sinRegistrar: ["TA301", "TA302", "TA303"],
    pendientes: ["XX001", "XX002"]
  });
  const decisiones: Confirmacion["decisiones"] = [
    { codigo: "TA301", accion: "alta" },
    { codigo: "TA302", accion: "vincular", de: "XX001" },
    { codigo: "TA303", accion: "omitir" }
  ];

  it("aparta las omitidas, marca las altas y vincula cada materia con la no identificada elegida", () => {
    const { apartados, vinculos, altas } = resolverDecisiones(conPendientes, {
      decisiones,
      apartarConflictos: false
    });

    expect([...apartados]).toEqual(["TA303"]);
    expect([...vinculos]).toEqual([["TA302", "XX001"]]);
    expect([...altas]).toEqual(["TA301"]);
  });

  it("aparta las materias con conflictos de código", () => {
    const { apartados } = resolverDecisiones(
      sincronizacion({ ambiguos: ["TA304"], fallidos: ["TA305"] }),
      { decisiones: [], apartarConflictos: true }
    );

    expect([...apartados]).toEqual(["TA304", "TA305"]);
  });

  it("no exige decisiones cuando no hay materias sin registrar", () => {
    expect(() => resolverDecisiones(sincronizacion(), SIN_DECISIONES)).not.toThrow();
  });

  it("rechaza los conflictos de código sin apartar", () => {
    expect(() =>
      resolverDecisiones(sincronizacion({ ambiguos: ["TA304"] }), SIN_DECISIONES)
    ).toThrow();
  });

  it.each<[string, Confirmacion["decisiones"]]>([
    ["una decisión faltante", decisiones.slice(0, 2)],
    ["una decisión duplicada", [...decisiones, decisiones[0]!]],
    ["una materia desconocida", [...decisiones, { accion: "alta", codigo: "TA404" }]],
    [
      "una no identificada asignada dos veces",
      [...decisiones.slice(0, 2), { accion: "vincular", codigo: "TA303", de: "XX001" }]
    ],
    [
      "una no identificada que no está pendiente",
      [...decisiones.slice(0, 2), { accion: "vincular", codigo: "TA303", de: "XX003" }]
    ]
  ])("rechaza las decisiones si hay %s", (_, cambiadas) => {
    expect(() =>
      resolverDecisiones(conPendientes, { decisiones: cambiadas, apartarConflictos: false })
    ).toThrow();
  });
});

describe("iniciarRevision", () => {
  it("conserva el orden, adjunta codigoEnBase y esAlta, usa docentes de la vinculada y excluye apartadas", () => {
    const estado = iniciarRevision(
      {
        materias: [
          materiaPreparada("TA300", { TA300: [nuevo("DE TA300", [])] }),
          materiaPreparada("6101", { "6101": [nuevo("DE 6101", [])] }),
          materiaPreparada("TA301", {
            TA301: [nuevo("DE TA301", [])],
            XX001: [nuevo("DE XX001", [])]
          }),
          materiaPreparada("TA302", { TA302: [nuevo("DE TA302", [])] }),
          materiaPreparada("TA303", { TA303: [nuevo("DE TA303", [])] })
        ],
        sincronizacionCodigos: sincronizacion({
          sinRegistrar: ["TA301", "TA302", "TA303"],
          pendientes: ["XX001"]
        })
      },
      {
        decisiones: [
          { codigo: "TA301", accion: "vincular", de: "XX001" },
          { codigo: "TA302", accion: "alta" },
          { codigo: "TA303", accion: "omitir" }
        ],
        apartarConflictos: false
      }
    );

    expect(
      materiasEnRevision(estado).map((m) => ({
        codigo: m.codigo,
        codigoEnBase: m.codigoEnBase,
        esAlta: m.esAlta,
        docentes: m.docentes.map((d) => d.nombreSiu)
      }))
    ).toEqual([
      { codigo: "TA300", codigoEnBase: "TA300", esAlta: false, docentes: ["DE TA300"] },
      { codigo: "6101", codigoEnBase: "6101", esAlta: false, docentes: ["DE 6101"] },
      { codigo: "TA301", codigoEnBase: "XX001", esAlta: false, docentes: ["DE XX001"] },
      { codigo: "TA302", codigoEnBase: "TA302", esAlta: true, docentes: ["DE TA302"] }
    ]);
  });
});

describe("selecciones, transferencias de vínculo y reasignación", () => {
  const anterior = registrado(1, "PEREZ JUAN", "TA001", "Pérez viejo");
  const otro = registrado(2, null, "TA001", "Pérez real");

  function estadoInicial() {
    return iniciarRevision(
      {
        materias: [
          materiaPreparada("TA001", {
            TA001: [nuevo("PEREZ JUAN", [candidato(anterior), candidato(otro)], anterior)]
          })
        ],
        sincronizacionCodigos: sincronizacion()
      },
      SIN_DECISIONES
    );
  }

  it("proyecta la transferencia de vínculo y depura la reasignación automáticamente al cambiar la elección", () => {
    let estado = estadoInicial();

    estado = elegirDocente(estado, "TA001", "PEREZ JUAN", anterior.codigo);
    estado = marcarReasignacion(estado, "TA001", "PEREZ JUAN", true);
    expect(resumenMateria(estado, "TA001")?.vinculados[0]?.transferencia).toBeNull();

    estado = elegirDocente(estado, "TA001", "PEREZ JUAN", otro.codigo);
    expect(resumenMateria(estado, "TA001")?.vinculados[0]?.transferencia).toEqual({
      anterior,
      destino: { nombre: "Pérez real", codigoMateria: "TA001" },
      reasignar: false
    });

    estado = marcarReasignacion(estado, "TA001", "PEREZ JUAN", true);
    expect(resumenMateria(estado, "TA001")?.vinculados[0]?.transferencia?.reasignar).toBe(true);

    estado = elegirDocente(estado, "TA001", "PEREZ JUAN", DOCENTE_NUEVO);
    expect(resumenMateria(estado, "TA001")?.vinculados[0]?.transferencia).toEqual({
      anterior,
      destino: { nombre: "el docente nuevo" },
      reasignar: false
    });
  });
});

describe("puntuación con IA y deshacer", () => {
  const d1 = registrado(1, null, "CB001", "Ruiz 1");
  const d2 = registrado(2, null, "CB001", "Ruiz 2");
  const anterior = registrado(3, "RUIZ MARIA", "CB001", "Viejo");

  function estadoCon(docentes: DocenteEmparejado[], codigo = "CB001") {
    return iniciarRevision(
      {
        materias: [materiaPreparada(codigo, { [codigo]: docentes })],
        sincronizacionCodigos: sincronizacion()
      },
      SIN_DECISIONES
    );
  }

  it("anota probabilidades conservando el orden, preselecciona sin repetir y propone nuevo si no hay candidatos o baja probabilidad", () => {
    const docentes = [
      nuevo("RUIZ MARIA", [candidato(d1, { puntaje: 0.4 }), candidato(d2)]),
      nuevo("RUIZ JUAN", [candidato(d1)]),
      nuevo("PEREZ ANA", [])
    ];
    const respuestas = {
      [clavePar("RUIZ MARIA", d1.codigo)]: 0.8,
      [clavePar("RUIZ MARIA", d2.codigo)]: 0.7,
      [clavePar("RUIZ JUAN", d1.codigo)]: 0.9
    };

    const conIa = aplicarPuntuacionIa(estadoCon(docentes), "CB001", respuestas);
    const resumen = resumenMateria(conIa, "CB001")!;

    expect(resumen.sinVincular.map((p) => [p.docente.nombreSiu, p.elegido])).toEqual([
      ["RUIZ MARIA", d2.codigo],
      ["RUIZ JUAN", d1.codigo],
      ["PEREZ ANA", DOCENTE_NUEVO]
    ]);
    expect(
      resumen.sinVincular[0]?.docente.candidatos.map((c) => [c.codigo, c.probabilidad])
    ).toEqual([
      [d1.codigo, 0.8],
      [d2.codigo, 0.7]
    ]);
    expect(resumen.sinVincular[0]?.docente.probabilidadNuevo).toBeCloseTo(0.2);

    const baja = aplicarPuntuacionIa(estadoCon(docentes), "CB001", {
      ...respuestas,
      [clavePar("RUIZ JUAN", d1.codigo)]: 0.2
    });
    expect(
      resumenMateria(baja, "CB001")?.sinVincular.find((p) => p.docente.nombreSiu === "RUIZ JUAN")
        ?.elegido
    ).toBe(DOCENTE_NUEVO);
  });

  it("no preselecciona nada ante respuestas parciales o inválidas", () => {
    const docentes = [nuevo("RUIZ MARIA", [candidato(d1), candidato(d2)]), nuevo("PEREZ ANA", [])];

    for (const parcial of [
      {},
      { [clavePar("RUIZ MARIA", d1.codigo)]: 1.5, [clavePar("RUIZ MARIA", d2.codigo)]: null }
    ]) {
      const conIa = aplicarPuntuacionIa(estadoCon(docentes), "CB001", parcial);
      const resumen = resumenMateria(conIa, "CB001")!;
      expect(resumen.sinVincular.every((p) => p.elegido === "")).toBe(true);
      expect(resumen.sinVincular[0]?.docente.probabilidadNuevo).toBeUndefined();
    }
  });

  it("respeta selecciones manuales, no propone nuevo por un conflicto y desempata por trigramas y misma materia", () => {
    const docentes = [
      nuevo("RUIZ MARIA", [candidato(d1), candidato(d2)]),
      nuevo("RUIZ JUAN", [candidato(d1)]),
      nuevo("PEREZ ANA", [])
    ];
    let estado = elegirDocente(estadoCon(docentes), "CB001", "RUIZ MARIA", d1.codigo);
    estado = aplicarPuntuacionIa(estado, "CB001", {
      [clavePar("RUIZ MARIA", d1.codigo)]: 0.8,
      [clavePar("RUIZ MARIA", d2.codigo)]: 0.7,
      [clavePar("RUIZ JUAN", d1.codigo)]: 0.9
    });

    expect(
      resumenMateria(estado, "CB001")?.sinVincular.map((p) => [p.docente.nombreSiu, p.elegido])
    ).toEqual([
      ["RUIZ MARIA", d1.codigo],
      ["RUIZ JUAN", ""],
      ["PEREZ ANA", DOCENTE_NUEVO]
    ]);

    const bajo = registrado(10, null, "CB001");
    const alto = registrado(11, null, "CB001");
    const empateTrigramas = aplicarPuntuacionIa(
      estadoCon([
        nuevo("RUIZ MARIA", [
          candidato(bajo, { puntaje: 0.5, trigramas: 0.4 }),
          candidato(alto, { puntaje: 0.5, trigramas: 0.9 })
        ])
      ]),
      "CB001",
      {
        [clavePar("RUIZ MARIA", bajo.codigo)]: 0.8,
        [clavePar("RUIZ MARIA", alto.codigo)]: 0.8
      }
    );
    expect(resumenMateria(empateTrigramas, "CB001")?.sinVincular[0]?.elegido).toBe(alto.codigo);

    const equivalencia = registrado(12, null, "6101");
    const propio = registrado(13, null, "CB001");
    const empateMateria = aplicarPuntuacionIa(
      estadoCon([
        nuevo("RUIZ MARIA", [
          candidato(equivalencia, { puntaje: 0.5, trigramas: 0.8 }),
          candidato(propio, { puntaje: 0.5, trigramas: 0.8 })
        ])
      ]),
      "CB001",
      {
        [clavePar("RUIZ MARIA", equivalencia.codigo)]: 0.8,
        [clavePar("RUIZ MARIA", propio.codigo)]: 0.8
      }
    );
    expect(resumenMateria(empateMateria, "CB001")?.sinVincular[0]?.elegido).toBe(propio.codigo);
  });

  it("deshace la última resolución con IA restaurando elecciones y depurando solo reasignaciones revertidas", () => {
    const docentes = [
      nuevo("RUIZ MARIA", [candidato(anterior), candidato(d1)], anterior),
      nuevo("RUIZ JUAN", [candidato(anterior), candidato(d2)], anterior)
    ];
    let estado = estadoCon(docentes);
    estado = elegirDocente(estado, "CB001", "RUIZ MARIA", d1.codigo);
    estado = marcarReasignacion(estado, "CB001", "RUIZ MARIA", true);

    estado = aplicarPuntuacionIa(estado, "CB001", {
      [clavePar("RUIZ MARIA", anterior.codigo)]: 0.1,
      [clavePar("RUIZ MARIA", d1.codigo)]: 0.9,
      [clavePar("RUIZ JUAN", anterior.codigo)]: 0.1,
      [clavePar("RUIZ JUAN", d2.codigo)]: 0.9
    });
    estado = marcarReasignacion(estado, "CB001", "RUIZ JUAN", true);

    expect(resumenMateria(estado, "CB001")?.puedeDeshacerIa).toBe(true);
    expect(resumenMateria(estado, "CB001")?.vinculados[1]?.transferencia?.reasignar).toBe(true);

    estado = deshacerPuntuacionIa(estado, "CB001");
    const resumen = resumenMateria(estado, "CB001")!;

    expect(resumen.puedeDeshacerIa).toBe(false);
    expect(resumen.vinculados[0]?.elegido).toBe(d1.codigo);
    expect(resumen.vinculados[0]?.transferencia?.reasignar).toBe(true);
    expect(resumen.vinculados[1]?.elegido).toBe("");
    expect(resumen.vinculados[1]?.transferencia).toBeNull();
    expect(resumen.vinculados[0]?.docente.probabilidadNuevo).toBeUndefined();
  });
});

describe("consistencia de progreso, nombres nuevos y nombre de cátedra", () => {
  const propio = registrado(1, null, "TA001", "González");
  const titular = registrado(2, "LOPEZ ANA", "TA001", "López");

  function estadoCatedra() {
    return iniciarRevision(
      {
        materias: [
          materiaPreparada(
            "TA001",
            {
              TA001: [
                emparejado("LOPEZ ANA", titular),
                nuevo("DE LA FUENTE JUAN", [candidato(propio)]),
                nuevo("PEREZ JUAN", [candidato(propio)])
              ]
            },
            [
              {
                docentes: [
                  { nombre: "PEREZ JUAN", rol: "Ayudante de 2da" },
                  { nombre: "DE LA FUENTE JUAN", rol: "Jefe de Trabajos Prácticos" },
                  { nombre: "LOPEZ ANA", rol: "Profesor Titular" },
                  { nombre: "LOPEZ ANA", rol: "Profesor Titular" }
                ],
                comisiones: ["Curso 1"],
                carreras: ["Ingeniería en Informática"]
              }
            ]
          )
        ],
        sincronizacionCodigos: sincronizacion()
      },
      SIN_DECISIONES
    );
  }

  it("un docente nuevo no cuenta como resuelto hasta tener apellido, ni si hay candidato duplicado", () => {
    let estado = estadoCatedra();
    estado = elegirDocente(estado, "TA001", "DE LA FUENTE JUAN", DOCENTE_NUEVO);
    estado = elegirDocente(estado, "TA001", "PEREZ JUAN", propio.codigo);

    let resumen = resumenMateria(estado, "TA001")!;
    expect(resumen.resueltos).toBe(2);
    expect(resumen.totalDocentes).toBe(3);
    expect(resumen.estaLista).toBe(false);
    expect(materiasRevisadas(estado).has("TA001")).toBe(false);
    expect(resumen.catedrasResueltas).toBe(0);

    estado = editarNombre(estado, "TA001", "DE LA FUENTE JUAN", {
      apellidos: "   ",
      nombres: "Juan"
    });
    expect(resumenMateria(estado, "TA001")?.estaLista).toBe(false);

    estado = aplicarNombresPropuestos(estado, "TA001", {
      "DE LA FUENTE JUAN": {
        nombre: { apellidos: "De la Fuente", nombres: "Juan" },
        confianza: 0.7,
        motivos: ["dudoso"]
      }
    });
    expect(resumenMateria(estado, "TA001")?.nombres["DE LA FUENTE JUAN"]?.nombre.apellidos).toBe(
      "   "
    );

    estado = editarNombre(estado, "TA001", "DE LA FUENTE JUAN", {
      apellidos: "De la Fuente",
      nombres: "Juan"
    });
    resumen = resumenMateria(estado, "TA001")!;
    expect(resumen.resueltos).toBe(3);
    expect(resumen.estaLista).toBe(true);
    expect(materiasRevisadas(estado).has("TA001")).toBe(true);
    expect(resumen.catedrasResueltas).toBe(1);
    expect(resumen.nombres["DE LA FUENTE JUAN"]).toEqual({
      nombre: { apellidos: "De la Fuente", nombres: "Juan" },
      confianza: null,
      motivos: []
    });

    const duplicado = elegirDocente(estado, "TA001", "DE LA FUENTE JUAN", propio.codigo);
    expect(resumenMateria(duplicado, "TA001")?.estaLista).toBe(false);
    expect(materiasRevisadas(duplicado).has("TA001")).toBe(false);
    expect(planificarAplicacion(duplicado)).toEqual([]);
  });

  it("arma el nombre de cátedra de mayor a menor rol respetando conectores de apellidos", () => {
    const estado = estadoCatedra();
    const [catedra] = resumenMateria(estado, "TA001")!.catedras;

    expect(catedra?.nombre).toBe("López-De la Fuente-Perez");
    expect(catedra?.integrantes).toEqual([
      { nombreSiu: "LOPEZ ANA", nombreCorto: "López", pendiente: false, motivo: undefined },
      {
        nombreSiu: "DE LA FUENTE JUAN",
        nombreCorto: "De la Fuente",
        pendiente: true,
        motivo: "sin-vinculo"
      },
      { nombreSiu: "PEREZ JUAN", nombreCorto: "Perez", pendiente: true, motivo: "sin-vinculo" }
    ]);
  });
});

describe("planificarAplicacion", () => {
  it("planifica mantener, revincular, vincular, copiar, alta, desvinculo y omite materias incompletas", () => {
    const gomez = registrado(1, "GOMEZ ANA", "TA001");
    const recortado = registrado(2, "DIAZ M", "TA001");
    const equivocado = registrado(3, "LOPEZ LUIS", "TA001");
    const propio = registrado(4, null, "TA001");
    const deEquivalencia = registrado(5, null, "6101");
    const deNoIdentificada = registrado(6, null, "XX001");

    let estado = iniciarRevision(
      {
        materias: [
          materiaPreparada("TA001", {
            TA001: [
              emparejado("GOMEZ ANA", gomez),
              nuevo("DIAZ MARIA", [candidato(recortado)], recortado),
              nuevo("LOPEZ LUIS", [candidato(equivocado), candidato(propio)], equivocado),
              nuevo("SILVA CARLOS", [candidato(deEquivalencia)]),
              nuevo("PEREZ JUAN", [])
            ]
          }),
          materiaPreparada("TA002", {
            XX001: [nuevo("RUIZ SOFIA", [candidato(deNoIdentificada)])]
          }),
          materiaPreparada("TA003", { TA003: [] }),
          materiaPreparada("TA004", { TA004: [nuevo("PENDIENTE UNO", [])] })
        ],
        sincronizacionCodigos: sincronizacion({
          sinRegistrar: ["TA002", "TA003"],
          pendientes: ["XX001"]
        })
      },
      {
        decisiones: [
          { codigo: "TA002", accion: "vincular", de: "XX001" },
          { codigo: "TA003", accion: "alta" }
        ],
        apartarConflictos: false
      }
    );

    estado = elegirDocente(estado, "TA001", "DIAZ MARIA", recortado.codigo);
    estado = elegirDocente(estado, "TA001", "LOPEZ LUIS", propio.codigo);
    estado = marcarReasignacion(estado, "TA001", "LOPEZ LUIS", true);
    estado = elegirDocente(estado, "TA001", "SILVA CARLOS", deEquivalencia.codigo);
    estado = elegirDocente(estado, "TA001", "PEREZ JUAN", DOCENTE_NUEVO);
    estado = editarNombre(estado, "TA001", "PEREZ JUAN", perez);

    estado = elegirDocente(estado, "TA002", "RUIZ SOFIA", deNoIdentificada.codigo);

    const planificaciones = planificarAplicacion(estado);

    expect(planificaciones.map((p) => p.codigo)).toEqual(["TA001", "TA002", "TA003"]);
    expect(planificaciones[0]?.docentes).toEqual([
      { tipo: "mantener", nombreSiu: "GOMEZ ANA", codigo: gomez.codigo },
      {
        tipo: "revincular",
        nombreSiu: "DIAZ MARIA",
        codigo: recortado.codigo,
        nombreSiuAnterior: "DIAZ M"
      },
      {
        tipo: "vincular",
        nombreSiu: "LOPEZ LUIS",
        codigo: propio.codigo,
        desvinculo: { codigo: equivocado.codigo, nombreSiu: "LOPEZ LUIS", mover: true }
      },
      {
        tipo: "copiar",
        nombreSiu: "SILVA CARLOS",
        codigo: deEquivalencia.codigo,
        desvinculo: undefined
      },
      { tipo: "alta", nombreSiu: "PEREZ JUAN", nombre: perez, desvinculo: undefined }
    ]);

    const sinMover = marcarReasignacion(estado, "TA001", "LOPEZ LUIS", false);
    expect(planificarAplicacion(sinMover)[0]?.docentes[2]).toMatchObject({
      tipo: "vincular",
      desvinculo: { codigo: equivocado.codigo, nombreSiu: "LOPEZ LUIS", mover: false }
    });

    expect(planificaciones[1]).toMatchObject({
      codigo: "TA002",
      codigoEnBase: "XX001",
      esAlta: false,
      docentes: [{ tipo: "vincular", nombreSiu: "RUIZ SOFIA", codigo: deNoIdentificada.codigo }]
    });

    expect(planificaciones[2]).toMatchObject({
      codigo: "TA003",
      codigoEnBase: "TA003",
      esAlta: true,
      docentes: []
    });
  });
});
