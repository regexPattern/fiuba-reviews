import type { DocenteRegistrado } from "@/model/docentes";
import { describe, expect, it } from "vitest";
import {
  ConflictoAplicacion,
  verificarPlanificacion,
  type AccionDocente,
  type PlanificacionMateria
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

function planificacion(...docentes: AccionDocente[]): PlanificacionMateria {
  return {
    codigo: "TA001",
    nombre: "Materia",
    codigoEnBase: "TA001",
    esAlta: false,
    carreras: ["Ingeniería en Informática"],
    cuatrimestre: { numero: 1, anio: 2027 },
    docentes,
    catedras: [{ docentes: [{ nombre: "PEREZ JUAN", rol: "Ayudante" }] }]
  };
}

describe("verificarPlanificacion", () => {
  const anterior = registrado(1, "PEREZ J");
  const propio = registrado(2, null);
  const deEquivalencia = registrado(3, null, "6101");

  const transferencia = planificacion({
    tipo: "vincular",
    nombreSiu: "PEREZ JUAN",
    codigo: propio.codigo,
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
        nombreSiuAnterior: "PEREZ J"
      },
      { tipo: "copiar", nombreSiu: "LOPEZ LUIS", codigo: deEquivalencia.codigo },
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
});
