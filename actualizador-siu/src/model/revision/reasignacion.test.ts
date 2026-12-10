import type { DocenteRegistrado } from "@/model/docentes";
import { describe, expect, it } from "vitest";
import { DOCENTE_NUEVO } from "./puntuacion";
import {
  ConflictoReasignacion,
  filtrarReasignaciones,
  planificarReasignacion,
  type Reasignacion
} from "./reasignacion";

const docente = (
  codigo: string,
  nombre: string,
  nombreSiu: string | null = null,
  codigoMateria = "CB002"
): DocenteRegistrado => ({
  codigo: `00000000-0000-4000-8000-${codigo.padStart(12, "0")}`,
  nombre,
  nombreSiu,
  codigoMateria
});

const er = docente("1", "Er", "groer federico");
const groer = docente("2", "Gröer");
const groerEquivalente = docente("3", "Gröer", null, "6108");

const solicitud = (destino: Reasignacion["destino"], anterior = er): Reasignacion => ({
  confirmada: true,
  nombreSiu: "GROER FEDERICO",
  anterior,
  destino
});

describe("planificarReasignacion", () => {
  it("usa el docente propio sin vínculo", () => {
    expect(
      planificarReasignacion(solicitud({ tipo: "existente", docente: groer }), [er, groer])
    ).toEqual({ tipo: "propio", codigo: groer.codigo });
  });

  it("copia a la materia el docente de una equivalencia", () => {
    expect(
      planificarReasignacion(solicitud({ tipo: "existente", docente: groerEquivalente }), [
        er,
        groerEquivalente
      ])
    ).toEqual({ tipo: "copiar", codigo: groerEquivalente.codigo });
  });

  it("da de alta un docente nuevo", () => {
    expect(planificarReasignacion(solicitud({ tipo: "nuevo", nombre: " Gröer " }), [er])).toEqual({
      tipo: "alta",
      nombre: "Gröer"
    });
  });

  it.each(["groer fed", "er federico"])("acepta el vínculo anterior recortado %s", (alias) => {
    const recortado = docente("4", "Er", alias);
    expect(
      planificarReasignacion(solicitud({ tipo: "existente", docente: groer }, recortado), [
        recortado,
        groer
      ])
    ).toEqual({ tipo: "propio", codigo: groer.codigo });
  });

  it.each<[string, Reasignacion, DocenteRegistrado[]]>([
    [
      "el anterior cambió desde que se preparó la revisión",
      solicitud({ tipo: "existente", docente: groer }),
      [{ ...er, nombre: "Otro" }, groer]
    ],
    [
      "el anterior no está vinculado a ese nombre",
      solicitud({ tipo: "existente", docente: groer }, docente("5", "Er", "otro nombre")),
      [docente("5", "Er", "otro nombre"), groer]
    ],
    [
      "el destino propio ya está vinculado",
      solicitud({ tipo: "existente", docente: docente("6", "Gröer", "groer f x") }),
      [er, docente("6", "Gröer", "groer f x")]
    ],
    [
      "la copia chocaría con un nombre de la materia",
      solicitud({ tipo: "existente", docente: groerEquivalente }),
      [er, groer, groerEquivalente]
    ],
    [
      "el docente de la equivalencia ya tiene una copia en la materia",
      solicitud({ tipo: "existente", docente: groerEquivalente }),
      [er, { ...groerEquivalente, estaCopiado: true }]
    ],
    ["el alta repetiría un nombre", solicitud({ tipo: "nuevo", nombre: "ER" }), [er]]
  ])("rechaza si %s", (_, pedido, disponibles) => {
    expect(() => planificarReasignacion(pedido, disponibles)).toThrow(ConflictoReasignacion);
  });
});

describe("filtrarReasignaciones", () => {
  it("descarta las reasignaciones confirmadas para otra elección", () => {
    const elegidos = { TA001: { "PEREZ JUAN": "d1", "GOMEZ ANA": "d3" } };
    const reasignaciones = {
      TA001: { "PEREZ JUAN": "d1", "GOMEZ ANA": "d2" },
      TA002: { "LOPEZ LUIS": DOCENTE_NUEVO }
    };
    expect(filtrarReasignaciones(elegidos, reasignaciones)).toEqual({
      TA001: { "PEREZ JUAN": "d1" }
    });
  });
});
