import { z } from "zod";
import { diaSemana, sede } from "@fiuba-reviews/db/schema";

export const schemasApi = z.registry<{ id: string }>();

const SchemaHora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

const SchemaCuatrimestre = z
  .object({
    numero: z.int().min(1).max(2).describe("1 o 2. Los cursos de verano no son cuatrimestres."),
    anio: z.int().min(1000).max(9999).describe("Año, con cuatro dígitos.")
  })
  .describe("Período lectivo de la facultad.")
  .register(schemasApi, { id: "Cuatrimestre" });

const SchemaClase = z
  .object({
    dia: z.enum(diaSemana.enumValues).describe("Día de la semana, en minúscula y sin tildes."),
    inicio: SchemaHora.describe("Hora de inicio en Buenos Aires, como `HH:MM` de 24 horas."),
    fin: SchemaHora.describe("Hora de fin en Buenos Aires, como `HH:MM` de 24 horas."),
    asincronica: z
      .boolean()
      .describe(
        "Con `true`, la clase es asincrónica: no hay que asistir en ese día y horario, aunque el SIU los publique igual."
      ),
    sede: z
      .enum(sede.enumValues)
      .optional()
      .describe(
        "Dónde se dicta: en la sede Paseo Colón, en la sede Las Heras o de forma virtual. Si falta, no sabemos dónde se dicta."
      )
  })
  .describe("Encuentro semanal de una comisión.")
  .register(schemasApi, { id: "Clase" });

const SchemaComision = z
  .object({
    clases: z
      .array(SchemaClase)
      .min(1)
      .describe("Clases de la comisión, ordenadas por día (de lunes a domingo) y hora de inicio.")
  })
  .describe(
    "Todas las clases que tiene quien cursa en la comisión. Cuando el SIU divide una comisión en una teórica común y varias prácticas con distintos horarios, hay una por cada práctica, con la teórica incluida."
  )
  .register(schemasApi, { id: "Comision" });

const SchemaCatedra = z
  .object({
    nombre: z
      .string()
      .describe(
        "Nombre con el que figura la cátedra en FIUBA Reviews: los nombres cortos de sus docentes, unidos por guiones."
      ),
    comisiones: z
      .array(SchemaComision)
      .min(1)
      .optional()
      .describe(
        "Comisiones de la cátedra en el cuatrimestre de `ultimaActualizacion`, solo las que tienen horarios conocidos. Si hay más de una, son alternativas: cada estudiante cursa en una sola. Las que tienen las mismas clases aparecen una sola vez. Si falta, no conocemos los horarios de la cátedra."
      )
  })
  .describe(
    "Grupo de docentes que dictan juntos una materia. Puede tener varias comisiones. Si cambia un docente, es otra cátedra y cambia el nombre."
  )
  .register(schemasApi, { id: "Catedra" });

const SchemaMateria = z
  .object({
    codigo: z.string().describe("Código de la materia en la facultad."),
    nombre: z.string().describe("Nombre de la materia.")
  })
  .describe("Materia de un plan de estudios vigente.")
  .register(schemasApi, { id: "Materia" });

export const SchemaCatedrasMateria = z
  .object({
    materia: SchemaMateria,
    ultimaActualizacion: SchemaCuatrimestre.nullable().describe(
      "Cuatrimestre de la última oferta del SIU con la que se actualizó la materia. Todas las comisiones y los horarios de la respuesta son de ese cuatrimestre. Cada materia se actualiza por separado, así que puede ser anterior al cuatrimestre en curso. Es `null` si la materia todavía no apareció en ninguna oferta: en ese caso se listan las cátedras de sus materias equivalentes de planes anteriores, sin horarios."
    ),
    catedras: z
      .array(SchemaCatedra)
      .describe(
        "Cátedras de la materia, ordenadas alfabéticamente. Son las mismas que muestra el sitio. La lista está vacía si todavía no conocemos ninguna."
      )
  })
  .describe("Cátedras de una materia, con sus comisiones y horarios.")
  .register(schemasApi, { id: "CatedrasMateria" });

export const SchemaError = z
  .object({ error: z.string().describe("Explicación del error, pensada para personas.") })
  .register(schemasApi, { id: "Error" });

export type Clase = z.infer<typeof SchemaClase>;
export type Catedra = z.infer<typeof SchemaCatedra>;
export type CatedrasMateria = z.infer<typeof SchemaCatedrasMateria>;
export type ErrorApi = z.infer<typeof SchemaError>;
