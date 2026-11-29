import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  numeric,
  serial,
  smallint,
  snakeCase,
  text,
  timestamp,
  uuid
} from "drizzle-orm/pg-core";

export const cuatrimestre = snakeCase.table("cuatrimestre", {
  codigo: serial().primaryKey(),
  numero: smallint().notNull(),
  anio: smallint().notNull()
});

export const carrera = snakeCase.table("carrera", {
  codigo: serial().primaryKey(),
  nombre: text().notNull()
});

export const plan = snakeCase.table("plan", {
  codigo: serial().primaryKey(),
  codigoCarrera: integer().notNull(),
  anio: smallint().notNull(),
  vigente: boolean().notNull()
});

/** Oferta de comisiones de una carrera en un cuatrimestre, ya procesada. */
export const ofertaComisiones = snakeCase.table("oferta_comisiones", {
  codigoCarrera: integer().notNull(),
  codigoCuatrimestre: integer().notNull(),
  contenido: jsonb().notNull()
});

/** Oferta tal cual la pegaron desde el SIU, pendiente de procesar. */
export const ofertaComisionesRaw = snakeCase.table("oferta_comisiones_raw", {
  codigoCarrera: integer().notNull(),
  codigoCuatrimestre: integer().notNull(),
  contenido: text().notNull()
});

export const materia = snakeCase.table("materia", {
  codigo: text().primaryKey(),
  nombre: text().notNull(),
  codigoCuatrimestreUltimaActualizacion: integer()
});

export const catedra = snakeCase.table("catedra", {
  codigo: uuid().primaryKey(),
  codigoMateria: text().notNull(),
  activa: boolean().notNull()
});

export const docente = snakeCase.table("docente", {
  codigo: uuid().primaryKey(),
  nombre: text().notNull(),
  codigoMateria: text().notNull(),
  nombreSiu: text(),
  rol: text(),
  resumenComentarios: text()
});

export const catedraDocente = snakeCase.table("catedra_docente", {
  codigoCatedra: uuid().notNull(),
  codigoDocente: uuid().notNull()
});

export const prioridadRol = snakeCase.table("prioridad_rol", {
  rol: text().primaryKey(),
  prioridad: integer().notNull()
});

export const comentario = snakeCase.table("comentario", {
  codigo: serial().primaryKey(),
  codigoDocente: uuid().notNull(),
  codigoCuatrimestre: integer().notNull(),
  contenido: text().notNull(),
  deDolly: boolean().notNull(),
  fechaCreacion: timestamp({ withTimezone: true, mode: "string" }),
  codigoCalificacionDolly: integer()
});

/** Puntajes de 1 a 5 de a medio punto (`CHECK` en la base). A pesar del nombre, guarda todas. */
const puntaje = () => numeric({ precision: 2, scale: 1, mode: "number" }).notNull();

export const calificacionDolly = snakeCase.table("calificacion_dolly", {
  codigo: serial().primaryKey(),
  codigoDocente: uuid().notNull(),
  aceptaCritica: puntaje(),
  asistencia: puntaje(),
  buenTrato: puntaje(),
  claridad: puntaje(),
  claseOrganizada: puntaje(),
  cumpleHorarios: puntaje(),
  fomentaParticipacion: puntaje(),
  panoramaAmplio: puntaje(),
  respondeMails: puntaje(),
  fechaCreacion: timestamp({ withTimezone: true, mode: "string" })
});

export const resumenCalificacionesDocente = snakeCase.table("resumen_calificaciones_docente", {
  codigoDocente: uuid().primaryKey(),
  cantidad: integer().notNull(),
  promedio: doublePrecision().notNull(),
  aceptaCritica: doublePrecision().notNull(),
  asistencia: doublePrecision().notNull(),
  buenTrato: doublePrecision().notNull(),
  claridad: doublePrecision().notNull(),
  claseOrganizada: doublePrecision().notNull(),
  cumpleHorarios: doublePrecision().notNull(),
  fomentaParticipacion: doublePrecision().notNull(),
  panoramaAmplio: doublePrecision().notNull(),
  respondeMails: doublePrecision().notNull()
});

export const materiaVigente = snakeCase
  .materializedView("materia_vigente", {
    codigo: text().notNull(),
    nombre: text().notNull(),
    cantidadPlanes: integer().notNull(),
    cantidadCatedras: integer().notNull(),
    cuatrimestreNumero: smallint(),
    cuatrimestreAnio: smallint(),
    usaEquivalencias: boolean().notNull(),
    codigosMateriasFuente: text().array().notNull(),
    equivalencias: jsonb().$type<{ codigo: string; nombre: string }[]>().notNull(),
    orden: integer().notNull()
  })
  .existing();

export const catedraMostrada = snakeCase
  .materializedView("catedra_mostrada", {
    codigoMateria: text().notNull(),
    codigoCatedra: uuid().notNull(),
    codigoMateriaCatedra: text().notNull(),
    nombre: text().notNull()
  })
  .existing();

export const calificacionCatedra = snakeCase
  .view("calificacion_catedra", {
    codigoCatedra: uuid().notNull(),
    calificacion: doublePrecision().notNull()
  })
  .existing();
