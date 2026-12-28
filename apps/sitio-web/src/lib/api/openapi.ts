import { z } from "zod";
import { MATERIA_INEXISTENTE } from "./catedras";
import { type CatedrasMateria, schemasApi } from "./schemas";

const DESCRIPCION = `
La API de [FIUBA Reviews](https://fiuba-reviews.regexpattern.dev) devuelve las cátedras de cada materia de la Facultad de Ingeniería de la Universidad de Buenos Aires. Incluye los horarios que publica el SIU, el sistema de inscripciones de la facultad.

La API es pública y de solo lectura. Podés consultarla desde el navegador en cualquier sitio sin autenticarte.

## Cátedras y comisiones

Los estudiantes se inscriben en una comisión de una materia. El SIU publica los docentes y los horarios de cada comisión.

Una cátedra reúne a los docentes que dictan juntos una materia. FIUBA Reviews agrupa en una sola cátedra las comisiones que tienen exactamente los mismos docentes.

## Datos incompletos

Los estudiantes envían las ofertas del SIU y a veces faltan horarios o sedes. Cuando falta un dato opcional, la API omite el campo. Nunca devuelve un campo opcional con el valor \`null\` ni con una lista vacía. La descripción de cada campo explica qué significa su ausencia.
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
            "La respuesta enumera las cátedras en orden alfabético. Incluye las comisiones con horarios conocidos. El campo `ultimaActualizacion` indica a qué cuatrimestre corresponden.",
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
                      summary: "Materia con horarios incompletos",
                      value: EJEMPLO_CON_HORARIOS
                    },
                    sinOferta: {
                      summary: "Materia sin oferta",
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
    // Con `output`, Zod rechaza campos nuevos que los clientes aún no conocen.
    io: "input"
  });

  // Zod agrega un fragmento a cada `$id`. JSON Schema 2020-12 no lo admite.
  return Object.fromEntries(
    Object.entries(schemas).map(([id, { $id: _id, $schema: _schema, ...schema }]) => [id, schema])
  );
}
