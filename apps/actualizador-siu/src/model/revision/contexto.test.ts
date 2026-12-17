import { describe, expect, it } from "vitest";
import { seleccionarComentarios } from "./contexto";

function comentario(codigo: number, contenido: string) {
  return { codigo, contenido, cuatrimestre: "1C2024" };
}

describe("seleccionarComentarios", () => {
  it("pone primero los comentarios que mencionan al docente, con las palabras encontradas", () => {
    const seleccionados = seleccionarComentarios("PASTOR VERONICA", "Pastor", [
      comentario(1, "Buena cursada"),
      comentario(2, "Verónica explica bien")
    ]);

    expect(seleccionados).toEqual([
      { ...comentario(2, "Verónica explica bien"), palabras: ["VERONICA"] },
      { ...comentario(1, "Buena cursada"), palabras: [] }
    ]);
  });

  it("completa con los tres comentarios más recientes que no mencionan al docente", () => {
    const comentarios = [1, 2, 3, 4, 5].map((codigo) => comentario(codigo, "Buena cursada"));

    const seleccionados = seleccionarComentarios("PASTOR VERONICA", "Pastor", comentarios);

    expect(seleccionados.map((c) => c.codigo)).toEqual([1, 2, 3]);
  });

  it("incluye todas las menciones aunque sean más de tres", () => {
    const comentarios = [1, 2, 3, 4, 5].map((codigo) => comentario(codigo, "Verónica"));

    const seleccionados = seleccionarComentarios("PASTOR VERONICA", "Pastor", comentarios);

    expect(seleccionados.map((c) => c.codigo)).toEqual([1, 2, 3, 4, 5]);
  });
});
