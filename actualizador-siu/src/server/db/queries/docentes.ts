import "server-only";
import { and, desc, eq, inArray, ne, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { rolPrincipal, type DocenteRegistrado } from "@/model/docentes";
import { formatearCuatrimestre } from "@/model/ofertas";
import { seleccionarComentarios, type ContextoDocente } from "@/model/revision/contexto";
import { db, schema } from "@/server/db";

const { catedra, catedraDocente, comentario, cuatrimestre, docente, equivalencia, materia } =
  schema;

/**
 * Devuelve, por cada materia, sus docentes y los de las materias del plan anterior que tiene como
 * equivalencias. Los de una equivalencia se marcan como copiados si comparten algún comentario con
 * uno de la materia.
 */
export async function getDocentesRegistrados(
  codigos: string[],
  conexion: Pick<typeof db, "select"> = db
) {
  const porMateria = new Map<string, DocenteRegistrado[]>(codigos.map((c) => [c, []]));
  if (!codigos.length) return porMateria;
  const filas = await conexion
    .select({
      materia: equivalencia.codigoMateriaPlanVigente,
      codigo: docente.codigo,
      nombre: docente.nombre,
      nombreSiu: docente.nombreSiu,
      codigoMateria: docente.codigoMateria
    })
    .from(docente)
    .leftJoin(equivalencia, eq(equivalencia.codigoMateriaPlanAnterior, docente.codigoMateria))
    .where(
      or(
        inArray(docente.codigoMateria, codigos),
        inArray(equivalencia.codigoMateriaPlanVigente, codigos)
      )
    );
  const comentarioPropio = alias(comentario, "comentario_propio");
  const propio = alias(docente, "propio");
  const copias = await conexion
    .select({ materia: propio.codigoMateria, codigo: comentario.codigoDocente })
    .from(equivalencia)
    .innerJoin(docente, eq(docente.codigoMateria, equivalencia.codigoMateriaPlanAnterior))
    .innerJoin(comentario, eq(comentario.codigoDocente, docente.codigo))
    .innerJoin(
      comentarioPropio,
      and(
        eq(comentarioPropio.contenido, comentario.contenido),
        eq(comentarioPropio.codigoCuatrimestre, comentario.codigoCuatrimestre)
      )
    )
    .innerJoin(
      propio,
      and(
        eq(propio.codigo, comentarioPropio.codigoDocente),
        eq(propio.codigoMateria, equivalencia.codigoMateriaPlanVigente)
      )
    )
    .where(inArray(equivalencia.codigoMateriaPlanVigente, codigos));
  const copiados = new Set(copias.map((c) => `${c.materia}\n${c.codigo}`));
  const roles = await getRolesDocentes([...new Set(filas.map((f) => f.codigo))], conexion);

  const vistos = new Set<string>();
  for (const { materia, ...registrado } of filas) {
    // El left join repite los docentes propios por cada materia que tiene a la suya como anterior.
    for (const destino of [registrado.codigoMateria, materia]) {
      const clave = `${destino}\n${registrado.codigo}`;
      const lista = destino ? porMateria.get(destino) : undefined;
      if (!lista || vistos.has(clave)) continue;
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

/** Devuelve el rol de mayor prioridad de cada docente entre sus cátedras activas. */
async function getRolesDocentes(codigos: string[], conexion: Pick<typeof db, "select">) {
  const porDocente = new Map<string, (string | null)[]>();
  if (!codigos.length) return new Map<string, ReturnType<typeof rolPrincipal>>();
  const filas = await conexion
    .select({ codigoDocente: catedraDocente.codigoDocente, rol: catedraDocente.rol })
    .from(catedraDocente)
    .innerJoin(
      catedra,
      and(eq(catedra.codigo, catedraDocente.codigoCatedra), eq(catedra.activa, true))
    )
    .where(inArray(catedraDocente.codigoDocente, codigos));
  for (const { codigoDocente, rol } of filas) {
    porDocente.set(codigoDocente, [...(porDocente.get(codigoDocente) ?? []), rol]);
  }
  return new Map([...porDocente].map(([codigo, roles]) => [codigo, rolPrincipal(roles)]));
}

/** Devuelve los docentes con los que cada uno compartió alguna cátedra, activa o no. */
export async function getColegasDocentes(
  codigos: string[],
  conexion: Pick<typeof db, "select"> = db
) {
  const porDocente = new Map<string, Omit<DocenteRegistrado, "codigoMateria">[]>();
  if (!codigos.length) return porDocente;
  const colega = alias(catedraDocente, "colega");
  const filas = await conexion
    .select({
      codigoDocente: catedraDocente.codigoDocente,
      codigo: docente.codigo,
      nombre: docente.nombre,
      nombreSiu: docente.nombreSiu
    })
    .from(catedraDocente)
    .innerJoin(
      colega,
      and(
        eq(colega.codigoCatedra, catedraDocente.codigoCatedra),
        ne(colega.codigoDocente, catedraDocente.codigoDocente)
      )
    )
    .innerJoin(docente, eq(docente.codigo, colega.codigoDocente))
    .where(inArray(catedraDocente.codigoDocente, codigos));
  for (const { codigoDocente, ...colega } of filas) {
    const lista = porDocente.get(codigoDocente) ?? [];
    // Se repite por cada cátedra que compartieron.
    if (!lista.some((c) => c.codigo === colega.codigo)) lista.push(colega);
    porDocente.set(codigoDocente, lista);
  }
  return porDocente;
}

/** Devuelve el contenido de los comentarios de cada docente. */
export async function getComentariosDocentes(
  codigos: string[],
  conexion: Pick<typeof db, "select"> = db
) {
  const porDocente = new Map<string, { contenido: string }[]>();
  if (!codigos.length) return porDocente;
  const filas = await conexion
    .select({ codigoDocente: comentario.codigoDocente, contenido: comentario.contenido })
    .from(comentario)
    .where(inArray(comentario.codigoDocente, codigos));
  for (const { codigoDocente, contenido } of filas) {
    porDocente.set(codigoDocente, [...(porDocente.get(codigoDocente) ?? []), { contenido }]);
  }
  return porDocente;
}

/**
 * Devuelve los comentarios de cada candidato para identificar al docente del SIU.
 */
export async function getContextoDocentes(
  nombreSiu: string,
  codigos: string[]
): Promise<ContextoDocente[]> {
  const [docentes, comentarios] = await Promise.all([
    db
      .select({
        codigo: docente.codigo,
        nombre: docente.nombre,
        nombreSiu: docente.nombreSiu,
        materia: { codigo: materia.codigo, nombre: materia.nombre }
      })
      .from(docente)
      .innerJoin(materia, eq(materia.codigo, docente.codigoMateria))
      .where(inArray(docente.codigo, codigos)),
    db
      .select({
        codigo: comentario.codigo,
        codigoDocente: comentario.codigoDocente,
        contenido: comentario.contenido,
        numero: cuatrimestre.numero,
        anio: cuatrimestre.anio
      })
      .from(comentario)
      .innerJoin(cuatrimestre, eq(cuatrimestre.codigo, comentario.codigoCuatrimestre))
      .where(inArray(comentario.codigoDocente, codigos))
      .orderBy(desc(cuatrimestre.anio), desc(cuatrimestre.numero), desc(comentario.codigo))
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
      comentarios: seleccionarComentarios(nombreSiu, d.nombre, propios)
    };
  });
}

/**
 * Devuelve cuántos comentarios y calificaciones recibió cada docente desde su `fechaVinculo`, que
 * es lo que `vincularDocente` le pasa al nuevo docente si se reasigna el vínculo.
 */
export async function getRecibidoDesdeVinculo(
  codigos: string[],
  conexion: Pick<typeof db, "execute"> = db
) {
  const porDocente = new Map<string, NonNullable<DocenteRegistrado["recibidoDesdeVinculo"]>>();
  if (!codigos.length) return porDocente;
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
