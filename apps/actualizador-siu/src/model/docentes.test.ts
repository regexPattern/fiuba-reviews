import { describe, expect, it } from "vitest";
import { aporte, comision } from "@/model/preparacion/constructores-prueba";
import { deducirCatedras, SIN_DECISIONES } from "@/model/preparacion/deduccion";
import {
  ausentesSinNombre,
  cambiosDeRol,
  emparejarDocentes,
  razonesCandidato,
  unificarGrafias,
  type Colega,
  type DocenteEmparejado,
  type DocenteNuevo,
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

function comoNuevo(docente: DocenteEmparejado | undefined): DocenteNuevo {
  if (docente?.estado !== "nuevo") {
    throw new Error("Se esperaba un docente pendiente");
  }
  return docente;
}

describe("emparejarDocentes", () => {
  it("da por registrado un vínculo exacto cuyo nombre corto comparte una palabra", () => {
    const anterior = registrado("d1", "Núñez", "nunez natalia elena");
    expect(emparejarDocentes("CB001", [siu("NUÑEZ NATALIA ELENA")], [anterior])).toMatchObject([
      { estado: "registrado", docente: anterior }
    ]);
  });

  it("deja pendiente un vínculo exacto cuyo nombre corto no comparte ninguna palabra", () => {
    const anterior = registrado("d1", "Er", "groer federico");
    expect(emparejarDocentes("CB001", [siu("GROER FEDERICO")], [anterior])).toMatchObject([
      { estado: "nuevo", motivo: "nombre-distinto", anterior }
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
        { estado: "nuevo", motivo: "nombre-distinto", anterior }
      ]);
    }
  );

  it.each(["nunez natal", "ez natalia elena"])(
    "deja pendiente el vínculo anterior recortado %s",
    (nombreSiuAnterior) => {
      const anterior = registrado("d1", "Núñez", nombreSiuAnterior);
      expect(emparejarDocentes("CB001", [siu("NUÑEZ NATALIA ELENA")], [anterior])).toMatchObject([
        { estado: "nuevo", motivo: "recortado", anterior, candidatos: [{ codigo: "d1" }] }
      ]);
    }
  );

  it("deja sin vínculo anterior un nombre del SIU recortado que coincide con varios docentes", () => {
    const docentes = emparejarDocentes(
      "CB001",
      [siu("GARCIA JUAN CARLOS"), siu("GARCIA JUAN PABLO")],
      [registrado("d1", "García", "garcia juan")]
    );
    expect(resumir(docentes)).toEqual([
      ["GARCIA JUAN CARLOS", ["d1"]],
      ["GARCIA JUAN PABLO", ["d1"]]
    ]);
    expect(docentes).toMatchObject([
      { estado: "nuevo", motivo: "sin-vinculo" },
      { estado: "nuevo", motivo: "sin-vinculo" }
    ]);
  });

  it("no toma como registrado a un docente de una equivalencia aunque coincida el nombre del SIU", () => {
    const [docente] = emparejarDocentes(
      "CB001",
      [siu("MONZON NELSON HUGO")],
      [registrado("d1", "Monzon", "monzon nelson hugo", "61.03")]
    );
    expect(docente).toMatchObject({
      estado: "nuevo",
      motivo: "sin-vinculo",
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

  it("admite coincidencias solo por palabra o solo por trigramas, pero no solo por vínculo en equivalencia", () => {
    const docentes = emparejarDocentes(
      "CB001",
      [siu("GONZALEZ LI")],
      [
        registrado("token", "Li Abcdefghijklmnopqrstuvwxyz"),
        registrado("trigrama", "Gonzales"),
        registrado("vinculo", "Wu", "GONZALEZ LI", "61.03")
      ]
    );
    const d = comoNuevo(docentes[0]);
    expect(d.candidatos.map((c) => c.codigo).sort()).toEqual(["token", "trigrama"]);
    expect(d.candidatos.find((c) => c.codigo === "token")?.desglose.trigramas).toBeLessThan(0.3);
  });

  it("conserva el vínculo anterior aun sin parecido ni lugar entre los mejores", () => {
    const anterior = registrado("previo", "Wu", "PEREZ ANA");
    const alternativas = Array.from({ length: 6 }, (_, i) => registrado(String(i), "Pérez"));
    const d = comoNuevo(
      emparejarDocentes("CB001", [siu("PEREZ ANA")], [anterior, ...alternativas])[0]
    );
    expect(d).toMatchObject({ estado: "nuevo", motivo: "nombre-distinto", anterior });
    expect(d.candidatos).toHaveLength(5);
    expect(d.candidatos.at(-1)).toMatchObject({ codigo: "previo", puntaje: 0 });
  });

  it("suma el respaldo de la cátedra antes de limitar la lista", () => {
    const oferta = [siu("PEREZ ANA"), siu("DIAZ JOSE")];
    const colega = registrado("diaz", "Díaz", "DIAZ JOSE");
    const d = comoNuevo(
      emparejarDocentes(
        "CB001",
        oferta,
        [...Array.from({ length: 6 }, (_, i) => registrado(String(i), "Pérez")), colega],
        [{ docentes: oferta }],
        new Map([["5", [{ ...colega, nombreSiu: null }]]])
      )[0]
    );
    expect(d.candidatos[0]).toMatchObject({
      codigo: "5",
      colegas: ["DIAZ JOSE"],
      desglose: { bonoColegas: 0.15 }
    });
  });

  it("suma el respaldo de las menciones en comentarios antes de limitar la lista", () => {
    const comentarios = new Map([
      ["4", [{ contenido: "Pérez explica bien" }]],
      ["5", [{ contenido: "Ana explica bien" }, { contenido: "Muy buena Ana" }]]
    ]);
    const d = comoNuevo(
      emparejarDocentes(
        "CB001",
        [siu("PEREZ ANA")],
        Array.from({ length: 6 }, (_, i) => registrado(String(i), "Pérez")),
        [],
        new Map(),
        comentarios
      )[0]
    );
    expect(d.candidatos[0]).toMatchObject({
      codigo: "5",
      puntaje: 0.9,
      menciones: ["Ana explica bien", "Muy buena Ana"],
      desglose: { bonoMenciones: 0.15 }
    });
    expect(d.candidatos.slice(1).every((c) => c.desglose.bonoMenciones === 0)).toBe(true);
  });

  it("no propone a un docente solo porque sus comentarios mencionan el nombre", () => {
    const [docente] = emparejarDocentes(
      "CB001",
      [siu("PEREZ ANA")],
      [registrado("d1", "Wu")],
      [],
      new Map(),
      new Map([["d1", [{ contenido: "Ana explica bien" }]]])
    );
    expect(comoNuevo(docente).candidatos).toEqual([]);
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
        motivo: "sin-vinculo",
        candidatos: []
      }
    ]);
  });

  describe("respaldo por colegas de cátedra", () => {
    const catedras = [
      { docentes: [siu("PEREZ JUAN"), siu("DIAZ LUIS"), siu("GONZALEZ RODRIGUEZ RAFAEL")] },
      { docentes: [siu("LOPEZ ANA"), siu("RUIZ EVA")] }
    ];
    const oferta = catedras.flatMap((c) => c.docentes);
    const registrados = [
      registrado("p-cb001", "Perez", "PEREZ JUAN"),
      registrado("l-cb001", "Lopez", "LOPEZ ANA"),
      registrado("g-6103", "Gonzalez", null, "61.03")
    ];

    function candidatoConColegas(colegas: Colega[]) {
      const docentes = emparejarDocentes(
        "CB001",
        oferta,
        registrados,
        catedras,
        new Map([["g-6103", colegas]])
      );
      const rafael = comoNuevo(docentes.find((d) => d.nombreSiu === "GONZALEZ RODRIGUEZ RAFAEL"));
      return rafael.candidatos.find((c) => c.codigo === "g-6103");
    }

    it("reconoce a los colegas de otra materia por el nombre corto del docente registrado", () => {
      expect(
        candidatoConColegas([{ codigo: "p-6103", nombre: "Pérez", nombreSiu: null }])
      ).toMatchObject({ colegas: ["PEREZ JUAN"], desglose: { bonoColegas: 0.15 } });
    });

    it("reconoce a los colegas por el nombre del SIU aunque no estén registrados", () => {
      expect(
        candidatoConColegas([{ codigo: "d-6103", nombre: "Diaz", nombreSiu: "DIAZ LUIS" }])
      ).toMatchObject({ colegas: ["DIAZ LUIS"], desglose: { bonoColegas: 0.15 } });
    });

    it("no cuenta a los colegas que siguen en la materia pero en otra cátedra", () => {
      expect(
        candidatoConColegas([{ codigo: "l-cb001", nombre: "Lopez", nombreSiu: null }])
      ).toMatchObject({ colegas: [], desglose: { bonoColegas: 0 } });
    });

    it("no cuenta al propio docente", () => {
      expect(
        candidatoConColegas([
          { codigo: "g-6103", nombre: "Gonzalez", nombreSiu: "GONZALEZ RODRIGUEZ RAFAEL" }
        ])
      ).toMatchObject({ colegas: [], desglose: { bonoColegas: 0 } });
    });
  });
});

describe("razonesCandidato", () => {
  it("pone primero la cátedra y después el vínculo anterior y el motivo de revisión", () => {
    const oferta = [siu("GROER FEDERICO"), siu("PEREZ JUAN")];
    const anterior = registrado("a", "Er", "groer federico");
    const perez = registrado("p", "Pérez", "PEREZ JUAN");
    const pendiente = comoNuevo(
      emparejarDocentes(
        "CB001",
        oferta,
        [anterior, perez],
        [{ docentes: oferta }],
        new Map([["a", [{ codigo: "p", nombre: "Pérez", nombreSiu: "PEREZ JUAN" }]]])
      )[0]
    );

    expect(razonesCandidato(pendiente.candidatos[0]!, pendiente).map((r) => r.tipo)).toEqual([
      "catedra",
      "anterior",
      "revision"
    ]);
  });

  it("explica que el vínculo anterior no se confirma porque el nombre del SIU cambió", () => {
    const pendiente = comoNuevo(
      emparejarDocentes("CB001", [siu("GROER FEDERICO")], [registrado("a", "Gröer", "groer f")])[0]
    );

    expect(razonesCandidato(pendiente.candidatos[0]!, pendiente).at(-1)).toMatchObject({
      tipo: "revision",
      texto: "Posible cambio de nombre en el SIU"
    });
  });

  it("explica que el vínculo anterior no se confirma porque el nombre corto no se parece", () => {
    const pendiente = comoNuevo(
      emparejarDocentes(
        "CB001",
        [siu("GROER FEDERICO")],
        [registrado("a", "Er", "groer federico")]
      )[0]
    );

    expect(razonesCandidato(pendiente.candidatos[0]!, pendiente).at(-1)).toMatchObject({
      tipo: "revision",
      texto: 'Posible error: "Er" no se parece al nombre del SIU'
    });
  });

  it("no explica la revisión en un candidato que no es el del vínculo anterior", () => {
    const pendiente = comoNuevo(
      emparejarDocentes(
        "CB001",
        [siu("GROER FEDERICO")],
        [registrado("a", "Er", "groer federico"), registrado("b", "Gröer", "groer f")]
      )[0]
    );
    const otro = pendiente.candidatos.find((c) => c.codigo === "b")!;

    expect(razonesCandidato(otro, pendiente).map((r) => r.tipo)).not.toContain("revision");
  });

  it("distingue el vínculo anterior de un vínculo con otro nombre del SIU", () => {
    const docentes = emparejarDocentes(
      "CB001",
      [siu("SOSA MARINA"), siu("SOSA MARIA")],
      [registrado("d1", "Sosa", "sosa marina")]
    );
    const pendiente = comoNuevo(docentes[1]);

    expect(razonesCandidato(pendiente.candidatos[0]!, pendiente).at(-1)).toEqual({
      tipo: "vinculado",
      texto: 'Ya vinculado a "sosa marina"'
    });
  });

  it("no da razones a un candidato sin cátedra ni vínculo", () => {
    const pendiente = comoNuevo(
      emparejarDocentes("CB001", [siu("WILK BERNARDO MATIAS")], [registrado("d1", "Wilk")])[0]
    );

    expect(razonesCandidato(pendiente.candidatos[0]!, pendiente)).toEqual([]);
  });
});

describe("cambiosDeRol", () => {
  const conRol = (d: DocenteRegistrado, rol: DocenteRegistrado["rol"]) => ({ ...d, rol });

  it("informa el cambio de un docente registrado", () => {
    const docentes = emparejarDocentes(
      "CB001",
      [siu("SASYK ROMAN JORGE", "Profesor Adjunto")],
      [conRol(registrado("d1", "Sasyk", "SASYK ROMAN JORGE"), "ayudante")]
    );
    expect(cambiosDeRol(docentes)).toEqual([
      { nombreSiu: "SASYK ROMAN JORGE", anterior: "ayudante", actual: "profesor adjunto" }
    ]);
  });

  it("ignora a los docentes para revisar", () => {
    const docentes = emparejarDocentes(
      "CB001",
      [siu("WILK BERNARDO MATIAS", "Ayudante")],
      [conRol(registrado("d1", "Wilk"), "profesor titular")]
    );
    expect(cambiosDeRol(docentes)).toEqual([]);
  });

  it("ignora a los docentes sin rol conocido", () => {
    const docentes = emparejarDocentes(
      "CB001",
      [siu("SOSA MARINA")],
      [conRol(registrado("d1", "Sosa", "SOSA MARINA"), "ayudante")]
    );
    expect(cambiosDeRol(docentes)).toEqual([]);
  });
});

describe("ausentesSinNombre", () => {
  const ausentes = (registrados: DocenteRegistrado[], ...nombresSiu: string[]) => {
    const emparejados = emparejarDocentes(
      "CB001",
      nombresSiu.map((n) => siu(n)),
      registrados
    );
    return ausentesSinNombre("CB001", emparejados, registrados).map((d) => d.codigo);
  };

  it("trae a los docentes vinculados de la materia que ya no figuran en la oferta", () => {
    const registrados = [
      registrado("ofertado", "Pérez", "perez juan"),
      registrado("recortado", "Gómez", "gomez ana mar"),
      registrado("ausente", "Díaz", "diaz luis"),
      registrado("sin vínculo", "Silva"),
      registrado("de equivalencia", "Ruiz", "ruiz sofia", "6101")
    ];

    expect(ausentes(registrados, "PEREZ JUAN", "GOMEZ ANA MARIA")).toEqual(["ausente"]);
  });

  it("deja afuera a los que ya tienen apellido y nombre", () => {
    const conNombre = (codigo: string, nombreSiu: string, apellidos: string, nombres: string) => ({
      ...registrado(codigo, apellidos, nombreSiu),
      nombreCompleto: { apellidos, nombres }
    });

    expect(
      ausentes([
        conNombre("completo", "diaz luis", "Díaz", "Luis"),
        conNombre("sin nombre", "silva ana", "Silva", ""),
        conNombre("de una palabra", "zoppi", "Zoppi", "")
      ])
    ).toEqual(["sin nombre"]);
  });
});

describe("unificarGrafias", () => {
  const AYLEN = "ORTIZ TATIANA AYLEN";
  const AYELEN = "ORTIZ TATIANA AYELEN";
  const grafias: [string, string] = [AYLEN, AYELEN];
  const publicados = [siu(AYLEN, "JTP"), siu(AYELEN, "Profesor/a Adjunto/a"), siu("RUIZ ANA")];
  const { comisiones } = deducirCatedras(
    [
      aporte("Civil", [comision("CURSO 02", [publicados[0]!, publicados[2]!])]),
      aporte("Industrial", [comision("CURSO 02", [publicados[1]!, publicados[2]!])])
    ],
    SIN_DECISIONES
  );

  function unificar(registrados: DocenteRegistrado[], conservada: string | null) {
    const docentes = emparejarDocentes("CB040", publicados, registrados);
    return unificarGrafias(docentes, comisiones, [{ grafias, conservada }]);
  }

  it("deja una sola entrada con la grafía conservada y el mejor rol", () => {
    const { docentes, enConflicto } = unificar([], AYELEN);
    expect(docentes.map((d) => [d.nombreSiu, d.rol])).toEqual([
      [AYELEN, "profesor adjunto"],
      ["RUIZ ANA", null]
    ]);
    expect(docentes[0]?.rolesSiu).toEqual(["Profesor/a Adjunto/a", "JTP"]);
    expect(enConflicto).toEqual([]);
  });

  it("conserva las dos entradas si son personas distintas o falta decidir", () => {
    expect(unificar([], null).docentes.map((d) => d.nombreSiu)).toEqual([
      AYLEN,
      AYELEN,
      "RUIZ ANA"
    ]);
  });

  it("mantiene el vínculo de la grafía conservada", () => {
    const vinculado = registrado("d1", "Ortiz", AYELEN, "CB040");
    expect(unificar([vinculado], AYELEN).docentes[0]).toMatchObject({
      estado: "registrado",
      docente: vinculado,
      rol: "profesor adjunto"
    });
  });

  it("propone al docente vinculado con la grafía descartada", () => {
    const vinculado = registrado("d1", "Ortiz", AYLEN, "CB040");
    const { docentes, enConflicto } = unificar([vinculado], AYELEN);
    const pendiente = comoNuevo(docentes[0]);
    expect(pendiente).toMatchObject({
      nombreSiu: AYELEN,
      motivo: "otra-grafia",
      anterior: vinculado
    });
    expect(pendiente.candidatos.map((c) => c.codigo)).toEqual(["d1"]);
    expect(enConflicto).toEqual([]);
  });

  it("informa los vínculos si cada grafía ya tiene el suyo", () => {
    const uno = registrado("d1", "Ortiz", AYLEN, "CB040");
    const otro = registrado("d2", "Ortiz", AYELEN, "CB040");
    expect(unificar([uno, otro], AYELEN).enConflicto).toEqual([
      [
        { nombreSiu: AYLEN, docente: uno },
        { nombreSiu: AYELEN, docente: otro }
      ]
    ]);
  });

  it("no propone más candidatos que para cualquier otro docente", () => {
    const homonimos = Array.from({ length: 5 }, (_, i) => [
      registrado(`a${i}`, `Tatiana Aylen ${i}`, null, "CB040"),
      registrado(`b${i}`, `Tatiana Ayelen ${i}`, null, "CB040")
    ]).flat();
    const pendiente = comoNuevo(unificar(homonimos, AYELEN).docentes[0]);
    expect(pendiente.candidatos).toHaveLength(5);
  });

  it("descarta a quienes no figuran en las comisiones deducidas", () => {
    const docentes = emparejarDocentes("CB040", [...publicados, siu("OTRO ENVIO")], []);
    const { docentes: unificados } = unificarGrafias(docentes, comisiones, []);
    expect(unificados.map((d) => d.nombreSiu)).toEqual([AYLEN, AYELEN, "RUIZ ANA"]);
  });
});
