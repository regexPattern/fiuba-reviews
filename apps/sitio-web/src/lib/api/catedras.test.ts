import { describe, expect, it } from "vitest";
import { armarCatedrasMateria, type FilaCatedra } from "./catedras";
import { SchemaCatedrasMateria } from "./schemas";

const MATERIA = { codigo: "CB001", nombre: "Análisis Matemático II" };
const CUATRIMESTRE = { numero: 2, anio: 2026 };

const GONZALEZ = { codigo: "65a5cad4-3261-47cc-8840-e60adcc484cd", nombre: "González-Amoreo" };
const ALVAREZ = { codigo: "c376a98c-012d-4963-8f5e-c67be4308b48", nombre: "Álvarez-Sosa" };
const ZITTO = { codigo: "b2874c1d-bb16-4404-813c-060c28076bb2", nombre: "Zitto" };

type FilaClase = NonNullable<FilaCatedra["clase"]>;

function crearFila(catedra: FilaCatedra["catedra"], datos: Partial<FilaClase> = {}): FilaCatedra {
  return {
    catedra,
    clase: {
      codigoComision: 1,
      dia: "lunes",
      inicio: "18:00:00",
      fin: "20:00:00",
      asincronica: false,
      sede: null,
      ...datos
    }
  };
}

function sinHorarios(catedra: FilaCatedra["catedra"]): FilaCatedra {
  return { catedra, clase: null };
}

function responder(filas: FilaCatedra[], cuatrimestre: typeof CUATRIMESTRE | null = CUATRIMESTRE) {
  return armarCatedrasMateria(MATERIA, cuatrimestre, filas);
}

const CLASE = { dia: "lunes", inicio: "18:00", fin: "20:00", asincronica: false };

describe("armarCatedrasMateria", () => {
  it("agrupa las clases por comisión y las comisiones por cátedra", () => {
    const respuesta = responder([
      crearFila(GONZALEZ),
      crearFila(GONZALEZ, { dia: "jueves", sede: "las-heras" }),
      crearFila(GONZALEZ, { codigoComision: 2, dia: "martes", asincronica: true }),
      crearFila(ZITTO, { codigoComision: 3 })
    ]);

    expect(respuesta).toStrictEqual({
      materia: MATERIA,
      ultimaActualizacion: CUATRIMESTRE,
      catedras: [
        {
          nombre: "González-Amoreo",
          comisiones: [
            { clases: [CLASE, { ...CLASE, dia: "jueves", sede: "las-heras" }] },
            { clases: [{ ...CLASE, dia: "martes", asincronica: true }] }
          ]
        },
        { nombre: "Zitto", comisiones: [{ clases: [CLASE] }] }
      ]
    });
    expect(SchemaCatedrasMateria.parse(respuesta)).toStrictEqual(respuesta);
  });

  it("omite las comisiones de una cátedra sin horarios conocidos", () => {
    expect(responder([sinHorarios(GONZALEZ)]).catedras).toStrictEqual([
      { nombre: "González-Amoreo" }
    ]);
  });

  it("ordena las cátedras por nombre", () => {
    const { catedras } = responder([ZITTO, GONZALEZ, ALVAREZ].map(sinHorarios));

    expect(catedras.map((catedra) => catedra.nombre)).toEqual([
      "Álvarez-Sosa",
      "González-Amoreo",
      "Zitto"
    ]);
  });

  it("ordena las comisiones por código y las clases por día y hora de inicio", () => {
    const { catedras } = responder([
      crearFila(GONZALEZ, { codigoComision: 2, dia: "viernes" }),
      crearFila(GONZALEZ, {
        codigoComision: 1,
        dia: "jueves",
        inicio: "19:00:00",
        fin: "21:00:00"
      }),
      crearFila(GONZALEZ, { codigoComision: 1, dia: "lunes", inicio: "19:00:00", fin: "21:00:00" }),
      crearFila(GONZALEZ, { codigoComision: 1, dia: "lunes", inicio: "09:00:00", fin: "11:00:00" })
    ]);

    expect(catedras[0].comisiones).toEqual([
      {
        clases: [
          expect.objectContaining({ dia: "lunes", inicio: "09:00" }),
          expect.objectContaining({ dia: "lunes", inicio: "19:00" }),
          expect.objectContaining({ dia: "jueves", inicio: "19:00" })
        ]
      },
      { clases: [expect.objectContaining({ dia: "viernes" })] }
    ]);
  });

  it("no mezcla dos cátedras que tienen el mismo nombre", () => {
    const { catedras } = responder([
      sinHorarios(GONZALEZ),
      sinHorarios({ ...ZITTO, nombre: GONZALEZ.nombre })
    ]);

    expect(catedras).toEqual([{ nombre: GONZALEZ.nombre }, { nombre: GONZALEZ.nombre }]);
  });

  it("no filtra otros datos de la materia", () => {
    const materia = { ...MATERIA, codigosMateriasFuente: ["CB001"] };

    expect(armarCatedrasMateria(materia, CUATRIMESTRE, []).materia).toStrictEqual(MATERIA);
  });

  it("una materia sin cátedras ni oferta mantiene los campos obligatorios", () => {
    const respuesta = responder([], null);

    expect(respuesta).toStrictEqual({
      materia: MATERIA,
      ultimaActualizacion: null,
      catedras: []
    });
    expect(SchemaCatedrasMateria.safeParse(respuesta).success).toBe(true);
  });
});
