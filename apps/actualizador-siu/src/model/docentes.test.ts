import { describe, expect, it } from "vitest";
import {
  buscarColegas,
  cambiosDeRol,
  emparejarDocentes,
  motivoRevision,
  razonesCandidato,
  rolPrincipal,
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
  it("da por registrado un vínculo exacto cuyo nombre comparte una palabra", () => {
    const anterior = registrado("d1", "Núñez", "nunez natalia elena");
    expect(emparejarDocentes("CB001", [siu("NUÑEZ NATALIA ELENA")], [anterior])).toMatchObject([
      { estado: "registrado", docente: anterior }
    ]);
  });

  it("deja pendiente un vínculo exacto cuyo nombre no comparte ninguna palabra", () => {
    const anterior = registrado("d1", "Er", "groer federico");
    expect(emparejarDocentes("CB001", [siu("GROER FEDERICO")], [anterior])).toMatchObject([
      { estado: "nuevo", anterior }
    ]);
  });

  it.each([
    ["Di", "DI IORIO ANA"],
    ["Del", "DEL VALLE ANA"]
  ])(
    "deja pendiente un vínculo exacto que solo comparte un conector de apellidos (%s)",
    (nombre, nombreSiu) => {
      const anterior = registrado("d1", nombre, nombreSiu.toLowerCase());
      expect(emparejarDocentes("CB001", [siu(nombreSiu)], [anterior])).toMatchObject([
        { estado: "nuevo", anterior }
      ]);
    }
  );

  it.each(["nunez natal", "ez natalia elena"])(
    "deja pendiente el vínculo anterior recortado %s",
    (alias) => {
      const anterior = registrado("d1", "Núñez", alias);
      expect(emparejarDocentes("CB001", [siu("NUÑEZ NATALIA ELENA")], [anterior])).toMatchObject([
        { estado: "nuevo", anterior, candidatos: [{ codigo: "d1" }] }
      ]);
    }
  );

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
    expect(docente).toMatchObject({
      estado: "nuevo",
      candidatos: [{ codigo: "d1", desglose: { trigramas: 1, cobertura: 1 / 3 } }]
    });
  });

  it("ordena por cobertura y descarta duplicados de las equivalencias", () => {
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
    ).toEqual([["RUIZ VAZQUEZ MARIA MACARENA", ["d3", "d2"]]]);
  });

  it("descarta los docentes de las equivalencias que ya tienen una copia con otro nombre", () => {
    expect(
      resumir(
        emparejarDocentes(
          "CB001",
          [siu("PORTOCARRERO MIRANDA MICHAEL PERCY")],
          [
            registrado("d1", "Portocarrero", "portocarrero miranda michael"),
            { ...registrado("d2", "Portocarrero Miranda", null, "61.03"), estaCopiado: true }
          ]
        )
      )
    ).toEqual([["PORTOCARRERO MIRANDA MICHAEL PERCY", ["d1"]]]);
  });

  it("sigue proponiendo como candidato a un docente ya registrado", () => {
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
      ["SOSA MARIA", ["d1"]]
    ]);
  });

  it("admite coincidencias solo por palabra o solo por trigramas, pero no por alias", () => {
    const docentes = emparejarDocentes(
      "CB001",
      [siu("GONZALEZ LI")],
      [
        registrado("token", "Li Abcdefghijklmnopqrstuvwxyz"),
        registrado("trigrama", "Gonzales"),
        registrado("alias", "Wu", "GONZALEZ LI", "61.03")
      ]
    );
    const [d] = docentes;
    if (d.estado !== "nuevo") {
      throw new Error("Se esperaba un docente pendiente");
    }
    expect(d.candidatos.map((c) => c.codigo).sort()).toEqual(["token", "trigrama"]);
    expect(d.candidatos.find((c) => c.codigo === "token")?.desglose?.trigramas).toBeLessThan(0.3);
  });

  it("conserva el vínculo anterior aun sin parecido ni lugar entre los mejores", () => {
    const anterior = registrado("previo", "Wu", "PEREZ ANA");
    const alternativas = Array.from({ length: 6 }, (_, i) => registrado(String(i), "Pérez"));
    const [d] = emparejarDocentes("CB001", [siu("PEREZ ANA")], [anterior, ...alternativas]);
    expect(d).toMatchObject({ estado: "nuevo", anterior });
    if (d.estado !== "nuevo") {
      throw new Error("Se esperaba un docente pendiente");
    }
    expect(d.candidatos).toHaveLength(5);
    expect(d.candidatos.at(-1)).toMatchObject({ codigo: "previo", puntaje: 0 });
  });

  it("suma el respaldo de la cátedra antes de limitar la lista", () => {
    const oferta = [siu("PEREZ ANA"), siu("DIAZ JOSE")];
    const colega = registrado("diaz", "Díaz", "DIAZ JOSE");
    const [d] = emparejarDocentes(
      "CB001",
      oferta,
      [...Array.from({ length: 6 }, (_, i) => registrado(String(i), "Pérez")), colega],
      [{ docentes: oferta }],
      new Map([["5", [{ ...colega, nombreSiu: null }]]])
    );
    expect(d.estado === "nuevo" && d.candidatos[0]).toMatchObject({
      codigo: "5",
      colegas: ["DIAZ JOSE"],
      desglose: { bonoColegas: 0.15 }
    });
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

describe("razonesCandidato", () => {
  const base = { codigo: "a", nombre: "Gröer", nombreSiu: "groer f", codigoMateria: "CB002" };
  const desglose = { trigramas: 0.5, cobertura: 0.5, bonoColegas: 0 };

  it("pone primero la cátedra y después el vínculo anterior", () => {
    const candidato = { ...base, puntaje: 0.9, colegas: ["PEREZ JUAN"], desglose };
    expect(
      razonesCandidato(candidato, { nombreSiu: "GROER F", anterior: base }).map((r) => r.tipo)
    ).toEqual(["catedra", "anterior", "revision"]);
  });

  it("explica que el vínculo anterior no se confirma porque el nombre del SIU cambió", () => {
    const candidato = { ...base, puntaje: 0.5, desglose };
    expect(
      razonesCandidato(candidato, { nombreSiu: "GROER FEDERICO", anterior: base }).at(-1)
    ).toMatchObject({ tipo: "revision", texto: "Posible cambio de nombre en el SIU" });
  });

  it("explica que el vínculo anterior no se confirma porque el nombre no se parece", () => {
    const anterior = { ...base, nombre: "Er" };
    const candidato = { ...anterior, puntaje: 0.5, desglose };
    expect(razonesCandidato(candidato, { nombreSiu: "GROER F", anterior }).at(-1)).toMatchObject({
      tipo: "revision",
      texto: 'Posible error: "Er" no se parece al nombre del SIU'
    });
  });

  it("no explica la revisión en un candidato que no es el del vínculo anterior", () => {
    const candidato = { ...base, codigo: "b", puntaje: 0.5, desglose };
    expect(
      razonesCandidato(candidato, { nombreSiu: "GROER F", anterior: base }).map((r) => r.tipo)
    ).not.toContain("revision");
  });

  it("distingue el vínculo anterior de un vínculo con otro nombre del SIU", () => {
    const candidato = { ...base, puntaje: 0.5, desglose };
    expect(razonesCandidato(candidato).at(-1)).toEqual({
      tipo: "vinculado",
      texto: 'Ya vinculado a "groer f"'
    });
  });

  it("no da razones a un candidato sin cátedra ni vínculo", () => {
    expect(razonesCandidato({ ...base, nombreSiu: null, puntaje: 0.3, desglose })).toEqual([]);
  });
});

describe("motivoRevision", () => {
  const motivo = (nombreSiu: string, anterior: DocenteRegistrado) => {
    const [docente] = emparejarDocentes("CB001", [siu(nombreSiu)], [anterior]);
    return docente?.estado === "nuevo" ? motivoRevision(docente) : null;
  };

  it("distingue un vínculo recortado por el SIU viejo", () => {
    expect(motivo("WILK BERNARDO MATIAS", registrado("d1", "Wilk", "wilk bernardo"))).toBe(
      "recortado"
    );
  });

  it("distingue un vínculo exacto con un nombre que no se parece", () => {
    expect(motivo("GROER FEDERICO", registrado("d1", "Er", "groer federico"))).toBe(
      "nombre-distinto"
    );
  });

  it("distingue un docente sin vínculo en la materia", () => {
    expect(motivo("WILK BERNARDO MATIAS", registrado("d1", "Wilk"))).toBe("sin-vinculo");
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

describe("cambiosDeRol", () => {
  const conRol = (d: DocenteRegistrado, rol: DocenteRegistrado["rol"]) => ({ ...d, rol });

  it("informa el cambio de un docente registrado", () => {
    const docentes: DocenteEmparejado[] = [
      {
        nombreSiu: "SASYK ROMAN JORGE",
        rol: "profesor adjunto",
        rolesSiu: ["Profesor Adjunto"],
        estado: "registrado",
        docente: conRol(registrado("d1", "Sasyk"), "ayudante")
      }
    ];
    expect(cambiosDeRol(docentes)).toEqual([
      { nombreSiu: "SASYK ROMAN JORGE", anterior: "ayudante", actual: "profesor adjunto" }
    ]);
  });

  it("ignora a los docentes para revisar", () => {
    const docentes: DocenteEmparejado[] = [
      {
        nombreSiu: "WILK BERNARDO MATIAS",
        rol: "ayudante",
        rolesSiu: ["Ayudante"],
        estado: "nuevo",
        candidatos: [{ ...conRol(registrado("d1", "Wilk"), "profesor titular"), puntaje: 1 }]
      }
    ];
    expect(cambiosDeRol(docentes)).toEqual([]);
  });

  it("ignora a los docentes sin rol conocido", () => {
    const docentes: DocenteEmparejado[] = [
      {
        nombreSiu: "SOSA MARINA",
        rol: null,
        rolesSiu: [],
        estado: "registrado",
        docente: conRol(registrado("d1", "Sosa"), "ayudante")
      }
    ];
    expect(cambiosDeRol(docentes)).toEqual([]);
  });
});
