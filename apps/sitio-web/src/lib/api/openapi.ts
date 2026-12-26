import { z } from "zod";
import { MATERIA_INEXISTENTE } from "./catedras";
import { type CatedrasMateria, schemasApi } from "./schemas";

const DESCRIPCION = `
Las cátedras de cada materia de la Facultad de Ingeniería de la Universidad de Buenos Aires (FIUBA), con los horarios que publica el SIU, el sistema de inscripciones de la facultad. Son las mismas cátedras que muestra [FIUBA Reviews](https://fiuba-reviews.regexpattern.dev).

La API es pública y de solo lectura. No hace falta autenticarse y se puede consultar desde el navegador en cualquier sitio.

## Cátedras y comisiones

Una **comisión** es la unidad en la que el SIU publica el dictado de una materia, con sus docentes y horarios. Es a lo que se inscriben los estudiantes.

Una **cátedra** es un grupo de docentes que dictan juntos una materia. El SIU no las publica: FIUBA Reviews las deduce de los docentes de cada comisión, así que una cátedra puede tener varias comisiones.

## Datos incompletos

Los horarios salen de las ofertas del SIU que envían los estudiantes, y no siempre están completos. Cuando no hay un dato opcional, el campo se omite: nunca viene en \`null\` ni como una lista vacía. La descripción de cada campo aclara qué significa que falte.
`.trim();

export const EJEMPLO_CON_HORARIOS: CatedrasMateria = {
  materia: { codigo: "CB001", nombre: "Análisis Matemático II" },
  ultimaActualizacion: { numero: 2, anio: 2026 },
  catedras: [
    {
      nombre: "González-Amoreo",
      comisiones: [
        {
          clases: [
            {
              dia: "lunes",
              inicio: "18:00",
              fin: "20:00",
              asincronica: false,
              sede: "paseo-colon"
            },
            { dia: "miercoles", inicio: "18:00", fin: "20:00", asincronica: false },
            { dia: "viernes", inicio: "18:00", fin: "20:00", asincronica: true, sede: "virtual" }
          ]
        },
        {
          clases: [
            { dia: "sabado", inicio: "09:00", fin: "13:00", asincronica: false, sede: "las-heras" }
          ]
        }
      ]
    },
    { nombre: "Petrovich" }
  ]
};

export const EJEMPLO_SIN_OFERTA: CatedrasMateria = {
  materia: { codigo: "CB040", nombre: "Química Básica" },
  ultimaActualizacion: null,
  catedras: [{ nombre: "González-Amoreo" }, { nombre: "Petrovich" }]
};

export function crearDocumentoOpenApi(baseUrl: string) {
  return {
    openapi: "3.1.0",
    info: { title: "API de FIUBA Reviews", version: "1.0.0", description: DESCRIPCION },
    servers: [{ url: baseUrl }],
    security: [],
    tags: [{ name: "Materias", description: "Las materias de los planes de estudio vigentes." }],
    paths: {
      "/api/v1/materias/{codigo}/catedras": {
        get: {
          operationId: "listarCatedrasMateria",
          tags: ["Materias"],
          summary: "Listar las cátedras de una materia y sus horarios",
          description:
            "Devuelve las cátedras de la materia, ordenadas alfabéticamente, con las comisiones y los horarios que se conocen de cada una. `ultimaActualizacion` indica de qué cuatrimestre son.",
          parameters: [
            {
              name: "codigo",
              in: "path",
              required: true,
              description:
                "Código de la materia en un plan de estudios vigente. Distingue mayúsculas de minúsculas.",
              schema: { type: "string" },
              example: "CB001"
            }
          ],
          responses: {
            200: {
              description: "Las cátedras de la materia.",
              content: {
                "application/json": {
                  schema: { $ref: rutaSchema("CatedrasMateria") },
                  examples: {
                    conHorarios: {
                      summary: "Materia con horarios, aunque incompletos",
                      value: EJEMPLO_CON_HORARIOS
                    },
                    sinOferta: {
                      summary: "Materia que todavía no apareció en ninguna oferta",
                      value: EJEMPLO_SIN_OFERTA
                    }
                  }
                }
              }
            },
            404: {
              description: "No existe ninguna materia con ese código en los planes vigentes.",
              content: {
                "application/json": {
                  schema: { $ref: rutaSchema("Error") },
                  example: MATERIA_INEXISTENTE
                }
              }
            }
          }
        }
      }
    },
    components: { schemas: crearSchemas() }
  };
}

function rutaSchema(id: string) {
  return `#/components/schemas/${id}`;
}

function crearSchemas() {
  const { schemas } = z.toJSONSchema(schemasApi, {
    uri: rutaSchema,
    // Con `output`, Zod prohíbe las propiedades extra y sumar un campo rompería a los clientes.
    io: "input"
  });

  // Zod le pone a cada uno un `$id` con fragmento, que JSON Schema 2020-12 no admite.
  return Object.fromEntries(
    Object.entries(schemas).map(([id, { $id: _id, $schema: _schema, ...schema }]) => [id, schema])
  );
}
