import type { MateriaListada } from "./ofertas";
import type { Docente } from "@fiuba-reviews/parser-siu";
import { esRecorte, normalizarNombre } from "./nombres";

export const ROLES = [
  "profesor consulto",
  "profesor titular",
  "profesor asociado",
  "profesor adjunto",
  "jefe de trabajos prácticos",
  "ayudante",
  "responsable asignatura"
] as const;

export type Rol = (typeof ROLES)[number];

const REGLAS_ROL: [RegExp, Rol][] = [
  [/^profesor\/?a? consulto/, "profesor consulto"],
  [/^(profesor\/?a? )?titular/, "profesor titular"],
  [/^profesor\/?a? asociado/, "profesor asociado"],
  [/^profesor\/?a? adjunto/, "profesor adjunto"],
  [/^(jefe\/?a? (de )?trabajos practicos|jtp)$/, "jefe de trabajos prácticos"],
  [/^ayudante\b/, "ayudante"],
  [/^responsable (de )?asignatura$/, "responsable asignatura"]
];

export function mapearRol(rolSiu: string | null): Rol | null {
  if (!rolSiu) {
    return null;
  }
  const rol = normalizarNombre(rolSiu).toLocaleLowerCase("es");
  return REGLAS_ROL.find(([regla]) => regla.test(rol))?.[1] ?? null;
}

export function rolPrincipal(roles: (string | null)[]): Rol | null {
  return ROLES.find((r) => roles.some((s) => mapearRol(s) === r)) ?? null;
}

export type DocenteRegistrado = {
  codigo: string;
  nombre: string;
  nombreSiu: string | null;
  codigoMateria: string;
  rol?: Rol | null;
  estaCopiado?: boolean;
  recibidoDesdeVinculo?: {
    desde: string;
    comentarios: number;
    calificaciones: number;
  };
};

export type Candidato = DocenteRegistrado & {
  puntaje: number;
  desglose?: {
    trigramas: number;
    cobertura: number;
    bonoColegas: number;
  };
  probabilidad?: number;
  menciones?: string[];
  colegas?: string[];
};

export type DocenteEmparejado = {
  nombreSiu: string;
  rol: Rol | null;
  rolesSiu: string[];
} & (
  | { estado: "registrado"; docente: DocenteRegistrado }
  | {
      estado: "nuevo";
      anterior?: DocenteRegistrado;
      candidatos: Candidato[];
      probabilidadNuevo?: number;
    }
);

export type MateriaEnRevision = MateriaListada & { docentes: DocenteEmparejado[] };

const BONO_COLEGAS = 0.15;
export const MIN_PUNTAJE_CANDIDATO = 0.3;
export const MAX_CANDIDATOS = 5;

/** Palabras que forman parte de un apellido sin ser el apellido, como en "De la Fuente". */
const CONECTORES_APELLIDOS = new Set([
  "da",
  "de",
  "del",
  "della",
  "di",
  "dos",
  "du",
  "la",
  "las",
  "le",
  "lo",
  "los",
  "van",
  "von",
  "y"
]);

function esPalabraDistintiva(palabra: string) {
  return palabra.length >= 3 && !CONECTORES_APELLIDOS.has(palabra);
}

function palabrasNombre(texto: string) {
  return normalizarNombre(texto)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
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

export function puntuarNombres(nombreSiu: string, nombre: string) {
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

export function emparejarDocentes(
  codigoMateria: string,
  docentesSiu: Docente[],
  registrados: DocenteRegistrado[],
  catedras: { docentes: { nombre: string }[] }[] = [],
  colegasPorDocente: ReadonlyMap<string, Omit<DocenteRegistrado, "codigoMateria">[]> = new Map()
): DocenteEmparejado[] {
  const porNombre = new Map<string, { nombreSiu: string; rolesSiu: string[] }>();
  for (const { nombre, rol } of docentesSiu) {
    const clave = normalizarNombre(nombre);
    const docente = porNombre.get(clave) ?? { nombreSiu: nombre, rolesSiu: [] };
    if (rol && !docente.rolesSiu.includes(rol)) {
      docente.rolesSiu.push(rol);
    }
    porNombre.set(clave, docente);
  }

  const propios = registrados.flatMap((docente) =>
    docente.codigoMateria === codigoMateria && docente.nombreSiu
      ? [{ docente, clave: normalizarNombre(docente.nombreSiu) }]
      : []
  );
  const emparejados = new Map<string, DocenteRegistrado>();
  for (const { docente, clave } of propios) {
    if (porNombre.has(clave)) {
      emparejados.set(clave, docente);
    }
  }
  const usados = new Set([...emparejados.values()].map((d) => d.codigo));
  const sinEmparejar = [...porNombre.keys()].filter((clave) => !emparejados.has(clave));
  for (const { docente, clave } of propios) {
    if (usados.has(docente.codigo)) {
      continue;
    }
    const [actual, ...otros] = sinEmparejar.filter((c) => esRecorte(clave, c));
    if (!actual || otros.length) {
      continue;
    }
    const rivales = propios.filter(
      (p) => p.docente !== docente && !usados.has(p.docente.codigo) && esRecorte(p.clave, actual)
    );
    if (rivales.length) {
      continue;
    }
    emparejados.set(actual, docente);
    usados.add(docente.codigo);
  }
  const todos = [...porNombre].map<DocenteEmparejado>(([clave, { nombreSiu, rolesSiu }]) => {
    const rol = rolPrincipal(rolesSiu);
    const anterior = emparejados.get(clave);
    const palabras = new Set(palabrasNombre(nombreSiu));
    if (
      anterior?.nombreSiu &&
      normalizarNombre(anterior.nombreSiu) === clave &&
      palabrasNombre(anterior.nombre).some((p) => palabras.has(p) && esPalabraDistintiva(p))
    ) {
      return { nombreSiu, rol, rolesSiu, estado: "registrado", docente: anterior };
    }
    return { nombreSiu, rol, rolesSiu, estado: "nuevo", anterior, candidatos: [] };
  });
  const pendientes = todos.filter(
    (d): d is Extract<DocenteEmparejado, { estado: "nuevo" }> => d.estado === "nuevo"
  );
  const nombresPropios = new Set(
    registrados
      .filter((d) => d.codigoMateria === codigoMateria)
      .map((d) => normalizarNombre(d.nombre))
  );
  const disponibles = registrados.filter(
    (d) =>
      d.codigoMateria === codigoMateria ||
      (!d.estaCopiado && !nombresPropios.has(normalizarNombre(d.nombre)))
  );

  const conCandidatos = new Map(
    pendientes.map((d) => {
      const palabras = new Set(palabrasNombre(d.nombreSiu));
      const ordenados = disponibles
        .flatMap((docente) => {
          const tokens = new Set(palabrasNombre(docente.nombre));
          const palabrasComunes = [...tokens].filter((p) => palabras.has(p));
          const comunes = palabrasComunes.length;
          const trigramas = puntuarNombres(d.nombreSiu, docente.nombre);
          if (
            !comunes &&
            trigramas < MIN_PUNTAJE_CANDIDATO &&
            docente.codigo !== d.anterior?.codigo
          ) {
            return [];
          }
          const cobertura = comunes / Math.max(1, palabras.size, tokens.size);
          const colegas = buscarColegas(
            d.nombreSiu,
            catedras,
            todos,
            colegasPorDocente.get(docente.codigo) ?? []
          );
          const bonoColegas = colegas.length ? BONO_COLEGAS : 0;
          return [
            {
              ...docente,
              puntaje: Math.min(1, (trigramas + cobertura) / 2 + bonoColegas),
              desglose: { trigramas, cobertura, bonoColegas },
              colegas
            }
          ];
        })
        .sort(
          (a, b) =>
            b.puntaje - a.puntaje ||
            b.desglose.bonoColegas - a.desglose.bonoColegas ||
            a.codigo.localeCompare(b.codigo)
        );
      const candidatos = ordenados.slice(0, MAX_CANDIDATOS);
      const anterior = ordenados.find((c) => c.codigo === d.anterior?.codigo);
      if (anterior && !candidatos.includes(anterior)) {
        candidatos[MAX_CANDIDATOS - 1] = anterior;
      }
      return [d.nombreSiu, { ...d, candidatos }] as const;
    })
  );
  return todos.map((d) => conCandidatos.get(d.nombreSiu) ?? d);
}

export type MotivoRevision = "recortado" | "nombre-distinto" | "sin-vinculo";

export function motivoRevision(docente: Pendiente): MotivoRevision {
  if (!docente.anterior) {
    return "sin-vinculo";
  }
  return normalizarNombre(docente.anterior.nombreSiu ?? "") === normalizarNombre(docente.nombreSiu)
    ? "nombre-distinto"
    : "recortado";
}

export type CambioRol = { nombreSiu: string; anterior: Rol; actual: Rol };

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

type Pendiente = { nombreSiu: string; anterior?: DocenteRegistrado };

export type Razon = {
  tipo: "catedra" | "anterior" | "vinculado" | "revision";
  texto: string;
  detalle?: string;
};

export function razonesCandidato(candidato: Candidato, pendiente?: Pendiente): Razon[] {
  const anterior = pendiente?.anterior;
  const razones: Razon[] = [];
  const colegas = candidato.colegas ?? [];
  if (colegas.length) {
    razones.push({
      tipo: "catedra",
      texto: `Comparte cátedra con ${colegas.length === 1 ? "1 docente" : `${colegas.length} docentes`}`,
      detalle: colegas.join(", ")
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
      motivoRevision(pendiente) === "recortado"
        ? {
            tipo: "revision",
            texto: "Posible cambio de nombre en el SIU",
            detalle: `El SIU viejo lo recortaba ("${candidato.nombreSiu}") y ahora es "${pendiente.nombreSiu}". Como no coinciden exacto, el vínculo no se da por bueno.`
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

export function buscarColegas(
  nombreSiu: string,
  catedras: { docentes: { nombre: string }[] }[],
  docentes: DocenteEmparejado[],
  colegasBase: Omit<DocenteRegistrado, "codigoMateria">[]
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
