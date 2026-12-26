import type { ComisionUnificada } from "@/model/ofertas";
import type { Docente } from "@fiuba-reviews/parser-siu";
import { resumirMenciones } from "@/model/menciones";
import {
  CONECTORES_APELLIDOS,
  esNombreCompleto,
  normalizarNombre,
  type NombreGenerado
} from "@/model/nombres";
import { crearRepresentante, type DecisionGrafias } from "@/model/preparacion/grafias";
import { rolPrincipal, type Rol } from "@/model/roles";

export type DocenteRegistrado = {
  codigo: string;
  nombre: string;
  nombreSiu: string | null;
  nombreCompleto?: NombreGenerado;
  codigoMateria: string;
  rol?: Rol | null;
  estaCopiado?: boolean;
  recibidoDesdeVinculo?: {
    desde: string;
    comentarios: number;
    calificaciones: number;
  };
};

export type DocenteVinculado = DocenteRegistrado & { nombreSiu: string };

export type Candidato = DocenteRegistrado & {
  puntaje: number;
  desglose: {
    trigramas: number;
    cobertura: number;
    bonoColegas: number;
    bonoMenciones: number;
  };
  probabilidad?: number;
  menciones?: string[];
  colegas?: string[];
};

export type MotivoRevision = "recortado" | "nombre-distinto" | "otra-grafia" | "sin-vinculo";

export type DocenteEmparejado = {
  nombreSiu: string;
  rol: Rol | null;
  rolesSiu: string[];
} & (
  | { estado: "registrado"; docente: DocenteRegistrado }
  | {
      estado: "nuevo";
      motivo: MotivoRevision;
      anterior?: DocenteRegistrado;
      candidatos: Candidato[];
      probabilidadNuevo?: number;
    }
);

export type DocenteNuevo = Extract<DocenteEmparejado, { estado: "nuevo" }>;

export type Colega = Omit<DocenteRegistrado, "codigoMateria">;

export type Razon = {
  tipo: "catedra" | "anterior" | "vinculado" | "revision";
  texto: string;
  detalle?: string;
};

export type CambioRol = { nombreSiu: string; anterior: Rol; actual: Rol };

type DocenteSiu = { nombreSiu: string; rolesSiu: string[] };

type VinculoPropio = { docente: DocenteRegistrado; clave: string };

type ContextoCandidatos = {
  catedras: { docentes: { nombre: string }[] }[];
  docentes: DocenteEmparejado[];
  colegasPorDocente: ReadonlyMap<string, Colega[]>;
  comentariosPorDocente: ReadonlyMap<string, { contenido: string }[]>;
};

const SIN_CONTEXTO: ContextoCandidatos = {
  catedras: [],
  docentes: [],
  colegasPorDocente: new Map(),
  comentariosPorDocente: new Map()
};

const BONO_COLEGAS = 0.15;
const BONO_MENCIONES = 0.15;
const MIN_PUNTAJE_CANDIDATO = 0.3;
const MAX_CANDIDATOS = 5;

export function emparejarDocentes(
  codigoMateria: string,
  docentesSiu: Docente[],
  registrados: DocenteRegistrado[],
  catedras: { docentes: { nombre: string }[] }[] = [],
  colegasPorDocente: ReadonlyMap<string, Colega[]> = new Map(),
  comentariosPorDocente: ReadonlyMap<string, { contenido: string }[]> = new Map()
): DocenteEmparejado[] {
  const entrantes = agruparPorNombre(docentesSiu);
  const anteriores = vincularAnteriores(entrantes, vinculosPropios(codigoMateria, registrados));
  const clasificados = [...entrantes].map(([clave, docenteSiu]) =>
    clasificar(clave, docenteSiu, anteriores.get(clave))
  );

  const disponibles = docentesDisponibles(codigoMateria, registrados);
  const contexto = {
    catedras,
    docentes: clasificados,
    colegasPorDocente,
    comentariosPorDocente
  };
  return clasificados.map((d) =>
    d.estado === "nuevo" ? { ...d, candidatos: buscarCandidatos(d, disponibles, contexto) } : d
  );
}

/** Las grafías de una misma persona que ya están vinculadas a docentes distintos. */
export type VinculosEnConflicto = { nombreSiu: string; docente: DocenteRegistrado }[];

/**
 * Deja un solo docente por persona, con la grafía conservada, y descarta a los que no figuran en
 * ninguna de las comisiones. Si las grafías ya tienen vínculos distintos no hay forma segura de
 * juntarlas, así que se informan para revisarlas aparte.
 */
export function unificarGrafias(
  docentes: DocenteEmparejado[],
  comisiones: Pick<ComisionUnificada, "versiones">[],
  decisiones: DecisionGrafias[]
): { docentes: DocenteEmparejado[]; enConflicto: VinculosEnConflicto[] } {
  const publicados = comisiones
    .flatMap((c) => c.versiones)
    .flatMap((v) => v.docentes.map((d) => d.nombre));
  const clavesPublicadas = new Set(publicados.map(normalizarNombre));
  const representante = crearRepresentante(decisiones, publicados);
  const grupos = Map.groupBy(
    docentes.filter((d) => clavesPublicadas.has(normalizarNombre(d.nombreSiu))),
    (d) => normalizarNombre(representante(d.nombreSiu))
  );
  const unificados: DocenteEmparejado[] = [];
  const enConflicto: VinculosEnConflicto[] = [];

  for (const [clave, grupo] of grupos) {
    const conservado = grupo.find((d) => normalizarNombre(d.nombreSiu) === clave)!;
    const otros = grupo.filter((d) => d !== conservado);
    if (otros.length === 0) {
      unificados.push(conservado);
      continue;
    }
    const vinculos = grupo.flatMap((d) => {
      const docente = vinculoDe(d);
      return docente ? [{ nombreSiu: d.nombreSiu, docente }] : [];
    });
    if (new Set(vinculos.map((v) => v.docente.codigo)).size > 1) {
      enConflicto.push(vinculos);
    }
    unificados.push(juntarGrafias(conservado, otros, vinculos[0]?.docente));
  }
  return { docentes: unificados, enConflicto };
}

function vinculoDe(docente: DocenteEmparejado) {
  return docente.estado === "registrado" ? docente.docente : docente.anterior;
}

function juntarGrafias(
  conservado: DocenteEmparejado,
  otros: DocenteEmparejado[],
  vinculado: DocenteRegistrado | undefined
): DocenteEmparejado {
  const rolesSiu = [...new Set([conservado, ...otros].flatMap((d) => d.rolesSiu))];
  const rol = rolPrincipal(rolesSiu);
  if (conservado.estado === "registrado") {
    return { ...conservado, rol, rolesSiu };
  }
  const candidatos = new Map(
    [...otros, conservado]
      .flatMap((d) => (d.estado === "nuevo" ? d.candidatos : []))
      .map((c) => [c.codigo, c])
  );
  if (conservado.anterior || !vinculado) {
    return {
      ...conservado,
      rol,
      rolesSiu,
      candidatos: recortarConAnterior(
        ordenarCandidatos([...candidatos.values()]),
        conservado.anterior
      )
    };
  }
  const pendiente: DocenteNuevo = {
    ...conservado,
    rol,
    rolesSiu,
    motivo: "otra-grafia",
    anterior: vinculado
  };
  if (!candidatos.has(vinculado.codigo)) {
    const candidato = puntuarCandidato(pendiente, vinculado, SIN_CONTEXTO);
    if (candidato) {
      candidatos.set(vinculado.codigo, candidato);
    }
  }
  return {
    ...pendiente,
    candidatos: recortarConAnterior(ordenarCandidatos([...candidatos.values()]), vinculado)
  };
}

export function leFaltaNombre(docente: DocenteRegistrado): docente is DocenteVinculado {
  return !!docente.nombreSiu && !esNombreCompleto(docente.nombreSiu, docente.nombreCompleto);
}

export function ausentesSinNombre(
  codigoMateria: string,
  emparejados: DocenteEmparejado[],
  registrados: DocenteRegistrado[]
): DocenteVinculado[] {
  const ofertados = new Set(
    emparejados.map((d) => (d.estado === "registrado" ? d.docente.codigo : d.anterior?.codigo))
  );
  return registrados
    .filter((d) => d.codigoMateria === codigoMateria && !ofertados.has(d.codigo))
    .filter(leFaltaNombre);
}

export function razonesCandidato(
  candidato: Candidato,
  pendiente?: Pick<DocenteNuevo, "nombreSiu" | "motivo" | "anterior">
): Razon[] {
  const anterior = pendiente?.anterior;
  const razones: Razon[] = [];
  const colegas = candidato.colegas ?? [];
  if (colegas.length) {
    razones.push({
      tipo: "catedra",
      texto: `${colegas.length} ${colegas.length === 1 ? "colega" : "colegas"} de cátedra en común (SIU y base)`,
      detalle: `${colegas.join(", ")}. La comparación incluye las cátedras que ya no están activas en la base.`
    });
  }
  if (candidato.nombreSiu) {
    razones.push(
      candidato.codigo === anterior?.codigo
        ? { tipo: "anterior", texto: `Vinculado antes a "${candidato.nombreSiu}"` }
        : { tipo: "vinculado", texto: `Ya vinculado a "${candidato.nombreSiu}"` }
    );
  }
  if (pendiente && candidato.codigo === anterior?.codigo) {
    razones.push(
      pendiente.motivo === "recortado"
        ? {
            tipo: "revision",
            texto: "Posible cambio de nombre en el SIU",
            detalle: `El SIU viejo lo recortaba ("${candidato.nombreSiu}") y ahora es "${pendiente.nombreSiu}". Como no coinciden exacto, el vínculo no se da por bueno.`
          }
        : pendiente.motivo === "otra-grafia"
          ? {
              tipo: "revision",
              texto: "Vinculado con la otra grafía",
              detalle: `El vínculo es con "${candidato.nombreSiu}" y elegiste conservar "${pendiente.nombreSiu}". Si elegís a este docente, su nombre SIU pasa a ser el conservado.`
            }
          : {
              tipo: "revision",
              texto: `Posible error: "${candidato.nombre}" no se parece al nombre del SIU`,
              detalle: `El vínculo con "${pendiente.nombreSiu}" es exacto, pero "${candidato.nombre}" no comparte con él ninguna palabra que no sea un conector (de, la, van…) o muy corta.`
            }
    );
  }
  return razones;
}

export function cambiosDeRol(docentes: DocenteEmparejado[]): CambioRol[] {
  return docentes.flatMap((d) => {
    if (d.estado !== "registrado") {
      return [];
    }
    const anterior = d.docente.rol;
    return anterior && d.rol && anterior !== d.rol
      ? [{ nombreSiu: d.nombreSiu, anterior, actual: d.rol }]
      : [];
  });
}

function agruparPorNombre(docentesSiu: Docente[]): Map<string, DocenteSiu> {
  const porNombre = new Map<string, DocenteSiu>();
  for (const { nombre, rol } of docentesSiu) {
    const clave = normalizarNombre(nombre);
    const docente = porNombre.get(clave) ?? { nombreSiu: nombre, rolesSiu: [] };
    if (rol && !docente.rolesSiu.includes(rol)) {
      docente.rolesSiu.push(rol);
    }
    porNombre.set(clave, docente);
  }
  return porNombre;
}

function vinculosPropios(codigoMateria: string, registrados: DocenteRegistrado[]): VinculoPropio[] {
  return registrados.flatMap((docente) =>
    docente.codigoMateria === codigoMateria && docente.nombreSiu
      ? [{ docente, clave: normalizarNombre(docente.nombreSiu) }]
      : []
  );
}

function vincularAnteriores(
  entrantes: ReadonlyMap<string, DocenteSiu>,
  propios: VinculoPropio[]
): Map<string, DocenteRegistrado> {
  const anteriores = vincularPorNombreSiuExacto(entrantes, propios);
  vincularPorRecorte(entrantes, propios, anteriores);
  return anteriores;
}

function vincularPorNombreSiuExacto(
  entrantes: ReadonlyMap<string, DocenteSiu>,
  propios: VinculoPropio[]
): Map<string, DocenteRegistrado> {
  const anteriores = new Map<string, DocenteRegistrado>();
  for (const { docente, clave } of propios) {
    if (entrantes.has(clave)) {
      anteriores.set(clave, docente);
    }
  }
  return anteriores;
}

function esRecorte(guardado: string, actual: string) {
  return guardado.includes(" ") && (actual.startsWith(guardado) || actual.endsWith(guardado));
}

// Un recorte ambiguo, en cualquiera de los dos sentidos, queda sin vincular para no adivinar a
// qué docente corresponde.
function vincularPorRecorte(
  entrantes: ReadonlyMap<string, DocenteSiu>,
  propios: VinculoPropio[],
  anteriores: Map<string, DocenteRegistrado>
) {
  const usados = new Set([...anteriores.values()].map((d) => d.codigo));
  const sinVincular = [...entrantes.keys()].filter((clave) => !anteriores.has(clave));
  for (const { docente, clave } of propios) {
    if (usados.has(docente.codigo)) {
      continue;
    }
    const [actual, ...otros] = sinVincular.filter((c) => esRecorte(clave, c));
    if (!actual || otros.length) {
      continue;
    }
    const rivales = propios.filter(
      (p) => p.docente !== docente && !usados.has(p.docente.codigo) && esRecorte(p.clave, actual)
    );
    if (rivales.length) {
      continue;
    }
    anteriores.set(actual, docente);
    usados.add(docente.codigo);
  }
}

function clasificar(
  clave: string,
  { nombreSiu, rolesSiu }: DocenteSiu,
  anterior: DocenteRegistrado | undefined
): DocenteEmparejado {
  const rol = rolPrincipal(rolesSiu);
  if (!anterior) {
    return { nombreSiu, rol, rolesSiu, estado: "nuevo", motivo: "sin-vinculo", candidatos: [] };
  }
  if (!anterior.nombreSiu || normalizarNombre(anterior.nombreSiu) !== clave) {
    return {
      nombreSiu,
      rol,
      rolesSiu,
      estado: "nuevo",
      motivo: "recortado",
      anterior,
      candidatos: []
    };
  }
  const palabras = new Set(palabrasNombre(nombreSiu));
  const compartePalabraDistintiva = palabrasNombre(anterior.nombre).some(
    (p) => palabras.has(p) && esPalabraDistintiva(p)
  );
  if (compartePalabraDistintiva) {
    return { nombreSiu, rol, rolesSiu, estado: "registrado", docente: anterior };
  }
  return {
    nombreSiu,
    rol,
    rolesSiu,
    estado: "nuevo",
    motivo: "nombre-distinto",
    anterior,
    candidatos: []
  };
}

function docentesDisponibles(
  codigoMateria: string,
  registrados: DocenteRegistrado[]
): DocenteRegistrado[] {
  const nombresPropios = new Set(
    registrados
      .filter((d) => d.codigoMateria === codigoMateria)
      .map((d) => normalizarNombre(d.nombre))
  );
  return registrados.filter(
    (d) =>
      d.codigoMateria === codigoMateria ||
      (!d.estaCopiado && !nombresPropios.has(normalizarNombre(d.nombre)))
  );
}

function buscarCandidatos(
  nuevo: DocenteNuevo,
  disponibles: DocenteRegistrado[],
  contexto: ContextoCandidatos
): Candidato[] {
  const candidatos = disponibles.flatMap((docente) => {
    const candidato = puntuarCandidato(nuevo, docente, contexto);
    return candidato ? [candidato] : [];
  });
  return recortarConAnterior(ordenarCandidatos(candidatos), nuevo.anterior);
}

function ordenarCandidatos(candidatos: Candidato[]) {
  return candidatos.toSorted(
    (a, b) =>
      b.puntaje - a.puntaje ||
      b.desglose.bonoColegas - a.desglose.bonoColegas ||
      a.codigo.localeCompare(b.codigo)
  );
}

function puntuarCandidato(
  nuevo: DocenteNuevo,
  docente: DocenteRegistrado,
  { catedras, docentes, colegasPorDocente, comentariosPorDocente }: ContextoCandidatos
): Candidato | null {
  const { comunes, cobertura } = coberturaPalabras(nuevo.nombreSiu, docente.nombre);
  const trigramas = puntuarNombres(nuevo.nombreSiu, docente.nombre);
  if (!comunes && trigramas < MIN_PUNTAJE_CANDIDATO && docente.codigo !== nuevo.anterior?.codigo) {
    return null;
  }
  const colegas = buscarColegas(
    nuevo.nombreSiu,
    catedras,
    docentes,
    colegasPorDocente.get(docente.codigo) ?? []
  );
  const menciones = resumirMenciones(
    nuevo.nombreSiu,
    docente.nombre,
    comentariosPorDocente.get(docente.codigo) ?? []
  );
  const bonoColegas = colegas.length ? BONO_COLEGAS : 0;
  const bonoMenciones = menciones.length ? BONO_MENCIONES : 0;
  return {
    ...docente,
    puntaje: Math.min(1, (trigramas + cobertura) / 2 + bonoColegas + bonoMenciones),
    desglose: { trigramas, cobertura, bonoColegas, bonoMenciones },
    colegas,
    menciones
  };
}

function recortarConAnterior(ordenados: Candidato[], anterior?: DocenteRegistrado) {
  const candidatos = ordenados.slice(0, MAX_CANDIDATOS);
  const candidatoAnterior = ordenados.find((c) => c.codigo === anterior?.codigo);
  if (candidatoAnterior && !candidatos.includes(candidatoAnterior)) {
    candidatos[MAX_CANDIDATOS - 1] = candidatoAnterior;
  }
  return candidatos;
}

function buscarColegas(
  nombreSiu: string,
  catedras: ContextoCandidatos["catedras"],
  docentes: DocenteEmparejado[],
  colegasBase: Colega[]
): string[] {
  if (!colegasBase.length) {
    return [];
  }
  const propio = normalizarNombre(nombreSiu);
  const conocidos = new Set(
    colegasBase.flatMap((c) => [
      c.codigo,
      `nombre:${normalizarNombre(c.nombre)}`,
      ...(c.nombreSiu ? [`siu:${normalizarNombre(c.nombreSiu)}`] : [])
    ])
  );
  const companeros = new Set(
    catedras
      .map((c) => c.docentes.map((d) => normalizarNombre(d.nombre)))
      .filter((nombres) => nombres.includes(propio))
      .flat()
  );
  companeros.delete(propio);
  return docentes.flatMap((d) => {
    const clave = normalizarNombre(d.nombreSiu);
    if (!companeros.has(clave)) {
      return [];
    }
    const previo = d.estado === "registrado" ? d.docente : d.anterior;
    const esColega =
      conocidos.has(`siu:${clave}`) ||
      (previo &&
        (conocidos.has(previo.codigo) ||
          conocidos.has(`nombre:${normalizarNombre(previo.nombre)}`)));
    return esColega ? [d.nombreSiu] : [];
  });
}

function palabrasNombre(texto: string) {
  return normalizarNombre(texto)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

function esPalabraDistintiva(palabra: string) {
  return palabra.length >= 3 && !CONECTORES_APELLIDOS.has(palabra);
}

function trigramas(texto: string) {
  const resultado = new Set<string>();
  for (const palabra of palabrasNombre(texto)) {
    const rellena = `  ${palabra} `;
    for (let i = 0; i + 3 <= rellena.length; i++) {
      resultado.add(rellena.slice(i, i + 3));
    }
  }
  return resultado;
}

function similitud(a: Set<string>, b: Set<string>) {
  if (a.size === 0 || b.size === 0) {
    return 0;
  }
  let comunes = 0;
  for (const t of a) {
    if (b.has(t)) {
      comunes++;
    }
  }
  return comunes / (a.size + b.size - comunes);
}

function puntuarNombres(nombreSiu: string, nombre: string) {
  const objetivo = trigramas(nombre);
  const palabras = palabrasNombre(nombreSiu);
  const largo = palabrasNombre(nombre).length;
  let puntaje = similitud(trigramas(nombreSiu), objetivo);
  for (let i = 0; i < palabras.length; i++) {
    for (let j = i + 1; j <= Math.min(palabras.length, i + largo); j++) {
      puntaje = Math.max(puntaje, similitud(trigramas(palabras.slice(i, j).join(" ")), objetivo));
    }
  }
  return puntaje;
}

function coberturaPalabras(nombreSiu: string, nombre: string) {
  const palabras = new Set(palabrasNombre(nombreSiu));
  const tokens = new Set(palabrasNombre(nombre));
  const comunes = [...tokens].filter((p) => palabras.has(p)).length;
  return { comunes, cobertura: comunes / Math.max(1, palabras.size, tokens.size) };
}
