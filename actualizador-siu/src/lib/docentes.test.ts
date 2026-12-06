import { describe, expect, it } from "vitest";
import {
  buscarColegas,
  emparejarDocentes,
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

  it("no propone a los docentes que ya quedaron registrados", () => {
    expect(
      resumir(
        emparejarDocentes(
          "CB001",
          [siu("SOSA MARINA"), siu("SOSA MARIA")],
          [registrado("d1", "Sosa", "sosa marina")]
        )
      )
    ).toEqual([
      ["SOSA MARINA", "d1"],
      ["SOSA MARIA", []]
    ]);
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

describe("buscarColegas", () => {
  const catedras = [
    { docentes: [siu("PEREZ JUAN"), siu("DIAZ LUIS"), siu("GONZALEZ RODRIGUEZ RAFAEL")] },
    { docentes: [siu("LOPEZ ANA"), siu("RUIZ EVA")] }
  ];
  function emparejado(nombreSiu: string, codigo: string, nombre: string): DocenteEmparejado {
    return {
      nombreSiu,
      rol: null,
      rolesSiu: [],
      estado: "registrado",
      docente: registrado(codigo, nombre)
    };
  }
  const docentes: DocenteEmparejado[] = [
    emparejado("PEREZ JUAN", "p-cb001", "Perez"),
    emparejado("LOPEZ ANA", "l-cb001", "Lopez"),
    { nombreSiu: "DIAZ LUIS", rol: null, rolesSiu: [], estado: "nuevo", candidatos: [] },
    {
      nombreSiu: "GONZALEZ RODRIGUEZ RAFAEL",
      rol: null,
      rolesSiu: [],
      estado: "nuevo",
      candidatos: []
    }
  ];

  it("reconoce a los colegas de otra materia por el nombre del docente emparejado", () => {
    expect(
      buscarColegas("GONZALEZ RODRIGUEZ RAFAEL", catedras, docentes, [
        { codigo: "p-6103", nombre: "Pérez", nombreSiu: null }
      ])
    ).toEqual(["PEREZ JUAN"]);
  });

  it("reconoce a los colegas por el nombre del SIU aunque no estén registrados", () => {
    expect(
      buscarColegas("GONZALEZ RODRIGUEZ RAFAEL", catedras, docentes, [
        { codigo: "d-6103", nombre: "Diaz", nombreSiu: "DIAZ LUIS" }
      ])
    ).toEqual(["DIAZ LUIS"]);
  });

  it("no cuenta a los colegas que siguen en la materia pero en otra cátedra", () => {
    expect(
      buscarColegas("GONZALEZ RODRIGUEZ RAFAEL", catedras, docentes, [
        { codigo: "l-cb001", nombre: "Lopez", nombreSiu: null }
      ])
    ).toEqual([]);
  });

  it("no cuenta al propio docente", () => {
    expect(
      buscarColegas("GONZALEZ RODRIGUEZ RAFAEL", catedras, docentes, [
        { codigo: "g", nombre: "Gonzalez", nombreSiu: "GONZALEZ RODRIGUEZ RAFAEL" }
      ])
    ).toEqual([]);
  });
});
