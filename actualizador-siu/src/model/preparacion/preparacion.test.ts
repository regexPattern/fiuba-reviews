import { describe, expect, it } from "vitest";
import { consolidarOfertas, type OfertaRecibida } from "./preparacion";

function recibida(carrera: string, contenido: string): OfertaRecibida {
  return { carrera, cuatrimestre: { numero: 1, anio: 2026 }, contenido };
}

function textoSiu(propuesta: string, periodos: Record<string, string[]>) {
  const lineas = [`Propuesta: ${propuesta}`];
  for (const [periodo, codigos] of Object.entries(periodos)) {
    lineas.push(`Período lectivo: ${periodo}`);
    for (const codigo of codigos) {
      lineas.push(
        `Actividad: MATERIA ${codigo} (${codigo})`,
        "Comisión: CURSO: 01",
        "Docentes: VARGAS GABRIELA (Profesor/a Adjunto/a)"
      );
    }
  }
  return lineas.join("\n");
}

describe("consolidarOfertas", () => {
  it("se queda con la oferta más reciente de cada materia e informa cuántas aporta cada oferta", () => {
    const { materias, resumen } = consolidarOfertas([
      recibida(
        "Informática",
        textoSiu("Ingeniería en Informática", { "2026 - 2do Cuatrimestre": ["CB001", "CB002"] })
      ),
      recibida("Civil", textoSiu("Ingeniería Civil", { "2026 - 1er Cuatrimestre": ["CB003"] }))
    ]);

    expect(materias.map((m) => m.codigo)).toEqual(["CB001", "CB002", "CB003"]);
    expect(resumen.ofertas).toEqual([
      { carrera: "Ingeniería en Informática", cuatrimestre: "2C2026", materias: 2 },
      { carrera: "Ingeniería Civil", cuatrimestre: "1C2026", materias: 1 }
    ]);
  });

  it("separa como tapadas las ofertas cuyas materias tienen todas una oferta más nueva", () => {
    const { resumen } = consolidarOfertas([
      recibida(
        "Informática",
        textoSiu("Ingeniería en Informática", { "2026 - 2do Cuatrimestre": ["CB002"] })
      ),
      recibida("Civil", textoSiu("Ingeniería Civil", { "2026 - 1er Cuatrimestre": ["CB002"] }))
    ]);

    expect(resumen.ofertas.map((o) => o.carrera)).toEqual(["Ingeniería en Informática"]);
    expect(resumen.tapadas).toEqual([{ carrera: "Ingeniería Civil", cuatrimestre: "1C2026" }]);
  });

  it("descarta los cursos de verano", () => {
    const { materias, resumen } = consolidarOfertas([
      recibida(
        "Informática",
        textoSiu("Ingeniería en Informática", {
          "2026 - 2do Cuatrimestre": ["CB002"],
          "2026 - Cursos de Verano 2026-2027": ["CB003"]
        })
      )
    ]);

    expect(materias.map((m) => m.codigo)).toEqual(["CB002"]);
    expect(resumen.ofertas.map((o) => o.cuatrimestre)).toEqual(["2C2026"]);
    expect(resumen.tapadas).toEqual([]);
  });

  it("informa las ofertas sin ningún período reconocible con el cuatrimestre en que se recibieron", () => {
    const { resumen } = consolidarOfertas([
      recibida("Informática", "Propuesta: Ingeniería en Informática")
    ]);

    expect(resumen.sinPeriodos).toEqual([{ carrera: "Informática", cuatrimestre: "1C2026" }]);
    expect(resumen.ofertas).toEqual([]);
  });

  it("informa las materias sin comisiones de cursada con docentes", () => {
    const { resumen } = consolidarOfertas([
      recibida(
        "Informática",
        `Propuesta: Ingeniería en Informática
Período lectivo: 2026 - 1er Cuatrimestre
Actividad: ÁLGEBRA LINEAL (CB002)
Comisión: CURSO: 01
Docentes: Sin docentes`
      )
    ]);

    expect(resumen.sinCatedras).toEqual([{ codigo: "CB002", nombre: "ÁLGEBRA LINEAL" }]);
  });
});
