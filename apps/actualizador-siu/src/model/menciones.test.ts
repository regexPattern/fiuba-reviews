import { describe, expect, it } from "vitest";
import { resumirMenciones, seleccionarComentarios } from "./menciones";

function comentario(codigo: number, contenido: string) {
  return { codigo, contenido, cuatrimestre: "1C2024" };
}

describe("seleccionarComentarios", () => {
  it("encuentra nombres y apellidos del SIU, sin importar mayúsculas ni acentos, y los resalta", () => {
    const { menciones, otros } = seleccionarComentarios("ACOSTA EDUARDO OMAR", [
      comentario(1, "Eduardo explica muy bien."),
      comentario(2, "Explica muy bien."),
      comentario(3, "Omar, el de los martes, es buenísimo"),
      comentario(4, "La teórica de Acosta (eduardo) es clara")
    ]);

    expect(menciones).toEqual([
      {
        codigo: 1,
        cuatrimestre: "1C2024",
        segmentos: [
          { texto: "Eduardo", resaltado: true },
          { texto: " explica muy bien.", resaltado: false }
        ]
      },
      {
        codigo: 3,
        cuatrimestre: "1C2024",
        segmentos: [
          { texto: "Omar", resaltado: true },
          { texto: ", el de los martes, es buenísimo", resaltado: false }
        ]
      },
      {
        codigo: 4,
        cuatrimestre: "1C2024",
        segmentos: [
          { texto: "La teórica de ", resaltado: false },
          { texto: "Acosta", resaltado: true },
          { texto: " (", resaltado: false },
          { texto: "eduardo", resaltado: true },
          { texto: ") es clara", resaltado: false }
        ]
      }
    ]);
    expect(otros).toEqual([
      {
        codigo: 2,
        cuatrimestre: "1C2024",
        segmentos: [{ texto: "Explica muy bien.", resaltado: false }]
      }
    ]);
  });

  it("resalta el apellido solo o junto a un diminutivo en las posibles menciones", () => {
    const { menciones, otros } = seleccionarComentarios("PASTOR VERONICA ESTELA", [
      comentario(1, "Este cuatrimestre Pastor"),
      comentario(2, "Pastor es simpática")
    ]);

    expect(menciones).toEqual([
      {
        codigo: 1,
        cuatrimestre: "1C2024",
        segmentos: [
          { texto: "Este", resaltado: true },
          { texto: " cuatrimestre ", resaltado: false },
          { texto: "Pastor", resaltado: true }
        ]
      },
      {
        codigo: 2,
        cuatrimestre: "1C2024",
        segmentos: [
          { texto: "Pastor", resaltado: true },
          { texto: " es simpática", resaltado: false }
        ]
      }
    ]);
    expect(otros).toEqual([]);
  });

  it("resalta diminutivos solo cuando empiezan con mayúscula, incluso si la minúscula aparece en el mismo comentario", () => {
    const { menciones, otros } = seleccionarComentarios("GOMEZ FERNANDO", [
      comentario(1, "Un capo Fer, pero no fer nada"),
      comentario(2, "No fer nada"),
      comentario(3, "Fernandito es un genio")
    ]);

    expect(menciones).toEqual([
      {
        codigo: 1,
        cuatrimestre: "1C2024",
        segmentos: [
          { texto: "Un capo ", resaltado: false },
          { texto: "Fer", resaltado: true },
          { texto: ", pero no fer nada", resaltado: false }
        ]
      }
    ]);
    expect(otros.map((c) => c.codigo)).toEqual([2, 3]);
    expect(otros.every((c) => c.segmentos.every((s) => !s.resaltado))).toBe(true);
  });

  it("no cuenta las palabras que forman parte de otra", () => {
    const { menciones, otros } = seleccionarComentarios("RUIZ ANA", [
      comentario(1, "Explica la banana")
    ]);

    expect(menciones).toEqual([]);
    expect(otros).toEqual([
      {
        codigo: 1,
        cuatrimestre: "1C2024",
        segmentos: [{ texto: "Explica la banana", resaltado: false }]
      }
    ]);
  });

  it("separa las menciones de los comentarios generales y resalta con acentos", () => {
    const { menciones, otros } = seleccionarComentarios("PASTOR VERONICA", [
      comentario(1, "Buena cursada"),
      comentario(2, "Verónica explica bien")
    ]);

    expect(menciones).toEqual([
      {
        codigo: 2,
        cuatrimestre: "1C2024",
        segmentos: [
          { texto: "Verónica", resaltado: true },
          { texto: " explica bien", resaltado: false }
        ]
      }
    ]);
    expect(otros).toEqual([
      {
        codigo: 1,
        cuatrimestre: "1C2024",
        segmentos: [{ texto: "Buena cursada", resaltado: false }]
      }
    ]);
  });

  it("resalta múltiples coincidencias en un mismo comentario", () => {
    const { menciones } = seleccionarComentarios("ACOSTA EDUARDO OMAR", [
      comentario(1, "Eduardo Omar explica bien")
    ]);

    expect(menciones[0]?.segmentos).toEqual([
      { texto: "Eduardo", resaltado: true },
      { texto: " ", resaltado: false },
      { texto: "Omar", resaltado: true },
      { texto: " explica bien", resaltado: false }
    ]);
  });

  it("completa otros con los tres comentarios más recientes que no mencionan al docente", () => {
    const comentarios = [1, 2, 3, 4, 5].map((codigo) => comentario(codigo, "Buena cursada"));

    const { menciones, otros } = seleccionarComentarios("PASTOR VERONICA", comentarios);

    expect(menciones).toEqual([]);
    expect(otros.map((c) => c.codigo)).toEqual([1, 2, 3]);
  });

  it("incluye todas las menciones aunque sean más de tres", () => {
    const comentarios = [1, 2, 3, 4, 5].map((codigo) => comentario(codigo, "Pastor"));

    const { menciones, otros } = seleccionarComentarios("PASTOR VERONICA", comentarios);

    expect(menciones.map((c) => c.codigo)).toEqual([1, 2, 3, 4, 5]);
    expect(otros).toEqual([]);
  });
});

describe("resumirMenciones", () => {
  it("conserva la mención al final de un comentario largo", () => {
    const [fragmento] = resumirMenciones("PASTOR VERONICA", null, [
      { contenido: `${"Muy buena clase. ".repeat(40)}Gracias, Vero.` }
    ]);

    expect(fragmento).toMatch(/^….*Gracias, Vero\.$/);
    expect(fragmento?.length).toBeLessThanOrEqual(301);
  });

  it("devuelve hasta tres comentarios con menciones reales y recorta los largos", () => {
    const largo = `Eduardo ${"a".repeat(310)}`;
    const resumen = resumirMenciones("ACOSTA EDUARDO OMAR", "Acosta", [
      { contenido: "Acosta es un genio" },
      { contenido: "Eduardo explica bien" },
      { contenido: largo },
      { contenido: "Omar da buenas clases" },
      { contenido: "Eduardo otra vez" }
    ]);

    expect(resumen).toEqual([
      "Eduardo explica bien",
      `${largo.slice(0, 300)}…`,
      "Omar da buenas clases"
    ]);
  });

  it("no toma como mención un conector del apellido", () => {
    expect(
      resumirMenciones("DEL VALLE ANA", "Valle", [{ contenido: "Lo mejor del cuatrimestre" }])
    ).toEqual([]);
  });

  it("devuelve vacío si el nombre corto ya tiene todas las palabras del SIU", () => {
    expect(
      resumirMenciones("SOSA MARINA", "Sosa Marina", [{ contenido: "Marina es genial" }])
    ).toEqual([]);
  });
});
