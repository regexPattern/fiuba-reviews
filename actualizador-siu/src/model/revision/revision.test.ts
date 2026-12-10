import type { SincronizacionCodigos } from "@/model/codigos";
import type { DocenteEmparejado } from "@/model/docentes";
import type { MateriaPreparada } from "@/model/preparacion/preparacion";
import { describe, expect, it } from "vitest";
import { resolverDecisiones, resolverRevision, type Confirmacion } from "./revision";

function materia(codigo: string) {
  return { codigo, nombre: `Materia ${codigo}` };
}

function docente(nombreSiu: string): DocenteEmparejado {
  return { nombreSiu, rol: null, rolesSiu: [], estado: "nuevo", candidatos: [] };
}

/** Devuelve una materia con un docente por cada código buscado, que indica de dónde salió. */
function preparada(codigo: string, ...buscadas: string[]) {
  return {
    ...materia(codigo),
    docentes: Object.fromEntries(
      [codigo, ...buscadas].map((c) => [c, [docente(`buscado por ${c}`)]])
    )
  } as MateriaPreparada;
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
}): SincronizacionCodigos {
  return {
    sinRegistrar: sinRegistrar.map(materia),
    pendientes: pendientes.map(materia),
    ambiguos: ambiguos.map((c) => ({ ...materia(c), candidatos: ["XX003", "XX004"] })),
    aplicados: [],
    fallidos: fallidos.map((a) => ({ de: "XX005", a, nombre: "Otro nombre", error: "FK" }))
  };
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

  it("aparta las omitidas y vincula cada materia con la no identificada elegida", () => {
    const { apartados, vinculos } = resolverDecisiones(conPendientes, {
      decisiones,
      apartarConflictos: false
    });

    expect([...apartados]).toEqual(["TA303"]);
    expect([...vinculos]).toEqual([["TA302", "XX001"]]);
  });

  it("aparta las materias con conflictos de código", () => {
    const { apartados } = resolverDecisiones(
      sincronizacion({ ambiguos: ["TA304"], fallidos: ["TA305"] }),
      { decisiones: [], apartarConflictos: true }
    );

    expect([...apartados]).toEqual(["TA304", "TA305"]);
  });

  it("no exige decisiones cuando no hay materias sin registrar", () => {
    expect(() =>
      resolverDecisiones(sincronizacion({}), { decisiones: [], apartarConflictos: false })
    ).not.toThrow();
  });

  it("rechaza los conflictos de código sin apartar", () => {
    expect(() =>
      resolverDecisiones(sincronizacion({ ambiguos: ["TA304"] }), {
        decisiones: [],
        apartarConflictos: false
      })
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

describe("resolverRevision", () => {
  it("usa los docentes de la no identificada en las vinculadas y excluye las apartadas", () => {
    const revision = resolverRevision(
      [preparada("TA300"), preparada("TA301", "XX001"), preparada("TA302", "XX001")],
      sincronizacion({ sinRegistrar: ["TA301", "TA302"], pendientes: ["XX001"] }),
      {
        decisiones: [
          { codigo: "TA301", accion: "vincular", de: "XX001" },
          { codigo: "TA302", accion: "omitir" }
        ],
        apartarConflictos: false
      }
    );

    expect(revision.map((m) => [m.codigo, m.docentes.map((d) => d.nombreSiu)])).toEqual([
      ["TA300", ["buscado por TA300"]],
      ["TA301", ["buscado por XX001"]]
    ]);
  });
});
