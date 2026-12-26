import "server-only";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { armarCatedrasMateria } from "@/lib/api/catedras";
import { MAX_COMENTARIOS_VISIBLES } from "@/lib/catedras";
import { tags } from "@/server/cache";
import { db, schema } from "@/server/db";
import { getMateria } from "./materias";

export async function getCatedrasMateria(codigo: string) {
  "use cache";
  cacheLife("max");

  const materia = await getMateria(codigo);
  if (!materia) {
    return [];
  }

  cacheTag(tags.materia(codigo), ...materia.codigosMateriasFuente.map(tags.catedras));

  const cm = schema.catedraMostrada;
  const cc = schema.calificacionCatedra;
  const calificacion = sql<number>`coalesce(${cc.calificacion}, 0)`;

  return db
    .select({
      codigo: cm.codigoCatedra,
      nombre: cm.nombre,
      calificacion: calificacion.as("calificacion")
    })
    .from(cm)
    .leftJoin(cc, eq(cc.codigoCatedra, cm.codigoCatedra))
    .where(eq(cm.codigoMateria, codigo))
    .orderBy(desc(calificacion), cm.nombre);
}

export type CatedraListada = Awaited<ReturnType<typeof getCatedrasMateria>>[number];

/** Para la API pública, que no expone calificaciones: por eso no las lee ni ordena por ellas. */
export async function getCatedrasConHorarios(codigoMateria: string) {
  "use cache";
  cacheLife("max");

  const materia = await getMateria(codigoMateria);
  if (!materia) {
    return null;
  }

  cacheTag(tags.materia(codigoMateria), ...materia.codigosMateriasFuente.map(tags.catedras));

  const { catedraMostrada: cm, materia: m, comision: co, clase: cl } = schema;

  const filas = await db
    .select({
      catedra: { codigo: cm.codigoCatedra, nombre: cm.nombre },
      clase: {
        codigoComision: cl.codigoComision,
        dia: cl.dia,
        inicio: cl.inicio,
        fin: cl.fin,
        asincronica: cl.asincronica,
        sede: cl.sede
      }
    })
    .from(cm)
    .innerJoin(m, eq(m.codigo, cm.codigoMateria))
    .leftJoin(
      co,
      and(
        eq(co.codigoCatedra, cm.codigoCatedra),
        eq(co.codigoCuatrimestre, m.codigoCuatrimestreUltimaActualizacion)
      )
    )
    .leftJoin(cl, eq(cl.codigoComision, co.codigo))
    .where(eq(cm.codigoMateria, codigoMateria))
    .orderBy(cl.codigoComision, cl.dia, cl.inicio);

  return armarCatedrasMateria(materia, materia.cuatrimestre, filas);
}

export async function getCatedra(codigo: string) {
  "use cache";
  cacheLife("max");
  cacheTag(tags.catedra(codigo));

  const { catedraDocente: cd, docente: d, comentario: c, cuatrimestre: cu } = schema;
  const r = schema.resumenCalificacionesDocente;
  const pr = schema.prioridadRol;

  const [docentes, comentarios] = await Promise.all([
    db
      .select({
        codigo: d.codigo,
        nombre: d.nombre,
        nombreSiu: d.nombreSiu,
        rol: cd.rol,
        resumenComentarios: d.resumenComentarios,
        cantidadCalificaciones: sql<number>`coalesce(${r.cantidad}, 0)`,
        /* Drizzle devuelve `null` en vez del objeto si el docente no tiene calificaciones. */
        promedios: {
          general: r.promedio,
          aceptaCritica: r.aceptaCritica,
          asistencia: r.asistencia,
          buenTrato: r.buenTrato,
          claridad: r.claridad,
          claseOrganizada: r.claseOrganizada,
          cumpleHorarios: r.cumpleHorarios,
          fomentaParticipacion: r.fomentaParticipacion,
          panoramaAmplio: r.panoramaAmplio,
          respondeMails: r.respondeMails
        }
      })
      .from(cd)
      .innerJoin(d, eq(d.codigo, cd.codigoDocente))
      .leftJoin(pr, eq(pr.rol, cd.rol))
      .leftJoin(r, eq(r.codigoDocente, d.codigo))
      .where(eq(cd.codigoCatedra, codigo))
      .orderBy(sql`${pr.prioridad} asc nulls last`, d.nombre),
    db
      .select({
        codigo: c.codigo,
        codigoDocente: c.codigoDocente,
        contenido: c.contenido,
        deDolly: c.deDolly,
        cuatrimestre: { numero: cu.numero, anio: cu.anio }
      })
      .from(cd)
      .innerJoin(c, eq(c.codigoDocente, cd.codigoDocente))
      .innerJoin(cu, eq(cu.codigo, c.codigoCuatrimestre))
      .where(eq(cd.codigoCatedra, codigo))
      .orderBy(desc(cu.anio), desc(cu.numero), desc(c.codigo))
  ]);

  if (docentes.length === 0) {
    return null;
  }

  const comentariosPorDocente = Map.groupBy(comentarios, (comentario) => comentario.codigoDocente);

  return {
    codigo,
    docentes: docentes.map((docente) => ({
      ...docente,
      comentarios: comentariosPorDocente.get(docente.codigo) ?? []
    }))
  };
}

export async function getFormasCatedras(codigoMateria: string) {
  "use cache";
  cacheLife("max");

  const materia = await getMateria(codigoMateria);
  if (!materia) {
    return {};
  }

  const { catedraMostrada: cm, catedraDocente: cd, docente: d, comentario: c } = schema;
  const { cuatrimestre: cu, prioridadRol: pr } = schema;

  const docentesMateria = db
    .select({ codigo: cd.codigoDocente })
    .from(cm)
    .innerJoin(cd, eq(cd.codigoCatedra, cm.codigoCatedra))
    .where(eq(cm.codigoMateria, codigoMateria));

  const [docentes, comentarios] = await Promise.all([
    db
      .select({
        codigoCatedra: cm.codigoCatedra,
        codigo: d.codigo,
        largoNombre: sql<number>`char_length(${d.nombre})`,
        largoSubtitulo: sql<number>`char_length(concat_ws(' · ', ${d.nombreSiu}, ${cd.rol}))`,
        largoResumen: sql<number | null>`char_length(${d.resumenComentarios})`
      })
      .from(cm)
      .innerJoin(cd, eq(cd.codigoCatedra, cm.codigoCatedra))
      .innerJoin(d, eq(d.codigo, cd.codigoDocente))
      .leftJoin(pr, eq(pr.rol, cd.rol))
      .where(eq(cm.codigoMateria, codigoMateria))
      .orderBy(sql`${pr.prioridad} asc nulls last`, d.nombre),
    db
      .select({
        codigoDocente: c.codigoDocente,
        largo: sql<number>`char_length(btrim(${c.contenido}, E' \t\r\n'))`
      })
      .from(c)
      .innerJoin(cu, eq(cu.codigo, c.codigoCuatrimestre))
      .where(inArray(c.codigoDocente, docentesMateria))
      .orderBy(desc(cu.anio), desc(cu.numero), desc(c.codigo))
  ]);

  const codigosCatedras = [...new Set(docentes.map((docente) => docente.codigoCatedra))];
  cacheTag(
    tags.materia(codigoMateria),
    ...materia.codigosMateriasFuente.map(tags.catedras),
    ...codigosCatedras.map(tags.catedra)
  );

  const largosPorDocente = Map.groupBy(comentarios, (comentario) => comentario.codigoDocente);
  const docentesPorCatedra = Map.groupBy(docentes, (docente) => docente.codigoCatedra);

  return Object.fromEntries(
    Array.from(docentesPorCatedra, ([codigoCatedra, docentesCatedra]) => [
      codigoCatedra,
      docentesCatedra.map(({ codigo, largoNombre, largoSubtitulo, largoResumen }) => {
        const largos = (largosPorDocente.get(codigo) ?? []).map(({ largo }) => largo);
        return {
          largoNombre,
          largoSubtitulo,
          largoResumen,
          largosComentarios: largos.slice(0, MAX_COMENTARIOS_VISIBLES),
          cantidadOcultos: Math.max(largos.length - MAX_COMENTARIOS_VISIBLES, 0)
        };
      })
    ])
  );
}

export type FormaDocente = Awaited<ReturnType<typeof getFormasCatedras>>[string][number];

type Catedra = NonNullable<Awaited<ReturnType<typeof getCatedra>>>;
export type DocenteCatedra = Catedra["docentes"][number];
export type PromediosDocente = NonNullable<DocenteCatedra["promedios"]>;
export type ComentarioDocente = DocenteCatedra["comentarios"][number];
