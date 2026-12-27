import type { OfertaRecibida } from "@/model/preparacion/preparacion";
import type { Clase, Comision } from "@fiuba-reviews/parser-siu";
import { describe, expect, it } from "vitest";
import {
  clase,
  comision,
  comisionDividida,
  materia,
  subcomision
} from "@/model/preparacion/constructores-prueba";
import { aplicada } from "./constructores-prueba";
import { deducirHorarios } from "./horarios";
import { evaluarMaterias, type EleccionAportes } from "./ofertas-procesadas";

const PRIMERO = { numero: 1, anio: 2026 } as const;
const SEGUNDO = { numero: 2, anio: 2026 } as const;

const CATEDRA = aplicada("TA001", PRIMERO, ["PEREZ JUAN"]);

function envio(
  carrera: string,
  comisiones: Comision[],
  cuatrimestre: OfertaRecibida["cuatrimestre"] = PRIMERO
): OfertaRecibida {
  return { carrera, codigoCarrera: 1, cuatrimestre, materias: [materia("TA001", comisiones)] };
}

function enAula(aula: string | null, dia: Clase["dia"] = "Lunes"): Clase {
  return { ...clase(dia), aula };
}

function deducir(ofertas: OfertaRecibida[], registrada = CATEDRA, elecciones?: EleccionAportes[]) {
  return deducirHorarios(evaluarMaterias(ofertas, new Map(), new Map([registrada]), elecciones));
}

function clasesDe(ofertas: OfertaRecibida[], registrada = CATEDRA) {
  return deducir(ofertas, registrada)[0].comisiones.map((c) => c.clases);
}

function conClases(...clases: Clase[]) {
  return [comision("CURSO 01", ["PEREZ JUAN"], clases)];
}

describe("deducirHorarios", () => {
  it("asigna cada comisión a la cátedra activa con los mismos docentes", () => {
    const registrada = aplicada("TA001", PRIMERO, ["PEREZ JUAN"], ["PEREZ JUAN", "GOMEZ ANA"]);
    registrada[1].catedras.push({ ...registrada[1].catedras[1], codigo: "vieja", activa: false });

    const [horarios] = deducir(
      [
        envio("Civil", [
          comision("CURSO 01", ["Gómez Ana", "PEREZ JUAN"], [clase("Lunes", "09:00", "11:00")]),
          comision("CURSO 02", ["PEREZ JUAN"], [clase("Martes")]),
          comision("CURSO 03", [], [clase("Jueves")])
        ])
      ],
      registrada
    );

    expect(horarios).toMatchObject({ codigo: "TA001", cuatrimestre: PRIMERO, sinCatedra: [] });
    expect(horarios.comisiones).toEqual([
      {
        codigoCatedra: "TA001-1",
        clases: [{ dia: "lunes", inicio: "09:00", fin: "11:00", sede: null, asincronica: false }]
      },
      { codigoCatedra: "TA001-0", clases: [expect.objectContaining({ dia: "martes" })] }
    ]);
  });

  it("omite las comisiones sin horarios publicados", () => {
    expect(clasesDe([envio("Civil", conClases())])).toEqual([]);
  });

  it("aparta la comisión si no hay una cátedra activa con todos sus docentes", () => {
    const [evaluada] = evaluarMaterias(
      [envio("Civil", [comision("CURSO 01", ["PEREZ JUAN", "GOMEZ ANA"])])],
      new Map(),
      new Map([CATEDRA])
    );
    const [horarios] = deducirHorarios([{ ...evaluada, situacion: "al-dia" }]);

    expect(horarios).toMatchObject({ comisiones: [], sinCatedra: ["CURSO 01"] });
  });

  it("omite las materias cuya oferta más reciente no está aplicada", () => {
    const comisiones = conClases(clase("Lunes"));
    const nueva = envio("Mecánica", comisiones, SEGUNDO);

    expect(deducir([envio("Civil", comisiones)])).toHaveLength(1);
    expect(deducir([nueva])).toEqual([]);
    expect(deducir([envio("Civil", comisiones), nueva])).toEqual([]);
    expect(
      deducir([envio("Civil", comisiones)], aplicada("TA001", SEGUNDO, ["PEREZ JUAN"]))
    ).toEqual([]);
  });

  it("espera a que se elija entre dos aportes de la misma carrera", () => {
    const envios = [
      envio("Civil", conClases(clase("Lunes"))),
      envio("Civil", conClases(clase("Martes")))
    ];
    const eleccion = { codigo: "TA001", cuatrimestre: PRIMERO, aportes: { Civil: 1 } };

    expect(deducir(envios)).toEqual([]);
    expect(deducir(envios, CATEDRA, [eleccion])[0].comisiones[0].clases).toMatchObject([
      { dia: "martes" }
    ]);
  });

  it("arma una comisión por cada subcomisión, con las clases comunes incluidas", () => {
    const dividida = {
      ...comisionDividida("CURSO 01- PEREZ", [
        subcomision("CURSO 01A - PEREZ", ["PEREZ JUAN"], [clase("Miércoles")]),
        subcomision("CURSO 01 - PEREZ", ["PEREZ JUAN"], [clase("Sábado")]),
        subcomision("CURSO 01B - PEREZ", ["PEREZ JUAN"], [clase("Jueves")]),
        subcomision("CURSO 01C - PEREZ", ["PEREZ JUAN"])
      ]),
      clases: [clase("Lunes")]
    };

    expect(clasesDe([envio("Civil", [dividida])])).toMatchObject([
      [{ dia: "lunes" }, { dia: "sabado" }, { dia: "miercoles" }],
      [{ dia: "lunes" }, { dia: "sabado" }, { dia: "jueves" }]
    ]);
  });

  it("junta las comisiones de una cátedra que tienen las mismas clases", () => {
    const registrada = aplicada("TA001", PRIMERO, ["PEREZ JUAN"], ["GOMEZ ANA"]);
    const comisiones = [
      comision("CURSO 01", ["PEREZ JUAN"], [clase("Lunes"), clase("Martes")]),
      comision("CURSO 02", ["PEREZ JUAN"], [clase("Martes"), clase("Lunes")]),
      comision("CURSO 03", ["PEREZ JUAN"], [clase("Martes")]),
      comision("CURSO 04", ["GOMEZ ANA"], [clase("Martes")])
    ];

    expect(clasesDe([envio("Civil", comisiones)], registrada).map((c) => c.length)).toEqual([
      2, 1, 1
    ]);
  });

  it("completa la sede de cada clase con la carrera que la publica", () => {
    const envios = [
      envio("Civil", conClases(enAula("Aula a determinar"), enAula("303-LH", "Martes"))),
      envio("Mecánica", conClases(enAula(null, "Martes"), enAula("203-PC"))),
      envio("Química", conClases())
    ];

    expect(clasesDe(envios)).toMatchObject([
      [
        { dia: "lunes", sede: "paseo-colon" },
        { dia: "martes", sede: "las-heras" }
      ]
    ]);
  });

  it("deja la sede vacía si no se publica ninguna o hay más de una", () => {
    const envios = [
      envio(
        "Civil",
        conClases(
          enAula("A ASIGN"),
          enAula("Clase Virtual-PC, 303-LH", "Martes"),
          enAula("1-PC", "Jueves")
        )
      ),
      envio("Mecánica", conClases(enAula(null), enAula(null, "Martes"), enAula("303-LH", "Jueves")))
    ];

    expect(clasesDe(envios)[0].map((c) => c.sede)).toEqual([null, null, null]);
  });

  it("junta las clases que solo difieren en el tipo y distingue las asincrónicas", () => {
    const practica = { ...enAula("203-PC"), tipo: "Práctica" };
    const asincronica = { ...enAula("Clase Virtual-PC"), tipo: "Teórica Asincrónica " };

    expect(
      clasesDe([envio("Civil", conClases(enAula(null), practica, asincronica))])
    ).toMatchObject([
      [
        { sede: "paseo-colon", asincronica: false },
        { sede: "virtual", asincronica: true }
      ]
    ]);
  });

  it("omite la comisión si las carreras publican horarios distintos", () => {
    const [horarios] = deducir([
      envio("Civil", conClases(clase("Lunes", "18:00", "22:00"))),
      envio("Mecánica", conClases(clase("Lunes", "19:00", "23:00"))),
      envio("Química", conClases())
    ]);

    expect(horarios.comisiones).toEqual([]);
    expect(horarios.horariosDistintos).toEqual([
      {
        comision: "CURSO 01",
        versiones: [
          { carrera: "Civil", horarios: ["lunes de 18:00 a 22:00"] },
          { carrera: "Mecánica", horarios: ["lunes de 19:00 a 23:00"] }
        ]
      }
    ]);
  });

  it("omite la comisión si las carreras discrepan en si la clase es asincrónica", () => {
    const [horarios] = deducir([
      envio("Civil", conClases(clase("Lunes", "18:00", "22:00"))),
      envio(
        "Mecánica",
        conClases({ ...clase("Lunes", "18:00", "22:00"), tipo: "Teórica Asincrónica" })
      )
    ]);

    expect(horarios.comisiones).toEqual([]);
    expect(horarios.horariosDistintos).toEqual([
      {
        comision: "CURSO 01",
        versiones: [
          { carrera: "Civil", horarios: ["lunes de 18:00 a 22:00"] },
          { carrera: "Mecánica", horarios: ["lunes de 18:00 a 22:00 (asincrónica)"] }
        ]
      }
    ]);
  });

  it("descarta las clases con un horario inválido y conserva las demás", () => {
    const [horarios] = deducir([
      envio(
        "Civil",
        conClases(
          clase("Lunes", "20:00", "00:00"),
          clase("Martes", "8", "12"),
          clase("Jueves", "18:00", "22:00")
        )
      )
    ]);

    expect(horarios.comisiones[0].clases).toMatchObject([{ dia: "jueves" }]);
    expect(horarios.horariosInvalidos).toEqual([
      { comision: "CURSO 01", horarios: ["Lunes de 20:00 a 00:00", "Martes de 8 a 12"] }
    ]);
  });

  it("compara los horarios sin que importen el orden ni cómo se escribe la subcomisión", () => {
    const dividida = (nombre: string, ...clases: Clase[]) => [
      comisionDividida("CURSO 01", [subcomision(nombre, ["PEREZ JUAN"], clases)])
    ];
    const envios = [
      envio("Civil", dividida("CURSO 01A - PEREZ", clase("Lunes"), clase("Martes"))),
      envio("Mecánica", dividida("CURSO: 01A-Perez", clase("Martes"), clase("Lunes")))
    ];

    expect(deducir(envios)[0].horariosDistintos).toEqual([]);
    expect(clasesDe(envios)).toMatchObject([[{ dia: "lunes" }, { dia: "martes" }]]);
  });
});
