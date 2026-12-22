import "server-only";
import type { DocenteRegistrado } from "@/model/docentes";
import { and, asc, desc, eq, inArray, isNotNull, ne, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { seleccionarComentarios, type ContextoDocente } from "@/model/menciones";
import { formatearCuatrimestre } from "@/model/ofertas";
import { rolPrincipal } from "@/model/roles";
import { db, schema } from "@/server/db";

type ColumnasNombre = { nombres: string | null; apellidos: string | null };

function conNombreCompleto<T extends ColumnasNombre>({ nombres, apellidos, ...docente }: T) {
  return {
    ...docente,
    nombreCompleto: apellidos ? { nombres: nombres ?? "", apellidos } : undefined
  };
}

export async function getDocentesRegistrados(
  codigos: string[],
  conexion: Pick<typeof db, "select"> = db
) {
  const porMateria = new Map<string, DocenteRegistrado[]>(codigos.map((c) => [c, []]));
  if (!codigos.length) {
    return porMateria;
  }
  const filas = await conexion
    .select({
      materia: schema.equivalencia.codigoMateriaPlanVigente,
      codigo: schema.docente.codigo,
      nombre: schema.docente.nombre,
      nombreSiu: schema.docente.nombreSiu,
      nombres: schema.docente.nombres,
      apellidos: schema.docente.apellidos,
      codigoMateria: schema.docente.codigoMateria
    })
    .from(schema.docente)
    .leftJoin(
      schema.equivalencia,
      eq(schema.equivalencia.codigoMateriaPlanAnterior, schema.docente.codigoMateria)
    )
    .where(
      or(
        inArray(schema.docente.codigoMateria, codigos),
        inArray(schema.equivalencia.codigoMateriaPlanVigente, codigos)
      )
    );
  const comentarioPropio = alias(schema.comentario, "comentario_propio");
  const propio = alias(schema.docente, "propio");
  const copias = await conexion
    .select({ materia: propio.codigoMateria, codigo: schema.comentario.codigoDocente })
    .from(schema.equivalencia)
    .innerJoin(
      schema.docente,
      eq(schema.docente.codigoMateria, schema.equivalencia.codigoMateriaPlanAnterior)
    )
    .innerJoin(schema.comentario, eq(schema.comentario.codigoDocente, schema.docente.codigo))
    .innerJoin(
      comentarioPropio,
      and(
        eq(comentarioPropio.contenido, schema.comentario.contenido),
        eq(comentarioPropio.codigoCuatrimestre, schema.comentario.codigoCuatrimestre)
      )
    )
    .innerJoin(
      propio,
      and(
        eq(propio.codigo, comentarioPropio.codigoDocente),
        eq(propio.codigoMateria, schema.equivalencia.codigoMateriaPlanVigente)
      )
    )
    .where(inArray(schema.equivalencia.codigoMateriaPlanVigente, codigos));
  const copiados = new Set(copias.map((c) => `${c.materia}\n${c.codigo}`));
  const roles = await getRolesDocentes([...new Set(filas.map((f) => f.codigo))], conexion);

  const vistos = new Set<string>();
  for (const { materia, ...fila } of filas) {
    const registrado = conNombreCompleto(fila);
    for (const destino of [registrado.codigoMateria, materia]) {
      const clave = `${destino}\n${registrado.codigo}`;
      const lista = destino ? porMateria.get(destino) : undefined;
      if (!lista || vistos.has(clave)) {
        continue;
      }
      vistos.add(clave);
      const conRol = { ...registrado, rol: roles.get(registrado.codigo) ?? null };
      lista.push(
        destino === registrado.codigoMateria
          ? conRol
          : { ...conRol, estaCopiado: copiados.has(clave) }
      );
    }
  }
  return porMateria;
}

export async function getDocentesVinculados(conexion: Pick<typeof db, "select"> = db) {
  const filas = await conexion
    .select({
      materia: { codigo: schema.materia.codigo, nombre: schema.materia.nombre },
      docente: {
        codigo: schema.docente.codigo,
        nombre: schema.docente.nombre,
        nombreSiu: schema.docente.nombreSiu,
        nombres: schema.docente.nombres,
        apellidos: schema.docente.apellidos,
        codigoMateria: schema.docente.codigoMateria
      }
    })
    .from(schema.docente)
    .innerJoin(schema.materia, eq(schema.materia.codigo, schema.docente.codigoMateria))
    .where(isNotNull(schema.docente.nombreSiu))
    .orderBy(asc(schema.docente.nombreSiu));
  return filas.map(({ materia, docente }) => ({ materia, docente: conNombreCompleto(docente) }));
}

async function getRolesDocentes(codigos: string[], conexion: Pick<typeof db, "select">) {
  const porDocente = new Map<string, (string | null)[]>();
  if (!codigos.length) {
    return new Map<string, ReturnType<typeof rolPrincipal>>();
  }
  const filas = await conexion
    .select({ codigoDocente: schema.catedraDocente.codigoDocente, rol: schema.catedraDocente.rol })
    .from(schema.catedraDocente)
    .innerJoin(
      schema.catedra,
      and(
        eq(schema.catedra.codigo, schema.catedraDocente.codigoCatedra),
        eq(schema.catedra.activa, true)
      )
    )
    .where(inArray(schema.catedraDocente.codigoDocente, codigos));
  for (const { codigoDocente, rol } of filas) {
    porDocente.set(codigoDocente, [...(porDocente.get(codigoDocente) ?? []), rol]);
  }
  return new Map([...porDocente].map(([codigo, roles]) => [codigo, rolPrincipal(roles)]));
}

export async function getColegasDocentes(
  codigos: string[],
  conexion: Pick<typeof db, "select"> = db
) {
  const porDocente = new Map<string, Omit<DocenteRegistrado, "codigoMateria">[]>();
  if (!codigos.length) {
    return porDocente;
  }
  const colega = alias(schema.catedraDocente, "colega");
  const filas = await conexion
    .select({
      codigoDocente: schema.catedraDocente.codigoDocente,
      codigo: schema.docente.codigo,
      nombre: schema.docente.nombre,
      nombreSiu: schema.docente.nombreSiu
    })
    .from(schema.catedraDocente)
    .innerJoin(
      colega,
      and(
        eq(colega.codigoCatedra, schema.catedraDocente.codigoCatedra),
        ne(colega.codigoDocente, schema.catedraDocente.codigoDocente)
      )
    )
    .innerJoin(schema.docente, eq(schema.docente.codigo, colega.codigoDocente))
    .where(inArray(schema.catedraDocente.codigoDocente, codigos));
  for (const { codigoDocente, ...colega } of filas) {
    const lista = porDocente.get(codigoDocente) ?? [];
    if (!lista.some((c) => c.codigo === colega.codigo)) {
      lista.push(colega);
    }
    porDocente.set(codigoDocente, lista);
  }
  return porDocente;
}

export async function getComentariosDocentes(
  codigos: string[],
  conexion: Pick<typeof db, "select"> = db
) {
  const porDocente = new Map<string, { contenido: string }[]>();
  if (!codigos.length) {
    return porDocente;
  }
  const filas = await conexion
    .select({
      codigoDocente: schema.comentario.codigoDocente,
      contenido: schema.comentario.contenido
    })
    .from(schema.comentario)
    .where(inArray(schema.comentario.codigoDocente, codigos));
  for (const { codigoDocente, contenido } of filas) {
    porDocente.set(codigoDocente, [...(porDocente.get(codigoDocente) ?? []), { contenido }]);
  }
  return porDocente;
}

export async function getContextoDocentes(
  nombreSiu: string,
  codigos: string[],
  conexion: Pick<typeof db, "select"> = db
): Promise<ContextoDocente[]> {
  const [docentes, comentarios] = await Promise.all([
    conexion
      .select({
        codigo: schema.docente.codigo,
        nombre: schema.docente.nombre,
        nombreSiu: schema.docente.nombreSiu,
        materia: { codigo: schema.materia.codigo, nombre: schema.materia.nombre }
      })
      .from(schema.docente)
      .innerJoin(schema.materia, eq(schema.materia.codigo, schema.docente.codigoMateria))
      .where(inArray(schema.docente.codigo, codigos)),
    conexion
      .select({
        codigo: schema.comentario.codigo,
        codigoDocente: schema.comentario.codigoDocente,
        contenido: schema.comentario.contenido,
        numero: schema.cuatrimestre.numero,
        anio: schema.cuatrimestre.anio
      })
      .from(schema.comentario)
      .innerJoin(
        schema.cuatrimestre,
        eq(schema.cuatrimestre.codigo, schema.comentario.codigoCuatrimestre)
      )
      .where(inArray(schema.comentario.codigoDocente, codigos))
      .orderBy(
        desc(schema.cuatrimestre.anio),
        desc(schema.cuatrimestre.numero),
        desc(schema.comentario.codigo)
      )
  ]);

  return docentes.map((d) => {
    const propios = comentarios
      .filter((c) => c.codigoDocente === d.codigo)
      .map(({ codigo, contenido, numero, anio }) => ({
        codigo,
        contenido,
        cuatrimestre: formatearCuatrimestre({ numero, anio })
      }));
    return {
      ...d,
      cantidadComentarios: propios.length,
      comentarios: seleccionarComentarios(nombreSiu, propios)
    };
  });
}

export async function getRecibidoDesdeVinculo(
  codigos: string[],
  conexion: Pick<typeof db, "execute"> = db
) {
  const porDocente = new Map<string, NonNullable<DocenteRegistrado["recibidoDesdeVinculo"]>>();
  if (!codigos.length) {
    return porDocente;
  }
  const filas = await conexion.execute<{
    codigo: string;
    desde: string;
    comentarios: number;
    calificaciones: number;
  }>(sql`
    SELECT d.codigo,
      to_char(d.fecha_vinculo AT TIME ZONE 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD') AS desde,
      (SELECT count(*)::int FROM comentario c
        WHERE c.codigo_docente = d.codigo AND c.fecha_creacion >= d.fecha_vinculo) AS comentarios,
      (SELECT count(*)::int FROM calificacion_dolly cd
        WHERE cd.codigo_docente = d.codigo AND cd.fecha_creacion >= d.fecha_vinculo) AS calificaciones
    FROM docente d
    WHERE d.codigo IN (${sql.join(
      codigos.map((c) => sql`${c}`),
      sql`, `
    )}) AND d.fecha_vinculo IS NOT NULL
  `);
  for (const { codigo, ...recibido } of filas) {
    porDocente.set(codigo, recibido);
  }
  return porDocente;
}
