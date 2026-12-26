import type { Cuatrimestre } from "@/model/ofertas";
import type { OfertaRecibida } from "@/model/preparacion/preparacion";
import type { Comision, Materia } from "@fiuba-reviews/parser-siu";
import { describe, expect, it } from "vitest";
import { buscarOfertasProcesadas, type Envio, type MateriaAplicada } from "./ofertas-procesadas";

const PRIMERO: Cuatrimestre = { numero: 1, anio: 2026 };
const SEGUNDO: Cuatrimestre = { numero: 2, anio: 2026 };

function comision(nombre: string, ...docentes: string[]): Comision {
  return {
    nombre,
    campoDocentes: docentes.length ? "publicado" : "sin-docentes",
    docentes: docentes.map((d) => ({ nombre: d, rol: "Ayudante" })),
    clases: [],
    subcomisiones: []
  };
}

function materia(codigo: string, ...comisiones: Comision[]): Materia {
  return { codigo, nombre: `Materia ${codigo}`, comisiones };
}

function envio(
  codigoCarrera: number,
  ...ofertas: [OfertaRecibida["cuatrimestre"], ...Materia[]][]
): Envio {
  const carrera = `Carrera ${codigoCarrera}`;
  const cuatrimestre = ofertas[0]![0];
  if (cuatrimestre.numero === "verano") {
    throw new Error("El envío requiere un cuatrimestre.");
  }
  return {
    carrera,
    codigoCarrera,
    codigoCuatrimestre: cuatrimestre.numero,
    cuatrimestre: { numero: cuatrimestre.numero, anio: cuatrimestre.anio },
    procesada: false,
    ofertas: ofertas.map(([cuatrimestre, ...materias]) => ({
      carrera,
      codigoCarrera,
      cuatrimestre,
      materias
    }))
  };
}

function aplicada(
  codigoMateria: string,
  ultimaActualizacion: Cuatrimestre,
  ...catedras: string[][]
): [string, MateriaAplicada] {
  const nombres = [...new Set(catedras.flat())];
  return [
    codigoMateria,
    {
      ultimaActualizacion,
      vinculados: nombres.map((nombreSiu) => ({
        codigo: nombreSiu,
        nombre: nombreSiu,
        nombreSiu,
        nombreCompleto: { apellidos: nombreSiu, nombres: nombreSiu },
        codigoMateria
      })),
      catedras: catedras.map((docentes, i) => ({
        codigo: `${codigoMateria}-${i}`,
        activa: true,
        docentes: docentes.map((d) => ({ codigo: d, rol: "ayudante" }))
      }))
    }
  ];
}

function procesadas(
  envios: Envio[],
  aplicadas: [string, MateriaAplicada][],
  grafias: Parameters<typeof buscarOfertasProcesadas>[1] = new Map()
) {
  return buscarOfertasProcesadas(envios, grafias, new Map(aplicadas)).map((o) => [
    o.codigoCarrera,
    o.cuatrimestre
  ]);
}

const TA001 = materia("TA001", comision("CURSO 01", "PEREZ JUAN"));
const TA002 = materia("TA002", comision("CURSO 01", "GOMEZ ANA"));

describe("buscarOfertasProcesadas", () => {
  it("espera a que estén al día todas las materias de la oferta", () => {
    const envios = [envio(1, [PRIMERO, TA001, TA002])];
    const primera = aplicada("TA001", PRIMERO, ["PEREZ JUAN"]);

    expect(procesadas(envios, [])).toEqual([]);
    expect(procesadas(envios, [primera])).toEqual([]);
    expect(procesadas(envios, [primera, aplicada("TA002", PRIMERO, ["GOMEZ ANA"])])).toEqual([
      [1, PRIMERO]
    ]);
  });

  it("sigue pendiente si las cátedras activas no son las de la oferta", () => {
    expect(
      procesadas([envio(1, [PRIMERO, TA001])], [aplicada("TA001", PRIMERO, ["GOMEZ ANA"])])
    ).toEqual([]);
  });

  it("cuenta como resuelta la materia superada por una actualización posterior", () => {
    expect(
      procesadas([envio(1, [PRIMERO, TA001])], [aplicada("TA001", SEGUNDO, ["GOMEZ ANA"])])
    ).toEqual([[1, PRIMERO]]);
  });

  it("una oferta más nueva sin aplicar no deja pendiente a la anterior", () => {
    const envios = [envio(1, [PRIMERO, TA001]), envio(2, [SEGUNDO, TA001])];

    expect(procesadas(envios, [aplicada("TA001", PRIMERO, ["PEREZ JUAN"])])).toEqual([
      [1, PRIMERO]
    ]);
  });

  it("compara con la unión de las carreras y no con lo que publicó cada una", () => {
    const deOtraCarrera = materia("TA001", comision("CURSO 01", "LOPEZ LUIS"));
    const envios = [envio(1, [PRIMERO, TA001]), envio(2, [PRIMERO, deOtraCarrera])];

    expect(procesadas(envios, [aplicada("TA001", PRIMERO, ["PEREZ JUAN"])])).toEqual([]);
    expect(procesadas(envios, [aplicada("TA001", PRIMERO, ["PEREZ JUAN", "LOPEZ LUIS"])])).toEqual([
      [1, PRIMERO],
      [2, PRIMERO]
    ]);
  });

  it("no espera a los vínculos aplicados con un nombre corto que no se parece al nombre SIU", () => {
    const [codigo, datos] = aplicada("TA001", PRIMERO, ["PEREZ JUAN"]);
    const vinculados = datos.vinculados.map((d) => ({ ...d, nombre: "Pepe" }));

    expect(procesadas([envio(1, [PRIMERO, TA001])], [[codigo, { ...datos, vinculados }]])).toEqual([
      [1, PRIMERO]
    ]);
  });

  it("ignora las materias excluidas del sitio y las que no tienen docentes", () => {
    const excluida = materia("TA053", comision("CURSO 01", "DIAZ MARIA"));
    const sinDocentes = materia("TA003", comision("CURSO 01"));
    const primera = aplicada("TA001", PRIMERO, ["PEREZ JUAN"]);

    expect(procesadas([envio(1, [PRIMERO, TA001, excluida, sinDocentes])], [primera])).toEqual([
      [1, PRIMERO]
    ]);
    expect(procesadas([envio(1, [PRIMERO, excluida, sinDocentes])], [primera])).toEqual([]);
  });

  it("sigue pendiente si no se pudo leer una de las materias", () => {
    const ilegible = materia("TA002", { ...comision("CURSO 01"), campoDocentes: "ausente" });

    expect(
      procesadas(
        [envio(1, [PRIMERO, TA001, ilegible])],
        [aplicada("TA001", PRIMERO, ["PEREZ JUAN"])]
      )
    ).toEqual([]);
  });

  it("marca la fila recibida recién cuando se resolvieron todos los cuatrimestres", () => {
    const verano = { numero: "verano", anio: 2027 } as const;
    const envios = [envio(1, [SEGUNDO, TA001], [verano, TA002], [PRIMERO, TA002])];
    const ultima = aplicada("TA001", SEGUNDO, ["PEREZ JUAN"]);

    expect(procesadas(envios, [ultima])).toEqual([]);
    expect(procesadas(envios, [ultima, aplicada("TA002", PRIMERO, ["GOMEZ ANA"])])).toEqual([
      [1, SEGUNDO]
    ]);
    expect(procesadas([envio(1, [PRIMERO, TA001], [SEGUNDO])], [ultima])).toEqual([[1, PRIMERO]]);
  });

  it("conserva el aporte de una oferta procesada sin volver a marcarla", () => {
    const otra = materia("TA001", comision("CURSO 01", "LOPEZ LUIS"));
    const envios = [{ ...envio(1, [PRIMERO, TA001]), procesada: true }, envio(2, [PRIMERO, otra])];
    expect(procesadas(envios, [aplicada("TA001", PRIMERO, ["LOPEZ LUIS"])])).toEqual([]);
    expect(procesadas(envios, [aplicada("TA001", PRIMERO, ["PEREZ JUAN", "LOPEZ LUIS"])])).toEqual([
      [2, PRIMERO]
    ]);
  });

  it.each(["publicado", "ausente", "sin-docentes"] as const)(
    "exige elegir entre versiones aunque una coincida con la base y la otra tenga el campo %s",
    (campoDocentes) => {
      const otra = materia("TA001", {
        ...comision("CURSO 01", ...(campoDocentes === "publicado" ? ["LOPEZ LUIS"] : [])),
        campoDocentes
      });
      const envios = [envio(1, [SEGUNDO, TA002], [PRIMERO, otra]), envio(1, [PRIMERO, TA001])];
      const aplicadas = new Map([
        aplicada("TA001", PRIMERO, ["PEREZ JUAN"]),
        aplicada("TA002", SEGUNDO, ["GOMEZ ANA"])
      ]);
      for (const orden of [envios, envios.toReversed()]) {
        expect(buscarOfertasProcesadas(orden, new Map(), aplicadas)).toEqual([]);
        const indice = orden.indexOf(envios[1]!);
        const eleccion = {
          codigo: "TA001",
          cuatrimestre: PRIMERO,
          aportes: { "Carrera 1": indice }
        };
        expect(buscarOfertasProcesadas(orden, new Map(), aplicadas, [eleccion])).toHaveLength(2);
        expect(
          buscarOfertasProcesadas(orden, new Map(), aplicadas, [
            { ...eleccion, aportes: { "Carrera 1": 3 } }
          ])
        ).toEqual([]);
        expect(
          buscarOfertasProcesadas(orden, new Map(), aplicadas, [
            { ...eleccion, cuatrimestre: SEGUNDO }
          ])
        ).toEqual([]);
      }
    }
  );

  it("tiene en cuenta las grafías que se eligieron en la revisión", () => {
    const conAylen = materia("TA001", comision("CURSO 01", "ORTIZ TATIANA AYLEN"));
    const conAyelen = materia("TA001", comision("CURSO 01", "ORTIZ TATIANA AYELEN"));
    const envios = [envio(1, [PRIMERO, conAylen]), envio(2, [PRIMERO, conAyelen])];
    const ortiz = aplicada("TA001", PRIMERO, ["ORTIZ TATIANA AYLEN"]);
    const grafias = new Map([
      [
        "TA001",
        [
          {
            grafias: ["ORTIZ TATIANA AYELEN", "ORTIZ TATIANA AYLEN"] as [string, string],
            conservada: "ORTIZ TATIANA AYLEN"
          }
        ]
      ]
    ]);

    expect(procesadas(envios, [ortiz])).toEqual([]);
    expect(procesadas(envios, [ortiz], grafias)).toHaveLength(2);
  });
});
