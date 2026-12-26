import {
  type Materia,
  type Metadata,
  type Oferta,
  parsearOfertas
} from "@fiuba-reviews/parser-siu";
import { type Cuatrimestre, esPosterior } from "./cuatrimestres";
import { normalizar } from "./utils";

type ConCuatrimestre = { cuatrimestre: { numero: 1 | 2 } };
type MetadataCuatrimestre = Metadata & ConCuatrimestre;
type OfertaCuatrimestre = Oferta & ConCuatrimestre;

type MateriaPlan = { codigo: string; nombre: string };

const MENSAJE_OFERTA_NO_RECONOCIDA =
  "No reconocemos esto como la oferta del SIU. Copiá la página entera, incluido el encabezado con tu carrera.";

const MENSAJE_OFERTA_VERANO =
  "Es la oferta de los cursos de verano. Solo recibimos las de los cuatrimestres.";

const MENSAJE_OFERTA_SIN_MATERIAS =
  "La oferta no tiene ninguna materia. Fijate que no haya filtros puestos en el SIU y copiá la página entera.";

export function leerMetadataOferta(
  contenido: string
): { metadata: MetadataCuatrimestre; materias: Materia[] } | { error: string } {
  const ofertas = parsearOfertas(contenido);
  if (ofertas.length === 0) {
    return { error: MENSAJE_OFERTA_NO_RECONOCIDA };
  }

  const deCuatrimestres = ofertas.filter(esDeCuatrimestre);
  if (deCuatrimestres.length === 0) {
    return { error: MENSAJE_OFERTA_VERANO };
  }

  const conMaterias = deCuatrimestres.filter((o) => o.materias.length > 0);
  if (conMaterias.length === 0) {
    return { error: MENSAJE_OFERTA_SIN_MATERIAS };
  }

  const { materias, ...metadata } = conMaterias.reduce((ultima, oferta) =>
    esPosterior(oferta.cuatrimestre, ultima.cuatrimestre) ? oferta : ultima
  );
  return { metadata, materias };
}

function esDeCuatrimestre(oferta: Oferta): oferta is OfertaCuatrimestre {
  return oferta.cuatrimestre.numero !== "verano";
}

export function buscarCarrera<T extends { nombre: string }>(carreras: T[], nombre: string) {
  const buscado = normalizar(nombre);
  return carreras.find((c) => normalizar(c.nombre) === buscado);
}

/** Compara lo parseado y no el texto, porque el encabezado cambia con cada carrera y cada envío. */
export function buscarOfertaIdentica(
  materias: Materia[],
  recibidas: { carrera: string; contenido: string }[]
): { carrera: string; cuatrimestre: Cuatrimestre } | null {
  const buscada = firmaMaterias(materias);

  for (const { carrera, contenido } of recibidas) {
    const identica = parsearOfertas(contenido)
      .filter(esDeCuatrimestre)
      .find((o) => firmaMaterias(o.materias) === buscada);

    if (identica) {
      return { carrera, cuatrimestre: identica.cuatrimestre };
    }
  }
  return null;
}

function firmaMaterias(materias: Materia[]) {
  return materias
    .map(({ codigo, comisiones }) => {
      const firmasComisiones = comisiones.map((c) => JSON.stringify(c)).toSorted();
      return JSON.stringify([codigo, firmasComisiones]);
    })
    .toSorted()
    .join("\n");
}

export function tieneMateriasDelPlan(materias: Materia[], materiasPlan: MateriaPlan[]) {
  const codigos = new Set(materiasPlan.map((m) => m.codigo));
  const nombresNoIdentificadas = new Set(
    materiasPlan.filter((m) => esNoIdentificada(m.codigo)).map((m) => normalizar(m.nombre))
  );

  return materias.some(
    (m) => codigos.has(m.codigo) || nombresNoIdentificadas.has(normalizar(m.nombre))
  );
}

function esNoIdentificada(codigo: string) {
  return /^XX\d{3}$/.test(codigo);
}
