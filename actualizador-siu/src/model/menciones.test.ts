import { describe, expect, it } from "vitest";
import { buscarMenciones } from "./menciones";

const comentario = (contenido: string) => ({ contenido });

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
