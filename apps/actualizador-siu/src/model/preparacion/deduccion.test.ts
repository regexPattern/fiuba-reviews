import type { AporteCarrera } from "@/model/ofertas";
import { describe, expect, it } from "vitest";
import { claveComision } from "./comisiones";
import {
  aporte,
  clase,
  comision,
  comisionDividida,
  docente,
  subcomision
} from "./constructores-prueba";
import {
  deducirCatedras,
  docentesPublicados,
  SIN_DECISIONES,
  type DecisionesMateria
} from "./deduccion";

function deducir(aportes: AporteCarrera[], decisiones: Partial<DecisionesMateria> = {}) {
  return deducirCatedras(aportes, { ...SIN_DECISIONES, ...decisiones });
}

function equipos({ catedras }: ReturnType<typeof deducir>) {
  return catedras.map((c) => c.docentes.map((d) => d.nombre));
}

describe("claveComision", () => {
  it("unifica mayúsculas, espacios y los dos puntos después de curso", () => {
    const claves = ["CURSO:01", "Curso: 01", "CURSO 01", " curso  :  01 "].map(claveComision);
    expect(new Set(claves).size).toBe(1);
  });

  it("no distingue los espacios alrededor del guion", () => {
    const claves = ["CURSO: 01-Veiga", "CURSO 01 - VEIGA", "CURSO 01- VEIGA"].map(claveComision);
    expect(new Set(claves).size).toBe(1);
  });

  it("conserva los sufijos y el resto del nombre", () => {
    const nombres = ["CURSO 01", "CURSO 01i", "CURSO 01A", "CURSO 01B", "CURSO 01 - PEREZ"];
    expect(new Set(nombres.map(claveComision)).size).toBe(nombres.length);
  });
});

describe("deducirCatedras", () => {
  it("une las versiones de una comisión y conserva el mejor rol de cada docente", () => {
    const deduccion = deducir([
      aporte("Civil", [comision("CURSO: 02", [docente("RUIZ ANA", "Ayudante 1ro/a"), "STAGNANI"])]),
      aporte("Mecánica", [
        comision("Curso 02", [docente("Ruiz Ana", "Profesor/a Adjunto/a"), "ARGUELLES"])
      ])
    ]);

    expect(deduccion.catedras).toEqual([
      {
        docentes: [
          docente("RUIZ ANA", "Profesor/a Adjunto/a"),
          docente("STAGNANI"),
          docente("ARGUELLES")
        ],
        comisiones: ["CURSO: 02"],
        carreras: ["Civil", "Mecánica"]
      }
    ]);
    expect(deduccion.comisiones).toMatchObject([
      { tieneDiferencias: true, tieneVersionCompleta: false }
    ]);
    expect(deduccion.comisiones[0]?.versiones.map((v) => v.docentes.map((d) => d.nombre))).toEqual([
      ["RUIZ ANA", "STAGNANI"],
      ["Ruiz Ana", "ARGUELLES"]
    ]);
  });

  it("reconoce cuándo una versión contiene a todas las demás", () => {
    const { comisiones } = deducir([
      aporte("Civil", [comision("CURSO 04", ["AGUIRRE", "SANCHEZ"])]),
      aporte("Mecánica", [comision("CURSO 04", ["AGUIRRE"])])
    ]);
    expect(comisiones).toMatchObject([{ tieneDiferencias: true, tieneVersionCompleta: true }]);
  });

  it("agrupa las comisiones que quedan con el mismo equipo y separa las que tienen una parte", () => {
    const { catedras } = deducir([
      aporte("Civil", [
        comision("CURSO 01", ["A", "B"]),
        comision("CURSO 02", ["A"]),
        comision("CURSO 03", ["A"])
      ]),
      aporte("Mecánica", [comision("CURSO 02", ["B"])])
    ]);
    expect(catedras.map((c) => c.comisiones)).toEqual([["CURSO 01", "CURSO 02"], ["CURSO 03"]]);
  });

  it("separa a quienes faltan designar sin tocar a otros docentes del mismo apellido", () => {
    const deduccion = deducir([
      aporte("Civil", [comision("CURSO 08A", ["PEREYRA A DESIGNAR", "PEREYRA JUAN"])]),
      aporte("Mecánica", [comision("CURSO 08A", ["PEREYRA JUAN"])])
    ]);
    expect(equipos(deduccion)).toEqual([["PEREYRA JUAN"]]);
    expect(deduccion.resolucion).toBe("iguales");
    expect(
      docentesPublicados([
        aporte("Civil", [comision("CURSO 08A", ["PEREYRA A DESIGNAR", "PEREYRA JUAN"])])
      ])
    ).toEqual([docente("PEREYRA JUAN")]);
  });

  describe("cuando no es seguro que sean la misma comisión", () => {
    it("no une las filas repetidas de un envío que tienen equipos distintos", () => {
      const deduccion = deducir([
        aporte("Civil", [comision("CURSO:01", ["A"]), comision("CURSO 01", ["B"])])
      ]);
      expect(equipos(deduccion)).toEqual([["A"], ["B"]]);
    });

    it("no une las versiones con horarios incompatibles", () => {
      const deduccion = deducir([
        aporte("Civil", [comision("CURSO 01", ["A"], [clase("Lunes")])]),
        aporte("Mecánica", [comision("CURSO 01", ["B"], [clase("Martes")])])
      ]);
      expect(equipos(deduccion)).toEqual([["A"], ["B"]]);
      expect(deduccion.resolucion).toBe("conflicto");
    });

    it("une igual si la repetición publica lo mismo", () => {
      const deduccion = deducir([
        aporte("Civil", [comision("CURSO:01", ["A"]), comision("CURSO 01", ["A"])]),
        aporte("Mecánica", [comision("CURSO 01", ["A", "B"])])
      ]);
      expect(equipos(deduccion)).toEqual([["A", "B"]]);
    });
  });

  describe("con dos grafías de una persona", () => {
    const aportes = [
      aporte("Civil", [comision("CURSO 02", [docente("ORTIZ AYLEN", "JTP"), "RUIZ ANA"])]),
      aporte("Industrial", [
        comision("CURSO 02", [docente("ORTIZ AYELEN", "Ayudante 1ro/a"), "RUIZ ANA"])
      ])
    ];
    const grafias: [string, string] = ["ORTIZ AYLEN", "ORTIZ AYELEN"];

    it("deja una sola entrada con el mejor rol y ya no ve diferencias entre las listas", () => {
      const deduccion = deducir(aportes, { grafias: [{ grafias, conservada: "ORTIZ AYELEN" }] });
      expect(deduccion.catedras[0]?.docentes).toEqual([
        docente("ORTIZ AYELEN", "JTP"),
        docente("RUIZ ANA")
      ]);
      expect(deduccion.comisiones[0]?.tieneDiferencias).toBe(false);
      expect(deduccion.resolucion).toBe("iguales");
    });

    it("vuelve a las dos entradas al deshacer la decisión o si son personas distintas", () => {
      const distintas = deducir(aportes, { grafias: [{ grafias, conservada: null }] });
      expect(equipos(distintas)).toEqual([["ORTIZ AYLEN", "RUIZ ANA", "ORTIZ AYELEN"]]);
      expect(deducir(aportes).catedras).toEqual(distintas.catedras);
    });

    it("vuelve a agrupar las cátedras que quedan con el mismo equipo", () => {
      const conOtraComision = [
        ...aportes,
        aporte("Mecánica", [comision("CURSO 09", ["ORTIZ AYLEN", "RUIZ ANA"])])
      ];
      expect(deducir(conOtraComision).catedras).toHaveLength(2);
      expect(
        deducir(conOtraComision, { grafias: [{ grafias, conservada: "ORTIZ AYLEN" }] }).catedras
      ).toHaveLength(1);
    });
  });

  describe("con varios envíos de una carrera", () => {
    const aportes = [
      aporte("Petróleo", [comision("CURSO 04", ["A"])]),
      aporte("Petróleo", [comision("CURSO 04", ["B"])]),
      aporte("Civil", [comision("CURSO 04", ["C"])])
    ];

    it("nunca los une entre sí y pide elegir uno", () => {
      const deduccion = deducir(aportes);
      expect(equipos(deduccion)).toEqual([["A", "C"]]);
      expect(deduccion.carrerasSinElegir).toEqual(["Petróleo"]);
    });

    it("usa el elegido", () => {
      const deduccion = deducir(aportes, { aportes: { Petróleo: 1 } });
      expect(equipos(deduccion)).toEqual([["B", "C"]]);
      expect(deduccion.carrerasSinElegir).toEqual([]);
    });
  });

  describe("al buscar errores de lectura", () => {
    it("distingue un campo ausente de una comisión sin docentes", () => {
      const { erroresLectura } = deducir([
        aporte("Civil", [
          comision("CURSO 01", []),
          comisionDividida("CURSO 02", []),
          comisionDividida("CURSO 03", [
            subcomision("CURSO 03A", ["A"]),
            subcomision("CURSO 03B", [], [], "ausente")
          ])
        ])
      ]);
      expect(erroresLectura).toEqual([
        { carrera: "Civil", comision: "CURSO 02" },
        { carrera: "Civil", comision: "CURSO 03", subcomision: "CURSO 03B" }
      ]);
    });

    it("ignora las condicionales, también entre las subcomisiones", () => {
      const deduccion = deducir([
        aporte("Civil", [
          comisionDividida("CONDICIONALES", []),
          comisionDividida("CURSO 01", [
            subcomision("CURSO 01A", ["A"]),
            subcomision("CURSO 01 CONDICIONALES", ["B"]),
            subcomision("CONDICIONAL", [], [], "ausente")
          ])
        ])
      ]);
      expect(deduccion.erroresLectura).toEqual([]);
      expect(equipos(deduccion)).toEqual([["A"]]);
    });
  });
});
