import { z } from "zod";
import { diaSemana, sede } from "@fiuba-reviews/db/schema";

export const schemasApi = z.registry<{ id: string }>();

const SchemaHora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

const SchemaCuatrimestre = z
  .object({
    numero: z
      .int()
      .min(1)
      .max(2)
      .describe("El número de cuatrimestre es 1 o 2. Los cursos de verano quedan fuera."),
    anio: z.int().min(1000).max(9999).describe("Año de cuatro dígitos.")
  })
  .describe("Período lectivo de la facultad.")
  .register(schemasApi, { id: "Cuatrimestre" });

const SchemaClase = z
  .object({
    dia: z.enum(diaSemana.enumValues).describe("Día de la semana, en minúscula y sin tildes."),
    inicio: SchemaHora.describe("Hora de inicio en Buenos Aires, en formato de 24 horas `HH:MM`."),
    fin: SchemaHora.describe("Hora de fin en Buenos Aires, en formato de 24 horas `HH:MM`."),
    asincronica: z
      .boolean()
      .describe(
        "Si vale `true`, la clase es asincrónica. No hace falta asistir el día y a la hora que publica el SIU."
      ),
    sede: z
      .enum(sede.enumValues)
      .optional()
      .describe(
        "La clase puede ser virtual o dictarse en Paseo Colón o Las Heras. Si falta este campo, desconocemos la sede."
      )
  })
  .describe("Encuentro semanal de una comisión.")
  .register(schemasApi, { id: "Clase" });

const SchemaComision = z
  .object({
    clases: z
      .array(SchemaClase)
      .min(1)
      .describe("La lista ordena las clases por día, de lunes a domingo, y por hora de inicio.")
  })
  .describe(
    "Cada comisión incluye todas las clases que cursa el estudiante. Si el SIU publica una teórica común y varias prácticas con horarios distintos, la API devuelve una comisión por práctica. Cada una incluye la teórica."
  )
  .register(schemasApi, { id: "Comision" });

const SchemaCatedra = z
  .object({
    nombre: z
      .string()
      .describe(
        "FIUBA Reviews forma el nombre de la cátedra uniendo los nombres cortos de sus docentes con guiones."
      ),
    comisiones: z
      .array(SchemaComision)
      .min(1)
      .optional()
      .describe(
        "La lista incluye solo las comisiones con horarios conocidos del cuatrimestre que indica `ultimaActualizacion`. Cada estudiante elige una sola comisión. Si varias tienen las mismas clases, aparecen una sola vez. Si falta el campo, desconocemos los horarios de la cátedra."
      )
  })
  .describe(
    "Una cátedra reúne a los docentes que dictan juntos una materia. Puede tener varias comisiones. Si cambia un docente, es otra cátedra y cambia el nombre."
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
      "Indica el cuatrimestre de la última oferta del SIU aplicada a esta materia. Todas las comisiones y los horarios corresponden a ese cuatrimestre. Como cada materia se actualiza por separado, los datos pueden ser de un cuatrimestre anterior. Si la materia todavía no apareció en una oferta, el valor es `null`. En ese caso, la API devuelve las cátedras de sus equivalencias de planes anteriores sin horarios."
    ),
    catedras: z
      .array(SchemaCatedra)
      .describe(
        "La lista incluye las mismas cátedras que muestra el sitio, en orden alfabético. Si todavía no conocemos ninguna, la lista está vacía."
      )
  })
  .describe("Cátedras de una materia, con sus comisiones y horarios.")
  .register(schemasApi, { id: "CatedrasMateria" });

export const SchemaError = z
  .object({ error: z.string().describe("El mensaje explica el error en español.") })
  .register(schemasApi, { id: "Error" });

export type Clase = z.infer<typeof SchemaClase>;
export type Catedra = z.infer<typeof SchemaCatedra>;
export type CatedrasMateria = z.infer<typeof SchemaCatedrasMateria>;
export type ErrorApi = z.infer<typeof SchemaError>;
