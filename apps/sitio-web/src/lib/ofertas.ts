import { type Metadata, parsearMetadata } from "@fiuba-reviews/parser-siu";
import { normalizar } from "./utils";

type MetadataCuatrimestre = Metadata & { cuatrimestre: { numero: 1 | 2 } };

const MENSAJE_OFERTA_NO_RECONOCIDA =
  "No reconocemos esto como la oferta del SIU. Copiá la página entera, incluido el encabezado con tu carrera.";

const MENSAJE_OFERTA_VERANO =
  "Es la oferta de los cursos de verano. Solo recibimos las de los cuatrimestres.";

export function leerMetadataOferta(
  contenido: string
): { metadata: MetadataCuatrimestre } | { error: string } {
  const periodos = parsearMetadata(contenido);
  const metadata = periodos.find(
    (m): m is MetadataCuatrimestre => m.cuatrimestre.numero !== "verano"
  );

  if (metadata) {
    return { metadata };
  }
  return { error: periodos.length > 0 ? MENSAJE_OFERTA_VERANO : MENSAJE_OFERTA_NO_RECONOCIDA };
}

export function buscarCarrera<T extends { nombre: string }>(carreras: T[], nombre: string) {
  const buscado = normalizar(nombre);
  return carreras.find((c) => normalizar(c.nombre) === buscado);
}
