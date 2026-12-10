import { describe, expect, it } from "vitest";
import { buscarMenciones, seleccionarComentarios } from "./contexto";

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

describe("buscarMenciones", () => {
  it("encuentra los nombres de pila del SIU, sin importar mayúsculas ni acentos", () => {
    const menciones = buscarMenciones("ACOSTA EDUARDO OMAR", "Acosta", [
      comentario("Eduardo explica muy bien."),
      comentario("Acosta es un genio."),
      comentario("Omar, el de los martes, es buenísimo"),
      comentario("La teórica de Acosta (eduardo) es clara")
    ]);
    expect(menciones.map((m) => m.palabras)).toEqual([["EDUARDO"], ["OMAR"], ["EDUARDO"]]);
  });

  it("encuentra los diminutivos solo si están en mayúscula", () => {
    const menciones = buscarMenciones("LOPEZ FERNANDO MARTIN", "López", [
      comentario("Un capo Fer, se preocupa"),
      comentario("No fer nada"),
      comentario("Fernandito es un genio")
    ]);
    expect(menciones.map((m) => m.palabras)).toEqual([["FER"]]);
  });

  it("no cuenta las palabras que forman parte de otra", () => {
    expect(buscarMenciones("RUIZ ANA", "Ruiz", [comentario("Explica la banana")])).toEqual([]);
  });

  it("no busca nada si el docente ya tiene todas las palabras del SIU", () => {
    expect(buscarMenciones("SOSA MARINA", "Sosa Marina", [comentario("Marina es genial")])).toEqual(
      []
    );
  });
});
