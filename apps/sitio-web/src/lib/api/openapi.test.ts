import { describe, expect, it } from "vitest";
import { MATERIA_INEXISTENTE } from "./catedras";
import { crearDocumentoOpenApi, EJEMPLO_CON_HORARIOS, EJEMPLO_SIN_OFERTA } from "./openapi";
import { SchemaCatedrasMateria, SchemaError } from "./schemas";

const documento = crearDocumentoOpenApi("https://ejemplo.com");

function buscarReferencias(valor: unknown): string[] {
  if (typeof valor !== "object" || valor === null) {
    return [];
  }
  return Object.entries(valor).flatMap(([clave, hijo]) =>
    clave === "$ref" ? [hijo] : buscarReferencias(hijo)
  );
}

function resolverReferencia(ref: string) {
  const [raiz, ...claves] = ref.split("/");
  expect(raiz).toBe("#");
  return claves.reduce<unknown>(
    (nodo, clave) =>
      typeof nodo === "object" && nodo !== null && clave in nodo
        ? (nodo as Record<string, unknown>)[clave]
        : undefined,
    documento
  );
}

describe("documento OpenAPI", () => {
  it("todas las referencias apuntan a un schema del documento", () => {
    const referencias = buscarReferencias(documento);

    expect(referencias).toContain("#/components/schemas/CatedrasMateria");
    for (const ref of referencias) {
      expect(resolverReferencia(ref), ref).toBeTypeOf("object");
    }
  });

  it("usa la URL base como servidor", () => {
    expect(documento.servers).toEqual([{ url: "https://ejemplo.com" }]);
  });

  it("no limita las propiedades, así se pueden sumar campos", () => {
    expect(JSON.stringify(documento)).not.toContain("additionalProperties");
  });

  it("no incluye $id ni $schema en los schemas de components", () => {
    for (const schema of Object.values(documento.components.schemas)) {
      expect(schema).not.toHaveProperty("$id");
      expect(schema).not.toHaveProperty("$schema");
    }
  });

  it.each([
    ["con horarios", SchemaCatedrasMateria, EJEMPLO_CON_HORARIOS],
    ["sin oferta", SchemaCatedrasMateria, EJEMPLO_SIN_OFERTA],
    ["de materia inexistente", SchemaError, MATERIA_INEXISTENTE]
  ])("el ejemplo %s cumple el schema", (_nombre, schema, ejemplo) => {
    expect(schema.parse(ejemplo)).toStrictEqual(ejemplo);
  });
});
