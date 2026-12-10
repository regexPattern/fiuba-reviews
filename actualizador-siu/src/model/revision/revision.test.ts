import type { SincronizacionCodigos } from "@/model/codigos";
import type { DocenteEmparejado } from "@/model/docentes";
import type { MateriaPreparada } from "@/model/preparacion/preparacion";
import { describe, expect, it } from "vitest";
import { resolverRevision, type Confirmacion } from "./revision";

const materia = (codigo: string) => ({ codigo, nombre: `Materia ${codigo}` });
const docente = (nombreSiu: string): DocenteEmparejado => ({
  nombreSiu,
  rol: null,
  rolesSiu: [],
  estado: "nuevo",
  candidatos: []
});
const preparada = (codigo: string, ...enBase: string[]) =>
  ({
    ...materia(codigo),
    docentes: Object.fromEntries([codigo, ...enBase].map((c) => [c, [docente(`buscado por ${c}`)]]))
  }) as MateriaPreparada;

const materias = [
  preparada("TA300"),
  preparada("TA301", "XX001", "XX002"),
  preparada("TA302", "XX001", "XX002"),
  preparada("TA303", "XX001", "XX002"),
  preparada("TA304"),
  preparada("TA305")
];
const sincronizacionCodigos: SincronizacionCodigos = {
  sinRegistrar: [materia("TA301"), materia("TA302"), materia("TA303")],
  pendientes: [materia("XX001"), materia("XX002")],
  ambiguos: [{ ...materia("TA304"), candidatos: ["XX003", "XX004"] }],
  aplicados: [],
  fallidos: [{ de: "XX005", a: "TA305", nombre: "Otro nombre", error: "FK" }]
};
const confirmacion: Confirmacion = {
  decisiones: [
    { codigo: "TA301", accion: "alta" },
    { codigo: "TA302", accion: "vincular", de: "XX001" },
    { codigo: "TA303", accion: "omitir" }
  ],
  apartarConflictos: true
};

describe("resolverRevision", () => {
  it("usa los docentes de la no identificada en las vinculadas y excluye las omitidas y los conflictos", () => {
    const revision = resolverRevision(materias, sincronizacionCodigos, confirmacion);
    expect(revision.map((m) => [m.codigo, m.docentes.map((d) => d.nombreSiu)])).toEqual([
      ["TA300", ["buscado por TA300"]],
      ["TA301", ["buscado por TA301"]],
      ["TA302", ["buscado por XX001"]]
    ]);
  });
  it.each<[string, Partial<Confirmacion>]>([
    ["una decisión faltante", { decisiones: confirmacion.decisiones.slice(0, 2) }],
    [
      "una decisión duplicada",
      { decisiones: [...confirmacion.decisiones, confirmacion.decisiones[0]!] }
    ],
    [
      "una oferta desconocida",
      { decisiones: [...confirmacion.decisiones, { accion: "alta", codigo: "TA404" }] }
    ],
    [
      "una no identificada asignada dos veces",
      {
        decisiones: [
          ...confirmacion.decisiones.slice(0, 2),
          { accion: "vincular", codigo: "TA303", de: "XX001" }
        ]
      }
    ],
    [
      "una candidata ambigua",
      {
        decisiones: [
          ...confirmacion.decisiones.slice(0, 2),
          { accion: "vincular", codigo: "TA303", de: "XX003" }
        ]
      }
    ],
    ["conflictos sin apartar", { apartarConflictos: false }]
  ])("rechaza las decisiones si hay %s", (_, cambio) => {
    expect(() =>
      resolverRevision(materias, sincronizacionCodigos, { ...confirmacion, ...cambio })
    ).toThrow();
  });
  it("no exige decisiones cuando no hay pendientes", () => {
    const revision = resolverRevision(
      [preparada("TA300")],
      { sinRegistrar: [], aplicados: [], fallidos: [], ambiguos: [], pendientes: [] },
      { decisiones: [], apartarConflictos: false }
    );
    expect(revision.map((m) => m.codigo)).toEqual(["TA300"]);
  });
});
