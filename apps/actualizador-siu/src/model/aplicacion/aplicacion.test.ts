import type { DocenteRegistrado } from "@/model/docentes";
import { describe, expect, it } from "vitest";
import {
  ConflictoAplicacion,
  SchemaPlanificacionMateria,
  verificarPlanificacion,
  type AccionDocente,
  type NombreFaltante,
  type PlanificacionConOferta,
  type PlanificacionSoloNombres
} from "./aplicacion";

function uuid(n: number) {
  return `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

function registrado(
  n: number,
  nombreSiu: string | null,
  codigoMateria = "TA001",
  estaCopiado?: boolean
): DocenteRegistrado {
  return { codigo: uuid(n), nombre: `Docente ${n}`, nombreSiu, codigoMateria, estaCopiado };
}

function planificacion(...docentes: AccionDocente[]): PlanificacionConOferta {
  return {
    tipo: "con-oferta",
    codigo: "TA001",
    nombre: "Materia",
    codigoEnBase: "TA001",
    esAlta: false,
    codigosCarreras: [4],
    cuatrimestre: { numero: 1, anio: 2027 },
    docentes,
    catedras: [{ docentes: [{ nombre: "PEREZ JUAN", rol: "Ayudante" }] }],
    aportes: {},
    grafias: [],
    nombres: []
  };
}

const perez = { apellidos: "Pérez", nombres: "Juan" };

function soloNombres(...nombres: NombreFaltante[]): PlanificacionSoloNombres {
  return { tipo: "solo-nombres", codigo: "TA001", nombres };
}

describe("verificarPlanificacion", () => {
  const anterior = registrado(1, "PEREZ J");
  const propio = registrado(2, null);
  const deEquivalencia = registrado(3, null, "6101");

  const transferencia = planificacion({
    tipo: "vincular",
    nombreSiu: "PEREZ JUAN",
    codigo: propio.codigo,
    nombre: perez,
    desvinculo: { codigo: anterior.codigo, nombreSiu: "PEREZ J", mover: false }
  });

  it("acepta los docentes que siguen como estaban", () => {
    expect(() => verificarPlanificacion(transferencia, [anterior, propio])).not.toThrow();
  });

  it("falla si el docente del vínculo anterior ya no tiene ese nombre del SIU", () => {
    expect(() =>
      verificarPlanificacion(transferencia, [{ ...anterior, nombreSiu: null }, propio])
    ).toThrow(ConflictoAplicacion);
  });

  it("falla si el elegido ya no está en la materia", () => {
    expect(() => verificarPlanificacion(transferencia, [anterior])).toThrow(ConflictoAplicacion);
  });

  it("verifica revincular, mantener, copiar y alta", () => {
    const acciones = planificacion(
      { tipo: "mantener", nombreSiu: "GOMEZ ANA", codigo: uuid(4) },
      {
        tipo: "revincular",
        nombreSiu: "PEREZ JUAN",
        codigo: anterior.codigo,
        nombreSiuAnterior: "PEREZ J",
        nombre: perez
      },
      {
        tipo: "copiar",
        nombreSiu: "LOPEZ LUIS",
        codigo: deEquivalencia.codigo,
        nombre: { apellidos: "López", nombres: "Luis" }
      },
      { tipo: "alta", nombreSiu: "DIAZ MARIA", nombre: { apellidos: "Díaz", nombres: "María" } }
    );
    const gomez = registrado(4, "GOMEZ ANA");

    expect(() => verificarPlanificacion(acciones, [anterior, deEquivalencia, gomez])).not.toThrow();
    expect(() =>
      verificarPlanificacion(acciones, [anterior, { ...deEquivalencia, estaCopiado: true }, gomez])
    ).toThrow(ConflictoAplicacion);
    expect(() =>
      verificarPlanificacion(acciones, [anterior, deEquivalencia, { ...gomez, nombreSiu: "OTRO" }])
    ).toThrow(ConflictoAplicacion);
  });

  it("verifica que a cada docente todavía le falte el nombre y conserve su nombre del SIU", () => {
    const docente = registrado(1, "perez juan");
    const nombre = { codigo: docente.codigo, nombreSiu: "perez juan", nombre: perez };

    for (const conNombre of [soloNombres(nombre), { ...planificacion(), nombres: [nombre] }]) {
      expect(() => verificarPlanificacion(conNombre, [docente])).not.toThrow();
      for (const cambiado of [
        { ...docente, nombreSiu: "gomez ana" },
        { ...docente, nombreSiu: null },
        { ...docente, codigoMateria: "TA002" },
        { ...docente, nombreCompleto: { apellidos: "Pérez", nombres: "Juan Carlos" } }
      ]) {
        expect(() => verificarPlanificacion(conNombre, [cambiado])).toThrow(ConflictoAplicacion);
      }
      expect(() => verificarPlanificacion(conNombre, [])).toThrow(ConflictoAplicacion);
    }
  });
});

describe("SchemaPlanificacionMateria", () => {
  const esValida = (datos: unknown) => SchemaPlanificacionMateria.safeParse(datos).success;
  const nombre = { codigo: uuid(1), nombreSiu: "PEREZ JUAN", nombre: perez };

  it("no admite cátedras ni cuatrimestre en una materia que solo completa nombres", () => {
    const materia = soloNombres(nombre);

    expect(esValida(materia)).toBe(true);
    expect(esValida({ ...materia, catedras: [] })).toBe(false);
    expect(esValida({ ...materia, cuatrimestre: { numero: 1, anio: 2027 } })).toBe(false);
  });

  it("exige al menos una cátedra y al menos un docente en cada una", () => {
    const conOferta = planificacion();

    expect(esValida(conOferta)).toBe(true);
    expect(esValida({ ...conOferta, catedras: [] })).toBe(false);
    expect(esValida({ ...conOferta, catedras: [...conOferta.catedras, { docentes: [] }] })).toBe(
      false
    );
  });

  it("solo acepta conservar una de las dos grafías, o ninguna si son personas distintas", () => {
    const conDecision = (conservada: string | null, grafias = ["ORTIZ AYLEN", "ORTIZ AYELEN"]) => ({
      ...planificacion(),
      grafias: [{ grafias, conservada }]
    });

    expect(esValida(conDecision("ORTIZ AYELEN"))).toBe(true);
    expect(esValida(conDecision("Ortiz  Ayelén"))).toBe(true);
    expect(esValida(conDecision(null))).toBe(true);
    expect(esValida(conDecision("ORTIZ ANA"))).toBe(false);
    expect(esValida(conDecision(null, ["ORTIZ AYLEN", "Ortiz Aylén"]))).toBe(false);
  });

  it("exige apellido y nombre, salvo que el nombre del SIU sea de una sola palabra", () => {
    const soloApellido = { apellidos: "Pérez", nombres: "" };
    const alta = (nombreSiu: string) =>
      planificacion({ tipo: "alta", nombreSiu, nombre: soloApellido });

    expect(esValida(alta("PEREZ JUAN"))).toBe(false);
    expect(esValida(alta("PEREZ"))).toBe(true);
    expect(esValida(soloNombres({ ...nombre, nombre: soloApellido }))).toBe(false);
    expect(esValida(soloNombres({ ...nombre, nombreSiu: "PEREZ", nombre: soloApellido }))).toBe(
      true
    );
  });
});
