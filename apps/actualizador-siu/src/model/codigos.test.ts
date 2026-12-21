import { describe, expect, it } from "vitest";
import { planificarCodigos, type MateriaRegistrada } from "./codigos";

function registrada(codigo: string, nombre: string, esVigente = true): MateriaRegistrada {
  return { codigo, nombre, esVigente };
}

describe("planificarCodigos", () => {
  it("cambia la no identificada que coincide por nombre sin importar mayúsculas, acentos ni espacios", () => {
    const planificacion = planificarCodigos(
      [{ codigo: "TA301", nombre: "TECNOLOGÍA  DE ALIMENTOS I" }],
      [registrada("XX405", "Tecnologia de Alimentos I")]
    );

    expect(planificacion.cambios).toEqual([
      { de: "XX405", a: "TA301", nombre: "Tecnologia de Alimentos I" }
    ]);
  });

  it("ignora las materias de la oferta que ya están en la base", () => {
    const planificacion = planificarCodigos(
      [{ codigo: "CB001", nombre: "ANÁLISIS MATEMÁTICO II" }],
      [registrada("CB001", "Análisis Matemático II"), registrada("XX001", "Análisis Matemático II")]
    );

    expect(planificacion.cambios).toEqual([]);
    expect(planificacion.sinRegistrar).toEqual([]);
    expect(planificacion.pendientes).toEqual([
      { codigo: "XX001", nombre: "Análisis Matemático II" }
    ]);
  });

  it("no ofrece como candidata una no identificada que ya tiene oferta con su propio código", () => {
    const planificacion = planificarCodigos(
      [registrada("XX010", "Álgebra"), registrada("CB001", "Álgebra")],
      [registrada("XX010", "Álgebra")]
    );
    expect(planificacion.cambios).toEqual([]);
    expect(planificacion.pendientes).toEqual([]);
    expect(planificacion.sinRegistrar).toEqual([{ codigo: "CB001", nombre: "Álgebra" }]);
  });

  it("no cambia las no identificadas que no están en un plan vigente", () => {
    const planificacion = planificarCodigos(
      [{ codigo: "TA301", nombre: "Tecnología de Alimentos I" }],
      [registrada("XX405", "Tecnología de Alimentos I", false)]
    );

    expect(planificacion.cambios).toEqual([]);
    expect(planificacion.sinRegistrar).toEqual([
      { codigo: "TA301", nombre: "Tecnología de Alimentos I" }
    ]);
    expect(planificacion.pendientes).toEqual([]);
  });

  it("deja para revisar una materia que coincide con varias no identificadas", () => {
    const planificacion = planificarCodigos(
      [{ codigo: "TA301", nombre: "Planta Piloto" }],
      [registrada("XX452", "Planta Piloto"), registrada("XX453", "PLANTA PILOTO")]
    );

    expect(planificacion.cambios).toEqual([]);
    expect(planificacion.ambiguos).toEqual([
      { codigo: "TA301", nombre: "Planta Piloto", candidatos: ["XX452", "XX453"] }
    ]);
    expect(planificacion.pendientes).toEqual([]);
  });

  it("deja para revisar una no identificada que reclaman varias materias de la oferta", () => {
    const planificacion = planificarCodigos(
      [
        { codigo: "TA301", nombre: "Legislación Alimentaria" },
        { codigo: "TA302", nombre: "LEGISLACION ALIMENTARIA" }
      ],
      [registrada("XX255", "Legislación Alimentaria")]
    );

    expect(planificacion.cambios).toEqual([]);
    expect(planificacion.ambiguos.map((m) => [m.codigo, m.candidatos])).toEqual([
      ["TA301", ["XX255"]],
      ["TA302", ["XX255"]]
    ]);
  });

  it("separa las materias sin registrar de las no identificadas sin oferta", () => {
    const planificacion = planificarCodigos(
      [{ codigo: "TA052", nombre: "Tesis de Ingeniería Informática" }],
      [registrada("XX010", "Análisis Avanzado de Alimentos")]
    );

    expect(planificacion.sinRegistrar).toEqual([
      { codigo: "TA052", nombre: "Tesis de Ingeniería Informática" }
    ]);
    expect(planificacion.pendientes).toEqual([
      { codigo: "XX010", nombre: "Análisis Avanzado de Alimentos" }
    ]);
  });
});
