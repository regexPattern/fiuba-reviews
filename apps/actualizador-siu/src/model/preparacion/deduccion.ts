import type { Comision, Docente } from "@fiuba-reviews/parser-siu";
import { normalizarNombre } from "@/model/nombres";
import {
  type AporteCarrera,
  type Catedra,
  type ComisionUnificada,
  type Deduccion,
  type ErrorLectura,
  type Resolucion,
  type VersionComision
} from "@/model/ofertas";
import { mapearRol, prioridadRol } from "@/model/roles";
import { detectarAvisos } from "./avisos";
import { claveComision, esDeCursada, firmarDocentes, motivoIdentidadDudosa } from "./comisiones";
import { buscarGrafiasDudosas, crearRepresentante, type DecisionGrafias } from "./grafias";

export type DecisionesMateria = {
  /** Índice, entre los aportes de cada carrera, del que se usa. */
  aportes: Readonly<Record<string, number>>;
  grafias: DecisionGrafias[];
};

export const SIN_DECISIONES: DecisionesMateria = { aportes: {}, grafias: [] };

export function deducirCatedras(
  aportes: AporteCarrera[],
  decisiones: DecisionesMateria
): Deduccion {
  const aportesPorCarrera = Map.groupBy(aportes, (a) => a.carrera);
  const elegidos = [...aportesPorCarrera].map(
    ([carrera, propios]) => propios[decisiones.aportes[carrera] ?? 0] ?? propios[0]!
  );
  const versiones = elegidos.flatMap(({ carrera, comisiones }) =>
    comisiones.filter(esDeCursada).map((comision) => leerVersion(carrera, comision))
  );
  const representante = crearRepresentante(
    decisiones.grafias,
    versiones.flatMap((v) => v.docentes.map((d) => d.nombre))
  );
  const comisiones = agruparVersiones(versiones, representante).map((grupo) =>
    unirVersiones(grupo, representante)
  );
  const catedras = agruparCatedras(comisiones);

  return {
    catedras,
    comisiones,
    resolucion: determinarResolucion([...aportesPorCarrera.keys()], comisiones, representante),
    grafiasDudosas: buscarGrafiasDudosas(comisiones, decisiones.grafias),
    carrerasSinElegir: [...aportesPorCarrera].flatMap(([carrera, propios]) =>
      propios.length > 1 && decisiones.aportes[carrera] === undefined ? [carrera] : []
    ),
    erroresLectura: elegidos.flatMap(buscarErroresLectura),
    avisos: detectarAvisos(comisiones, representante)
  };
}

/** Los docentes que pueden formar parte de una cátedra según cualquiera de los aportes. */
export function docentesPublicados(aportes: AporteCarrera[]): Docente[] {
  return aportes.flatMap(({ carrera, comisiones }) =>
    comisiones.filter(esDeCursada).flatMap((c) => leerVersion(carrera, c).docentes)
  );
}

type Representante = (nombre: string) => string;

/** Lo que una carrera publicó de una comisión, sin lo que no cuenta para formar cátedras. */
export function leerVersion(carrera: string, comision: Comision): VersionComision {
  const subcomisiones = comision.subcomisiones
    .filter(esDeCursada)
    .map((s) => ({ ...s, docentes: sinCoordinadores(s.docentes) }));
  const partes = [{ ...comision, docentes: sinCoordinadores(comision.docentes) }, ...subcomisiones];
  const publicados = partes.flatMap((p) => p.docentes);
  return {
    carrera,
    nombre: comision.nombre,
    campoDocentes: comision.campoDocentes,
    docentes: combinarDocentes(publicados.filter((d) => !estaPorDesignar(d))),
    clases: partes.flatMap((p) => p.clases),
    subcomisiones: subcomisiones.map((s) => ({
      ...s,
      docentes: s.docentes.filter((d) => !estaPorDesignar(d))
    })),
    porDesignar: publicados.filter(estaPorDesignar).map((d) => d.nombre)
  };
}

function sinCoordinadores(docentes: Docente[]) {
  return docentes.filter((d) => !/^coordinador/i.test(d.rol ?? ""));
}

function estaPorDesignar(docente: Docente) {
  return /\bA DESIGNAR$/.test(normalizarNombre(docente.nombre));
}

// Si no es seguro que las versiones sean de la misma comisión, unirlas podría inventar una cátedra.
function agruparVersiones(
  versiones: VersionComision[],
  representante: Representante
): VersionComision[][] {
  const porClave = Map.groupBy(versiones, (v) => claveComision(v.nombre));
  return [...porClave.values()].flatMap((grupo) =>
    motivoIdentidadDudosa(grupo, representante)
      ? [...Map.groupBy(grupo, (v) => firmarDocentes(v.docentes, representante)).values()]
      : [grupo]
  );
}

function unirVersiones(
  versiones: VersionComision[],
  representante: Representante
): ComisionUnificada {
  const docentes = combinarDocentes(
    versiones.flatMap((v) => v.docentes),
    representante
  );
  const firmas = versiones.map((v) => firmarDocentes(v.docentes, representante));
  return {
    nombre: versiones[0]!.nombre,
    docentes,
    versiones,
    tieneDiferencias: new Set(firmas.filter(Boolean)).size > 1,
    tieneVersionCompleta: firmas.includes(firmarDocentes(docentes))
  };
}

function tieneMejorRol(candidato: Docente, actual: Docente) {
  const prioridadCandidato = prioridadRol(mapearRol(candidato.rol));
  const prioridadActual = prioridadRol(mapearRol(actual.rol));
  if (prioridadCandidato !== prioridadActual) {
    return prioridadCandidato < prioridadActual;
  }
  return actual.rol === null && candidato.rol !== null;
}

function combinarDocentes(
  docentes: Docente[],
  representante: Representante = (nombre) => nombre
): Docente[] {
  const porClave = new Map<string, Docente>();
  for (const { nombre: publicado, rol } of docentes) {
    const docente = { nombre: representante(publicado), rol };
    const clave = normalizarNombre(docente.nombre);
    const actual = porClave.get(clave);
    if (!actual) {
      porClave.set(clave, docente);
    } else if (tieneMejorRol(docente, actual)) {
      porClave.set(clave, { nombre: actual.nombre, rol });
    }
  }
  return [...porClave.values()];
}

function agruparCatedras(comisiones: ComisionUnificada[]): Catedra[] {
  const catedras = new Map<string, Catedra>();
  for (const { nombre, docentes, versiones } of comisiones) {
    if (docentes.length === 0) {
      continue;
    }
    const firma = firmarDocentes(docentes);
    const previa = catedras.get(firma) ?? { docentes: [], comisiones: [], carreras: [] };
    catedras.set(firma, {
      docentes: combinarDocentes([...previa.docentes, ...docentes]),
      comisiones: unicos([...previa.comisiones, nombre]),
      carreras: unicos([...previa.carreras, ...versiones.map((v) => v.carrera)])
    });
  }
  return [...catedras.values()];
}

function determinarResolucion(
  carreras: string[],
  comisiones: ComisionUnificada[],
  representante: Representante
): Resolucion {
  if (carreras.length === 1) {
    return "unica";
  }
  const versiones = comisiones.flatMap((c) => c.versiones).filter((v) => v.docentes.length > 0);
  const equiposDe = (carrera: string, publicadas: VersionComision[]) =>
    unicos(
      publicadas
        .filter((v) => v.carrera === carrera)
        .map((v) => firmarDocentes(v.docentes, representante))
    )
      .toSorted()
      .join("\n\n");
  const hayConflicto = [...Map.groupBy(versiones, (v) => claveComision(v.nombre)).values()].some(
    (grupo) => new Set(carreras.map((c) => equiposDe(c, grupo)).filter(Boolean)).size > 1
  );
  if (hayConflicto) {
    return "conflicto";
  }
  return new Set(carreras.map((c) => equiposDe(c, versiones))).size === 1 ? "iguales" : "union";
}

function buscarErroresLectura({ carrera, comisiones }: AporteCarrera): ErrorLectura[] {
  return comisiones.filter(esDeCursada).flatMap((comision): ErrorLectura[] => {
    if (comision.subcomisiones.length === 0) {
      return comision.campoDocentes === "ausente" ? [{ carrera, comision: comision.nombre }] : [];
    }
    return comision.subcomisiones
      .filter((s) => esDeCursada(s) && s.campoDocentes === "ausente")
      .map((s) => ({ carrera, comision: comision.nombre, subcomision: s.nombre }));
  });
}

function unicos(valores: string[]) {
  return [...new Set(valores)];
}
