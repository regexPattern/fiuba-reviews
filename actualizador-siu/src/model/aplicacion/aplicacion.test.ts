import type { DocenteEmparejado, DocenteRegistrado, MateriaEnRevision } from "@/model/docentes";
import { describe, expect, it } from "vitest";
import { DOCENTE_NUEVO } from "@/model/revision/puntuacion";
import {
  ConflictoAplicacion,
  planificarMateria,
  RevisionIncompleta,
  verificarPlan
} from "./aplicacion";

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const registrado = (n: number, nombreSiu: string | null, codigoMateria = "TA001") =>
  ({ codigo: uuid(n), nombre: `Docente ${n}`, nombreSiu, codigoMateria }) as DocenteRegistrado;
const nuevo = (
  nombreSiu: string,
  candidatos: DocenteRegistrado[],
  anterior?: DocenteRegistrado
): DocenteEmparejado => ({
  nombreSiu,
  rol: null,
  rolesSiu: [],
  estado: "nuevo",
  anterior,
  candidatos: candidatos.map((c) => ({ ...c, puntaje: 1 }))
});
const materia = (...docentes: DocenteEmparejado[]): MateriaEnRevision => ({
  codigo: "TA001",
  nombre: "Materia",
  cuatrimestre: { numero: 1, anio: 2027 },
  carreras: ["Ingeniería en Informática"],
  resolucion: "oferta-mas-reciente",
  catedras: [
    { docentes: [{ nombre: "PEREZ JUAN", rol: "Ayudante" }], comisiones: [], carreras: [] }
  ],
  docentes
});
const perez = { nombres: "Juan", apellidos: "Pérez" };

describe("planificarMateria", () => {
  it("mantiene a los registrados y vincula, copia o da de alta según lo elegido", () => {
    const propio = registrado(2, null);
    const deEquivalencia = registrado(3, null, "6101");
    const plan = planificarMateria(
      materia(
        {
          nombreSiu: "GOMEZ ANA",
          rol: null,
          rolesSiu: [],
          estado: "registrado",
          docente: registrado(1, "GOMEZ ANA")
        },
        nuevo("LOPEZ LUIS", [propio]),
        nuevo("DIAZ EVA", [deEquivalencia]),
        nuevo("PEREZ JUAN", [])
      ),
      undefined,
      {
        "LOPEZ LUIS": propio.codigo,
        "DIAZ EVA": deEquivalencia.codigo,
        "PEREZ JUAN": DOCENTE_NUEVO
      },
      {},
      { "PEREZ JUAN": perez }
    );
    expect(plan.docentes).toEqual([
      { tipo: "mantener", nombreSiu: "GOMEZ ANA", codigo: uuid(1) },
      { tipo: "vincular", nombreSiu: "LOPEZ LUIS", codigo: uuid(2), desvinculo: undefined },
      { tipo: "copiar", nombreSiu: "DIAZ EVA", codigo: uuid(3), desvinculo: undefined },
      { tipo: "alta", nombreSiu: "PEREZ JUAN", nombre: perez, desvinculo: undefined }
    ]);
    expect(plan.esAlta).toBe(false);
    expect(plan.codigoEnBase).toBe("TA001");
  });

  it("actualiza el nombre del SIU al confirmar un vínculo recortado", () => {
    const anterior = registrado(1, "PEREZ J");
    const plan = planificarMateria(
      materia(nuevo("PEREZ JUAN", [anterior], anterior)),
      undefined,
      { "PEREZ JUAN": anterior.codigo },
      {},
      {}
    );
    expect(plan.docentes).toEqual([
      { tipo: "revincular", nombreSiu: "PEREZ JUAN", codigo: uuid(1), nombreSiuAnterior: "PEREZ J" }
    ]);
  });

  it("desvincula al anterior y mueve lo recibido solo si se confirmó para esa elección", () => {
    const anterior = registrado(1, "PEREZ JUAN");
    const otro = registrado(2, null);
    const elegir = (reasignaciones: Record<string, string>) =>
      planificarMateria(
        materia(nuevo("PEREZ JUAN", [anterior, otro], anterior)),
        undefined,
        { "PEREZ JUAN": otro.codigo },
        reasignaciones,
        {}
      ).docentes[0];
    const desvinculo = { codigo: uuid(1), nombreSiu: "PEREZ JUAN" };
    expect(elegir({ "PEREZ JUAN": otro.codigo })).toMatchObject({
      tipo: "vincular",
      desvinculo: { ...desvinculo, mover: true }
    });
    expect(elegir({ "PEREZ JUAN": DOCENTE_NUEVO })).toMatchObject({
      desvinculo: { ...desvinculo, mover: false }
    });
  });

  it("toma como propios a los docentes de la no identificada vinculada en el paso 1", () => {
    const propio = registrado(1, null, "XX001");
    const plan = planificarMateria(
      materia(nuevo("PEREZ JUAN", [propio])),
      { codigo: "TA001", accion: "vincular", de: "XX001" },
      { "PEREZ JUAN": propio.codigo },
      {},
      {}
    );
    expect(plan.codigoEnBase).toBe("XX001");
    expect(plan.docentes[0]).toMatchObject({ tipo: "vincular" });
  });

  it("falla si falta resolver a un docente o generar su nombre", () => {
    const sinResolver = () =>
      planificarMateria(materia(nuevo("PEREZ JUAN", [])), undefined, {}, {}, {});
    const sinNombre = () =>
      planificarMateria(
        materia(nuevo("PEREZ JUAN", [])),
        undefined,
        { "PEREZ JUAN": DOCENTE_NUEVO },
        {},
        {}
      );
    expect(sinResolver).toThrow(RevisionIncompleta);
    expect(sinNombre).toThrow(RevisionIncompleta);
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

describe("verificarPlan", () => {
  const anterior = registrado(1, "PEREZ J");
  const otro = registrado(2, null);
  const plan = planificarMateria(
    materia(nuevo("PEREZ JUAN", [anterior, otro], anterior)),
    undefined,
    { "PEREZ JUAN": otro.codigo },
    {},
    {}
  );

  it("acepta los docentes que siguen como estaban", () => {
    expect(() => verificarPlan(plan, [anterior, otro])).not.toThrow();
  });

  it("falla si el docente del vínculo anterior ya no tiene ese nombre del SIU", () => {
    expect(() => verificarPlan(plan, [{ ...anterior, nombreSiu: null }, otro])).toThrow(
      ConflictoAplicacion
    );
  });

  it("falla si el elegido ya no está en la materia", () => {
    expect(() => verificarPlan(plan, [anterior])).toThrow(ConflictoAplicacion);
  });
});
