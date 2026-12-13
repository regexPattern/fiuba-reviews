import type { DocenteEmparejado, DocenteRegistrado, MateriaEnRevision } from "@/model/docentes";
import { describe, expect, it } from "vitest";
import { DOCENTE_NUEVO } from "@/model/revision/puntuacion";
import {
  ConflictoAplicacion,
  planificarDocente,
  planificarMateria,
  RevisionIncompleta,
  verificarPlanificacion
} from "./aplicacion";

function uuid(n: number) {
  return `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

function registrado(n: number, nombreSiu: string | null, codigoMateria = "TA001") {
  return { codigo: uuid(n), nombre: `Docente ${n}`, nombreSiu, codigoMateria } as DocenteRegistrado;
}

function emparejado(nombreSiu: string, docente: DocenteRegistrado): DocenteEmparejado {
  return { nombreSiu, rol: null, rolesSiu: [], estado: "registrado", docente };
}

function nuevo(
  nombreSiu: string,
  candidatos: DocenteRegistrado[],
  anterior?: DocenteRegistrado
): DocenteEmparejado {
  return {
    nombreSiu,
    rol: null,
    rolesSiu: [],
    estado: "nuevo",
    anterior,
    candidatos: candidatos.map((c) => ({ ...c, puntaje: 1 }))
  };
}

function materia(...docentes: DocenteEmparejado[]): MateriaEnRevision {
  return {
    codigo: "TA001",
    nombre: "Materia",
    cuatrimestre: { numero: 1, anio: 2027 },
    carreras: ["Ingeniería en Informática"],
    resolucion: "unica",
    catedras: [
      { docentes: [{ nombre: "PEREZ JUAN", rol: "Ayudante" }], comisiones: [], carreras: [] }
    ],
    docentes
  };
}

const perez = { nombres: "Juan", apellidos: "Pérez" };

describe("planificarDocente", () => {
  it("mantiene a los docentes ya registrados con ese nombre del SIU", () => {
    expect(
      planificarDocente(
        emparejado("GOMEZ ANA", registrado(1, "GOMEZ ANA")),
        "TA001",
        undefined,
        undefined,
        undefined
      )
    ).toEqual({ tipo: "mantener", nombreSiu: "GOMEZ ANA", codigo: uuid(1) });
  });

  it("vincula al candidato de la materia y copia al de una equivalencia", () => {
    const propio = registrado(1, null);
    const deEquivalencia = registrado(2, null, "6101");
    const docente = nuevo("LOPEZ LUIS", [propio, deEquivalencia]);

    expect(planificarDocente(docente, "TA001", propio.codigo, undefined, undefined)).toEqual({
      tipo: "vincular",
      nombreSiu: "LOPEZ LUIS",
      codigo: uuid(1),
      desvinculo: undefined
    });
    expect(
      planificarDocente(docente, "TA001", deEquivalencia.codigo, undefined, undefined)
    ).toMatchObject({ tipo: "copiar", codigo: uuid(2) });
  });

  it("da de alta un docente nuevo con el nombre generado", () => {
    expect(
      planificarDocente(nuevo("PEREZ JUAN", []), "TA001", DOCENTE_NUEVO, undefined, perez)
    ).toEqual({ tipo: "alta", nombreSiu: "PEREZ JUAN", nombre: perez, desvinculo: undefined });
  });

  it("actualiza el nombre del SIU al confirmar un vínculo recortado", () => {
    const anterior = registrado(1, "PEREZ J");

    expect(
      planificarDocente(
        nuevo("PEREZ JUAN", [anterior], anterior),
        "TA001",
        anterior.codigo,
        undefined,
        undefined
      )
    ).toEqual({
      tipo: "revincular",
      nombreSiu: "PEREZ JUAN",
      codigo: uuid(1),
      nombreSiuAnterior: "PEREZ J"
    });
  });

  it("desvincula al anterior y mueve lo recibido solo si se confirmó para esa elección", () => {
    const anterior = registrado(1, "PEREZ JUAN");
    const otro = registrado(2, null);
    const docente = nuevo("PEREZ JUAN", [anterior, otro], anterior);
    const desvinculo = { codigo: uuid(1), nombreSiu: "PEREZ JUAN" };

    expect(planificarDocente(docente, "TA001", otro.codigo, otro.codigo, undefined)).toMatchObject({
      tipo: "vincular",
      desvinculo: { ...desvinculo, mover: true }
    });
    expect(
      planificarDocente(docente, "TA001", otro.codigo, DOCENTE_NUEVO, undefined)
    ).toMatchObject({ desvinculo: { ...desvinculo, mover: false } });
  });

  it("falla si falta resolver al docente, generar su nombre o si el elegido no es candidato", () => {
    const docente = nuevo("PEREZ JUAN", []);

    expect(() => planificarDocente(docente, "TA001", undefined, undefined, undefined)).toThrow(
      RevisionIncompleta
    );
    expect(() => planificarDocente(docente, "TA001", DOCENTE_NUEVO, undefined, undefined)).toThrow(
      RevisionIncompleta
    );
    expect(() => planificarDocente(docente, "TA001", uuid(9), undefined, undefined)).toThrow(
      RevisionIncompleta
    );
  });
});

describe("planificarMateria", () => {
  it("planifica cada docente con lo elegido y el nombre generado para su nombre del SIU", () => {
    const propio = registrado(2, null);

    const planificacion = planificarMateria(
      materia(
        emparejado("GOMEZ ANA", registrado(1, "GOMEZ ANA")),
        nuevo("LOPEZ LUIS", [propio]),
        nuevo("PEREZ JUAN", [])
      ),
      undefined,
      { "LOPEZ LUIS": propio.codigo, "PEREZ JUAN": DOCENTE_NUEVO },
      {},
      { "PEREZ JUAN": perez }
    );

    expect(planificacion.docentes.map((d) => [d.nombreSiu, d.tipo])).toEqual([
      ["GOMEZ ANA", "mantener"],
      ["LOPEZ LUIS", "vincular"],
      ["PEREZ JUAN", "alta"]
    ]);
    expect(planificacion.codigoEnBase).toBe("TA001");
    expect(planificacion.esAlta).toBe(false);
  });

  it("toma como propios a los docentes de la no identificada vinculada al decidir los códigos", () => {
    const propio = registrado(1, null, "XX001");

    const planificacion = planificarMateria(
      materia(nuevo("PEREZ JUAN", [propio])),
      { codigo: "TA001", accion: "vincular", de: "XX001" },
      { "PEREZ JUAN": propio.codigo },
      {},
      {}
    );

    expect(planificacion.codigoEnBase).toBe("XX001");
    expect(planificacion.docentes[0]).toMatchObject({ tipo: "vincular" });
  });

  it("marca como alta la materia que se decidió dar de alta", () => {
    const planificacion = planificarMateria(
      materia(),
      { codigo: "TA001", accion: "alta" },
      {},
      {},
      {}
    );

    expect(planificacion.esAlta).toBe(true);
  });

  it("falla si el mismo docente quedó elegido para dos nombres", () => {
    const propio = registrado(1, null);

    expect(() =>
      planificarMateria(
        materia(nuevo("PEREZ JUAN", [propio]), nuevo("PEREZ J", [propio])),
        undefined,
        { "PEREZ JUAN": propio.codigo, "PEREZ J": propio.codigo },
        {},
        {}
      )
    ).toThrow(RevisionIncompleta);
  });
});

describe("verificarPlanificacion", () => {
  const anterior = registrado(1, "PEREZ J");
  const otro = registrado(2, null);
  const planificacion = planificarMateria(
    materia(nuevo("PEREZ JUAN", [anterior, otro], anterior)),
    undefined,
    { "PEREZ JUAN": otro.codigo },
    {},
    {}
  );

  it("acepta los docentes que siguen como estaban", () => {
    expect(() => verificarPlanificacion(planificacion, [anterior, otro])).not.toThrow();
  });

  it("falla si el docente del vínculo anterior ya no tiene ese nombre del SIU", () => {
    expect(() =>
      verificarPlanificacion(planificacion, [{ ...anterior, nombreSiu: null }, otro])
    ).toThrow(ConflictoAplicacion);
  });

  it("falla si el elegido ya no está en la materia", () => {
    expect(() => verificarPlanificacion(planificacion, [anterior])).toThrow(ConflictoAplicacion);
  });
});
