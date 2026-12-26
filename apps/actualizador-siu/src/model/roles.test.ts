import { describe, expect, it } from "vitest";
import { mapearRol, prioridadRol, ROLES, rolPrincipal } from "./roles";

describe("mapearRol", () => {
  it.each([
    ["Profesor/a Titular", "profesor titular"],
    ["Titular", "profesor titular"],
    ["Profesor/a Adjunto/a", "profesor adjunto"],
    ["JTP", "jefe de trabajos prácticos"],
    ["Jefe/a de Trabajos Prácticos", "jefe de trabajos prácticos"],
    ["Profesora Titular", "profesor titular"],
    ["Profesora Consulta", "profesor consulto"],
    ["Profesor/a Asociado/a", "profesor asociado"],
    ["Profesora Asociada", "profesor asociado"],
    ["Profesora Adjunta", "profesor adjunto"],
    ["Profesor/a Adjunta", "profesor adjunto"],
    ["Jefe de Trabajos Prácticos", "jefe de trabajos prácticos"],
    ["Jefa de Trabajos Prácticos", "jefe de trabajos prácticos"],
    ["Ayudante 1ro/a", "ayudante"],
    ["Responsable de Asignatura", "responsable asignatura"]
  ])("mapea %s a %s", (rolSiu, esperado) => {
    expect(mapearRol(rolSiu)).toBe(esperado);
  });

  it("reconoce los roles tal como se guardan en la base", () => {
    expect(ROLES.map(mapearRol)).toEqual(ROLES);
  });

  it("devuelve null si el rol falta o no se reconoce", () => {
    expect(mapearRol(null)).toBeNull();
    expect(mapearRol("Coordinador")).toBeNull();
  });
});

describe("rolPrincipal", () => {
  it("elige el rol de mayor prioridad entre variantes del SIU", () => {
    expect(rolPrincipal(["Ayudante 1ro", null, "JTP", "Profesor Adjunto"])).toBe(
      "profesor adjunto"
    );
  });

  it("devuelve null si ningún rol se reconoce", () => {
    expect(rolPrincipal([null, "Coordinador"])).toBeNull();
  });
});

describe("prioridadRol", () => {
  it("ordena de mayor a menor jerarquía y deja sin rol al final", () => {
    expect(prioridadRol("profesor titular")).toBeLessThan(prioridadRol("ayudante"));
    expect(prioridadRol("responsable asignatura")).toBeLessThan(prioridadRol(null));
  });
});
