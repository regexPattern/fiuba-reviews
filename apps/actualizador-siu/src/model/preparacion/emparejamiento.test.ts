import type { SincronizacionCodigos } from "@/model/codigos";
import type { DocenteRegistrado } from "@/model/docentes";
import type { MateriaOfertada } from "@/model/ofertas";
import { describe, expect, it } from "vitest";
import { type DependenciasEmparejamiento, emparejarMaterias } from "./emparejamiento";

function materia(codigo: string, ...docentes: string[]): MateriaOfertada {
  return {
    codigo,
    nombre: `MATERIA ${codigo}`,
    cuatrimestre: { numero: 1, anio: 2027 },
    carreras: ["Ingeniería en Informática"],
    comisiones: [],
    catedras: [
      {
        docentes: docentes.map((nombre) => ({ nombre, rol: null })),
        comisiones: ["CURSO: 01"],
        carreras: ["Ingeniería en Informática"]
      }
    ],
    resolucion: "unica"
  };
}

function registrado(
  codigo: string,
  nombre: string,
  codigoMateria: string,
  nombreSiu: string | null = null
): DocenteRegistrado {
  return { codigo, nombre, nombreSiu, codigoMateria };
}

function sincronizacion(
  sinRegistrar: string[] = [],
  pendientes: string[] = []
): SincronizacionCodigos {
  const conNombre = (codigo: string) => ({ codigo, nombre: `MATERIA ${codigo}` });
  return {
    sinRegistrar: sinRegistrar.map(conNombre),
    pendientes: pendientes.map(conNombre),
    ambiguos: [],
    aplicados: [],
    fallidos: []
  };
}

/** Devuelve dependencias fake sobre una base con los docentes y comentarios dados. */
function base({
  docentes = [],
  comentarios = {},
  recibidos = {}
}: {
  docentes?: DocenteRegistrado[];
  comentarios?: Record<string, string[]>;
  recibidos?: Record<string, NonNullable<DocenteRegistrado["recibidoDesdeVinculo"]>>;
}) {
  const consultas: Record<keyof DependenciasEmparejamiento, string[][]> = {
    getDocentesRegistrados: [],
    getColegasDocentes: [],
    getComentariosDocentes: [],
    getRecibidoDesdeVinculo: []
  };
  const dependencias: DependenciasEmparejamiento = {
    getDocentesRegistrados: async (codigos) => {
      consultas.getDocentesRegistrados.push(codigos);
      return new Map(codigos.map((c) => [c, docentes.filter((d) => d.codigoMateria === c)]));
    },
    getColegasDocentes: async (codigos) => {
      consultas.getColegasDocentes.push(codigos);
      return new Map();
    },
    getComentariosDocentes: async (codigos) => {
      consultas.getComentariosDocentes.push(codigos);
      return new Map(
        codigos.map((c) => [c, (comentarios[c] ?? []).map((contenido) => ({ contenido }))])
      );
    },
    getRecibidoDesdeVinculo: async (codigos) => {
      consultas.getRecibidoDesdeVinculo.push(codigos);
      return new Map(codigos.flatMap((c) => (recibidos[c] ? [[c, recibidos[c]] as const] : [])));
    }
  };
  return { dependencias, consultas };
}

describe("emparejarMaterias", () => {
  it("empareja una materia registrada solo contra sus propios docentes", async () => {
    const { dependencias, consultas } = base({
      docentes: [registrado("d1", "Núñez", "CB001", "nunez natalia elena")]
    });

    const [preparada] = await emparejarMaterias(
      [materia("CB001", "NUÑEZ NATALIA ELENA")],
      sincronizacion([], ["XX001"]),
      dependencias
    );

    expect(consultas.getDocentesRegistrados).toEqual([["CB001"]]);
    expect(Object.keys(preparada.docentes)).toEqual(["CB001"]);
    expect(preparada.docentes.CB001).toMatchObject([
      { estado: "registrado", docente: { codigo: "d1" } }
    ]);
  });

  it("empareja una materia sin registrar también contra cada no identificada", async () => {
    const { dependencias, consultas } = base({
      docentes: [registrado("d1", "Núñez", "XX002", "nunez natalia elena")]
    });

    const [preparada] = await emparejarMaterias(
      [materia("TB099", "NUÑEZ NATALIA ELENA")],
      sincronizacion(["TB099"], ["XX001", "XX002"]),
      dependencias
    );

    expect(consultas.getDocentesRegistrados).toEqual([["TB099", "XX001", "XX002"]]);
    expect(preparada.docentes).toMatchObject({
      TB099: [{ estado: "nuevo", candidatos: [] }],
      XX001: [{ estado: "nuevo", candidatos: [] }],
      XX002: [{ estado: "registrado", docente: { codigo: "d1" } }]
    });
  });

  it("consulta cada código una sola vez aunque lo compartan varias materias", async () => {
    const { dependencias, consultas } = base({
      docentes: [registrado("d1", "Monzon", "XX001")]
    });

    await emparejarMaterias(
      [materia("TB098", "MONZON NELSON HUGO"), materia("TB099", "MONZON NELSON HUGO")],
      sincronizacion(["TB098", "TB099"], ["XX001"]),
      dependencias
    );

    expect(consultas.getDocentesRegistrados).toEqual([["TB098", "XX001", "TB099"]]);
    expect(consultas.getColegasDocentes).toEqual([["d1"]]);
    expect(consultas.getComentariosDocentes).toEqual([["d1"]]);
  });

  it("agrega a los candidatos los comentarios que mencionan el nombre del SIU", async () => {
    const { dependencias } = base({
      docentes: [registrado("d1", "Monzon", "CB001")],
      comentarios: { d1: ["Nelson explica muy bien", "Las clases son aburridas"] }
    });

    const [preparada] = await emparejarMaterias(
      [materia("CB001", "MONZON NELSON HUGO")],
      sincronizacion(),
      dependencias
    );

    expect(preparada.docentes.CB001).toMatchObject([
      { estado: "nuevo", candidatos: [{ codigo: "d1", menciones: ["Nelson explica muy bien"] }] }
    ]);
  });

  it("agrega al vínculo anterior desde cuándo recibe comentarios", async () => {
    const recibido = { desde: "2024-03-01", comentarios: 4, calificaciones: 7 };
    const { dependencias, consultas } = base({
      docentes: [registrado("d1", "Er", "CB001", "groer federico")],
      recibidos: { d1: recibido }
    });

    const [preparada] = await emparejarMaterias(
      [materia("CB001", "GROER FEDERICO")],
      sincronizacion(),
      dependencias
    );

    expect(consultas.getRecibidoDesdeVinculo).toEqual([["d1"]]);
    expect(preparada.docentes.CB001).toMatchObject([
      { estado: "nuevo", anterior: { codigo: "d1", recibidoDesdeVinculo: recibido } }
    ]);
  });

  it("no busca contexto para los docentes ya registrados", async () => {
    const { dependencias, consultas } = base({
      docentes: [registrado("d1", "Núñez", "CB001", "nunez natalia elena")]
    });

    await emparejarMaterias(
      [materia("CB001", "NUÑEZ NATALIA ELENA")],
      sincronizacion(),
      dependencias
    );

    expect(consultas.getComentariosDocentes).toEqual([[]]);
    expect(consultas.getRecibidoDesdeVinculo).toEqual([[]]);
  });
});
