import type { PlanCodigos } from "./codigos";
import { describe, expect, it, vi } from "vitest";
import { resolverRevision, RevisionInvalida, type Confirmacion } from "./revision";

const materia = (codigo: string) => ({ codigo, nombre: `Materia ${codigo}` });
const plan: PlanCodigos = {
  sinRegistrar: [materia("TA301"), materia("TA302"), materia("TA303")],
  pendientes: [materia("XX001"), materia("XX002")],
  ambiguos: [{ ...materia("TA304"), candidatos: ["XX003", "XX004"] }],
  cambios: [{ de: "XX005", a: "TA305", nombre: "Otro nombre" }]
};
const confirmacion: Confirmacion = {
  revision: "revision",
  decisiones: [
    { codigo: "TA301", accion: "alta" },
    { codigo: "TA302", accion: "vincular", de: "XX001" },
    { codigo: "TA303", accion: "omitir" }
  ],
  apartarConflictos: true
};
const fakes = () => ({
  darDeAlta: vi.fn(async () => {}),
  vincular: vi.fn(async () => true),
  refrescarVistas: vi.fn(async () => {})
});

describe("resolverRevision", () => {
  it("aplica las altas y los vínculos; excluye los omitidos y los conflictos de la revisión de cátedras", async () => {
    const db = fakes();
    expect(await resolverRevision(plan, confirmacion, db)).toEqual(
      new Set(["TA303", "TA304", "TA305"])
    );
    expect(db.darDeAlta.mock.calls).toEqual([[materia("TA301")]]);
    expect(db.vincular.mock.calls).toEqual([
      [{ de: "XX001", a: "TA302", nombre: "Materia XX001" }]
    ]);
    expect(db.refrescarVistas).toHaveBeenCalledTimes(1);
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
      "una provisoria asignada dos veces",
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
  ])("bloquea la confirmación sin escribir si hay %s", async (_, cambio) => {
    const db = fakes();
    await expect(resolverRevision(plan, { ...confirmacion, ...cambio }, db)).rejects.toThrow(
      RevisionInvalida
    );
    expect(db.darDeAlta).not.toHaveBeenCalled();
    expect(db.vincular).not.toHaveBeenCalled();
    expect(db.refrescarVistas).not.toHaveBeenCalled();
  });
  it("no exige decisiones cuando no hay pendientes ni refresca vistas si no hubo escrituras", async () => {
    const db = fakes();
    const apartados = await resolverRevision(
      { sinRegistrar: [], cambios: [], ambiguos: [], pendientes: [] },
      { ...confirmacion, decisiones: [], apartarConflictos: false },
      db
    );
    expect(apartados.size).toBe(0);
    expect(db.refrescarVistas).not.toHaveBeenCalled();
  });
  it("no admite pasar al paso 2 si el vínculo ya no es posible", async () => {
    const db = fakes();
    db.vincular.mockResolvedValue(false);
    await expect(resolverRevision(plan, confirmacion, db)).rejects.toThrow(RevisionInvalida);
    expect(db.refrescarVistas).not.toHaveBeenCalled();
  });
});
