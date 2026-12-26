import { describe, expect, it } from "vitest";
import { leerSedes } from "./sedes";

describe("leerSedes", () => {
  it.each([
    ["203-PC", ["paseo-colon"]],
    ["403 - PC", ["paseo-colon"]],
    ["319 PC ", ["paseo-colon"]],
    ["Anf.III-LH", ["las-heras"]],
    ["203-PC, 200 - PC", ["paseo-colon", "paseo-colon"]],
    ["Departamento, 303-LH", ["las-heras"]]
  ])("lee la sede de %s por el sufijo", (aula, sedes) => {
    expect(leerSedes(aula)).toEqual(sedes);
  });

  it("no toma por presencial a una clase virtual con sufijo de sede", () => {
    expect(leerSedes("Clase Virtual-PC")).toEqual(["virtual"]);
    expect(leerSedes("Clase Virtual-PC, 303-LH")).toEqual(["virtual", "las-heras"]);
  });

  it.each([null, "Aula a determinar", "A ASIGN", "EGRIET"])("no supone la sede de %s", (aula) => {
    expect(leerSedes(aula)).toEqual([]);
  });
});
