import { describe, expect, it } from "vitest";
import {
  emparejarDocentes,
  mapearRol,
  puntuarNombres,
  type DocenteEmparejado,
  type DocenteRegistrado
} from "./docentes";

function registrado(
  codigo: string,
  nombre: string,
  nombreSiu: string | null = null,
  codigoMateria = "CB001"
): DocenteRegistrado {
  return { codigo, nombre, nombreSiu, codigoMateria };
}

const siu = (nombre: string, rol: string | null = null) => ({ nombre, rol });

function resumir(emparejados: DocenteEmparejado[]) {
  return emparejados.map((d) =>
    d.estado === "registrado"
      ? [d.nombreSiu, d.docente.codigo]
      : [d.nombreSiu, d.candidatos.map((c) => c.codigo)]
  );
}

describe("mapearRol", () => {
  it.each([
    ["Profesor/a Titular/a", "profesor titular"],
    ["Titular", "profesor titular"],
    ["Profesor/a Consulto/a", "profesor consulto"],
    ["Profesor/a Asociado/a", "profesor asociado"],
    ["Profesor/a Adjunto/a", "profesor adjunto"],
    ["Jefe/a Trabajos Practicos", "jefe de trabajos prácticos"],
    ["JTP", "jefe de trabajos prácticos"],
    ["Ayudante 1ro/a", "ayudante"],
    ["Ayudante de 2da", "ayudante"],
    ["Ayudante 2do/a ad-honorem", "ayudante"],
    ["Responsable asignatura", "responsable asignatura"],
    ["Coordinador/a", null],
    [null, null]
  ])("%s → %s", (rolSiu, rol) => {
    expect(mapearRol(rolSiu)).toBe(rol);
  });
});

describe("puntuarNombres", () => {
  it("da el puntaje máximo a un apellido que aparece en el nombre del SIU", () => {
    expect(puntuarNombres("GOBBI MIÑONES ALEJANDRO RICARDO", "Gobbi Miñones")).toBe(1);
  });

  it("da un puntaje bajo a apellidos distintos", () => {
    expect(puntuarNombres("ARAUJO BELLA PAMELA", "Bello")).toBeLessThan(0.6);
  });
});

describe("emparejarDocentes", () => {
  it("toma como registrado al docente de la materia con el mismo nombre_siu, sin importar mayúsculas ni acentos", () => {
    const [docente] = emparejarDocentes(
      "CB001",
      [siu("NUÑEZ NATALIA ELENA")],
      [registrado("d1", "Nuñez", "nunez natalia elena")]
    );
    expect(docente).toMatchObject({ estado: "registrado", docente: { codigo: "d1" } });
  });

  it("toma como registrado al docente con un nombre_siu recortado si nadie más lo comparte", () => {
    expect(
      resumir(
        emparejarDocentes(
          "CB001",
          [siu("PALACIOS PATRICIA ELIZABETH"), siu("WILK BERNARDO MATIAS")],
          [
            registrado("d1", "Palacios", "palacios patricia elizabe"),
            registrado("d2", "Wilk", "wilk bernardo")
          ]
        )
      )
    ).toEqual([
      ["PALACIOS PATRICIA ELIZABETH", "d1"],
      ["WILK BERNARDO MATIAS", "d2"]
    ]);
  });

  it("deja para confirmar un nombre_siu recortado que es el comienzo de varios docentes", () => {
    expect(
      resumir(
        emparejarDocentes(
          "CB001",
          [siu("GARCIA JUAN CARLOS"), siu("GARCIA JUAN PABLO")],
          [registrado("d1", "García", "garcia juan")]
        )
      )
    ).toEqual([
      ["GARCIA JUAN CARLOS", ["d1"]],
      ["GARCIA JUAN PABLO", ["d1"]]
    ]);
  });

  it("no toma como registrado a un docente de una equivalencia aunque coincida el nombre_siu", () => {
    const [docente] = emparejarDocentes(
      "CB001",
      [siu("MONZON NELSON HUGO")],
      [registrado("d1", "Monzon", "monzon nelson hugo", "61.03")]
    );
    expect(docente).toMatchObject({ estado: "nuevo", candidatos: [{ codigo: "d1", puntaje: 1 }] });
  });

  it("propone primero los candidatos de la materia y después los de las equivalencias", () => {
    expect(
      resumir(
        emparejarDocentes(
          "CB001",
          [siu("RUIZ VAZQUEZ MARIA MACARENA")],
          [
            registrado("d1", "Ruiz Vazquez", null, "61.03"),
            registrado("d2", "Ruiz"),
            registrado("d3", "Ruiz Vazquez"),
            registrado("d4", "Fernández")
          ]
        )
      )
    ).toEqual([["RUIZ VAZQUEZ MARIA MACARENA", ["d3", "d2", "d1"]]]);
  });

  it("propone también a los ya registrados, para poder reasignar un vínculo mal hecho", () => {
    const [marina, maria] = emparejarDocentes(
      "CB001",
      [siu("SOSA MARINA"), siu("SOSA MARIA")],
      [registrado("d1", "Sosa", "sosa marina"), registrado("d2", "Sosa", null, "61.03")]
    );
    expect(marina).toMatchObject({ estado: "registrado", docente: { codigo: "d1" } });
    expect(marina?.candidatos.map((c) => c.codigo)).toEqual(["d1", "d2"]);
    expect(maria?.candidatos.map((c) => c.codigo)).toEqual(["d1", "d2"]);
  });

  it("junta los docentes repetidos entre cátedras y se queda con el rol de mayor prioridad", () => {
    const docentes = emparejarDocentes(
      "CB001",
      [siu("VARGAS GABRIELA", "Ayudante 1ro/a"), siu("Vargas Gabriela", "Profesor/a Adjunto/a")],
      []
    );
    expect(docentes).toEqual([
      {
        nombreSiu: "VARGAS GABRIELA",
        rol: "profesor adjunto",
        rolesSiu: ["Ayudante 1ro/a", "Profesor/a Adjunto/a"],
        estado: "nuevo",
        candidatos: []
      }
    ]);
  });
});
