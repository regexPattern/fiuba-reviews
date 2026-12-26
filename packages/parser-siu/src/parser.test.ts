import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parsearOfertas } from "./parser";

describe("parsearOfertas", () => {
  it("genera una oferta por período lectivo", () => {
    const texto = `Propuesta: Ingeniería en Informática
Período lectivo: 2026 - 1er Cuatrimestre
Actividad: ÁLGEBRA LINEAL (CB002)
Período lectivo: 2026 - 2do Cuatrimestre
Actividad: FÍSICA I (CB003)`;

    const ofertas = parsearOfertas(texto);
    const [oferta1, oferta2] = ofertas;

    expect(ofertas).toHaveLength(2);
    expect(oferta1).toMatchObject({
      carrera: "Ingeniería en Informática",
      cuatrimestre: { numero: 1, anio: 2026 }
    });
    expect(oferta2).toMatchObject({
      carrera: "Ingeniería en Informática",
      cuatrimestre: { numero: 2, anio: 2026 }
    });
  });

  it("separa los cursos de verano con el año en que terminan", () => {
    const texto = `Propuesta: Ingeniería en Informática
Período lectivo: 2026 - 2do Cuatrimestre
Actividad: ÁLGEBRA LINEAL (CB002)
Comisión: CURSO: 01A
Período lectivo: 2026 - Cursos de Verano 2026-2027
Actividad: FÍSICA I (CB003)
Comisión: CURSO: 01`;

    const ofertas = parsearOfertas(texto);

    expect(ofertas.map((o) => [o.cuatrimestre, o.materias.map((m) => m.codigo)])).toEqual([
      [{ numero: 2, anio: 2026 }, ["CB002"]],
      [{ numero: "verano", anio: 2027 }, ["CB003"]]
    ]);
  });

  it("descarta los períodos que no reconoce", () => {
    const texto = `Propuesta: Ingeniería en Informática
Período lectivo: 2026 - 2do Cuatrimestre
Actividad: ÁLGEBRA LINEAL (CB002)
Período lectivo: 2026 - Cursos de Invierno
Actividad: FÍSICA I (CB003)
Período lectivo: 2026 - 3er Bimestre
Actividad: QUÍMICA (CB004)
Período lectivo: 2026
Actividad: REDES (TA048)`;

    const ofertas = parsearOfertas(texto);

    expect(ofertas.map((o) => o.materias.map((m) => m.codigo))).toEqual([["CB002"]]);
  });

  it("agrupa materias y comisiones", () => {
    const texto = `Propuesta: Ingeniería en Informática
Período lectivo: 2026 - 1er Cuatrimestre
Actividad: ÁLGEBRA LINEAL (CB002)
Comisión: CURSO: 01A
Comisión: CURSO: 01B
Actividad: ANÁLISIS MATEMÁTICO II (CB001)
Comisión: CURSO: 1`;

    const [oferta] = parsearOfertas(texto);

    expect(oferta?.materias.map((m) => [m.codigo, m.nombre])).toEqual([
      ["CB002", "ÁLGEBRA LINEAL"],
      ["CB001", "ANÁLISIS MATEMÁTICO II"]
    ]);
    expect(oferta?.materias[0]?.comisiones.map((c) => c.nombre)).toEqual([
      "CURSO: 01A",
      "CURSO: 01B"
    ]);
    expect(oferta?.materias[1]?.comisiones.map((c) => c.nombre)).toEqual(["CURSO: 1"]);
  });

  it("parsea docentes con su rol", () => {
    const texto = `Propuesta: Ingeniería en Informática
Período lectivo: 2026 - 1er Cuatrimestre
Actividad: ÁLGEBRA LINEAL (CB002)
Comisión: CURSO: 01A
Docentes: VARGAS GABRIELA (Profesor/a Adjunto/a), SOSA MARINA (Jefe/a Trabajos Practicos)`;

    const [oferta] = parsearOfertas(texto);

    expect(oferta?.materias[0]?.comisiones[0]?.docentes).toEqual([
      { nombre: "VARGAS GABRIELA", rol: "Profesor/a Adjunto/a" },
      { nombre: "SOSA MARINA", rol: "Jefe/a Trabajos Practicos" }
    ]);
  });

  it("parsea 'Sin docentes' como lista vacía", () => {
    const texto = `Propuesta: Ingeniería en Informática
Período lectivo: 2026 - 1er Cuatrimestre
Actividad: ÁLGEBRA LINEAL (CB002)
Comisión: CURSO: 01B
Docentes: Sin docentes`;

    const [oferta] = parsearOfertas(texto);

    expect(oferta?.materias[0]?.comisiones[0]?.docentes).toEqual([]);
  });

  it("parsea las clases y descarta las sin definir", () => {
    const texto = `Propuesta: Ingeniería en Informática
Período lectivo: 2026 - 1er Cuatrimestre
Actividad: ÁLGEBRA LINEAL (CB002)
Comisión: CURSO: 01A
Tipo de clase\tDía\tHorario\tAula
Teórica\tLunes\t09:00 a 11:00\t403 - PC
Práctica\tMiércoles\t11:00 a 13:00\t403 - PC
Comisión: CURSO: 01B
Tipo de clase\tDía\tHorario\tAula
Sin definir \tSin definir\tSin definir \tAula a determinar`;

    const [oferta] = parsearOfertas(texto);

    expect(oferta?.materias[0]?.comisiones[0]?.clases).toEqual([
      { tipo: "Teórica", dia: "Lunes", inicio: "09:00", fin: "11:00", aula: "403 - PC" },
      { tipo: "Práctica", dia: "Miércoles", inicio: "11:00", fin: "13:00", aula: "403 - PC" }
    ]);
    expect(oferta?.materias[0]?.comisiones[1]?.clases).toEqual([]);
  });

  it("deja el aula en null si está vacía", () => {
    const texto = `Propuesta: Ingeniería en Informática
Período lectivo: 2026 - 1er Cuatrimestre
Actividad: ANÁLISIS MATEMÁTICO II (CB001)
Comisión: CURSO: 1
Tipo de clase\tDía\tHorario\tAula
Teórico Práctica Obligatoria\tSábado\t08:00 a 12:00\t`;

    const [oferta] = parsearOfertas(texto);

    expect(oferta?.materias[0]?.comisiones[0]?.clases[0]?.aula).toBeNull();
  });

  it("soporta el formato con los datos de la comisión en una sola línea", () => {
    const texto = `Propuesta: Ingeniería en Informática
Período lectivo: 2026 - 1er Cuatrimestre
Actividad: ÁLGEBRA LINEAL (CB002)
Comisión: CONDICIONALES
\tTurno: Sin definir Cupo / insc.: 62 / 64 \tInstancias: Promoción Ubicación: Sede Unica Docentes: VARGAS GABRIELA (Profesor/a Adjunto/a), GRYNBERG SEBASTIAN (Profesor/a Adjunto/a)
Tipo de clase\tDía\tHorario\tAula
Teórica \tLunes\t09:00 a 11:00 \t403 - PC`;

    const [oferta] = parsearOfertas(texto);

    expect(oferta?.materias[0]?.comisiones[0]).toEqual({
      nombre: "CONDICIONALES",
      campoDocentes: "publicado",
      docentes: [
        { nombre: "VARGAS GABRIELA", rol: "Profesor/a Adjunto/a" },
        { nombre: "GRYNBERG SEBASTIAN", rol: "Profesor/a Adjunto/a" }
      ],
      clases: [{ tipo: "Teórica", dia: "Lunes", inicio: "09:00", fin: "11:00", aula: "403 - PC" }],
      subcomisiones: []
    });
  });

  it("separa los docentes y las clases de cada subcomisión", () => {
    const texto = `Propuesta: Ingeniería en Informática
Período lectivo: 2026 - 2do Cuatrimestre
Actividad: REDES (TA048)
Comisión: CURSO 01 - ALVAREZ HAMELIN
Turno: Sin definir
Subcomisión: CURSO 01A - ALVAREZ HAMELIN / LOPEZ PECORA
Cupo / insc.: 80 / 75
Docentes: ALVAREZ HAMELIN JOSE IGNACIO (Profesor/a Titular/a), LOPEZ PECORA JUAN IGNACIO (Jefe/a Trabajos Practicos)
Tipo de clase\tDía\tHorario\tAula
Práctica Obligatoria\tMartes\t19:00 a 22:00\t500 - PC
Subcomisión: CURSO 01 - ALVAREZ HAMELIN
Cupo / insc.: 160 / 156
Docentes: ALVAREZ HAMELIN JOSE IGNACIO (Profesor/a Titular/a)
Tipo de clase\tDía\tHorario\tAula
Teórica Obligatoria\tViernes\t19:00 a 22:00\t403 - PC`;

    const [oferta] = parsearOfertas(texto);

    expect(oferta?.materias[0]?.comisiones).toEqual([
      {
        nombre: "CURSO 01 - ALVAREZ HAMELIN",
        campoDocentes: "ausente",
        docentes: [],
        clases: [],
        subcomisiones: [
          {
            nombre: "CURSO 01A - ALVAREZ HAMELIN / LOPEZ PECORA",
            campoDocentes: "publicado",
            docentes: [
              { nombre: "ALVAREZ HAMELIN JOSE IGNACIO", rol: "Profesor/a Titular/a" },
              { nombre: "LOPEZ PECORA JUAN IGNACIO", rol: "Jefe/a Trabajos Practicos" }
            ],
            clases: [
              {
                tipo: "Práctica Obligatoria",
                dia: "Martes",
                inicio: "19:00",
                fin: "22:00",
                aula: "500 - PC"
              }
            ]
          },
          {
            nombre: "CURSO 01 - ALVAREZ HAMELIN",
            campoDocentes: "publicado",
            docentes: [{ nombre: "ALVAREZ HAMELIN JOSE IGNACIO", rol: "Profesor/a Titular/a" }],
            clases: [
              {
                tipo: "Teórica Obligatoria",
                dia: "Viernes",
                inicio: "19:00",
                fin: "22:00",
                aula: "403 - PC"
              }
            ]
          }
        ]
      }
    ]);
  });

  it("reconoce a los docentes que comparten línea con el cupo de la subcomisión", () => {
    const texto = `Propuesta: Ingeniería en Informática
Período lectivo: 2026 - 2do Cuatrimestre
Actividad: REDES (TA048)
Comisión: CURSO 01
Turno: Sin definir
Subcomisión: CURSO 01A
Cupo / insc.: 80 / 75 Docentes: LOPEZ PECORA JUAN IGNACIO (Jefe/a Trabajos Practicos)`;

    const [oferta] = parsearOfertas(texto);

    expect(oferta?.materias[0]?.comisiones[0]?.subcomisiones[0]).toEqual({
      nombre: "CURSO 01A",
      campoDocentes: "publicado",
      docentes: [{ nombre: "LOPEZ PECORA JUAN IGNACIO", rol: "Jefe/a Trabajos Practicos" }],
      clases: []
    });
  });

  it("distingue «Sin docentes» de un campo que falta o no se pudo leer", () => {
    const texto = `Propuesta: Ingeniería en Informática
Período lectivo: 2026 - 2do Cuatrimestre
Actividad: REDES (TA048)
Comisión: CURSO 01
Docentes: Sin docentes
Comisión: CURSO 02
Cupo / insc.: 80 / 75
Comisión: CURSO 03
Docentes:
Comisión: CURSO 04
Ubicación: Sede Unica Docentes: LOPEZ PECORA JUAN IGNACIO (Jefe/a Trabajos Practicos)`;

    const [oferta] = parsearOfertas(texto);

    expect(oferta?.materias[0]?.comisiones.map((c) => c.campoDocentes)).toEqual([
      "sin-docentes",
      "ausente",
      "ausente",
      "ausente"
    ]);
  });

  it("no devuelve nada si el texto no es del SIU", () => {
    const texto = "hola mundo";

    expect(parsearOfertas(texto)).toEqual([]);
  });

  it("no devuelve nada si el texto no contiene períodos", () => {
    const texto = ` 0
 CARLOS CASTILLO
Propuesta: Ingeniería en Informática
Oferta de comisiones
Período lectivo:
Todos
Actividad:
Todas`;

    expect(parsearOfertas(texto)).toEqual([]);
  });

  describe("casos borde", () => {
    it("ignora los filtros del encabezado que se parecen a períodos y actividades", () => {
      const texto = ` 0
 CARLOS CASTILLO
Propuesta: Ingeniería en Informática
Oferta de comisiones
Período lectivo:
Todos
Actividad:
Todas
Período lectivo: 2026 - 1er Cuatrimestre`;

      const [oferta] = parsearOfertas(texto);

      expect(oferta?.materias).toEqual([]);
    });

    it("docente sin rol en el medio de la lista", () => {
      const texto = `Propuesta: Ingeniería en Informática
Período lectivo: 2026 - 1er Cuatrimestre
Actividad: FÍSICA (CB003)
Comisión: CURSO 1
Docentes: A B (Profesor/a Adjunto/a), C D, E F (Ayudante 1ro/a)`;

      const [oferta] = parsearOfertas(texto);

      expect(oferta?.materias[0]?.comisiones[0]?.docentes).toEqual([
        { nombre: "A B", rol: "Profesor/a Adjunto/a" },
        { nombre: "C D", rol: null },
        { nombre: "E F", rol: "Ayudante 1ro/a" }
      ]);
    });

    it("las observaciones no pisan a los docentes", () => {
      const texto = `Propuesta: Ingeniería en Informática
Período lectivo: 2026 - 1er Cuatrimestre
Actividad: FÍSICA (CB003)
Comisión: CURSO 1
Docentes: A B (Profesor/a Adjunto/a)
Observaciones: consultar Docentes: otro (Jefe/a)
Tipo de clase\tDía\tHorario\tAula
Teórica\tLunes\t09:00 a 11:00\t403`;

      const [oferta] = parsearOfertas(texto);

      expect(oferta?.materias[0]?.comisiones[0]?.docentes).toEqual([
        { nombre: "A B", rol: "Profesor/a Adjunto/a" }
      ]);
    });

    it("descarta clases con día definido pero horario sin definir", () => {
      const texto = `Propuesta: Ingeniería en Informática
Período lectivo: 2026 - 1er Cuatrimestre
Actividad: FÍSICA (CB003)
Comisión: CURSO 1
Tipo de clase\tDía\tHorario\tAula
Teórica\tLunes\tSin definir\tAula a determinar
Práctica\tMartes\t09:00 a 11:00\tAula a determinar`;

      const [oferta] = parsearOfertas(texto);

      expect(oferta?.materias[0]?.comisiones[0]?.clases).toEqual([
        {
          tipo: "Práctica",
          dia: "Martes",
          inicio: "09:00",
          fin: "11:00",
          aula: "Aula a determinar"
        }
      ]);
    });

    it("clase sin la columna de aula", () => {
      const texto = `Propuesta: Ingeniería en Informática
Período lectivo: 2026 - 1er Cuatrimestre
Actividad: FÍSICA (CB003)
Comisión: CURSO 1
Tipo de clase\tDía\tHorario
Teórica\tLunes\t09:00 a 11:00`;

      const [oferta] = parsearOfertas(texto);

      expect(oferta?.materias[0]?.comisiones[0]?.clases[0]?.aula).toBeNull();
    });

    it("nombre de materia con paréntesis", () => {
      const texto = `Propuesta: Ingeniería en Informática
Período lectivo: 2026 - 1er Cuatrimestre
Actividad: INGLÉS (NIVEL 1) (CB010)
Comisión: CURSO 1
Docentes: Sin docentes`;

      const [oferta] = parsearOfertas(texto);

      expect(oferta?.materias[0]).toMatchObject({ nombre: "INGLÉS (NIVEL 1)", codigo: "CB010" });
    });

    it("comisión sin tabla de clases", () => {
      const texto = `Propuesta: Ingeniería en Informática
Período lectivo: 2026 - 1er Cuatrimestre
Actividad: FÍSICA (CB003)
Comisión: CURSO 1
Docentes: A B (Profesor/a Adjunto/a)`;

      const [oferta] = parsearOfertas(texto);

      expect(oferta?.materias[0]?.comisiones[0]?.clases).toEqual([]);
    });

    it("materia sin comisiones", () => {
      const texto = `Propuesta: Ingeniería en Informática
Período lectivo: 2026 - 1er Cuatrimestre
Actividad: FÍSICA (CB003)
Actividad: QUÍMICA (CB004)
Comisión: CURSO 1
Docentes: Sin docentes`;

      const [oferta] = parsearOfertas(texto);

      expect(oferta?.materias.map((m) => [m.codigo, m.comisiones.length])).toEqual([
        ["CB003", 0],
        ["CB004", 1]
      ]);
    });
  });

  describe("casos particulares en ofertas reales", () => {
    it("las comisiones CONDICIONALES sin docentes quedan en su materia", () => {
      const texto = readFileSync(
        new URL("./fixtures/petroleo-2C-2025-y-1C-2026.txt", import.meta.url),
        "utf8"
      );

      const ofertas = parsearOfertas(texto);
      const codigosPorPeriodo = ofertas.map((oferta) =>
        oferta.materias
          .filter((m) =>
            m.comisiones.some((c) => c.nombre === "CONDICIONALES" && c.docentes.length === 0)
          )
          .map((m) => m.codigo)
      );

      expect(codigosPorPeriodo).toEqual([
        ["CB102", "TB061", "TA040"],
        ["TB015", "TB061", "TA040"]
      ]);
    });

    it("las comisiones CONDICIONALES sin docentes ni horario se conservan", () => {
      const texto = readFileSync(
        new URL("./fixtures/mecanica-1C-2026.txt", import.meta.url),
        "utf8"
      );

      const [oferta] = parsearOfertas(texto);
      const materia = oferta?.materias.find((m) => m.codigo === "TB123");
      const condicionales = materia?.comisiones.find((c) => c.nombre === "CONDICIONALES");

      expect(condicionales).toEqual({
        nombre: "CONDICIONALES",
        campoDocentes: "sin-docentes",
        docentes: [],
        clases: [],
        subcomisiones: []
      });
    });

    it("comisión con observaciones conserva docentes y clases", () => {
      const texto = readFileSync(new URL("./fixtures/civil-1C-2026.txt", import.meta.url), "utf8");

      const [oferta] = parsearOfertas(texto);
      const comision = oferta?.materias
        .flatMap((m) => m.comisiones)
        .find((c) => c.nombre === "Koutsovitis");

      expect(comision?.docentes.map((d) => d.nombre)).toEqual([
        "KOUTSOVITIS MARIA EVA",
        "GOYENECHE MATIAS"
      ]);
      expect(comision?.clases).toEqual([
        {
          tipo: "Teórico Práctica Obligatoria",
          dia: "Lunes",
          inicio: "15:00",
          fin: "18:00",
          aula: "Aula a determinar"
        },
        {
          tipo: "Teórico Práctica Obligatoria",
          dia: "Miércoles",
          inicio: "15:00",
          fin: "18:00",
          aula: "Aula a determinar"
        }
      ]);
    });

    it("distintos tipos de clase y días", () => {
      const textos = ["civil-1C-2026", "industrial-1C-2026"].map((nombre) =>
        readFileSync(new URL(`./fixtures/${nombre}.txt`, import.meta.url), "utf8")
      );

      const ofertas = textos.flatMap((texto) => parsearOfertas(texto));
      const clases = ofertas.flatMap((o) =>
        o.materias.flatMap((m) => m.comisiones.flatMap((c) => c.clases))
      );
      const tipos = new Set(clases.map((c) => c.tipo));

      expect(tipos).toContain("Desarrollo y Consulta");
      expect(tipos).toContain("Teórico-Práctica");
      expect(tipos).toContain("Teórica Asincrónica");
      expect(clases.some((c) => c.dia === "Sábado")).toBe(true);
    });

    it("todas las clases tienen un horario válido", () => {
      const textos = [
        "civil-1C-2026",
        "industrial-1C-2026",
        "informatica-1C-2026",
        "informatica-2C-2026",
        "mecanica-1C-2026",
        "petroleo-2C-2025-y-1C-2026"
      ].map((nombre) => readFileSync(new URL(`./fixtures/${nombre}.txt`, import.meta.url), "utf8"));

      const ofertas = textos.flatMap((texto) => parsearOfertas(texto));
      const clases = ofertas.flatMap((o) =>
        o.materias.flatMap((m) =>
          m.comisiones.flatMap((c) => [c, ...c.subcomisiones]).flatMap((c) => c.clases)
        )
      );

      expect(clases.length).toBeGreaterThan(0);
      for (const clase of clases) {
        expect(clase.inicio).toMatch(/^\d{2}:\d{2}$/);
        expect(clase.fin).toMatch(/^\d{2}:\d{2}$/);
      }
    });
  });
});
