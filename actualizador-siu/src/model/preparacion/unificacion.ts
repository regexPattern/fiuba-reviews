import type { Comision, Docente, Oferta } from "@fiuba-reviews/parser-siu";
import { normalizarNombre } from "@/model/nombres";
import {
  type Catedra,
  type ComisionOfertada,
  type Cuatrimestre,
  type OfertaMateria,
  type Resolucion,
  compararCuatrimestres
} from "@/model/ofertas";

// oxfmt-ignore
const CODIGOS_MATERIAS_EXCLUIDAS = new Set([
  "TA018", // Tesis de Ingeniería Industrial
  "TA019", // Trabajo Profesional de Ingeniería Industrial
  "TA052", // Tesis de Ingeniería Informática
  "TA053", // Trabajo Profesional de Ingeniería Informática
  "TA076", // Trabajo Profesional de Ingeniería Civil
  "TA122", // Trabajo Integrador Final de Ingeniería en Petróleo I
  "TA125", // Trabajo Integrador Final de Ingeniería en Petróleo II
  "TA170", // Trabajo Profesional de Ingeniería Química
  "TA207", // Trabajo Profesional de Ingeniería Mecánica
  "TA208", // Tesis de Ingeniería Mecánica
  "TC002"  // Legislación y Ejercicio Profesional
]);

export type OfertaCuatrimestral = Oferta & { cuatrimestre: Cuatrimestre };

export function esCuatrimestral(oferta: Oferta): oferta is OfertaCuatrimestral {
  return oferta.cuatrimestre.numero !== "verano";
}

export function unificarOfertas(ofertas: OfertaCuatrimestral[]): OfertaMateria[] {
  const materias = new Map<string, OfertaMateria>();

  for (const oferta of ofertas) {
    const { numero, anio } = oferta.cuatrimestre;
    const cuatrimestre = { numero, anio };

    for (const materia of oferta.materias) {
      if (CODIGOS_MATERIAS_EXCLUIDAS.has(materia.codigo)) {
        continue;
      }
      const actual = materias.get(materia.codigo);
      const orden = actual ? compararCuatrimestres(cuatrimestre, actual.cuatrimestre) : 1;
      if (orden < 0) {
        continue;
      }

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
      for (const comision of materia.comisiones.map(unificarSubcomisiones)) {
        unificada.comisiones.push({ ...quitarCoordinadores(comision), carrera: oferta.carrera });
      }
    }
  }

  return [...materias.values()].toSorted((a, b) => a.codigo.localeCompare(b.codigo));
}

function agregarSinRepetir(lista: string[], valor: string) {
  if (!lista.includes(valor)) {
    lista.push(valor);
  }
}

export function unificarSubcomisiones(comision: Comision): Comision {
  return {
    nombre: comision.nombre,
    docentes: [...comision.docentes, ...comision.subcomisiones.flatMap((s) => s.docentes)],
    clases: [...comision.clases, ...comision.subcomisiones.flatMap((s) => s.clases)],
    subcomisiones: []
  };
}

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

export function agruparCatedras(comisiones: ComisionOfertada[]): Catedra[] {
  const catedras = new Map<string, Catedra>();

  for (const comision of comisiones) {
    if (!formaCatedra(comision)) {
      continue;
    }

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

function formaCatedra(comision: Comision) {
  return esComisionDeCursada(comision) && comision.docentes.length > 0;
}

function esComisionDeCursada(comision: Comision) {
  return !/condicional/i.test(comision.nombre);
}

function firmarDocentes(docentes: Docente[]) {
  return [...new Set(docentes.map((d) => normalizarNombre(d.nombre)))].toSorted().join("\n");
}

export function determinarResolucion(materia: OfertaMateria): Resolucion {
  if (materia.carreras.length === 1) {
    return "oferta-mas-reciente";
  }

  const comisiones = materia.comisiones.filter(formaCatedra);

  const firmasPorNombre = new Map<string, string>();
  for (const comision of comisiones) {
    const firma = firmarDocentes(comision.docentes);
    const anterior = firmasPorNombre.get(comision.nombre);
    if (anterior !== undefined && anterior !== firma) {
      return "discrepancias";
    }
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

export type AporteOferta = {
  carrera: string;
  cuatrimestre: Cuatrimestre;
  materias: number;
};

export function contarMateriasPorOferta(
  ofertas: OfertaCuatrimestral[],
  materias: OfertaMateria[]
): AporteOferta[] {
  const clave = ({ carrera, cuatrimestre }: { carrera: string; cuatrimestre: Cuatrimestre }) =>
    `${carrera}\n${cuatrimestre.anio}\n${cuatrimestre.numero}`;
  const aportes = new Map<string, AporteOferta>();

  for (const {
    carrera,
    cuatrimestre: { numero, anio }
  } of ofertas) {
    const leida = { carrera, cuatrimestre: { numero, anio } };
    if (!aportes.has(clave(leida))) {
      aportes.set(clave(leida), { ...leida, materias: 0 });
    }
  }
  for (const materia of materias) {
    for (const carrera of materia.carreras) {
      const aporte = aportes.get(clave({ carrera, cuatrimestre: materia.cuatrimestre }));
      if (aporte) {
        aporte.materias++;
      }
    }
  }

  return [...aportes.values()];
}
