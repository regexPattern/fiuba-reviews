import {
  leFaltaNombre,
  unificarGrafias,
  type DocenteEmparejado,
  type DocenteRegistrado,
  type DocenteVinculado,
  type VinculosEnConflicto
} from "@/model/docentes";
import { normalizarNombre } from "@/model/nombres";
import { motivoApartada, type MotivoApartada } from "@/model/preparacion/apartadas";
import { deducirCatedras, type DecisionesMateria } from "@/model/preparacion/deduccion";
import {
  claveGrafias,
  crearRepresentante,
  type DecisionGrafias,
  type GrafiaPublicada,
  type GrafiasDudosas
} from "@/model/preparacion/grafias";
import {
  type CatedraConNombres,
  type MateriaDeducida,
  type MateriaPreparada
} from "@/model/preparacion/preparacion";
import { anotarPuntuaciones, type Puntuaciones } from "./puntuacion";

/** Lo que trajo la preparación, para rehacer la materia cada vez que cambia una decisión. */
type DatosPreparados = {
  docentes: DocenteEmparejado[];
  ausentes: DocenteVinculado[];
  decisiones: DecisionesMateria;
  estaAlDia: boolean;
};

export type MateriaConOferta = Omit<
  MateriaPreparada,
  "docentes" | "ausentes" | "catedrasRegistradas"
> & {
  tipo: "con-oferta";
  codigoEnBase: string;
  esAlta: boolean;
  catedrasRegistradas: CatedraConNombres[];
  motivoApartada: MotivoApartada | null;
  docentes: DocenteEmparejado[];
  ausentes: DocenteVinculado[];
  vinculosEnConflicto: VinculosEnConflicto[];
  preparados: DatosPreparados;
};

export type GrafiaEnRevision = GrafiaPublicada & { vinculo: DocenteRegistrado | undefined };

export type GrafiasEnRevision = Omit<GrafiasDudosas, "grafias"> & {
  grafias: [GrafiaEnRevision, GrafiaEnRevision];
  vinculosEnConflicto: VinculosEnConflicto;
  /** Se dijo que son personas distintas, pero otras decisiones las juntan. */
  contradiceOtraDecision: boolean;
};

export function iniciarMateriaConOferta(
  { docentes, ausentes, catedrasRegistradas, ...materia }: MateriaPreparada,
  codigoEnBase: string,
  esAlta: boolean
): MateriaConOferta {
  // La última actualización se buscó por el código de la oferta, no por el de la materia vinculada.
  const ultimaActualizacion = codigoEnBase === materia.codigo ? materia.ultimaActualizacion : null;
  return completarMateria(
    { ...materia, ultimaActualizacion },
    {
      codigoEnBase,
      esAlta,
      catedrasRegistradas: catedrasRegistradas[codigoEnBase] ?? [],
      preparados: {
        docentes: docentes[codigoEnBase] ?? [],
        ausentes: ausentes[codigoEnBase] ?? [],
        decisiones: materia.decisiones,
        estaAlDia: materia.estaAlDia
      }
    }
  );
}

export function rehacerMateria(
  materia: MateriaConOferta,
  decisiones: DecisionesMateria,
  puntuaciones: Puntuaciones
): MateriaConOferta {
  const rehecha = completarMateria(
    { ...materia, decisiones, ...deducirCatedras(materia.aportes, decisiones) },
    materia
  );
  return { ...rehecha, docentes: anotarPuntuaciones(rehecha.docentes, puntuaciones) };
}

export function faltaDecidir(materia: MateriaConOferta): boolean {
  return (
    materia.carrerasSinElegir.length > 0 ||
    materia.vinculosEnConflicto.length > 0 ||
    materia.grafiasDudosas.some((g) => !g.decision) ||
    buscarContradicciones(materia).size > 0
  );
}

export function grafiasEnRevision(materia: MateriaConOferta): GrafiasEnRevision[] {
  const vinculos = new Map(
    materia.preparados.docentes.map((d) => [normalizarNombre(d.nombreSiu), vinculoDe(d)])
  );
  const vinculosEnConflicto = (nombresSiu: string[]) => {
    const claves = nombresSiu.map(normalizarNombre);
    return materia.vinculosEnConflicto.find((grupo) =>
      grupo.some((v) => claves.includes(normalizarNombre(v.nombreSiu)))
    );
  };
  const contradicciones = buscarContradicciones(materia);
  const describir = (grafia: GrafiaPublicada): GrafiaEnRevision => ({
    ...grafia,
    vinculo: vinculos.get(normalizarNombre(grafia.nombreSiu))
  });

  return materia.grafiasDudosas.map(({ grafias: [a, b], ...dudosas }) => ({
    ...dudosas,
    grafias: [describir(a), describir(b)],
    vinculosEnConflicto:
      (dudosas.decision?.conservada && vinculosEnConflicto([a.nombreSiu, b.nombreSiu])) || [],
    contradiceOtraDecision: contradicciones.has(claveGrafias([a.nombreSiu, b.nombreSiu]))
  }));
}

function completarMateria(
  materia: MateriaDeducida & Pick<MateriaPreparada, "ultimaActualizacion">,
  base: Pick<MateriaConOferta, "codigoEnBase" | "esAlta" | "catedrasRegistradas" | "preparados">
): MateriaConOferta {
  const { codigoEnBase, esAlta, catedrasRegistradas, preparados } = base;
  const { docentes, enConflicto } = unificarGrafias(
    preparados.docentes,
    materia.comisiones,
    materia.decisiones.grafias
  );
  return {
    ...materia,
    tipo: "con-oferta",
    codigoEnBase,
    esAlta,
    catedrasRegistradas,
    preparados,
    motivoApartada: motivoApartada(materia, materia.ultimaActualizacion),
    docentes,
    ausentes: [...preparados.ausentes, ...sinPublicar(preparados.docentes, docentes)],
    vinculosEnConflicto: enConflicto,
    estaAlDia:
      preparados.estaAlDia && sonLasMismasDecisiones(materia.decisiones, preparados.decisiones)
  };
}

/** Los que solo figuran en un aporte que no se usa: para la oferta, es como si no estuvieran. */
function sinPublicar(
  preparados: DocenteEmparejado[],
  vigentes: DocenteEmparejado[]
): DocenteVinculado[] {
  const publicados = new Set(vigentes.map((d) => vinculoDe(d)?.codigo));
  return preparados.flatMap((d) => {
    const vinculo = vinculoDe(d);
    return vinculo && !publicados.has(vinculo.codigo) && leFaltaNombre(vinculo) ? [vinculo] : [];
  });
}

function vinculoDe(docente: DocenteEmparejado) {
  return docente.estado === "registrado" ? docente.docente : docente.anterior;
}

function buscarContradicciones({ grafiasDudosas, decisiones, comisiones }: MateriaConOferta) {
  const distintas = grafiasDudosas.flatMap((g) =>
    g.decision?.conservada === null ? [g.decision.grafias] : []
  );
  if (distintas.length === 0) {
    return new Set<string>();
  }
  const representante = crearRepresentante(
    decisiones.grafias,
    comisiones.flatMap((c) => c.versiones.flatMap((v) => v.docentes.map((d) => d.nombre)))
  );
  const estanJuntas = ([a, b]: [string, string]) =>
    normalizarNombre(representante(a)) === normalizarNombre(representante(b));
  return new Set(distintas.filter(estanJuntas).map(claveGrafias));
}

function sonLasMismasDecisiones(a: DecisionesMateria, b: DecisionesMateria) {
  const firmar = ({ aportes, grafias }: DecisionesMateria) =>
    JSON.stringify([Object.entries(aportes).toSorted(), grafias.map(firmarDecision).toSorted()]);
  return firmar(a) === firmar(b);
}

function firmarDecision({ grafias, conservada }: DecisionGrafias) {
  return JSON.stringify([claveGrafias(grafias), conservada && normalizarNombre(conservada)]);
}
