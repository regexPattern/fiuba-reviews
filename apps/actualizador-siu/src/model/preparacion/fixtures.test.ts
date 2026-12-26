import type { AvisoRevision, AvisoRevisionDe } from "./avisos";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { normalizarNombre } from "@/model/nombres";
import { firmaCatedra } from "@/model/ofertas";
import { parsearOfertas } from "@fiuba-reviews/parser-siu";
import { motivoApartada } from "./apartadas";
import { esInternacional } from "./comisiones";
import { codigoDeCarrera } from "./constructores-prueba";
import { consolidarOfertas, type MateriaDeducida, type OfertaRecibida } from "./preparacion";

const INFORMATICA_2C2026 = "informatica-2C-2026";
const ARCHIVOS = [
  "civil-1C-2026",
  "industrial-1C-2026",
  "informatica-1C-2026",
  INFORMATICA_2C2026,
  "mecanica-1C-2026",
  "petroleo-2C-2025-y-1C-2026"
];

function leerTexto(archivo: string) {
  const ruta = `../../../../../packages/parser-siu/src/fixtures/${archivo}.txt`;
  return readFileSync(new URL(ruta, import.meta.url), "utf8");
}

function recibir(texto: string): OfertaRecibida[] {
  return parsearOfertas(texto).map((o) => ({ ...o, codigoCarrera: codigoDeCarrera(o.carrera) }));
}

const ofertas = ARCHIVOS.flatMap((archivo) => recibir(leerTexto(archivo)));
const { materias, estadisticas } = consolidarOfertas(ofertas);
const { materias: materias1C2026 } = consolidarOfertas(
  ofertas.filter((o) => o.cuatrimestre.anio === 2026 && o.cuatrimestre.numero === 1)
);

function buscar(codigo: string, lista = materias) {
  return lista.find((m) => m.codigo === codigo)!;
}

function avisosDe<T extends AvisoRevision["tipo"]>(tipo: T, lista = materias) {
  return lista.flatMap(({ codigo, avisos }) =>
    avisos
      .filter((a): a is AvisoRevisionDe<T> => a.tipo === tipo)
      .map((aviso) => ({ codigo, ...aviso }))
  );
}

function resumirCatedras(lista: MateriaDeducida[]) {
  return lista.map(({ codigo, cuatrimestre, catedras }) => ({
    codigo,
    cuatrimestre,
    equipos: catedras
      .map((c) => firmaCatedra(c.docentes.map((d) => normalizarNombre(d.nombre))))
      .toSorted()
  }));
}

describe("con el cuatrimestre más reciente de cada materia", () => {
  it("une las comisiones que difieren entre carreras", () => {
    const conDiferencias = materias.flatMap((m) => m.comisiones).filter((c) => c.tieneDiferencias);

    expect(materias).toHaveLength(204);
    expect(estadisticas.sinCatedras).toEqual([]);
    expect(conDiferencias).toHaveLength(27);
    expect(conDiferencias.filter((c) => !c.tieneVersionCompleta)).toHaveLength(12);
    expect(["CB020", "CB022", "CB040"].map((codigo) => buscar(codigo).catedras.length)).toEqual([
      15, 10, 10
    ]);
  });

  it("no deja nada sin leer ni envíos por elegir", () => {
    expect(materias.flatMap((m) => [...m.erroresLectura, ...m.carrerasSinElegir])).toEqual([]);
  });

  it("no depende del orden de las ofertas", () => {
    const invertidas = consolidarOfertas(ofertas.toReversed()).materias;
    expect(resumirCatedras(invertidas)).toEqual(resumirCatedras(materias));
  });

  it("solo encuentra dudosas las dos grafías de Ortiz", () => {
    const dudosas = materias.flatMap((m) =>
      m.grafiasDudosas.map((g) => [m.codigo, g.comisiones, g.grafias.map((x) => x.nombreSiu)])
    );
    expect(dudosas).toEqual([
      ["CB040", ["CURSO 02"], ["ORTIZ TATIANA AYELEN", "ORTIZ TATIANA AYLEN"]]
    ]);
  });

  it("deja una sola Ortiz al confirmar que es la misma persona", () => {
    const decidida = consolidarOfertas(
      ofertas,
      new Map([
        [
          "CB040",
          [
            {
              grafias: ["ORTIZ TATIANA AYLEN", "ORTIZ TATIANA AYELEN"],
              conservada: "ORTIZ TATIANA AYELEN"
            }
          ]
        ]
      ])
    ).materias;
    const ortices = (lista: MateriaDeducida[]) =>
      buscar("CB040", lista)
        .catedras.find((c) => c.comisiones.includes("CURSO 02"))!
        .docentes.filter((d) => d.nombre.startsWith("ORTIZ"))
        .map((d) => d.nombre);

    expect(ortices(materias)).toHaveLength(2);
    expect(ortices(decidida)).toEqual(["ORTIZ TATIANA AYELEN"]);
  });
});

describe("con el primer cuatrimestre de 2026 aislado", () => {
  it("deja 75 cátedras en las siete materias que diferían", () => {
    const codigos = ["CB001", "CB003", "CB020", "CB022", "CB040", "CB051", "TC013"];
    const catedras = codigos.map((codigo) => buscar(codigo, materias1C2026).catedras.length);
    expect(catedras.reduce((total, n) => total + n, 0)).toBe(75);
  });

  it("ya no ve diferencias en CB001 al separar a quien falta designar", () => {
    const comisiones = buscar("CB001", materias1C2026).comisiones;
    expect(comisiones.filter((c) => c.tieneDiferencias)).toEqual([]);
    expect(avisosDe("por-designar", materias1C2026).map((a) => [a.codigo, a.texto])).toEqual([
      ["CB001", "PEREYRA A DESIGNAR"],
      ["CB002", "PEREYRA A DESIGNAR"]
    ]);
  });
});

describe("Informática del segundo cuatrimestre de 2026", () => {
  const texto = leerTexto(INFORMATICA_2C2026);
  const original = consolidarOfertas(recibir(texto));

  it("obtiene 119 cátedras, con las dos de Redes", () => {
    expect(original.estadisticas.catedras).toBe(119);
    expect(
      buscar("TA048", original.materias).catedras.map((c) => c.docentes.map((d) => d.nombre))
    ).toEqual([
      [
        expect.stringContaining("ALVAREZ HAMELIN"),
        expect.stringContaining("LOPEZ PECORA"),
        expect.stringContaining("HORN"),
        expect.stringContaining("BALBIANO"),
        expect.stringContaining("SCODELARO")
      ],
      [
        expect.stringContaining("VOLPI"),
        expect.stringContaining("GIORGI"),
        expect.stringContaining("LLASAT")
      ]
    ]);
  });

  it("obtiene lo mismo si el cupo y los docentes llegan en una línea", () => {
    const enUnaLinea = texto.replace(/^(Cupo \/ insc\.:.*)\r?\n(?=Docentes: )/gm, "$1 ");
    expect(enUnaLinea).not.toBe(texto);
    expect(resumirCatedras(consolidarOfertas(recibir(enUnaLinea)).materias)).toEqual(
      resumirCatedras(original.materias)
    );
  });

  it("aparta la materia si se borra el campo de docentes de una práctica", () => {
    const lineas = texto.split("\n");
    const practica = lineas.findIndex((l) => l.startsWith("Subcomisión: CURSO 01B - ALVAREZ"));
    const campo = lineas.findIndex((l, i) => i > practica && l.includes("Docentes: "));
    const recortado = lineas.toSpliced(campo, 1).join("\n");

    const { materias: leidas } = consolidarOfertas(recibir(recortado));
    const redes = buscar("TA048", leidas);

    expect(redes.erroresLectura).toEqual([
      {
        carrera: "Ingeniería en Informática",
        comision: "CURSO 01 - ALVAREZ HAMELIN",
        subcomision: "CURSO 01B - ALVAREZ HAMELIN / BALBIANO"
      }
    ]);
    expect(leidas.filter((m) => motivoApartada(m, null))).toEqual([redes]);
  });
});

describe("avisos", () => {
  it("señala a 16 docentes con un posible cambio de comisión, 10 con superposición", () => {
    const cambios = avisosDe("cambio-de-comision");
    const porMateria = Map.groupBy(cambios, (a) => a.codigo);

    expect([...porMateria].map(([codigo, grupo]) => [codigo, grupo.length])).toEqual([
      ["CB020", 4],
      ["CB022", 6],
      ["CB040", 6]
    ]);
    expect(cambios.filter((a) => a.superposiciones.length > 0)).toHaveLength(10);
    expect(cambios.find((a) => a.nombreSiu.startsWith("PRARIO"))).toEqual({
      codigo: "CB020",
      tipo: "cambio-de-comision",
      nombreSiu: "PRARIO IGOR SEBASTIAN",
      ubicaciones: [
        { comision: "CURSO: 11", carreras: ["Ingeniería Mecánica"] },
        {
          comision: "CURSO: 12",
          carreras: ["Ingeniería Civil", "Ingeniería Industrial", "Ingeniería en Petróleo"]
        }
      ],
      superposiciones: ["Martes de 14:00 a 17:00", "Jueves de 14:00 a 17:00"]
    });
  });

  it("conserva las dos cátedras de Echevarría en TB024 sin avisar", () => {
    const { catedras, avisos } = buscar("TB024");
    const suyas = catedras.filter((c) => c.docentes.some((d) => d.nombre.startsWith("ECHEVARRIA")));
    expect(suyas).toHaveLength(2);
    expect(avisos).toEqual([]);
  });

  it("solo indica que falta la lista de la práctica 05B de CB001", () => {
    expect(avisosDe("faltan-docentes")).toEqual([
      {
        codigo: "CB001",
        tipo: "faltan-docentes",
        comision: "CURSO 05 - MAULHARDT",
        subcomision: "CURSO 05B - MAULHARDT/MONZON",
        quedaVacia: false
      }
    ]);
  });

  it("señala las cinco comisiones internacionales que generan una cátedra propia", () => {
    const conAviso = avisosDe("posible-cupo-internacional").map((a) => a.codigo);
    const conCatedraPropia = materias
      .filter((m) => m.catedras.some((c) => c.comisiones.every(esInternacional)))
      .map((m) => m.codigo);
    expect(conAviso).toEqual(["TA047", "TB115", "TB119", "TB125", "TC005"]);
    expect(conAviso).toEqual(conCatedraPropia);
    expect(avisosDe("posible-inscripcion-comun")).toEqual([]);
  });

  it("reconoce las inscripciones comunes de Informática del 1C2026", () => {
    const comunes = avisosDe("posible-inscripcion-comun", materias1C2026);
    expect(comunes.map((a) => a.codigo)).toEqual(["TB023", "TB024", "TB025", "TC017"]);
    expect(comunes[1]?.otras).toHaveLength(3);
  });

  it("relaciona las dos formas de publicar la 08 de CB051, ya agrupadas", () => {
    expect(avisosDe("posible-correspondencia", materias1C2026)).toMatchObject([
      { codigo: "CB051", estanAgrupadas: true }
    ]);
  });

  it("señala los roles que cambian según la carrera", () => {
    const roles = avisosDe("roles-distintos").map((a) => [a.codigo, a.comision, a.nombreSiu]);
    expect(roles).toEqual([
      ["CB022", "CURSO: 08", "NAHAS ALEXIS ERNESTO"],
      ["CB040", "CURSO 01", "IRIANNI JORGE LUIS"],
      ["CB040", "CURSO 04", "ANDRONIKOV ANDRES"],
      ["CB040", "CURSO 07", "IRIANNI JORGE LUIS"]
    ]);
    expect(avisosDe("rol-desconocido")).toEqual([]);
  });

  it.each(["identidad-dudosa", "estructura-distinta"] as const)(
    "no encuentra casos de %s en los archivos de ejemplo",
    (tipo) => {
      expect([...avisosDe(tipo), ...avisosDe(tipo, materias1C2026)]).toEqual([]);
    }
  );
});
