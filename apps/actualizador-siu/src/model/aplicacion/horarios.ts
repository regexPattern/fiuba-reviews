import type { MateriaAplicada, MateriaEvaluada } from "./ofertas-procesadas";
import type { MateriaDeducida } from "@/model/preparacion/preparacion";
import type { Clase } from "@fiuba-reviews/parser-siu";
import { normalizarNombre } from "@/model/nombres";
import {
  compararCuatrimestres,
  firmaCatedra,
  type Cuatrimestre,
  type VersionComision
} from "@/model/ofertas";
import { claveComision } from "@/model/preparacion/comisiones";
import { describirFranja } from "@/model/preparacion/horarios";
import { leerSedes, type Sede } from "@/model/sedes";

export type DiaSemana =
  | "lunes"
  | "martes"
  | "miercoles"
  | "jueves"
  | "viernes"
  | "sabado"
  | "domingo";

export type ClaseComision = {
  dia: DiaSemana;
  inicio: string;
  fin: string;
  sede: Sede | null;
  asincronica: boolean;
};

/** Todas las clases que cursa quien elige esa comisión. */
export type ComisionConClases = { codigoCatedra: string; clases: ClaseComision[] };

export type HorariosDistintos = {
  comision: string;
  versiones: { carrera: string; horarios: string[] }[];
};

export type HorariosMateria = {
  codigo: string;
  cuatrimestre: Cuatrimestre;
  comisiones: ComisionConClases[];
  sinCatedra: string[];
  horariosInvalidos: { comision: string; horarios: string[] }[];
  horariosDistintos: HorariosDistintos[];
};

type ClasePublicada = Omit<ClaseComision, "sede"> & { subcomision: string | null; sedes: Sede[] };

type VersionPublicada = { carrera: string; clases: ClasePublicada[] };

const DIAS: Record<string, DiaSemana> = {
  Lunes: "lunes",
  Martes: "martes",
  Miércoles: "miercoles",
  Jueves: "jueves",
  Viernes: "viernes",
  Sábado: "sabado",
  Domingo: "domingo"
};

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

export function deducirHorarios(evaluadas: MateriaEvaluada[]): HorariosMateria[] {
  return conOfertaMasReciente(evaluadas)
    .filter((e) => e.situacion === "al-dia")
    .map(({ materia, aplicada }) => deducirHorariosMateria(materia, aplicada));
}

function conOfertaMasReciente(evaluadas: MateriaEvaluada[]) {
  const ordenadas = evaluadas.toSorted((a, b) =>
    compararCuatrimestres(a.materia.cuatrimestre, b.materia.cuatrimestre)
  );
  return [...new Map(ordenadas.map((e) => [e.materia.codigo, e])).values()];
}

function deducirHorariosMateria(
  { codigo, cuatrimestre, comisiones }: MateriaDeducida,
  aplicada: MateriaAplicada
): HorariosMateria {
  const horarios: HorariosMateria = {
    codigo,
    cuatrimestre,
    comisiones: [],
    sinCatedra: [],
    horariosInvalidos: [],
    horariosDistintos: []
  };
  const buscarCatedra = crearBuscadorDeCatedras(aplicada);
  for (const { nombre, docentes, versiones } of comisiones) {
    if (docentes.length === 0) {
      continue;
    }
    const codigoCatedra = buscarCatedra(docentes.map((d) => d.nombre));
    if (!codigoCatedra) {
      horarios.sinCatedra.push(nombre);
      continue;
    }
    const invalidas = versiones.flatMap((v) => v.clases).filter((c) => !tieneHorarioValido(c));
    if (invalidas.length > 0) {
      horarios.horariosInvalidos.push({
        comision: nombre,
        horarios: [...new Set(invalidas.map(describirFranja))]
      });
    }
    const publicadas = versiones.map(leerVersionPublicada).filter((v) => v.clases.length > 0);
    const coinciden = new Set(publicadas.map((v) => firmarHorario(v.clases))).size <= 1;
    if (!coinciden) {
      horarios.horariosDistintos.push({
        comision: nombre,
        versiones: publicadas.map(({ carrera, clases }) => ({
          carrera,
          horarios: clases.map(describirClase)
        }))
      });
      continue;
    }
    for (const clases of separarAlternativas(unificarClases(publicadas))) {
      horarios.comisiones.push({ codigoCatedra, clases });
    }
  }
  return { ...horarios, comisiones: sinRepetir(horarios.comisiones) };
}

function crearBuscadorDeCatedras({ vinculados, catedras }: MateriaAplicada) {
  const codigos = new Map(
    vinculados.flatMap((d) => (d.nombreSiu ? [[normalizarNombre(d.nombreSiu), d.codigo]] : []))
  );
  const activas = new Map(
    catedras
      .filter((c) => c.activa)
      .map((c) => [firmaCatedra(c.docentes.map((d) => d.codigo)), c.codigo])
  );
  return (nombresSiu: string[]) =>
    activas.get(firmaCatedra(nombresSiu.map((n) => codigos.get(normalizarNombre(n)) ?? n)));
}

// El SIU publica la teórica común como una subcomisión con el mismo nombre que la comisión.
function esTeoricaComun(subcomision: { nombre: string }, comision: { nombre: string }) {
  return claveComision(subcomision.nombre) === claveComision(comision.nombre);
}

function leerVersionPublicada(version: VersionComision): VersionPublicada {
  const { carrera, clasesPropias, subcomisiones } = version;
  return {
    carrera,
    clases: [
      ...clasesPropias.map((c) => leerClase(c, null)),
      ...subcomisiones.flatMap((s) => {
        const clave = esTeoricaComun(s, version) ? null : claveComision(s.nombre);
        return s.clases.map((c) => leerClase(c, clave));
      })
    ].filter(tieneHorarioValido)
  };
}

// La base rechaza los horarios inválidos y uno solo haría fallar toda la actualización.
function tieneHorarioValido({ inicio, fin }: Pick<Clase, "inicio" | "fin">) {
  return HORA.test(inicio) && HORA.test(fin) && inicio < fin;
}

function leerClase(
  { tipo, dia, inicio, fin, aula }: Clase,
  subcomision: string | null
): ClasePublicada {
  return {
    subcomision,
    dia: DIAS[dia]!,
    inicio,
    fin,
    sedes: leerSedes(aula),
    asincronica: normalizarNombre(tipo).includes("ASINCRONICA")
  };
}

// Solo la sede se completa entre carreras: unir los horarios mezclaría los viejos con los nuevos.
function unificarClases(publicadas: VersionPublicada[]): Map<string | null, ClaseComision[]> {
  const porClave = Map.groupBy(
    publicadas.flatMap((v) => v.clases),
    claveClase
  );
  const elegidas = new Map(publicadas[0]?.clases.map((c) => [claveClase(c), c]));
  const porSubcomision = Map.groupBy(elegidas, ([, clase]) => clase.subcomision);
  return new Map(
    [...porSubcomision].map(([subcomision, clases]) => [
      subcomision,
      clases.map(([clave, { dia, inicio, fin, asincronica }]) => ({
        dia,
        inicio,
        fin,
        sede: unicaSede(porClave.get(clave)!.flatMap((c) => c.sedes)),
        asincronica
      }))
    ])
  );
}

// Las subcomisiones son alternativas: se cursan las clases comunes y las de una sola de ellas.
function separarAlternativas(clases: Map<string | null, ClaseComision[]>): ClaseComision[][] {
  const comunes = clases.get(null) ?? [];
  const alternativas = [...clases].flatMap(([subcomision, propias]) =>
    subcomision === null ? [] : [[...comunes, ...propias]]
  );
  if (alternativas.length > 0) {
    return alternativas;
  }
  return comunes.length > 0 ? [comunes] : [];
}

// Sin el nombre del SIU, dos comisiones de una cátedra con las mismas clases son indistinguibles.
function sinRepetir(comisiones: ComisionConClases[]) {
  return [...new Map(comisiones.map((c) => [firmarComision(c), c])).values()];
}

function firmarComision({ codigoCatedra, clases }: ComisionConClases) {
  const firmas = clases.map(({ dia, inicio, fin, sede, asincronica }) =>
    [dia, inicio, fin, sede, asincronica].join(" ")
  );
  return [codigoCatedra, ...firmas.toSorted()].join("\n");
}

function unicaSede(sedes: Sede[]): Sede | null {
  const [sede = null, ...otras] = new Set(sedes);
  return otras.length === 0 ? sede : null;
}

function firmarHorario(clases: ClasePublicada[]) {
  return [...new Set(clases.map(claveHorario))].toSorted().join("\n");
}

function claveHorario({ subcomision, dia, inicio, fin }: ClasePublicada) {
  return [subcomision, dia, inicio, fin].join(" ");
}

function claveClase(clase: ClasePublicada) {
  return `${claveHorario(clase)} ${clase.asincronica}`;
}

function describirClase({ subcomision, ...franja }: ClasePublicada) {
  return [subcomision, describirFranja(franja)].filter(Boolean).join(": ");
}
