import { describe, expect, it } from "vitest";
import { leerMetadataOferta } from "./ofertas";

describe("leerMetadataOferta", () => {
  it("se queda con el primer período que es un cuatrimestre", () => {
    const lectura = leerMetadataOferta(`Propuesta: Ingeniería en Informática
Período lectivo: 2026 - Cursos de Verano 2026-2027
Período lectivo: 2026 - 2do Cuatrimestre
Período lectivo: 2027 - 1er Cuatrimestre`);

    expect(lectura).toEqual({
      metadata: { carrera: "Ingeniería en Informática", cuatrimestre: { numero: 2, anio: 2026 } }
    });
  });

  it("rechaza una oferta que solo tiene cursos de verano", () => {
    const lectura = leerMetadataOferta(`Propuesta: Ingeniería en Informática
Período lectivo: 2026 - Cursos de Verano 2026-2027`);

    expect(lectura).toEqual({ error: expect.stringContaining("cursos de verano") });
  });

  it("rechaza un texto que no es una oferta del SIU", () => {
    expect(leerMetadataOferta("hola")).toEqual({
      error: expect.stringContaining("No reconocemos")
    });
  });
});
