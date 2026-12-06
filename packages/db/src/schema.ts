import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  doublePrecision,
  foreignKey,
  index,
  integer,
  jsonb,
  numeric,
  primaryKey,
  smallint,
  snakeCase,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid
} from "drizzle-orm/pg-core";

/*
 * Los nombres de las restricciones e índices se declaran explícitos porque son los que Postgres
 * les dio al crear la base, antes de usar drizzle-kit, y no coinciden con los que generaría.
 */

export const cuatrimestre = snakeCase.table(
  "cuatrimestre",
  {
    codigo: integer().primaryKey().generatedByDefaultAsIdentity(),
    numero: smallint().notNull(),
    anio: smallint().notNull()
  },
  (t) => [
    check("cuatrimestre_numero_check", sql`(numero = ANY (ARRAY[1, 2]))`),
    unique("cuatrimestre_anio_numero_key").on(t.anio, t.numero)
  ]
);

export const carrera = snakeCase.table(
  "carrera",
  {
    codigo: integer().primaryKey().generatedByDefaultAsIdentity(),
    nombre: text().notNull()
  },
  (t) => [unique("carrera_nombre_key").on(t.nombre)]
);

export const plan = snakeCase.table(
  "plan",
  {
    codigo: integer().primaryKey().generatedByDefaultAsIdentity(),
    codigoCarrera: integer().notNull(),
    anio: smallint().notNull(),
    vigente: boolean().notNull()
  },
  (t) => [
    foreignKey({
      name: "plan_codigo_carrera_fkey",
      columns: [t.codigoCarrera],
      foreignColumns: [carrera.codigo]
    }),
    unique("plan_codigo_carrera_anio_key").on(t.codigoCarrera, t.anio),
    uniqueIndex("plan_codigo_carrera_vigente_idx")
      .on(t.codigoCarrera)
      .where(sql`vigente`)
  ]
);

export const materia = snakeCase.table(
  "materia",
  {
    codigo: text().primaryKey(),
    nombre: text().notNull(),
    codigoCuatrimestreUltimaActualizacion: integer()
  },
  (t) => [
    foreignKey({
      name: "materia_codigo_cuatrimestre_ultima_actualizacion_fkey",
      columns: [t.codigoCuatrimestreUltimaActualizacion],
      foreignColumns: [cuatrimestre.codigo]
    })
  ]
);

export const planMateria = snakeCase.table(
  "plan_materia",
  {
    codigoPlan: integer().notNull(),
    codigoMateria: text().notNull(),
    /** Es `null` en las materias dadas de alta desde la oferta del SIU, que no trae este dato. */
    electiva: boolean()
  },
  (t) => [
    primaryKey({ name: "plan_materia_pkey", columns: [t.codigoPlan, t.codigoMateria] }),
    foreignKey({
      name: "plan_materia_codigo_plan_fkey",
      columns: [t.codigoPlan],
      foreignColumns: [plan.codigo]
    }),
    foreignKey({
      name: "plan_materia_codigo_materia_fkey",
      columns: [t.codigoMateria],
      foreignColumns: [materia.codigo]
    }).onUpdate("cascade"),
    index("plan_materia_codigo_materia_idx").on(t.codigoMateria)
  ]
);

export const equivalencia = snakeCase.table(
  "equivalencia",
  {
    codigoMateriaPlanVigente: text().notNull(),
    codigoMateriaPlanAnterior: text().notNull()
  },
  (t) => [
    primaryKey({
      name: "equivalencia_pkey",
      columns: [t.codigoMateriaPlanVigente, t.codigoMateriaPlanAnterior]
    }),
    foreignKey({
      name: "equivalencia_codigo_materia_plan_vigente_fkey",
      columns: [t.codigoMateriaPlanVigente],
      foreignColumns: [materia.codigo]
    }).onUpdate("cascade"),
    foreignKey({
      name: "equivalencia_codigo_materia_plan_anterior_fkey",
      columns: [t.codigoMateriaPlanAnterior],
      foreignColumns: [materia.codigo]
    }),
    index("equivalencia_codigo_materia_plan_anterior_idx").on(t.codigoMateriaPlanAnterior),
    check("equivalencia_check", sql`(codigo_materia_plan_vigente <> codigo_materia_plan_anterior)`)
  ]
);

/** Oferta de comisiones de una carrera en un cuatrimestre, ya procesada. */
export const ofertaComisiones = snakeCase.table(
  "oferta_comisiones",
  {
    codigoCarrera: integer().notNull(),
    codigoCuatrimestre: integer().notNull(),
    contenido: jsonb().notNull()
  },
  (t) => [
    primaryKey({
      name: "oferta_comisiones_pkey",
      columns: [t.codigoCarrera, t.codigoCuatrimestre]
    }),
    foreignKey({
      name: "oferta_comisiones_codigo_carrera_fkey",
      columns: [t.codigoCarrera],
      foreignColumns: [carrera.codigo]
    }),
    foreignKey({
      name: "oferta_comisiones_codigo_cuatrimestre_fkey",
      columns: [t.codigoCuatrimestre],
      foreignColumns: [cuatrimestre.codigo]
    })
  ]
);

/** Oferta tal cual la pegaron desde el SIU, pendiente de procesar. */
export const ofertaComisionesRaw = snakeCase.table(
  "oferta_comisiones_raw",
  {
    codigoCarrera: integer().notNull(),
    codigoCuatrimestre: integer().notNull(),
    contenido: text().notNull()
  },
  (t) => [
    primaryKey({
      name: "oferta_comisiones_raw_pkey",
      columns: [t.codigoCarrera, t.codigoCuatrimestre]
    }),
    foreignKey({
      name: "oferta_comisiones_raw_codigo_carrera_fkey",
      columns: [t.codigoCarrera],
      foreignColumns: [carrera.codigo]
    }),
    foreignKey({
      name: "oferta_comisiones_raw_codigo_cuatrimestre_fkey",
      columns: [t.codigoCuatrimestre],
      foreignColumns: [cuatrimestre.codigo]
    })
  ]
);

export const catedra = snakeCase.table(
  "catedra",
  {
    codigo: uuid().defaultRandom().primaryKey(),
    codigoMateria: text().notNull(),
    activa: boolean().default(false).notNull()
  },
  (t) => [
    foreignKey({
      name: "catedra_codigo_materia_fkey",
      columns: [t.codigoMateria],
      foreignColumns: [materia.codigo]
    }).onUpdate("cascade"),
    index("catedra_codigo_materia_activa_idx").on(t.codigoMateria, t.activa)
  ]
);

export const docente = snakeCase.table(
  "docente",
  {
    codigo: uuid().defaultRandom().primaryKey(),
    nombre: text().notNull(),
    /** Junto con `apellidos`, es `null` hasta que se genera el nombre a partir del del SIU. */
    nombres: text(),
    apellidos: text(),
    codigoMateria: text().notNull(),
    resumenComentarios: text(),
    volumenUltimoResumen: integer(),
    nombreSiu: text(),
    /** Cuándo se vinculó `nombreSiu`; los comentarios posteriores pueden ser de otro docente. */
    fechaVinculo: timestamp({ withTimezone: true, mode: "string" })
  },
  (t) => [
    foreignKey({
      name: "docente_codigo_materia_fkey",
      columns: [t.codigoMateria],
      foreignColumns: [materia.codigo]
    }).onUpdate("cascade"),
    unique("docente_codigo_materia_nombre_siu_key").on(t.codigoMateria, t.nombreSiu)
  ]
);

export const catedraDocente = snakeCase.table(
  "catedra_docente",
  {
    codigoCatedra: uuid().notNull(),
    codigoDocente: uuid().notNull(),
    /** El mismo docente puede tener un rol distinto en cada cátedra. */
    rol: text()
  },
  (t) => [
    primaryKey({ name: "catedra_docente_pkey", columns: [t.codigoCatedra, t.codigoDocente] }),
    foreignKey({
      name: "catedra_docente_codigo_catedra_fkey",
      columns: [t.codigoCatedra],
      foreignColumns: [catedra.codigo]
    }).onDelete("cascade"),
    foreignKey({
      name: "catedra_docente_codigo_docente_fkey",
      columns: [t.codigoDocente],
      foreignColumns: [docente.codigo]
    }),
    foreignKey({
      name: "catedra_docente_rol_fkey",
      columns: [t.rol],
      foreignColumns: [prioridadRol.rol]
    }).onUpdate("cascade"),
    index("catedra_docente_codigo_docente_idx").on(t.codigoDocente)
  ]
);

export const prioridadRol = snakeCase.table(
  "prioridad_rol",
  {
    rol: text().primaryKey(),
    prioridad: integer().notNull()
  },
  () => [check("prioridad_rol_prioridad_check", sql`((prioridad >= 1) AND (prioridad <= 10))`)]
);

const puntaje = () => numeric({ precision: 2, scale: 1, mode: "number" }).notNull();

const COLUMNAS_PUNTAJE = [
  "acepta_critica",
  "asistencia",
  "buen_trato",
  "claridad",
  "clase_organizada",
  "cumple_horarios",
  "fomenta_participacion",
  "panorama_amplio",
  "responde_mails"
];

/** A pesar del nombre, guarda todas las calificaciones, no solo las que vienen de Dolly. */
export const calificacionDolly = snakeCase.table(
  "calificacion_dolly",
  {
    codigo: integer().primaryKey().generatedByDefaultAsIdentity(),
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
    fechaCreacion: timestamp({ withTimezone: true, mode: "string" }).defaultNow()
  },
  (t) => [
    foreignKey({
      name: "calificacion_dolly_codigo_docente_fkey",
      columns: [t.codigoDocente],
      foreignColumns: [docente.codigo]
    }),
    index("calificacion_dolly_codigo_docente_idx").on(t.codigoDocente),
    /*
     * El texto tiene que ser idéntico al que devuelve Postgres para que drizzle-kit no los recree.
     */
    ...COLUMNAS_PUNTAJE.map((columna) =>
      check(
        `calificacion_dolly_${columna}_check`,
        sql.raw(`((${columna} >= (1)::numeric) AND (${columna} <= (5)::numeric))`)
      )
    )
  ]
);

export const comentario = snakeCase.table(
  "comentario",
  {
    codigo: integer().primaryKey().generatedByDefaultAsIdentity(),
    codigoDocente: uuid().notNull(),
    codigoCuatrimestre: integer().notNull(),
    contenido: text().notNull(),
    deDolly: boolean().default(false).notNull(),
    fechaCreacion: timestamp({ withTimezone: true, mode: "string" }).defaultNow(),
    codigoCalificacionDolly: integer()
  },
  (t) => [
    foreignKey({
      name: "comentario_codigo_docente_fkey",
      columns: [t.codigoDocente],
      foreignColumns: [docente.codigo]
    }),
    foreignKey({
      name: "comentario_codigo_cuatrimestre_fkey",
      columns: [t.codigoCuatrimestre],
      foreignColumns: [cuatrimestre.codigo]
    }),
    foreignKey({
      name: "comentario_codigo_calificacion_dolly_fkey",
      columns: [t.codigoCalificacionDolly],
      foreignColumns: [calificacionDolly.codigo]
    }).onDelete("set null"),
    unique("comentario_codigo_calificacion_dolly_key").on(t.codigoCalificacionDolly),
    index("comentario_docente_cuatrimestre_idx").on(
      t.codigoDocente,
      t.codigoCuatrimestre.desc().nullsLast(),
      t.codigo.desc().nullsLast()
    )
  ]
);

export const resumenCalificacionesDocente = snakeCase.table(
  "resumen_calificaciones_docente",
  {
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
  },
  (t) => [
    foreignKey({
      name: "resumen_calificaciones_docente_codigo_docente_fkey",
      columns: [t.codigoDocente],
      foreignColumns: [docente.codigo]
    }).onDelete("cascade")
  ]
);

/* Las vistas las crean las migraciones escritas a mano, por eso drizzle-kit no las gestiona. */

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
