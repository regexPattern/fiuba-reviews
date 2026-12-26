import type { PlanificacionMateria } from "@/model/aplicacion/aplicacion";
import type { SincronizacionCodigos } from "@/model/codigos";
import type {
  Candidato,
  DocenteEmparejado,
  DocenteRegistrado,
  DocenteVinculado
} from "@/model/docentes";
import type { AporteCarrera, Catedra, Cuatrimestre } from "@/model/ofertas";
import type {
  CatedraConNombres,
  MateriaPreparada,
  MateriaSoloNombres
} from "@/model/preparacion/preparacion";
import { describe, expect, it } from "vitest";
import {
  deducirCatedras,
  SIN_DECISIONES as SIN_DECISIONES_MATERIA,
  type DecisionesMateria
} from "@/model/preparacion/deduccion";
import { DOCENTE_NUEVO } from "./destinos";
import { clavePar } from "./puntuacion";
import {
  aplicarNombresPropuestos,
  aplicarPuntuacionIa,
  armarPedidoNombres,
  confirmarNombre,
  decidirGrafias,
  deshacerGrafias,
  deshacerPuntuacionIa,
  editarNombre,
  elegirAporte,
  elegirDocente,
  estaAlDia,
  estaApartada,
  iniciarRevision,
  marcarReasignacion,
  materiasConAvisos,
  materiasConNombresSinConfirmar,
  materiasEnRevision,
  materiasPorDecidir,
  materiasRevisadas,
  planificarAplicacion,
  resolverDecisiones,
  resumenMateria,
  type Confirmacion,
  type EstadoRevision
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
  return {
    codigo: uuid(n),
    nombre,
    nombreSiu,
    codigoMateria,
    nombreCompleto: nombreSiu ? { apellidos: "Apellido", nombres: "Nombre" } : undefined
  };
}

function sinNombre(n: number, nombreSiu: string, codigoMateria = "TA001"): DocenteVinculado {
  return { ...registrado(n, nombreSiu, codigoMateria), nombreSiu, nombreCompleto: undefined };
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
  ],
  ausentes: Record<string, DocenteVinculado[]> = {}
): MateriaPreparada {
  const nombres = Object.values(docentesPorCodigo).flatMap((lista) =>
    lista.map((d) => d.nombreSiu)
  );
  const publicados = nombres.map((nombre) => ({ nombre, rol: null }));
  const version = {
    carrera: "Ingeniería en Informática",
    nombre: "Curso 1",
    docentes: publicados,
    clases: [],
    clasesPropias: [],
    subcomisiones: [],
    campoDocentes: "publicado" as const,
    porDesignar: []
  };
  return {
    ...materiaBase(codigo),
    cuatrimestre: { numero: 1, anio: 2027 },
    carreras: ["Ingeniería en Informática"],
    codigosCarreras: [1],
    aportes: [],
    decisiones: SIN_DECISIONES_MATERIA,
    resolucion: "unica",
    catedras,
    comisiones: [
      {
        nombre: "Curso 1",
        docentes: publicados,
        versiones: [version],
        tieneDiferencias: false,
        tieneVersionCompleta: true
      }
    ],
    grafiasDudosas: [],
    carrerasSinElegir: [],
    erroresLectura: [],
    avisos: [],
    catedrasRegistradas: {},
    docentes: docentesPorCodigo,
    ausentes,
    ultimaActualizacion: null,
    estaAlDia: false
  };
}

function catedraRegistrada(
  codigo: string,
  docentes: DocenteRegistrado[],
  activa = true
): CatedraConNombres {
  return {
    codigo,
    activa,
    docentes: docentes.map((d) => ({ codigo: d.codigo, nombre: d.nombre, rol: null }))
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

function nombreDe(nombreSiu: string) {
  const [apellidos, nombres] = nombreSiu.split(" ") as [string, string];
  return { apellidos: `Apellido ${apellidos}`, nombres: `Nombre ${nombres}` };
}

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
        soloNombres: [],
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
        ...(m.tipo === "con-oferta" && { codigoEnBase: m.codigoEnBase, esAlta: m.esAlta }),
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
        soloNombres: [],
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
        soloNombres: [],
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

    const conIa = aplicarPuntuacionIa(estadoCon(docentes), "CB001", "sinVincular", respuestas);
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

    const baja = aplicarPuntuacionIa(estadoCon(docentes), "CB001", "sinVincular", {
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
      const conIa = aplicarPuntuacionIa(estadoCon(docentes), "CB001", "sinVincular", parcial);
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
    estado = aplicarPuntuacionIa(estado, "CB001", "sinVincular", {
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
      "sinVincular",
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
      "sinVincular",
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

    estado = aplicarPuntuacionIa(estado, "CB001", "vinculados", {
      [clavePar("RUIZ MARIA", anterior.codigo)]: 0.1,
      [clavePar("RUIZ MARIA", d1.codigo)]: 0.9,
      [clavePar("RUIZ JUAN", anterior.codigo)]: 0.1,
      [clavePar("RUIZ JUAN", d2.codigo)]: 0.9
    });
    estado = marcarReasignacion(estado, "CB001", "RUIZ JUAN", true);

    expect(resumenMateria(estado, "CB001")?.puedeDeshacerIa.vinculados).toBe(true);
    expect(resumenMateria(estado, "CB001")?.vinculados[1]?.transferencia?.reasignar).toBe(true);

    estado = deshacerPuntuacionIa(estado, "CB001", "vinculados");
    const resumen = resumenMateria(estado, "CB001")!;

    expect(resumen.puedeDeshacerIa.vinculados).toBe(false);
    expect(resumen.vinculados[0]?.elegido).toBe(d1.codigo);
    expect(resumen.vinculados[0]?.transferencia?.reasignar).toBe(true);
    expect(resumen.vinculados[1]?.elegido).toBe("");
    expect(resumen.vinculados[1]?.transferencia).toBeNull();
    expect(resumen.vinculados[0]?.docente.probabilidadNuevo).toBeUndefined();
  });

  it("al deshacer los vínculos conserva los nombres ya generados", () => {
    let estado = aplicarPuntuacionIa(
      estadoCon([nuevo("PEREZ ANA", [])]),
      "CB001",
      "sinVincular",
      {}
    );
    expect(resumenMateria(estado, "CB001")?.sinVincularElegidos).toBe(1);
    const propuesto = { nombre: perez, confianza: 1, motivos: [] };
    estado = aplicarNombresPropuestos(estado, "CB001", { "PEREZ ANA": propuesto });

    estado = deshacerPuntuacionIa(estado, "CB001", "sinVincular");
    expect(resumenMateria(estado, "CB001")?.sinVincularElegidos).toBe(0);

    estado = elegirDocente(estado, "CB001", "PEREZ ANA", DOCENTE_NUEVO);
    expect(resumenMateria(estado, "CB001")?.nombresCompletos[0]?.propuesto).toEqual(propuesto);
  });

  it("puntúa y deshace cada grupo por separado, sin repetir un docente ya elegido en el otro", () => {
    const docentes = [
      nuevo("RUIZ MARIA", [candidato(anterior), candidato(d1)], anterior),
      nuevo("RUIZ JUAN", [candidato(d1), candidato(d2)])
    ];
    const elegidos = (estado: ReturnType<typeof estadoCon>) => {
      const { vinculados, sinVincular } = resumenMateria(estado, "CB001")!;
      return [vinculados[0]?.elegido, sinVincular[0]?.elegido];
    };

    const revisada = aplicarPuntuacionIa(estadoCon(docentes), "CB001", "vinculados", {
      [clavePar("RUIZ MARIA", anterior.codigo)]: 0.1,
      [clavePar("RUIZ MARIA", d1.codigo)]: 0.9
    });
    expect(elegidos(revisada)).toEqual([d1.codigo, ""]);

    const vinculada = aplicarPuntuacionIa(revisada, "CB001", "sinVincular", {
      [clavePar("RUIZ JUAN", d1.codigo)]: 0.9,
      [clavePar("RUIZ JUAN", d2.codigo)]: 0.8
    });
    expect(elegidos(vinculada)).toEqual([d1.codigo, d2.codigo]);
    expect(
      resumenMateria(vinculada, "CB001")?.vinculados[0]?.docente.candidatos[1]?.probabilidad
    ).toBe(0.9);

    const sinRevisar = deshacerPuntuacionIa(vinculada, "CB001", "vinculados");
    expect(elegidos(sinRevisar)).toEqual(["", d2.codigo]);
    expect(resumenMateria(sinRevisar, "CB001")?.puedeDeshacerIa).toEqual({
      vinculados: false,
      sinVincular: true
    });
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
        soloNombres: [],
        sincronizacionCodigos: sincronizacion()
      },
      SIN_DECISIONES
    );
  }

  const propuesto = (estado: ReturnType<typeof estadoCatedra>) =>
    resumenMateria(estado, "TA001")!.nombresCompletos.find(
      (n) => n.nombreSiu === "DE LA FUENTE JUAN"
    )?.propuesto;

  it("un docente no cuenta como resuelto hasta tener apellido y nombre, ni si hay candidato duplicado", () => {
    let estado = estadoCatedra();
    estado = elegirDocente(estado, "TA001", "DE LA FUENTE JUAN", DOCENTE_NUEVO);
    estado = elegirDocente(estado, "TA001", "PEREZ JUAN", propio.codigo);
    estado = editarNombre(estado, "TA001", "PEREZ JUAN", perez);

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
    expect(propuesto(estado)?.nombre.apellidos).toBe("   ");

    estado = editarNombre(estado, "TA001", "DE LA FUENTE JUAN", {
      apellidos: "De la Fuente",
      nombres: "Juan"
    });
    resumen = resumenMateria(estado, "TA001")!;
    expect(resumen.resueltos).toBe(3);
    expect(resumen.estaLista).toBe(true);
    expect(materiasRevisadas(estado).has("TA001")).toBe(true);
    expect(resumen.catedrasResueltas).toBe(1);
    expect(propuesto(estado)).toEqual({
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

  it("marca como nueva solo la combinación de docentes que no figura en la materia vinculada", () => {
    const ana = registrado(1, "LOPEZ ANA", "XX001", "López");
    const juan = registrado(2, null, "XX001", "Pérez");
    const otro = registrado(3, null, "XX001", "Pérez");
    const materia = materiaPreparada(
      "TA001",
      {
        XX001: [
          emparejado("LOPEZ ANA", ana),
          nuevo("PEREZ JUAN", [candidato(juan), candidato(otro)])
        ]
      },
      [
        {
          docentes: [
            { nombre: "PEREZ JUAN", rol: null },
            { nombre: "LOPEZ ANA", rol: null }
          ],
          comisiones: ["Curso 1"],
          carreras: []
        }
      ]
    );
    materia.catedrasRegistradas = { XX001: [catedraRegistrada("c1", [ana, juan], false)] };
    let estado = iniciarRevision(
      {
        materias: [materia],
        soloNombres: [],
        sincronizacionCodigos: sincronizacion({ sinRegistrar: ["TA001"], pendientes: ["XX001"] })
      },
      {
        decisiones: [{ codigo: "TA001", accion: "vincular", de: "XX001" }],
        apartarConflictos: false
      }
    );
    const esNueva = () => resumenMateria(estado, "TA001")!.catedras[0]!.esNueva;

    expect(esNueva()).toBe(false);
    estado = elegirDocente(estado, "TA001", "PEREZ JUAN", otro.codigo);
    expect(esNueva()).toBe(true);
    estado = elegirDocente(estado, "TA001", "PEREZ JUAN", juan.codigo);
    expect(esNueva()).toBe(false);
    estado = elegirDocente(estado, "TA001", "PEREZ JUAN", DOCENTE_NUEVO);
    expect(esNueva()).toBe(true);
  });
});

describe("materias al día", () => {
  it("se muestran en la revisión, pero no cuentan como revisadas ni se planifican", () => {
    const docente = registrado(1, "PEREZ JUAN");
    const materias = ["TA001", "TA002"].map((codigo) =>
      materiaPreparada(codigo, { [codigo]: [emparejado("PEREZ JUAN", docente)] })
    );
    materias[0]!.estaAlDia = true;
    const estado = iniciarRevision(
      { materias, soloNombres: [], sincronizacionCodigos: sincronizacion() },
      SIN_DECISIONES
    );

    expect(materiasEnRevision(estado).map((m) => [m.codigo, estaAlDia(m)])).toEqual([
      ["TA001", true],
      ["TA002", false]
    ]);
    expect([...materiasRevisadas(estado)]).toEqual(["TA002"]);
    expect(planificarAplicacion(estado).map((p) => p.codigo)).toEqual(["TA002"]);
  });
});

function conOferta(planificacion: PlanificacionMateria | undefined) {
  if (planificacion?.tipo !== "con-oferta") {
    throw new Error("Se esperaba la planificación de una materia con oferta");
  }
  return planificacion;
}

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
        soloNombres: [],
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

    for (const nombreSiu of ["DIAZ MARIA", "LOPEZ LUIS", "SILVA CARLOS"]) {
      estado = editarNombre(estado, "TA001", nombreSiu, nombreDe(nombreSiu));
    }

    estado = elegirDocente(estado, "TA002", "RUIZ SOFIA", deNoIdentificada.codigo);
    estado = editarNombre(estado, "TA002", "RUIZ SOFIA", nombreDe("RUIZ SOFIA"));

    const planificaciones = planificarAplicacion(estado);

    expect(planificaciones.map((p) => p.codigo)).toEqual(["TA001", "TA002", "TA003"]);
    expect(conOferta(planificaciones[0]).docentes).toEqual([
      { tipo: "mantener", nombreSiu: "GOMEZ ANA", codigo: gomez.codigo },
      {
        tipo: "revincular",
        nombreSiu: "DIAZ MARIA",
        codigo: recortado.codigo,
        nombreSiuAnterior: "DIAZ M",
        nombre: nombreDe("DIAZ MARIA")
      },
      {
        tipo: "vincular",
        nombreSiu: "LOPEZ LUIS",
        codigo: propio.codigo,
        nombre: nombreDe("LOPEZ LUIS"),
        desvinculo: { codigo: equivocado.codigo, nombreSiu: "LOPEZ LUIS", mover: true }
      },
      {
        tipo: "copiar",
        nombreSiu: "SILVA CARLOS",
        codigo: deEquivalencia.codigo,
        nombre: nombreDe("SILVA CARLOS"),
        desvinculo: undefined
      },
      { tipo: "alta", nombreSiu: "PEREZ JUAN", nombre: perez, desvinculo: undefined }
    ]);

    const sinMover = marcarReasignacion(estado, "TA001", "LOPEZ LUIS", false);
    expect(conOferta(planificarAplicacion(sinMover)[0]).docentes[2]).toMatchObject({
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

describe("nombres completos", () => {
  function estadoCon(
    docentes: DocenteEmparejado[],
    {
      ausentes = [],
      soloNombres = []
    }: { ausentes?: DocenteVinculado[]; soloNombres?: MateriaSoloNombres[] } = {}
  ) {
    return iniciarRevision(
      {
        materias: [materiaPreparada("TA001", { TA001: docentes }, undefined, { TA001: ausentes })],
        soloNombres,
        sincronizacionCodigos: sincronizacion()
      },
      SIN_DECISIONES
    );
  }

  const pedidos = (estado: ReturnType<typeof estadoCon>, codigo = "TA001") =>
    resumenMateria(estado, codigo)!.nombresCompletos.map((n) => n.nombreSiu);

  it("pide comentarios solo del docente elegido, del registrado o del ausente sin nombre completo", () => {
    const anterior = registrado(1, "PEREZ JUAN");
    const elegido = registrado(2, null, "6101");
    let estado = estadoCon(
      [
        nuevo("PEREZ JUAN CARLOS", [candidato(anterior), candidato(elegido)], anterior),
        nuevo("RUIZ ANA", [candidato(registrado(3, null))]),
        emparejado("PASTOR VERO", sinNombre(4, "pastor vero")),
        emparejado("LUNA LUIS", sinNombre(5, "luna luis"))
      ],
      { ausentes: [sinNombre(6, "sosa marina")] }
    );
    estado = elegirDocente(estado, "TA001", "PEREZ JUAN CARLOS", elegido.codigo);
    estado = elegirDocente(estado, "TA001", "RUIZ ANA", DOCENTE_NUEVO);
    estado = editarNombre(estado, "TA001", "LUNA LUIS", { apellidos: "Luna", nombres: "Luis" });

    expect(armarPedidoNombres(resumenMateria(estado, "TA001")!.nombresCompletos)).toEqual({
      nombresSiu: ["PEREZ JUAN CARLOS", "RUIZ ANA", "PASTOR VERO", "sosa marina"],
      codigosPorNombreSiu: {
        "PEREZ JUAN CARLOS": elegido.codigo,
        "PASTOR VERO": uuid(4),
        "sosa marina": uuid(6)
      }
    });
  });

  it("pide el nombre de un docente registrado que no lo tiene y lo planifica aparte del vínculo", () => {
    const perezSinNombre = sinNombre(1, "perez juan");
    let estado = estadoCon([
      emparejado("PEREZ JUAN", perezSinNombre),
      emparejado("GOMEZ ANA", registrado(2, "gomez ana"))
    ]);

    expect(pedidos(estado)).toEqual(["PEREZ JUAN"]);
    expect(resumenMateria(estado, "TA001")).toMatchObject({ resueltos: 1, estaLista: false });

    estado = editarNombre(estado, "TA001", "PEREZ JUAN", perez);

    expect(resumenMateria(estado, "TA001")).toMatchObject({ resueltos: 2, estaLista: true });
    expect(conOferta(planificarAplicacion(estado)[0])).toMatchObject({
      docentes: [{ tipo: "mantener" }, { tipo: "mantener" }],
      nombres: [{ codigo: perezSinNombre.codigo, nombreSiu: "perez juan", nombre: perez }]
    });
  });

  it("pide el nombre de un docente sin vincular recién cuando se elige con quién vincularlo", () => {
    const yaVinculado = registrado(1, "OTRO NOMBRE");
    let estado = estadoCon([nuevo("PEREZ JUAN", [candidato(yaVinculado)])]);
    expect(pedidos(estado)).toEqual([]);

    estado = elegirDocente(estado, "TA001", "PEREZ JUAN", yaVinculado.codigo);
    expect(pedidos(estado)).toEqual(["PEREZ JUAN"]);
    expect(resumenMateria(estado, "TA001")?.estaLista).toBe(false);
  });

  it("no toca el nombre si el vínculo anterior solo cambia en acentos o mayúsculas", () => {
    const nunez = registrado(1, "nunez natalia");
    let estado = estadoCon([nuevo("NÚÑEZ NATALIA", [candidato(nunez)], nunez)]);
    estado = elegirDocente(estado, "TA001", "NÚÑEZ NATALIA", nunez.codigo);

    expect(pedidos(estado)).toEqual([]);
    expect(conOferta(planificarAplicacion(estado)[0])).toMatchObject({
      docentes: [{ tipo: "mantener", codigo: nunez.codigo }],
      nombres: []
    });
  });

  it("exige apellido y nombre, salvo que el nombre del SIU sea de una sola palabra", () => {
    let estado = estadoCon([
      emparejado("PEREZ JUAN", sinNombre(1, "perez juan")),
      emparejado("ZOPPI", sinNombre(2, "zoppi"))
    ]);
    estado = editarNombre(estado, "TA001", "PEREZ JUAN", { apellidos: "Pérez", nombres: " " });
    estado = editarNombre(estado, "TA001", "ZOPPI", { apellidos: "Zoppi", nombres: "" });

    expect(
      resumenMateria(estado, "TA001")?.nombresCompletos.map((n) => [n.nombreSiu, n.estaCompleto])
    ).toEqual([
      ["PEREZ JUAN", false],
      ["ZOPPI", true]
    ]);
    expect(resumenMateria(estado, "TA001")).toMatchObject({ resueltos: 1, estaLista: false });
  });

  it("cuenta a los que ya no figuran en la oferta, salvo que se los elija para otro nombre del SIU", () => {
    const ausente = sinNombre(1, "diaz luis");
    let estado = estadoCon([nuevo("DIAZ LUIS ALBERTO", [candidato(ausente)])], {
      ausentes: [ausente]
    });
    estado = elegirDocente(estado, "TA001", "DIAZ LUIS ALBERTO", DOCENTE_NUEVO);
    estado = editarNombre(estado, "TA001", "DIAZ LUIS ALBERTO", {
      apellidos: "Díaz",
      nombres: "Luis"
    });

    expect(pedidos(estado)).toEqual(["DIAZ LUIS ALBERTO", "diaz luis"]);
    expect(resumenMateria(estado, "TA001")).toMatchObject({
      resueltos: 1,
      totalDocentes: 2,
      estaLista: false
    });
    expect(planificarAplicacion(estado)).toEqual([]);

    const completado = editarNombre(estado, "TA001", "diaz luis", perez);
    expect(conOferta(planificarAplicacion(completado)[0]).nombres).toEqual([
      { codigo: ausente.codigo, nombreSiu: "diaz luis", nombre: perez }
    ]);

    const elegido = elegirDocente(estado, "TA001", "DIAZ LUIS ALBERTO", ausente.codigo);
    expect(pedidos(elegido)).toEqual(["DIAZ LUIS ALBERTO"]);
    expect(resumenMateria(elegido, "TA001")).toMatchObject({
      resueltos: 1,
      totalDocentes: 1,
      estaLista: true
    });
    expect(conOferta(planificarAplicacion(elegido)[0]).nombres).toEqual([]);
  });

  it("deja al final las materias que solo tienen nombres para completar y planifica nada más que eso", () => {
    const docente = sinNombre(1, "perez juan", "TA000");
    let estado = estadoCon([], {
      soloNombres: [{ ...materiaBase("TA000"), docentes: [docente] }]
    });

    expect(materiasEnRevision(estado).map((m) => m.codigo)).toEqual(["TA001", "TA000"]);
    expect(resumenMateria(estado, "TA000")).toMatchObject({
      resueltos: 0,
      totalDocentes: 1
    });
    expect([...materiasRevisadas(estado)]).toEqual(["TA001"]);

    estado = editarNombre(estado, "TA000", "perez juan", perez);

    expect(planificarAplicacion(estado)[1]).toEqual({
      tipo: "solo-nombres",
      codigo: "TA000",
      nombres: [{ codigo: docente.codigo, nombreSiu: "perez juan", nombre: perez }]
    });
  });

  it("no repite una materia no identificada que se vinculó con una de la oferta", () => {
    const docente = sinNombre(1, "perez juan", "XX001");
    const estado = iniciarRevision(
      {
        materias: [
          materiaPreparada("TA301", { TA301: [], XX001: [] }, undefined, { XX001: [docente] })
        ],
        soloNombres: [{ ...materiaBase("XX001"), docentes: [docente] }],
        sincronizacionCodigos: sincronizacion({ sinRegistrar: ["TA301"], pendientes: ["XX001"] })
      },
      {
        decisiones: [{ codigo: "TA301", accion: "vincular", de: "XX001" }],
        apartarConflictos: false
      }
    );

    expect(materiasEnRevision(estado).map((m) => m.codigo)).toEqual(["TA301"]);
    expect(pedidos(estado, "TA301")).toEqual(["perez juan"]);
  });

  it("conserva el orden de los nombres que llegaron con avisos y no da por lista la materia hasta confirmarlos o corregirlos", () => {
    let estado = estadoCon([
      emparejado("GOMEZ ANA", sinNombre(1, "gomez ana")),
      emparejado("PEREZ JUAN", sinNombre(2, "perez juan"))
    ]);
    expect([...materiasConNombresSinConfirmar(estado)]).toEqual([]);

    estado = aplicarNombresPropuestos(estado, "TA001", {
      "GOMEZ ANA": { nombre: nombreDe("GOMEZ ANA"), confianza: 1, motivos: [] },
      "PEREZ JUAN": { nombre: perez, confianza: 0.5, motivos: ["dudoso"] }
    });

    expect(pedidos(estado)).toEqual(["GOMEZ ANA", "PEREZ JUAN"]);
    expect([...materiasConNombresSinConfirmar(estado)]).toEqual(["TA001"]);
    expect(resumenMateria(estado, "TA001")).toMatchObject({ resueltos: 1, estaLista: false });
    expect(planificarAplicacion(estado)).toEqual([]);

    for (const revisado of [
      confirmarNombre(estado, "TA001", "PEREZ JUAN"),
      editarNombre(estado, "TA001", "PEREZ JUAN", perez)
    ]) {
      expect(pedidos(revisado)).toEqual(["GOMEZ ANA", "PEREZ JUAN"]);
      expect([...materiasConNombresSinConfirmar(revisado)]).toEqual([]);
      expect(resumenMateria(revisado, "TA001")).toMatchObject({ resueltos: 2, estaLista: true });
      expect(conOferta(planificarAplicacion(revisado)[0]).nombres).toContainEqual(
        expect.objectContaining({ nombreSiu: "perez juan", nombre: perez })
      );
    }
  });

  it("exige confirmar los avisos de los que ya no figuran en la oferta", () => {
    let estado = estadoCon([], { ausentes: [sinNombre(1, "perez juan")] });
    estado = aplicarNombresPropuestos(estado, "TA001", {
      "perez juan": { nombre: perez, confianza: null, motivos: ["por-regla"] }
    });
    expect(resumenMateria(estado, "TA001")?.estaLista).toBe(false);
    expect(materiasRevisadas(estado).has("TA001")).toBe(false);

    estado = confirmarNombre(estado, "TA001", "perez juan");
    expect(resumenMateria(estado, "TA001")?.estaLista).toBe(true);
    expect(materiasRevisadas(estado).has("TA001")).toBe(true);
  });
});

describe("materias deducidas de sus aportes", () => {
  type ComisionPublicada = AporteCarrera["comisiones"][number];

  function comision(
    nombre: string,
    docentes: string[],
    cambios: Partial<ComisionPublicada> = {}
  ): ComisionPublicada {
    return {
      nombre,
      campoDocentes: docentes.length ? "publicado" : "sin-docentes",
      docentes: docentes.map((d) => ({ nombre: d, rol: "Ayudante 1ro/a" })),
      clases: [],
      subcomisiones: [],
      ...cambios
    };
  }

  function preparada(
    aportes: AporteCarrera[],
    docentes: DocenteEmparejado[],
    {
      decisiones = SIN_DECISIONES_MATERIA,
      ...datos
    }: Partial<MateriaPreparada> & { decisiones?: DecisionesMateria } = {}
  ): MateriaPreparada {
    return {
      ...materiaPreparada("CB040", { CB040: docentes }),
      aportes,
      carreras: [...new Set(aportes.map((a) => a.carrera))],
      codigosCarreras: [1, 2],
      decisiones,
      ...deducirCatedras(aportes, decisiones),
      ...datos
    };
  }

  function revisar(...materias: MateriaPreparada[]) {
    return iniciarRevision(
      { materias, soloNombres: [], sincronizacionCodigos: sincronizacion() },
      SIN_DECISIONES
    );
  }

  const materiaDe = (estado: EstadoRevision) => {
    const [materia] = materiasEnRevision(estado);
    if (materia?.tipo !== "con-oferta") {
      throw new Error("Se esperaba una materia con oferta");
    }
    return materia;
  };
  const nombresDocentes = (estado: EstadoRevision) =>
    materiaDe(estado).docentes.map((d) => d.nombreSiu);

  describe("grafías dudosas", () => {
    const AYLEN = "ORTIZ TATIANA AYLEN";
    const AYELEN = "ORTIZ TATIANA AYELEN";
    const ORTIZ: [string, string] = [AYLEN, AYELEN];
    const aportes: AporteCarrera[] = [
      { carrera: "Ingeniería Civil", comisiones: [comision("CURSO: 02", ["GOMEZ ANA", AYLEN])] },
      {
        carrera: "Ingeniería Industrial",
        comisiones: [comision("CURSO: 02", ["GOMEZ ANA", AYELEN])]
      }
    ];
    const gomez = registrado(1, "GOMEZ ANA", "CB040", "Gómez");
    const ortiz = registrado(2, AYLEN, "CB040", "Ortiz");
    const otraOrtiz = registrado(3, AYELEN, "CB040", "Ortiz T");
    const sinVinculos = [emparejado("GOMEZ ANA", gomez), nuevo(AYLEN, []), nuevo(AYELEN, [])];

    it("al confirmar que es la misma persona queda una sola entrada y al deshacer vuelven las dos", () => {
      let estado = revisar(preparada(aportes, sinVinculos));
      expect(nombresDocentes(estado)).toEqual(["GOMEZ ANA", AYLEN, AYELEN]);
      expect([...materiasPorDecidir(estado)]).toEqual(["CB040"]);

      estado = decidirGrafias(estado, "CB040", ORTIZ, AYELEN);
      expect(nombresDocentes(estado)).toEqual(["GOMEZ ANA", AYELEN]);
      expect(materiaDe(estado).catedras.map((c) => c.docentes.map((d) => d.nombre))).toEqual([
        ["GOMEZ ANA", AYELEN]
      ]);
      expect([...materiasPorDecidir(estado)]).toEqual([]);

      estado = deshacerGrafias(estado, "CB040", [AYELEN, AYLEN]);
      expect(nombresDocentes(estado)).toEqual(["GOMEZ ANA", AYLEN, AYELEN]);
      expect([...materiasPorDecidir(estado)]).toEqual(["CB040"]);
    });

    it("no planifica la materia hasta decidir, aunque estén elegidos todos los docentes", () => {
      let estado = revisar(preparada(aportes, sinVinculos));
      for (const nombreSiu of ORTIZ) {
        estado = elegirDocente(estado, "CB040", nombreSiu, DOCENTE_NUEVO);
        estado = editarNombre(estado, "CB040", nombreSiu, nombreDe(nombreSiu));
      }
      expect(resumenMateria(estado, "CB040")).toMatchObject({
        resueltos: 3,
        totalDocentes: 3,
        estaLista: false
      });
      expect(planificarAplicacion(estado)).toEqual([]);

      const distintas = decidirGrafias(estado, "CB040", ORTIZ, null);
      const planificacion = conOferta(planificarAplicacion(distintas)[0]);
      expect(planificacion.docentes.map((d) => d.nombreSiu)).toEqual(["GOMEZ ANA", ...ORTIZ]);
      expect(planificacion.codigosCarreras).toEqual([1, 2]);
      expect(planificacion.grafias).toEqual([{ grafias: ORTIZ, conservada: null }]);

      const misma = decidirGrafias(distintas, "CB040", ORTIZ, AYELEN);
      const unificada = conOferta(planificarAplicacion(misma)[0]);
      expect(unificada.docentes.map((d) => d.nombreSiu)).toEqual(["GOMEZ ANA", AYELEN]);
      expect(unificada.catedras.map((c) => c.docentes.map((d) => d.nombre))).toEqual([
        ["GOMEZ ANA", AYELEN]
      ]);
      expect(unificada.grafias).toEqual([{ grafias: ORTIZ, conservada: AYELEN }]);
    });

    it("exige destinos distintos si se decidió que son personas distintas", () => {
      const comun = registrado(4, null, "CB040", "Ortiz");
      let estado = revisar(
        preparada(aportes, [
          emparejado("GOMEZ ANA", gomez),
          nuevo(AYLEN, [candidato(comun)]),
          nuevo(AYELEN, [candidato(comun)])
        ])
      );
      estado = decidirGrafias(estado, "CB040", ORTIZ, null);
      for (const nombreSiu of ORTIZ) {
        estado = elegirDocente(estado, "CB040", nombreSiu, comun.codigo);
        estado = editarNombre(estado, "CB040", nombreSiu, nombreDe(nombreSiu));
      }
      expect(resumenMateria(estado, "CB040")?.estaLista).toBe(false);
      expect(resumenMateria(estado, "CB040")?.catedrasPorDesactivar).toBeNull();
      expect(planificarAplicacion(estado)).toEqual([]);
    });

    it("revincula al docente vinculado con la otra grafía", () => {
      let estado = revisar(
        preparada(aportes, [
          emparejado("GOMEZ ANA", gomez),
          emparejado(AYLEN, ortiz),
          nuevo(AYELEN, [])
        ])
      );
      estado = decidirGrafias(estado, "CB040", ORTIZ, AYELEN);
      const [pendiente] = resumenMateria(estado, "CB040")!.vinculados;
      expect(pendiente?.docente).toMatchObject({ motivo: "otra-grafia", anterior: ortiz });

      estado = elegirDocente(estado, "CB040", AYELEN, ortiz.codigo);
      estado = editarNombre(estado, "CB040", AYELEN, nombreDe(AYELEN));
      expect(conOferta(planificarAplicacion(estado)[0]).docentes[1]).toEqual({
        tipo: "revincular",
        nombreSiu: AYELEN,
        codigo: ortiz.codigo,
        nombreSiuAnterior: AYLEN,
        nombre: nombreDe(AYELEN)
      });

      const deshecho = deshacerGrafias(estado, "CB040", ORTIZ);
      expect(materiaDe(deshecho).docentes.map((d) => d.estado)).toEqual([
        "registrado",
        "registrado",
        "nuevo"
      ]);
      expect(resumenMateria(deshecho, "CB040")?.sinVincular[0]?.elegido).toBe("");
    });

    it("deja pendiente la materia si las dos grafías ya tienen vínculos con docentes distintos", () => {
      let estado = revisar(
        preparada(aportes, [
          emparejado("GOMEZ ANA", gomez),
          emparejado(AYLEN, ortiz),
          emparejado(AYELEN, otraOrtiz)
        ])
      );
      estado = decidirGrafias(estado, "CB040", ORTIZ, AYELEN);
      expect(resumenMateria(estado, "CB040")?.grafias[0]).toMatchObject({
        vinculosEnConflicto: [{ docente: ortiz }, { docente: otraOrtiz }]
      });
      expect([...materiasPorDecidir(estado)]).toEqual(["CB040"]);
      expect(planificarAplicacion(estado)).toEqual([]);

      const distintas = decidirGrafias(estado, "CB040", ORTIZ, null);
      expect(planificarAplicacion(distintas)).toHaveLength(1);
    });

    it("deja pendiente la materia si una decisión contradice a las otras", () => {
      const [a, b, c] = ["RUIZ MARIA", "RUIZ MARIO", "RUIZ MARIE"] as const;
      let estado = revisar(
        preparada(
          [
            { carrera: "Ingeniería Civil", comisiones: [comision("CURSO 1", [a, b])] },
            { carrera: "Ingeniería Industrial", comisiones: [comision("CURSO 1", [a, c])] }
          ],
          [nuevo(a, []), nuevo(b, []), nuevo(c, [])]
        )
      );
      estado = decidirGrafias(estado, "CB040", [a, b], a);
      estado = decidirGrafias(estado, "CB040", [a, c], a);
      expect([...materiasPorDecidir(estado)]).toEqual(["CB040"]);
      estado = decidirGrafias(estado, "CB040", [b, c], null);
      expect([...materiasPorDecidir(estado)]).toEqual(["CB040"]);
      expect(resumenMateria(estado, "CB040")?.grafias.map((g) => g.contradiceOtraDecision)).toEqual(
        [false, false, true]
      );
      estado = decidirGrafias(estado, "CB040", [b, c], b);
      expect([...materiasPorDecidir(estado)]).toEqual([]);
    });

    it("conserva las elecciones, los nombres, la reasignación y lo puntuado que siguen siendo válidos", () => {
      const viejo = registrado(5, "SOSA M", "CB040", "Sosa viejo");
      const correcto = registrado(6, null, "CB040", "Sosa");
      const deOrtiz = registrado(7, null, "CB040", "Ortiz");
      const conSosa = aportes.map((a) => ({
        ...a,
        comisiones: a.comisiones.map((c) => ({
          ...c,
          docentes: [...c.docentes, { nombre: "SOSA MARINA", rol: null }]
        }))
      }));
      let estado = revisar(
        preparada(conSosa, [
          emparejado("GOMEZ ANA", gomez),
          nuevo(AYLEN, [candidato(deOrtiz)]),
          nuevo(AYELEN, [candidato(deOrtiz)]),
          nuevo("SOSA MARINA", [candidato(viejo), candidato(correcto)], viejo)
        ])
      );
      estado = elegirDocente(estado, "CB040", "SOSA MARINA", correcto.codigo);
      estado = marcarReasignacion(estado, "CB040", "SOSA MARINA", true);
      estado = editarNombre(estado, "CB040", "SOSA MARINA", nombreDe("SOSA MARINA"));
      estado = aplicarPuntuacionIa(estado, "CB040", "sinVincular", {
        [clavePar(AYLEN, deOrtiz.codigo)]: 0.7,
        [clavePar(AYELEN, deOrtiz.codigo)]: 0.9
      });

      estado = decidirGrafias(estado, "CB040", ORTIZ, AYELEN);
      let resumen = resumenMateria(estado, "CB040")!;
      expect(resumen.vinculados[0]).toMatchObject({
        elegido: correcto.codigo,
        transferencia: { reasignar: true },
        estaResuelto: true
      });
      expect(resumen.sinVincular).toHaveLength(1);
      expect(resumen.sinVincular[0]).toMatchObject({
        elegido: deOrtiz.codigo,
        docente: { nombreSiu: AYELEN, candidatos: [{ probabilidad: 0.9 }] }
      });

      const sinIa = deshacerPuntuacionIa(estado, "CB040", "sinVincular");
      expect(resumenMateria(sinIa, "CB040")?.sinVincular).toMatchObject([
        { elegido: "", docente: { nombreSiu: AYELEN } }
      ]);

      resumen = resumenMateria(deshacerGrafias(estado, "CB040", ORTIZ), "CB040")!;
      expect(resumen.sinVincular.map((p) => p.docente.candidatos[0]?.probabilidad)).toEqual([
        0.7, 0.9
      ]);
      expect(resumen.puedeDeshacerIa.sinVincular).toBe(true);
    });

    it("deja de estar al día si cambia una decisión guardada y vuelve a estarlo si se repite", () => {
      const decisiones = { aportes: {}, grafias: [{ grafias: ORTIZ, conservada: AYLEN }] };
      const inicial = revisar(
        preparada(
          aportes,
          [emparejado("GOMEZ ANA", gomez), emparejado(AYLEN, ortiz), nuevo(AYELEN, [])],
          { decisiones, estaAlDia: true, ultimaActualizacion: { numero: 1, anio: 2027 } }
        )
      );
      expect(estaAlDia(materiaDe(inicial))).toBe(true);

      const deshecho = deshacerGrafias(inicial, "CB040", ORTIZ);
      expect(estaAlDia(materiaDe(deshecho))).toBe(false);
      expect(planificarAplicacion(deshecho)).toEqual([]);

      const repetido = decidirGrafias(deshecho, "CB040", [AYELEN, AYLEN], AYLEN);
      expect(estaAlDia(materiaDe(repetido))).toBe(true);
      expect(planificarAplicacion(repetido)).toEqual([]);
    });
  });

  describe("elección de aporte", () => {
    const carrera = "Ingeniería en Petróleo";
    const perezRegistrado = registrado(1, "PEREZ JUAN", "CB040", "Pérez");
    const docentes = [
      emparejado("PEREZ JUAN", perezRegistrado),
      emparejado("LUNA LUIS", registrado(2, "LUNA LUIS", "CB040", "Luna"))
    ];
    const aportes: AporteCarrera[] = [
      { carrera, comisiones: [comision("CURSO 1", ["PEREZ JUAN"])] },
      { carrera, comisiones: [comision("CURSO 1", ["PEREZ JUAN", "LUNA LUIS"])] }
    ];

    it("queda pendiente hasta elegir y solo usa a los docentes del aporte elegido", () => {
      const inicial = revisar(preparada(aportes, docentes));
      expect([...materiasPorDecidir(inicial)]).toEqual(["CB040"]);
      expect(planificarAplicacion(inicial)).toEqual([]);
      expect(resumenMateria(inicial, "CB040")?.eleccionesAporte).toMatchObject([
        { carrera, elegido: undefined, opciones: [{ faltantes: [] }, { faltantes: [] }] }
      ]);

      const conPrimero = elegirAporte(inicial, "CB040", carrera, 0);
      expect(nombresDocentes(conPrimero)).toEqual(["PEREZ JUAN"]);
      expect(conOferta(planificarAplicacion(conPrimero)[0]).aportes).toEqual({ [carrera]: 0 });

      const conSegundo = elegirAporte(conPrimero, "CB040", carrera, 1);
      expect(nombresDocentes(conSegundo)).toEqual(["PEREZ JUAN", "LUNA LUIS"]);
      expect(resumenMateria(conSegundo, "CB040")?.eleccionesAporte[0]?.elegido).toBe(1);
    });

    it("pide el nombre completo de un docente vinculado que solo figura en el aporte descartado", () => {
      const estado = elegirAporte(
        revisar(
          preparada(aportes, [
            emparejado("PEREZ JUAN", perezRegistrado),
            emparejado("LUNA LUIS", sinNombre(2, "LUNA LUIS", "CB040"))
          ])
        ),
        "CB040",
        carrera,
        0
      );
      expect(resumenMateria(estado, "CB040")?.nombresCompletos.map((n) => n.nombreSiu)).toEqual([
        "LUNA LUIS"
      ]);
    });

    it("deja de estar al día si se elige otro aporte y vuelve a estarlo con el inicial", () => {
      const inicial = revisar(
        preparada(aportes, docentes, {
          decisiones: { aportes: { [carrera]: 1 }, grafias: [] },
          estaAlDia: true
        })
      );
      const cambiado = elegirAporte(inicial, "CB040", carrera, 0);
      expect(estaAlDia(materiaDe(cambiado))).toBe(false);
      expect(planificarAplicacion(cambiado)).toHaveLength(1);
      expect(estaAlDia(materiaDe(elegirAporte(cambiado, "CB040", carrera, 1)))).toBe(true);
    });

    it("una materia apartada por un error de lectura vuelve si el otro aporte se leyó bien", () => {
      const ilegible: AporteCarrera = {
        carrera,
        comisiones: [comision("CURSO 1", [], { campoDocentes: "ausente" })]
      };
      const inicial = revisar(preparada([ilegible, aportes[0]!], docentes));
      expect(materiaDe(inicial).motivoApartada).toBe("error-lectura");

      const elegido = elegirAporte(inicial, "CB040", carrera, 1);
      expect(estaApartada(materiaDe(elegido))).toBe(false);
      expect([...materiasRevisadas(elegido)]).toEqual(["CB040"]);
    });
  });

  describe("materias apartadas", () => {
    const docente = emparejado("PEREZ JUAN", registrado(1, "PEREZ JUAN", "CB040"));
    const conPerez: AporteCarrera[] = [
      { carrera: "Ingeniería Civil", comisiones: [comision("CURSO 1", ["PEREZ JUAN"])] }
    ];
    const posterior: Cuatrimestre = { numero: 2, anio: 2027 };

    it.each([
      [
        "sin-catedras",
        preparada([{ carrera: "Ingeniería Civil", comisiones: [comision("CURSO 1", [])] }], [])
      ],
      [
        "error-lectura",
        preparada(
          [
            {
              carrera: "Ingeniería Civil",
              comisiones: [
                ...conPerez[0]!.comisiones,
                comision("CURSO 2", [], { campoDocentes: "ausente" })
              ]
            }
          ],
          [docente]
        )
      ],
      ["oferta-anterior", preparada(conPerez, [docente], { ultimaActualizacion: posterior })]
    ])("aparta por %s sin contarla como revisada ni planificarla", (motivo, materia) => {
      const estado = revisar(materia);

      expect(materiaDe(estado).motivoApartada).toBe(motivo);
      expect(estaApartada(materiaDe(estado))).toBe(true);
      expect([...materiasRevisadas(estado)]).toEqual([]);
      expect(planificarAplicacion(estado)).toEqual([]);
      expect(resumenMateria(estado, "CB040")?.catedrasPorDesactivar).toBeNull();
    });

    it("no compara con la última actualización si se vinculó con una materia sin identificar", () => {
      const materia = preparada(conPerez, [], { ultimaActualizacion: posterior });
      materia.docentes = { XX001: [docente] };
      const estado = iniciarRevision(
        {
          materias: [materia],
          soloNombres: [],
          sincronizacionCodigos: sincronizacion({
            sinRegistrar: ["CB040"],
            pendientes: ["XX001"]
          })
        },
        {
          decisiones: [{ codigo: "CB040", accion: "vincular", de: "XX001" }],
          apartarConflictos: false
        }
      );
      expect(estaApartada(materiaDe(estado))).toBe(false);
      expect(planificarAplicacion(estado)).toHaveLength(1);
    });
  });

  describe("cátedras que se desactivarían", () => {
    const perezRegistrado = registrado(1, "PEREZ JUAN", "CB040", "Pérez");
    const luna = registrado(2, null, "CB040", "Luna");
    const deOtraMateria = registrado(3, null, "6101", "Luna");
    const aportes: AporteCarrera[] = [
      {
        carrera: "Ingeniería Civil",
        comisiones: [comision("CURSO 1", ["PEREZ JUAN", "LUNA LUIS"])]
      }
    ];
    const inicial = revisar(
      preparada(
        aportes,
        [
          emparejado("PEREZ JUAN", perezRegistrado),
          nuevo("LUNA LUIS", [candidato(luna), candidato(deOtraMateria)])
        ],
        {
          catedrasRegistradas: {
            CB040: [
              catedraRegistrada("c1", [perezRegistrado, luna]),
              catedraRegistrada("c2", [perezRegistrado]),
              catedraRegistrada("c3", [luna], false)
            ]
          }
        }
      )
    );
    const porDesactivar = (elegido: string) =>
      resumenMateria(elegirDocente(inicial, "CB040", "LUNA LUIS", elegido), "CB040")
        ?.catedrasPorDesactivar;

    it("las informa recién cuando todos los docentes tienen destino", () => {
      expect(resumenMateria(inicial, "CB040")?.catedrasPorDesactivar).toBeNull();
      expect(porDesactivar(luna.codigo)).toEqual(["Pérez"]);
    });

    it("un alta o una copia nunca coinciden con una cátedra registrada", () => {
      expect(porDesactivar(DOCENTE_NUEVO)).toEqual(["Pérez-Luna", "Pérez"]);
      expect(porDesactivar(deOtraMateria.codigo)).toEqual(["Pérez-Luna", "Pérez"]);
    });
  });

  it("muestra en cada cátedra las comisiones que publicaron listas distintas", () => {
    const aportes: AporteCarrera[] = [
      {
        carrera: "Ingeniería Civil",
        comisiones: [comision("CURSO 1", ["PEREZ JUAN"]), comision("CURSO 2", ["GOMEZ ANA"])]
      },
      {
        carrera: "Ingeniería Industrial",
        comisiones: [
          comision("CURSO 1", ["PEREZ JUAN", "LUNA LUIS"]),
          comision("CURSO 2", ["GOMEZ ANA"])
        ]
      }
    ];
    const estado = revisar(
      preparada(aportes, [nuevo("PEREZ JUAN", []), nuevo("LUNA LUIS", []), nuevo("GOMEZ ANA", [])])
    );
    expect(
      resumenMateria(estado, "CB040")?.catedras.map((c) =>
        c.comisionesConDiferencias.map((d) => d.nombre)
      )
    ).toEqual([["CURSO 1"], []]);
  });

  it("distingue los avisos informativos de lo que falta decidir", () => {
    const estado = revisar(
      preparada(
        [{ carrera: "Ingeniería Civil", comisiones: [comision("CURSO 1", ["PEREZ JUAN"])] }],
        [emparejado("PEREZ JUAN", registrado(1, "PEREZ JUAN", "CB040"))],
        { avisos: [{ tipo: "por-designar", texto: "PEREYRA A DESIGNAR", comisiones: ["CURSO 1"] }] }
      )
    );
    expect([...materiasConAvisos(estado)]).toEqual(["CB040"]);
    expect([...materiasPorDecidir(estado)]).toEqual([]);
    expect(planificarAplicacion(estado)).toHaveLength(1);
  });
});
