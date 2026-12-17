import type { CatedraRegistrada } from "./catedras";
import type { DocenteRegistrado } from "@/model/docentes";
import { describe, expect, it } from "vitest";
import { ConflictoAplicacion, type AccionDocente, type PlanificacionMateria } from "./aplicacion";
import { aplicarMateria, type DependenciasAplicacion } from "./ejecucion";

function uuid(n: number) {
  return `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

function registrado(n: number, nombreSiu: string | null, codigoMateria = "TA001") {
  return { codigo: uuid(n), nombre: `Docente ${n}`, nombreSiu, codigoMateria } as DocenteRegistrado;
}

function planificacion(
  docentes: AccionDocente[],
  { esAlta = false, codigoEnBase = "TA001" }: Partial<PlanificacionMateria> = {}
): PlanificacionMateria {
  return {
    codigo: "TA001",
    nombre: "Materia",
    codigoEnBase,
    esAlta,
    carreras: ["Ingeniería en Informática"],
    cuatrimestre: { numero: 1, anio: 2027 },
    docentes,
    catedras: [{ docentes: docentes.map((d) => ({ nombre: d.nombreSiu, rol: null })) }]
  };
}

function base({
  docentes = [],
  catedras = [],
  cambiaCodigo = true
}: {
  docentes?: DocenteRegistrado[];
  catedras?: CatedraRegistrada[];
  cambiaCodigo?: boolean;
} = {}) {
  const escrituras: string[] = [];
  const dependencias: DependenciasAplicacion = {
    darDeAltaMateria: async ({ codigo }) => {
      escrituras.push(`alta de materia ${codigo}`);
    },
    cambiarCodigoMateria: async ({ de, a }) => {
      escrituras.push(`cambio de código ${de} a ${a}`);
      return cambiaCodigo;
    },
    getDocentesRegistrados: async () => docentes,
    darDeAltaDocente: async ({ apellidos }) => {
      escrituras.push(`alta de docente ${apellidos}`);
      return "alta";
    },
    copiarDocente: async (codigo) => {
      escrituras.push(`copia de ${codigo}`);
      return "copia";
    },
    vincularDocente: async (codigo, nombreSiu) => {
      escrituras.push(`vínculo de ${codigo} con ${nombreSiu}`);
    },
    revincularDocente: async (codigo, nombreSiu) => {
      escrituras.push(`revínculo de ${codigo} con ${nombreSiu}`);
    },
    desvincularDocente: async (codigo) => {
      escrituras.push(`desvínculo de ${codigo}`);
    },
    transferirVinculo: async ({ de, a }) => {
      escrituras.push(`transferencia de ${de} a ${a}`);
    },
    getCatedrasRegistradas: async () => catedras,
    aplicarCatedras: async (_, { activar, crear, desactivar }) => {
      escrituras.push(
        `cátedras: ${activar.length} activadas, ${crear.length} creadas, ${desactivar.length} desactivadas`
      );
    },
    marcarActualizacion: async () => {
      escrituras.push("actualización marcada");
    }
  };
  return { dependencias, escrituras };
}

describe("aplicarMateria", () => {
  it("vincula, copia o da de alta a cada docente y arma las cátedras con los resultantes", async () => {
    const { dependencias, escrituras } = base({
      docentes: [registrado(1, "GOMEZ ANA"), registrado(2, null), registrado(3, null, "6101")]
    });

    await aplicarMateria(
      planificacion([
        { tipo: "mantener", nombreSiu: "GOMEZ ANA", codigo: uuid(1) },
        { tipo: "vincular", nombreSiu: "LOPEZ LUIS", codigo: uuid(2) },
        { tipo: "copiar", nombreSiu: "DIAZ EVA", codigo: uuid(3) },
        {
          tipo: "alta",
          nombreSiu: "PEREZ JUAN",
          nombre: { nombres: "Juan", apellidos: "Pérez" }
        }
      ]),
      dependencias
    );

    expect(escrituras).toEqual([
      `vínculo de ${uuid(2)} con LOPEZ LUIS`,
      `copia de ${uuid(3)}`,
      "vínculo de copia con DIAZ EVA",
      "alta de docente Pérez",
      "vínculo de alta con PEREZ JUAN",
      "cátedras: 0 activadas, 1 creadas, 0 desactivadas",
      "actualización marcada"
    ]);
  });

  it("actualiza el nombre del SIU de un vínculo recortado sin vincular de nuevo", async () => {
    const { dependencias, escrituras } = base({ docentes: [registrado(1, "PEREZ J")] });

    await aplicarMateria(
      planificacion([
        {
          tipo: "revincular",
          nombreSiu: "PEREZ JUAN",
          codigo: uuid(1),
          nombreSiuAnterior: "PEREZ J"
        }
      ]),
      dependencias
    );

    expect(escrituras).toContain(`revínculo de ${uuid(1)} con PEREZ JUAN`);
    expect(escrituras.filter((e) => e.startsWith("vínculo"))).toEqual([]);
  });

  it("desvincula a los anteriores antes de vincular a cualquier docente", async () => {
    const { dependencias, escrituras } = base({
      docentes: [
        registrado(1, "PEREZ JUAN"),
        registrado(2, null),
        registrado(3, "RUIZ ANA"),
        registrado(4, null)
      ]
    });

    await aplicarMateria(
      planificacion([
        {
          tipo: "vincular",
          nombreSiu: "PEREZ JUAN",
          codigo: uuid(2),
          desvinculo: { codigo: uuid(1), nombreSiu: "PEREZ JUAN", mover: false }
        },
        {
          tipo: "vincular",
          nombreSiu: "RUIZ ANA",
          codigo: uuid(4),
          desvinculo: { codigo: uuid(3), nombreSiu: "RUIZ ANA", mover: false }
        }
      ]),
      dependencias
    );

    expect(escrituras.slice(0, 4)).toEqual([
      `desvínculo de ${uuid(1)}`,
      `desvínculo de ${uuid(3)}`,
      `vínculo de ${uuid(2)} con PEREZ JUAN`,
      `vínculo de ${uuid(4)} con RUIZ ANA`
    ]);
  });

  it("transfiere el vínculo anterior en lugar de desvincular si se confirmó mover lo recibido", async () => {
    const { dependencias, escrituras } = base({
      docentes: [registrado(1, "PEREZ JUAN"), registrado(2, null)]
    });

    await aplicarMateria(
      planificacion([
        {
          tipo: "vincular",
          nombreSiu: "PEREZ JUAN",
          codigo: uuid(2),
          desvinculo: { codigo: uuid(1), nombreSiu: "PEREZ JUAN", mover: true }
        }
      ]),
      dependencias
    );

    expect(escrituras.slice(0, 1)).toEqual([`transferencia de ${uuid(1)} a ${uuid(2)}`]);
  });

  it("da de alta la materia o le cambia el código antes de tocar los docentes", async () => {
    const alta = base();
    await aplicarMateria(planificacion([], { esAlta: true }), alta.dependencias);
    expect(alta.escrituras[0]).toBe("alta de materia TA001");

    const cambio = base();
    await aplicarMateria(planificacion([], { codigoEnBase: "XX001" }), cambio.dependencias);
    expect(cambio.escrituras[0]).toBe("cambio de código XX001 a TA001");
  });

  it("falla sin escribir los docentes si no se pudo cambiar el código o la base cambió", async () => {
    const sinCambio = base({ cambiaCodigo: false });
    await expect(
      aplicarMateria(planificacion([], { codigoEnBase: "XX001" }), sinCambio.dependencias)
    ).rejects.toThrow(ConflictoAplicacion);

    const desactualizada = base({ docentes: [] });
    await expect(
      aplicarMateria(
        planificacion([{ tipo: "vincular", nombreSiu: "LOPEZ LUIS", codigo: uuid(2) }]),
        desactualizada.dependencias
      )
    ).rejects.toThrow(ConflictoAplicacion);
    expect(desactualizada.escrituras).toEqual([]);
  });
});
