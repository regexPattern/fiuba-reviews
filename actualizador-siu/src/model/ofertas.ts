import type { Comision, Docente, Oferta } from "@fiuba-reviews/parser-siu";
import { normalizarNombre } from "./nombres";

const CODIGOS_EXCLUIDOS = new Set([
  "TA018",
  "TA019",
  "TA052",
  "TA053",
  "TA076",
  "TA122",
  "TA125",
  "TA170",
  "TA207",
  "TA208",
  "TC002"
]);

export type Cuatrimestre = { numero: 1 | 2; anio: number };

/** Comisión tal como la ve una carrera. Otra carrera puede ver la misma con otros docentes. */
export type ComisionOfertada = Comision & { carrera: string };

export type OfertaMateria = {
  codigo: string;
  nombre: string;
  cuatrimestre: Cuatrimestre;
  /** Carreras cuyas ofertas del cuatrimestre incluyen la materia. */
  carreras: string[];
  comisiones: ComisionOfertada[];
};

/**
 * Grupo de docentes que dan la materia juntos. Se identifica por sus docentes y no por el nombre
 * de la comisión, que puede cambiar según la carrera.
 */
export type Catedra = {
  docentes: Docente[];
  comisiones: string[];
  /** Carreras en las que se ofrece la cátedra. */
  carreras: string[];
};

/**
 * Cómo se armó la oferta de una materia a partir de las de cada carrera:
 * - `oferta-mas-reciente`: una sola carrera la ofrece en el cuatrimestre más reciente.
 * - `coincidentes`: varias carreras la ofrecen con las mismas cátedras.
 * - `union`: cada carrera ve cátedras distintas y se juntan.
 * - `discrepancias`: alguna comisión tiene docentes distintos según la carrera.
 */
export type Resolucion = "oferta-mas-reciente" | "coincidentes" | "union" | "discrepancias";

export type MateriaOfertada = OfertaMateria & { catedras: Catedra[]; resolucion: Resolucion };

/** Materia como se le manda al cliente, sin las comisiones crudas. */
export type MateriaListada = Omit<MateriaOfertada, "comisiones">;

/** Devuelve un número negativo si `a` es anterior a `b`, positivo si es posterior o 0. */
export function compararCuatrimestres(a: Cuatrimestre, b: Cuatrimestre) {
  return a.anio - b.anio || a.numero - b.numero;
}

/** Formatea un período como `1C2026`, o `verano 2027` para los cursos de verano. */
export function formatearCuatrimestre({
  numero,
  anio
}: {
  numero: number | "verano";
  anio: number;
}) {
  return numero === "verano" ? `verano ${anio}` : `${numero}C${anio}`;
}

/**
 * Devuelve la oferta más reciente de cada materia. El SIU le muestra a cada carrera solo las
 * comisiones abiertas para sus alumnos, así que las de un mismo cuatrimestre se juntan, cada una
 * con su carrera. Los cursos de verano se descartan.
 */
export function unificarOfertas(ofertas: Oferta[]): OfertaMateria[] {
  const materias = new Map<string, OfertaMateria>();

  for (const oferta of ofertas) {
    const { numero, anio } = oferta.cuatrimestre;
    if (numero === "verano") continue;
    const cuatrimestre = { numero, anio };

    for (const materia of oferta.materias) {
      if (CODIGOS_EXCLUIDOS.has(materia.codigo)) continue;
      const actual = materias.get(materia.codigo);
      const orden = actual ? compararCuatrimestres(cuatrimestre, actual.cuatrimestre) : 1;
      if (orden < 0) continue;

      const unificada: OfertaMateria =
        actual && orden === 0
          ? actual
          : {
              codigo: materia.codigo,
              nombre: materia.nombre,
              cuatrimestre,
              carreras: [],
              comisiones: []
            };
      materias.set(materia.codigo, unificada);

      agregarSinRepetir(unificada.carreras, oferta.carrera);
      for (const comision of materia.comisiones.map(juntarSubcomisiones)) {
        unificada.comisiones.push({ ...quitarCoordinadores(comision), carrera: oferta.carrera });
      }
    }
  }

  return [...materias.values()].toSorted((a, b) => a.codigo.localeCompare(b.codigo));
}

/** Oferta de una carrera para un cuatrimestre, con lo que aporta a la unificación. */
export type AporteOferta = {
  carrera: string;
  cuatrimestre: Cuatrimestre;
  /** Materias de la unificación que salen de esta oferta. */
  materias: number;
};

/**
 * Cuenta cuántas materias de la unificación aporta cada oferta leída. Las que aportan cero
 * quedaron tapadas: de todas sus materias hay una oferta más nueva.
 */
export function contarMateriasPorOferta(
  leidas: { carrera: string; cuatrimestre: Cuatrimestre }[],
  materias: OfertaMateria[]
): AporteOferta[] {
  const clave = ({ carrera, cuatrimestre }: { carrera: string; cuatrimestre: Cuatrimestre }) =>
    `${carrera}\n${cuatrimestre.anio}\n${cuatrimestre.numero}`;
  const aportes = new Map<string, AporteOferta>();

  for (const leida of leidas) {
    if (!aportes.has(clave(leida))) aportes.set(clave(leida), { ...leida, materias: 0 });
  }
  for (const materia of materias) {
    for (const carrera of materia.carreras) {
      const aporte = aportes.get(clave({ carrera, cuatrimestre: materia.cuatrimestre }));
      if (aporte) aporte.materias++;
    }
  }

  return [...aportes.values()];
}

/**
 * Junta en la comisión los docentes y las clases de sus subcomisiones. Las subcomisiones son la
 * teórica común y las variantes de práctica de una misma cátedra (`CURSO 09A` y `CURSO 09B` de
 * `CURSO 09 - PASTOR`), no cátedras aparte.
 */
export function juntarSubcomisiones(comision: Comision): Comision {
  return {
    nombre: comision.nombre,
    docentes: [...comision.docentes, ...comision.subcomisiones.flatMap((s) => s.docentes)],
    clases: [...comision.clases, ...comision.subcomisiones.flatMap((s) => s.clases)],
    subcomisiones: []
  };
}

/**
 * Quita a los docentes que en la comisión solo figuran como coordinadores. En las materias con
 * muchos cursos, el SIU carga al coordinador en todas las comisiones aunque dé clase en una sola,
 * y quedaría en todas las cátedras.
 */
export function quitarCoordinadores(comision: Comision): Comision {
  const conOtroRol = new Set(
    comision.docentes.filter((d) => !esCoordinador(d)).map((d) => normalizarNombre(d.nombre))
  );
  const quedaEnLaCatedra = (d: Docente) =>
    !esCoordinador(d) || conOtroRol.has(normalizarNombre(d.nombre));
  const docentes = comision.docentes.filter(quedaEnLaCatedra);
  return docentes.length === comision.docentes.length ? comision : { ...comision, docentes };
}

function esCoordinador(docente: Docente) {
  return /^coordinador/i.test(docente.rol ?? "");
}

/**
 * Indica si los alumnos cursan en la comisión. Las de condicionales son para rendir y las arman
 * docentes de varias cátedras, así que no forman una cátedra.
 */
function esComisionDeCursada(comision: Comision) {
  return !/condicional/i.test(comision.nombre);
}

/** Devuelve cómo se armó la oferta de la materia a partir de las comisiones de cada carrera. */
export function determinarResolucion(materia: OfertaMateria): Resolucion {
  if (materia.carreras.length === 1) return "oferta-mas-reciente";

  const comisiones = materia.comisiones.filter(formaCatedra);

  const firmasPorNombre = new Map<string, string>();
  for (const comision of comisiones) {
    const firma = firmarDocentes(comision.docentes);
    const anterior = firmasPorNombre.get(comision.nombre);
    if (anterior !== undefined && anterior !== firma) return "discrepancias";
    firmasPorNombre.set(comision.nombre, firma);
  }

  const catedrasPorCarrera = materia.carreras.map((carrera) =>
    [
      ...new Set(
        comisiones.filter((c) => c.carrera === carrera).map((c) => firmarDocentes(c.docentes))
      )
    ]
      .toSorted()
      .join("\n\n")
  );
  return new Set(catedrasPorCarrera).size === 1 ? "coincidentes" : "union";
}

function formaCatedra(comision: Comision) {
  return esComisionDeCursada(comision) && comision.docentes.length > 0;
}

/**
 * Agrupa en una cátedra las comisiones de cursada que tienen los mismos docentes, como los turnos
 * de una misma cátedra en distintos días o la misma cátedra bajo otro nombre en otra carrera. Una
 * comisión con docentes distintos según la carrera da una cátedra por cada conjunto de docentes,
 * porque las ofertas de cada carrera pueden haberse capturado en otro momento y no se sabe cuál
 * está al día. Las comisiones sin docentes se descartan.
 */
export function agruparCatedras(comisiones: ComisionOfertada[]): Catedra[] {
  const catedras = new Map<string, Catedra>();

  for (const comision of comisiones) {
    if (!formaCatedra(comision)) continue;

    const docentes = comision.docentes.filter(
      (docente, i) =>
        comision.docentes.findIndex(
          (d) => normalizarNombre(d.nombre) === normalizarNombre(docente.nombre)
        ) === i
    );
    const firma = firmarDocentes(docentes);
    const catedra = catedras.get(firma);

    if (catedra) {
      agregarSinRepetir(catedra.comisiones, comision.nombre);
      agregarSinRepetir(catedra.carreras, comision.carrera);
    } else {
      catedras.set(firma, {
        docentes,
        comisiones: [comision.nombre],
        carreras: [comision.carrera]
      });
    }
  }

  return [...catedras.values()];
}

function agregarSinRepetir(lista: string[], valor: string) {
  if (!lista.includes(valor)) lista.push(valor);
}

/** Devuelve una clave del conjunto de docentes, sin repetidos y sin importar el orden. */
function firmarDocentes(docentes: Docente[]) {
  return [...new Set(docentes.map((d) => normalizarNombre(d.nombre)))].toSorted().join("\n");
}
