import { describe, expect, it } from "vitest";
import { CRITERIOS, crearSchemaCalificacion, MIN_PALABRAS_COMENTARIO } from "./calificaciones";

const CUATRIMESTRE = { numero: 1, anio: 2026 };

function validarComentario(comentario: string) {
  return crearSchemaCalificacion([CUATRIMESTRE]).safeParse({
    codigoDocente: "0b6a3f9e-1c2d-4e5f-8a9b-0c1d2e3f4a5b",
    puntajes: Object.fromEntries(CRITERIOS.map(({ nombre }) => [nombre, 3])),
    cuatrimestre: CUATRIMESTRE,
    comentario
  });
}

describe("comentario de una calificación", () => {
  it(`exige al menos ${MIN_PALABRAS_COMENTARIO} palabras`, () => {
    expect(validarComentario("Muy buena profe, recomiendo").success).toBe(false);
    expect(validarComentario("Muy buena profe, la recomiendo").success).toBe(true);
  });

  it("no cuenta los signos sueltos como palabras", () => {
    expect(validarComentario("Muy buena profe - !").success).toBe(false);
    expect(validarComentario("!!!").success).toBe(false);
  });

  it("acepta el comentario vacío y lo guarda como null", () => {
    const resultado = validarComentario("   ");
    expect(resultado.success && resultado.data.comentario).toBeNull();
  });
});
