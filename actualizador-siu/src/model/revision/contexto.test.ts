import { expect, it } from "vitest";
import { seleccionarComentarios } from "./contexto";

const comentario = (contenido: string) => ({ contenido, cuatrimestre: "1C2024" });

it("prioriza todas las menciones y completa con los tres más recientes sin repetirlos", () => {
  const comentarios = Array.from({ length: 10 }, (_, codigo) => ({
    ...comentario(codigo % 2 === 0 || codigo === 9 ? "Verónica" : "Buena cursada"),
    codigo
  }));
  const lista = seleccionarComentarios("Pastor Verónica", "Pastor", comentarios);
  expect(lista.map((c) => c.codigo)).toEqual([0, 2, 4, 6, 8, 9, 1, 3, 5]);
  expect(lista[0]?.palabras).toEqual(["VERONICA"]);
  expect(lista.at(-1)?.palabras).toEqual([]);
});
