import type { NombrePropuesto, PedidoNombres } from "./nombres-generados";
import type {
  AccionDocente,
  NombreFaltante,
  PlanificacionMateria
} from "@/model/aplicacion/aplicacion";
import type { SincronizacionCodigos } from "@/model/codigos";
import type { DecisionesMateria } from "@/model/preparacion/deduccion";
import type { Preparacion } from "@/model/preparacion/preparacion";
import {
  cambiosDeRol,
  leFaltaNombre,
  type CambioRol,
  type DocenteEmparejado,
  type DocenteNuevo,
  type DocenteRegistrado,
  type DocenteVinculado,
  type MotivoRevision
} from "@/model/docentes";
import {
  esNombreCompleto,
  nombreCortoPorDefecto,
  normalizarNombre,
  type NombreGenerado
} from "@/model/nombres";
import { firmaCatedra, type Catedra, type ComisionUnificada } from "@/model/ofertas";
import { firmarDocentes } from "@/model/preparacion/comisiones";
import { claveGrafias } from "@/model/preparacion/grafias";
import { mapearRol, prioridadRol } from "@/model/roles";
import { catedrasPorDesactivar, DOCENTE_NUEVO } from "./destinos";
import { compararAportes, type AporteComparado } from "./diferencias";
import {
  faltaDecidir,
  grafiasEnRevision,
  iniciarMateriaConOferta,
  rehacerMateria,
  type GrafiasEnRevision,
  type MateriaConOferta
} from "./materia-con-oferta";
import {
  anotarPuntuaciones,
  leerPuntuaciones,
  type Probabilidades,
  type Puntuaciones
} from "./puntuacion";

export class RevisionIncompleta extends Error {}

export type MateriaSoloNombresEnRevision = {
  tipo: "solo-nombres";
  codigo: string;
  nombre: string;
  docentes: [];
  catedras: [];
  ausentes: DocenteVinculado[];
};

export type MateriaEnRevision = MateriaConOferta | MateriaSoloNombresEnRevision;

export type Decision =
  | { codigo: string; accion: "alta" | "omitir" }
  | { codigo: string; accion: "vincular"; de: string };

export type Confirmacion = { decisiones: Decision[]; apartarConflictos: boolean };

export type DestinoTransferencia = {
  nombre: string;
  codigoMateria?: string;
};

export type TransferenciaVinculo = {
  anterior: DocenteRegistrado;
  destino: DestinoTransferencia;
  reasignar: boolean;
};

export type DocentePendiente = {
  docente: DocenteNuevo;
  elegido: string;
  transferencia: TransferenciaVinculo | null;
  estaResuelto: boolean;
};

export type IntegranteCatedra = {
  nombreSiu: string;
  nombreCorto: string;
  pendiente: boolean;
  motivo?: MotivoRevision;
};

export type CatedraEnRevision = {
  comisiones: string[];
  integrantes: IntegranteCatedra[];
  nombre: string;
  esNueva: boolean;
  estaResuelta: boolean;
  comisionesConDiferencias: ComisionUnificada[];
};

/** Los envíos de una misma carrera que publican la materia con diferencias. */
export type EleccionAporte = {
  carrera: string;
  opciones: AporteComparado[];
  elegido: number | undefined;
};

export type NombreCompletoPedido = {
  nombreSiu: string;
  codigoDocente?: string;
  propuesto: NombrePropuesto | undefined;
  estaCompleto: boolean;
};

export type GrupoDocentes = "vinculados" | "sinVincular";

export type ResumenMateria = {
  materia: MateriaEnRevision;
  resueltos: number;
  totalDocentes: number;
  estaLista: boolean;
  usados: Set<string>;
  vinculados: DocentePendiente[];
  vinculadosElegidos: number;
  sinVincular: DocentePendiente[];
  sinVincularElegidos: number;
  nombresCompletos: NombreCompletoPedido[];
  catedras: CatedraEnRevision[];
  catedrasResueltas: number;
  cambiosDeRol: CambioRol[];
  puedeDeshacerIa: Readonly<Record<GrupoDocentes, boolean>>;
  grafias: GrafiasEnRevision[];
  eleccionesAporte: EleccionAporte[];
  /** Nombres de las cátedras activas que dejarían de serlo, o `null` si todavía no se sabe. */
  catedrasPorDesactivar: string[] | null;
};

type PrevioIa = {
  readonly nombresSiu: string[];
  readonly puntuaciones: Puntuaciones;
  readonly elegidos: Readonly<Record<string, string>>;
};

type RevisionMateria = {
  readonly materia: MateriaEnRevision;
  readonly elegidos: Readonly<Record<string, string>>;
  readonly reasignados: ReadonlySet<string>;
  readonly nombres: Readonly<Record<string, NombrePropuesto>>;
  readonly puntuaciones: Puntuaciones;
  readonly previoIa: Readonly<Partial<Record<GrupoDocentes, PrevioIa>>>;
};

export type EstadoRevision = {
  readonly orden: readonly string[];
  readonly materias: Readonly<Record<string, RevisionMateria>>;
};

export function resolverDecisiones(
  sincronizacionCodigos: SincronizacionCodigos,
  { decisiones, apartarConflictos }: Confirmacion
) {
  const apartados = new Set([
    ...sincronizacionCodigos.ambiguos.map((m) => m.codigo),
    ...sincronizacionCodigos.fallidos.map((c) => c.a)
  ]);
  if (apartados.size && !apartarConflictos) {
    throw new Error("Falta apartar los conflictos de código.");
  }

  const sinRegistrar = new Set(sincronizacionCodigos.sinRegistrar.map((m) => m.codigo));
  const noIdentificadas = new Set(sincronizacionCodigos.pendientes.map((m) => m.codigo));
  const vinculos = new Map<string, string>();
  const altas = new Set<string>();
  for (const decision of decisiones) {
    if (!sinRegistrar.delete(decision.codigo)) {
      throw new Error("La decisión no corresponde a una materia pendiente.");
    }
    if (decision.accion === "alta") {
      altas.add(decision.codigo);
    }
    if (decision.accion === "omitir") {
      apartados.add(decision.codigo);
    }
    if (decision.accion === "vincular") {
      if (!noIdentificadas.delete(decision.de)) {
        throw new Error("La materia sin identificar elegida no está disponible.");
      }
      vinculos.set(decision.codigo, decision.de);
    }
  }
  if (sinRegistrar.size) {
    throw new Error("Faltan decisiones sobre materias sin registrar.");
  }
  return { apartados, vinculos, altas };
}

export function iniciarRevision(
  preparacion: Pick<Preparacion, "materias" | "soloNombres" | "sincronizacionCodigos">,
  confirmacion: Confirmacion
): EstadoRevision {
  const { apartados, vinculos, altas } = resolverDecisiones(
    preparacion.sincronizacionCodigos,
    confirmacion
  );
  const orden: string[] = [];
  const materias: Record<string, RevisionMateria> = {};
  const agregar = (materia: MateriaEnRevision) => {
    orden.push(materia.codigo);
    materias[materia.codigo] = {
      materia,
      elegidos: {},
      reasignados: new Set(),
      nombres: {},
      puntuaciones: {},
      previoIa: {}
    };
  };
  for (const materia of preparacion.materias) {
    const { codigo } = materia;
    if (!apartados.has(codigo)) {
      agregar(iniciarMateriaConOferta(materia, vinculos.get(codigo) ?? codigo, altas.has(codigo)));
    }
  }
  const vinculadas = new Set(vinculos.values());
  for (const { codigo, nombre, docentes } of preparacion.soloNombres) {
    if (!vinculadas.has(codigo)) {
      agregar({
        tipo: "solo-nombres",
        codigo,
        nombre,
        docentes: [],
        catedras: [],
        ausentes: docentes
      });
    }
  }
  return { orden, materias };
}

function actualizarMateria(
  estado: EstadoRevision,
  codigoMateria: string,
  actualizar: (actual: RevisionMateria) => RevisionMateria
): EstadoRevision {
  const actual = estado.materias[codigoMateria];
  if (!actual) {
    return estado;
  }
  const siguiente = actualizar(actual);
  if (siguiente === actual) {
    return estado;
  }
  return {
    ...estado,
    materias: { ...estado.materias, [codigoMateria]: siguiente }
  };
}

function decidir(
  estado: EstadoRevision,
  codigoMateria: string,
  cambiar: (decisiones: DecisionesMateria) => DecisionesMateria
): EstadoRevision {
  return actualizarMateria(estado, codigoMateria, (actual) => {
    if (actual.materia.tipo === "solo-nombres") {
      return actual;
    }
    const materia = rehacerMateria(
      actual.materia,
      cambiar(actual.materia.decisiones),
      actual.puntuaciones
    );
    const elegidos = elegidosVigentes(materia.docentes, actual.elegidos);
    return {
      ...actual,
      materia,
      elegidos,
      reasignados: depurarReasignaciones(
        materia.docentes,
        actual.elegidos,
        elegidos,
        actual.reasignados
      )
    };
  });
}

/** Con `conservada` en `null`, las dos grafías son de personas distintas. */
export function decidirGrafias(
  estado: EstadoRevision,
  codigoMateria: string,
  grafias: [string, string],
  conservada: string | null
): EstadoRevision {
  return decidir(estado, codigoMateria, (decisiones) => ({
    ...decisiones,
    grafias: [...sinDecisionSobre(decisiones, grafias), { grafias, conservada }]
  }));
}

export function deshacerGrafias(
  estado: EstadoRevision,
  codigoMateria: string,
  grafias: [string, string]
): EstadoRevision {
  return decidir(estado, codigoMateria, (decisiones) => ({
    ...decisiones,
    grafias: sinDecisionSobre(decisiones, grafias)
  }));
}

function sinDecisionSobre(decisiones: DecisionesMateria, grafias: [string, string]) {
  return decisiones.grafias.filter((d) => claveGrafias(d.grafias) !== claveGrafias(grafias));
}

export function elegirAporte(
  estado: EstadoRevision,
  codigoMateria: string,
  carrera: string,
  indice: number
): EstadoRevision {
  return decidir(estado, codigoMateria, (decisiones) => ({
    ...decisiones,
    aportes: { ...decisiones.aportes, [carrera]: indice }
  }));
}

export function elegirDocente(
  estado: EstadoRevision,
  codigoMateria: string,
  nombreSiu: string,
  valor: string
): EstadoRevision {
  return actualizarMateria(estado, codigoMateria, (actual) => {
    if ((actual.elegidos[nombreSiu] ?? "") === valor) {
      return actual;
    }
    const { [nombreSiu]: _, ...restoElegidos } = actual.elegidos;
    const elegidos = valor ? { ...restoElegidos, [nombreSiu]: valor } : restoElegidos;
    let reasignados = actual.reasignados;
    if (reasignados.has(nombreSiu)) {
      const siguiente = new Set(reasignados);
      siguiente.delete(nombreSiu);
      reasignados = siguiente;
    }
    return { ...actual, elegidos, reasignados };
  });
}

export function marcarReasignacion(
  estado: EstadoRevision,
  codigoMateria: string,
  nombreSiu: string,
  reasignar: boolean
): EstadoRevision {
  return actualizarMateria(estado, codigoMateria, (actual) => {
    const docentes: DocenteEmparejado[] = actual.materia.docentes;
    const docente = docentes.find(
      (d): d is DocenteNuevo => d.estado === "nuevo" && d.nombreSiu === nombreSiu
    );
    const puedeReasignar =
      !!docente && resolverTransferencia(docente, actual.elegidos[nombreSiu], true) !== null;
    const debeMarcar = reasignar && puedeReasignar;
    if (actual.reasignados.has(nombreSiu) === debeMarcar) {
      return actual;
    }
    const reasignados = new Set(actual.reasignados);
    if (debeMarcar) {
      reasignados.add(nombreSiu);
    } else {
      reasignados.delete(nombreSiu);
    }
    return { ...actual, reasignados };
  });
}

export function docentesDelGrupo(
  docentes: DocenteEmparejado[],
  grupo: GrupoDocentes
): DocenteNuevo[] {
  return docentes.filter(
    (d): d is DocenteNuevo =>
      d.estado === "nuevo" && Boolean(d.anterior) === (grupo === "vinculados")
  );
}

function restaurar<T>(
  actuales: Readonly<Record<string, T>>,
  previos: Readonly<Record<string, T>>,
  claves: string[]
): Record<string, T> {
  const restaurados = { ...actuales };
  for (const clave of claves) {
    const previo = previos[clave];
    if (previo === undefined) {
      delete restaurados[clave];
    } else {
      restaurados[clave] = previo;
    }
  }
  return restaurados;
}

export function aplicarPuntuacionIa(
  estado: EstadoRevision,
  codigoMateria: string,
  grupo: GrupoDocentes,
  probabilidades: Probabilidades
): EstadoRevision {
  return actualizarMateria(estado, codigoMateria, (actual) => {
    if (actual.materia.tipo === "solo-nombres") {
      return actual;
    }
    const delGrupo = docentesDelGrupo(actual.materia.docentes, grupo);
    const nombresSiu = delGrupo.map((d) => d.nombreSiu);
    const puntuaciones = {
      ...actual.puntuaciones,
      ...leerPuntuaciones(delGrupo, probabilidades)
    };
    const docentes = anotarPuntuaciones(actual.materia.docentes, puntuaciones);
    const preseleccionados = preseleccionar(
      actual.materia.codigoEnBase,
      docentes.filter((d) => d.estado === "registrado" || nombresSiu.includes(d.nombreSiu)),
      actual.elegidos
    );
    const elegidos = { ...preseleccionados, ...actual.elegidos };
    const reasignados = depurarReasignaciones(
      docentes,
      actual.elegidos,
      elegidos,
      actual.reasignados
    );
    return {
      ...actual,
      materia: { ...actual.materia, docentes },
      elegidos,
      reasignados,
      puntuaciones,
      previoIa: {
        ...actual.previoIa,
        [grupo]: { nombresSiu, puntuaciones: actual.puntuaciones, elegidos: actual.elegidos }
      }
    };
  });
}

export function deshacerPuntuacionIa(
  estado: EstadoRevision,
  codigoMateria: string,
  grupo: GrupoDocentes
): EstadoRevision {
  return actualizarMateria(estado, codigoMateria, (actual) => {
    const previo = actual.previoIa[grupo];
    if (!previo || actual.materia.tipo === "solo-nombres") {
      return actual;
    }
    const puntuaciones = restaurar(actual.puntuaciones, previo.puntuaciones, previo.nombresSiu);
    const docentes = anotarPuntuaciones(actual.materia.docentes, puntuaciones);
    const elegidos = elegidosVigentes(
      docentes,
      restaurar(actual.elegidos, previo.elegidos, previo.nombresSiu)
    );
    const reasignados = depurarReasignaciones(
      docentes,
      actual.elegidos,
      elegidos,
      actual.reasignados
    );
    return {
      ...actual,
      materia: { ...actual.materia, docentes },
      elegidos,
      reasignados,
      puntuaciones,
      previoIa: { ...actual.previoIa, [grupo]: undefined }
    };
  });
}

export function aplicarNombresPropuestos(
  estado: EstadoRevision,
  codigoMateria: string,
  propuestos: Record<string, NombrePropuesto>
): EstadoRevision {
  return actualizarMateria(estado, codigoMateria, (actual) => ({
    ...actual,
    nombres: { ...propuestos, ...actual.nombres }
  }));
}

export function editarNombre(
  estado: EstadoRevision,
  codigoMateria: string,
  nombreSiu: string,
  nombre: NombreGenerado
): EstadoRevision {
  return actualizarMateria(estado, codigoMateria, (actual) => ({
    ...actual,
    nombres: {
      ...actual.nombres,
      [nombreSiu]: { ...actual.nombres[nombreSiu], nombre, confianza: null, motivos: [] }
    }
  }));
}

export function confirmarNombre(
  estado: EstadoRevision,
  codigoMateria: string,
  nombreSiu: string
): EstadoRevision {
  return actualizarMateria(estado, codigoMateria, (actual) => {
    const propuesto = actual.nombres[nombreSiu];
    if (!propuesto?.motivos.length) {
      return actual;
    }
    return {
      ...actual,
      nombres: { ...actual.nombres, [nombreSiu]: { ...propuesto, motivos: [] } }
    };
  });
}

export function materiasEnRevision(estado: EstadoRevision): MateriaEnRevision[] {
  return estado.orden.map((codigo) => estado.materias[codigo]!.materia);
}

export function estaAlDia(materia: MateriaEnRevision): boolean {
  return materia.tipo === "con-oferta" && materia.estaAlDia;
}

export function estaApartada(materia: MateriaEnRevision): boolean {
  return materia.tipo === "con-oferta" && materia.motivoApartada !== null;
}

export function materiasRevisadas(estado: EstadoRevision): Set<string> {
  return new Set(estado.orden.filter((codigo) => estaParaAplicar(estado.materias[codigo]!)));
}

export function materiasPorDecidir(estado: EstadoRevision): Set<string> {
  return new Set(
    materiasEnRevision(estado).flatMap((m) =>
      m.tipo === "con-oferta" && faltaDecidir(m) ? [m.codigo] : []
    )
  );
}

export function materiasConAvisos(estado: EstadoRevision): Set<string> {
  return new Set(
    materiasEnRevision(estado).flatMap((m) =>
      m.tipo === "con-oferta" && m.avisos.length > 0 ? [m.codigo] : []
    )
  );
}

export function materiasConNombresSinConfirmar(estado: EstadoRevision): Set<string> {
  return new Set(
    estado.orden.filter((codigo) =>
      nombresPedidos(estado.materias[codigo]!).some((n) => n.propuesto?.motivos.length)
    )
  );
}

export function resumenMateria(
  estado: EstadoRevision,
  codigoMateria: string
): ResumenMateria | null {
  const revision = estado.materias[codigoMateria];
  if (!revision) {
    return null;
  }
  const { materia, elegidos, reasignados, nombres, previoIa } = revision;
  const docentes: DocenteEmparejado[] = materia.docentes;
  const conteoCodigos = contarCodigosUsados(docentes, elegidos);
  const usados = new Set(conteoCodigos.keys());
  const nombresResueltos = new Set<string>();
  let resueltos = 0;

  for (const d of docentes) {
    if (esDocenteResuelto(d, revision, conteoCodigos)) {
      resueltos++;
      nombresResueltos.add(normalizarNombre(d.nombreSiu));
    }
  }

  const ausentes = ausentesSinElegir(revision);
  resueltos += ausentes.filter((d) => tieneNombre(revision, d.nombreSiu)).length;
  const totalDocentes = docentes.length + ausentes.length;

  const pendientes: DocentePendiente[] = docentes
    .filter((d): d is DocenteNuevo => d.estado === "nuevo")
    .map((docente) => {
      const elegido = elegidos[docente.nombreSiu] ?? "";
      return {
        docente,
        elegido,
        transferencia: resolverTransferencia(docente, elegido, reasignados.has(docente.nombreSiu)),
        estaResuelto: esDocenteResuelto(docente, revision, conteoCodigos)
      };
    });

  const vinculados = pendientes.filter((p) => p.docente.anterior);
  const sinVincular = pendientes.filter((p) => !p.docente.anterior);

  const oferta = materia.tipo === "con-oferta" ? materia : null;
  const estaDecidida = !oferta || !faltaDecidir(oferta);
  const firmasRegistradas = new Set(
    oferta?.catedrasRegistradas.map((c) => firmaCatedra(c.docentes.map((d) => d.codigo)))
  );
  const docentesPorNombre = new Map(docentes.map((d) => [normalizarNombre(d.nombreSiu), d]));
  const catedras = (oferta?.catedras ?? []).map((catedra) =>
    proyectarCatedra(
      catedra,
      oferta!.comisiones,
      docentesPorNombre,
      elegidos,
      nombres,
      nombresResueltos,
      firmasRegistradas
    )
  );

  return {
    materia,
    resueltos,
    totalDocentes,
    estaLista: resueltos === totalDocentes && estaDecidida,
    usados,
    vinculados,
    vinculadosElegidos: vinculados.filter((p) => Boolean(p.elegido)).length,
    sinVincular,
    sinVincularElegidos: sinVincular.filter((p) => Boolean(p.elegido)).length,
    nombresCompletos: nombresPedidos(revision),
    catedras,
    catedrasResueltas: catedras.filter((c) => c.estaResuelta).length,
    cambiosDeRol: cambiosDeRol(docentes),
    puedeDeshacerIa: {
      vinculados: previoIa.vinculados !== undefined,
      sinVincular: previoIa.sinVincular !== undefined
    },
    grafias: oferta ? grafiasEnRevision(oferta) : [],
    eleccionesAporte: oferta ? eleccionesAporte(oferta) : [],
    catedrasPorDesactivar:
      oferta && estaDecidida && !estaApartada(oferta)
        ? catedrasPorDesactivar(oferta, elegidos)
        : null
  };
}

function eleccionesAporte({ aportes, decisiones }: MateriaConOferta): EleccionAporte[] {
  return [...Map.groupBy(aportes, (a) => a.carrera)]
    .filter(([, propios]) => propios.length > 1)
    .map(([carrera, propios]) => ({
      carrera,
      opciones: compararAportes(propios),
      elegido: decisiones.aportes[carrera]
    }));
}

export function planificarAplicacion(estado: EstadoRevision): PlanificacionMateria[] {
  const planificaciones: PlanificacionMateria[] = [];
  for (const codigo of estado.orden) {
    const revision = estado.materias[codigo]!;
    if (estaParaAplicar(revision)) {
      planificaciones.push(planificarMateria(revision));
    }
  }
  return planificaciones;
}

function preseleccionar(
  codigoEnBase: string,
  anotados: DocenteEmparejado[],
  selecciones: Readonly<Record<string, string>>
): Record<string, string> {
  const preseleccionados: Record<string, string> = {};
  if (anotados.some((d) => d.estado === "nuevo" && d.probabilidadNuevo === undefined)) {
    return preseleccionados;
  }

  const ocupados = new Set([
    ...Object.values(selecciones),
    ...anotados.flatMap((d) => (d.estado === "registrado" ? [d.docente.codigo] : []))
  ]);
  const opciones = anotados
    .flatMap((d) =>
      d.estado === "nuevo"
        ? d.candidatos.map((candidato) => ({
            nombreSiu: d.nombreSiu,
            candidato,
            probabilidad: candidato.probabilidad ?? 0
          }))
        : []
    )
    .filter((o) => o.probabilidad >= 0.5)
    .sort(
      (a, b) =>
        b.probabilidad - a.probabilidad ||
        b.candidato.desglose.trigramas - a.candidato.desglose.trigramas ||
        Number(b.candidato.codigoMateria === codigoEnBase) -
          Number(a.candidato.codigoMateria === codigoEnBase)
    );
  for (const { nombreSiu, candidato } of opciones) {
    if (selecciones[nombreSiu] || preseleccionados[nombreSiu] || ocupados.has(candidato.codigo)) {
      continue;
    }
    preseleccionados[nombreSiu] = candidato.codigo;
    ocupados.add(candidato.codigo);
  }
  for (const docente of anotados) {
    if (
      docente.estado === "nuevo" &&
      !selecciones[docente.nombreSiu] &&
      (docente.probabilidadNuevo ?? 0) > 0.5
    ) {
      preseleccionados[docente.nombreSiu] = DOCENTE_NUEVO;
    }
  }
  return preseleccionados;
}

/** Descarta lo elegido para quienes ya no están o para docentes que ya no se pueden elegir. */
function elegidosVigentes(
  docentes: DocenteEmparejado[],
  elegidos: Readonly<Record<string, string>>
): Record<string, string> {
  const registrados = new Set(
    docentes.flatMap((d) => (d.estado === "registrado" ? [d.docente.codigo] : []))
  );
  return Object.fromEntries(
    docentes.flatMap((docente) => {
      const elegido = elegidos[docente.nombreSiu];
      const sigueVigente =
        docente.estado === "nuevo" &&
        elegido &&
        !registrados.has(elegido) &&
        (elegido === DOCENTE_NUEVO || esElegible(docente, elegido));
      return sigueVigente ? [[docente.nombreSiu, elegido]] : [];
    })
  );
}

function esElegible({ anterior, candidatos }: DocenteNuevo, codigo: string) {
  return anterior?.codigo === codigo || candidatos.some((c) => c.codigo === codigo);
}

function depurarReasignaciones(
  docentes: DocenteEmparejado[],
  anteriores: Readonly<Record<string, string>>,
  siguientes: Readonly<Record<string, string>>,
  reasignados: ReadonlySet<string>
): ReadonlySet<string> {
  if (!reasignados.size) {
    return reasignados;
  }
  const porNombre = new Map(
    docentes.filter((d): d is DocenteNuevo => d.estado === "nuevo").map((d) => [d.nombreSiu, d])
  );
  const vigentes = new Set<string>();
  for (const nombreSiu of reasignados) {
    const valor = siguientes[nombreSiu];
    const docente = porNombre.get(nombreSiu);
    if (
      valor &&
      valor === anteriores[nombreSiu] &&
      docente &&
      resolverTransferencia(docente, valor, true) !== null
    ) {
      vigentes.add(nombreSiu);
    }
  }
  return vigentes;
}

function resolverTransferencia(
  docente: DocenteNuevo,
  elegido: string | undefined,
  reasignar: boolean
): TransferenciaVinculo | null {
  const { anterior } = docente;
  if (!anterior?.nombreSiu || !elegido || elegido === anterior.codigo) {
    return null;
  }
  if (elegido === DOCENTE_NUEVO) {
    return { anterior, destino: { nombre: "el docente nuevo" }, reasignar };
  }
  const candidato = docente.candidatos.find((c) => c.codigo === elegido);
  if (!candidato) {
    return null;
  }
  return {
    anterior,
    destino: { nombre: candidato.nombre, codigoMateria: candidato.codigoMateria },
    reasignar
  };
}

function contarCodigosUsados(
  docentes: DocenteEmparejado[],
  elegidos: Readonly<Record<string, string>>
): Map<string, number> {
  const conteo = new Map<string, number>();
  const sumar = (codigo: string) => conteo.set(codigo, (conteo.get(codigo) ?? 0) + 1);
  for (const docente of docentes) {
    if (docente.estado === "registrado") {
      sumar(docente.docente.codigo);
    } else {
      const valor = elegidos[docente.nombreSiu];
      if (valor && valor !== DOCENTE_NUEVO) {
        sumar(valor);
      }
    }
  }
  return conteo;
}

function conservaNombreSiu(nombreSiu: string, docente: DocenteRegistrado) {
  return normalizarNombre(docente.nombreSiu ?? "") === normalizarNombre(nombreSiu);
}

function necesitaNombre(
  docente: DocenteEmparejado,
  elegidos: Readonly<Record<string, string>>
): boolean {
  if (docente.estado === "registrado") {
    return leFaltaNombre(docente.docente);
  }
  const { nombreSiu, anterior } = docente;
  const elegido = elegidos[nombreSiu];
  if (!elegido) {
    return false;
  }
  return (
    anterior?.codigo !== elegido ||
    !conservaNombreSiu(nombreSiu, anterior) ||
    leFaltaNombre(anterior)
  );
}

function ausentesSinElegir({ materia, elegidos }: RevisionMateria): DocenteVinculado[] {
  const usados = new Set(Object.values(elegidos));
  return materia.ausentes.filter((d) => !usados.has(d.codigo));
}

function tieneNombre({ nombres }: RevisionMateria, nombreSiu: string) {
  const propuesto = nombres[nombreSiu];
  return !propuesto?.motivos.length && esNombreCompleto(nombreSiu, propuesto?.nombre);
}

function nombresPedidos(revision: RevisionMateria): NombreCompletoPedido[] {
  const { materia, elegidos, nombres } = revision;
  const pedido = (nombreSiu: string, codigo: string | undefined): NombreCompletoPedido => ({
    nombreSiu,
    codigoDocente: codigo === DOCENTE_NUEVO ? undefined : codigo,
    propuesto: nombres[nombreSiu],
    estaCompleto: tieneNombre(revision, nombreSiu)
  });
  return [
    ...materia.docentes
      .filter((d) => necesitaNombre(d, elegidos))
      .map((d) =>
        pedido(d.nombreSiu, d.estado === "registrado" ? d.docente.codigo : elegidos[d.nombreSiu])
      ),
    ...ausentesSinElegir(revision).map((d) => pedido(d.nombreSiu, d.codigo))
  ];
}

export function armarPedidoNombres(nombres: NombreCompletoPedido[]): PedidoNombres {
  const pendientes = nombres.filter((n) => !n.propuesto);
  return {
    nombresSiu: pendientes.map((n) => n.nombreSiu),
    codigosPorNombreSiu: Object.fromEntries(
      pendientes.flatMap(({ nombreSiu, codigoDocente }) =>
        codigoDocente ? [[nombreSiu, codigoDocente]] : []
      )
    )
  };
}

function esDocenteResuelto(
  docente: DocenteEmparejado,
  revision: RevisionMateria,
  conteoCodigos: ReadonlyMap<string, number>
): boolean {
  const { elegidos } = revision;
  if (necesitaNombre(docente, elegidos) && !tieneNombre(revision, docente.nombreSiu)) {
    return false;
  }
  if (docente.estado === "registrado") {
    return conteoCodigos.get(docente.docente.codigo) === 1;
  }
  const elegido = elegidos[docente.nombreSiu];
  if (!elegido || elegido === DOCENTE_NUEVO) {
    return elegido === DOCENTE_NUEVO;
  }
  return esElegible(docente, elegido) && conteoCodigos.get(elegido) === 1;
}

function estaLista(revision: RevisionMateria): boolean {
  const conteoCodigos = contarCodigosUsados(revision.materia.docentes, revision.elegidos);
  return (
    revision.materia.docentes.every((d) => esDocenteResuelto(d, revision, conteoCodigos)) &&
    ausentesSinElegir(revision).every((d) => tieneNombre(revision, d.nombreSiu))
  );
}

function estaParaAplicar(revision: RevisionMateria): boolean {
  const { materia } = revision;
  const puedeAplicarse =
    materia.tipo === "solo-nombres" ||
    (!materia.estaAlDia && !materia.motivoApartada && !faltaDecidir(materia));
  return puedeAplicarse && estaLista(revision);
}

function proyectarCatedra(
  catedra: Catedra,
  comisiones: ComisionUnificada[],
  docentesPorNombre: ReadonlyMap<string, DocenteEmparejado>,
  elegidos: Readonly<Record<string, string>>,
  nombres: Readonly<Record<string, NombrePropuesto>>,
  nombresResueltos: ReadonlySet<string>,
  firmasRegistradas: ReadonlySet<string>
): CatedraEnRevision {
  const unicos = catedra.docentes
    .filter(
      (docente, i) =>
        catedra.docentes.findIndex(
          (d) => normalizarNombre(d.nombre) === normalizarNombre(docente.nombre)
        ) === i
    )
    .map((d) => {
      const clave = normalizarNombre(d.nombre);
      const docente = docentesPorNombre.get(clave);
      const rolMapeado = mapearRol(d.rol);
      let nombreCorto = nombreCortoPorDefecto(d.nombre);
      let codigo: string | undefined;
      let motivo: MotivoRevision | undefined = "sin-vinculo";

      if (docente?.estado === "registrado") {
        nombreCorto = docente.docente.nombre;
        codigo = docente.docente.codigo;
        motivo = undefined;
      } else if (docente?.estado === "nuevo") {
        const valor = elegidos[docente.nombreSiu];
        if (!valor) {
          motivo = docente.motivo;
        } else if (valor === DOCENTE_NUEVO) {
          nombreCorto =
            nombres[docente.nombreSiu]?.nombre.apellidos.trim() ||
            nombreCortoPorDefecto(docente.nombreSiu);
          codigo = DOCENTE_NUEVO;
          motivo = undefined;
        } else {
          const elegidoDocente =
            docente.anterior?.codigo === valor
              ? docente.anterior
              : docente.candidatos.find((c) => c.codigo === valor);
          if (elegidoDocente) {
            nombreCorto = elegidoDocente.nombre;
            codigo = elegidoDocente.codigo;
            motivo = undefined;
          } else {
            motivo = docente.motivo;
          }
        }
      }

      return { nombreSiu: d.nombre, nombreCorto, codigo, motivo, rolMapeado };
    })
    .sort((a, b) => prioridadRol(a.rolMapeado) - prioridadRol(b.rolMapeado));

  const integrantes: IntegranteCatedra[] = unicos.map(
    ({ nombreSiu, nombreCorto, codigo, motivo }) => ({
      nombreSiu,
      nombreCorto,
      pendiente: codigo === undefined,
      motivo
    })
  );
  const codigos = unicos.map((d) => d.codigo);
  const firma = firmarDocentes(catedra.docentes);
  return {
    comisiones: catedra.comisiones,
    integrantes,
    nombre: integrantes.map((i) => i.nombreCorto).join("-"),
    esNueva:
      firmasRegistradas.size === 0 ||
      codigos.includes(DOCENTE_NUEVO) ||
      (codigos.every((c) => c !== undefined) && !firmasRegistradas.has(firmaCatedra(codigos))),
    estaResuelta: integrantes.every((i) => nombresResueltos.has(normalizarNombre(i.nombreSiu))),
    comisionesConDiferencias: comisiones.filter(
      (c) => c.tieneDiferencias && firmarDocentes(c.docentes) === firma
    )
  };
}

function planificarDocente(
  docente: DocenteEmparejado,
  codigoEnBase: string,
  elegido: string | undefined,
  reasignar: boolean,
  nombre: NombreGenerado | undefined
): AccionDocente {
  const { nombreSiu } = docente;
  if (docente.estado === "registrado") {
    return { tipo: "mantener", nombreSiu, codigo: docente.docente.codigo };
  }
  if (!elegido) {
    throw new RevisionIncompleta(`Falta resolver a ${nombreSiu}.`);
  }

  const { anterior } = docente;
  if (anterior?.codigo === elegido && conservaNombreSiu(nombreSiu, anterior)) {
    return { tipo: "mantener", nombreSiu, codigo: elegido };
  }
  if (!nombre || !esNombreCompleto(nombreSiu, nombre)) {
    throw new RevisionIncompleta(`Falta el nombre completo de ${nombreSiu}.`);
  }
  if (anterior?.codigo === elegido) {
    return {
      tipo: "revincular",
      nombreSiu,
      codigo: elegido,
      nombreSiuAnterior: anterior.nombreSiu ?? nombreSiu,
      nombre
    };
  }

  const transferencia = resolverTransferencia(docente, elegido, reasignar);
  const desvinculo = transferencia
    ? {
        codigo: transferencia.anterior.codigo,
        nombreSiu: transferencia.anterior.nombreSiu!,
        mover: transferencia.reasignar
      }
    : undefined;

  if (elegido === DOCENTE_NUEVO) {
    return { tipo: "alta", nombreSiu, nombre, desvinculo };
  }
  const candidato = docente.candidatos.find((c) => c.codigo === elegido);
  if (!candidato) {
    throw new RevisionIncompleta(`${nombreSiu} tiene un docente que no es candidato.`);
  }
  return {
    tipo: candidato.codigoMateria === codigoEnBase ? "vincular" : "copiar",
    nombreSiu,
    codigo: elegido,
    nombre,
    desvinculo
  };
}

function planificarNombres(revision: RevisionMateria): NombreFaltante[] {
  const { materia, elegidos, nombres } = revision;
  const conservados = materia.docentes.flatMap((d) => {
    const docente = d.estado === "registrado" ? d.docente : d.anterior;
    const seConserva =
      d.estado === "registrado" ||
      (docente?.codigo === elegidos[d.nombreSiu] && conservaNombreSiu(d.nombreSiu, docente!));
    return seConserva && docente && leFaltaNombre(docente)
      ? [{ docente, propuesto: nombres[d.nombreSiu] }]
      : [];
  });
  const ausentes = ausentesSinElegir(revision).map((docente) => ({
    docente,
    propuesto: nombres[docente.nombreSiu]
  }));
  return [...conservados, ...ausentes].map(({ docente: { codigo, nombreSiu }, propuesto }) => {
    if (!propuesto) {
      throw new RevisionIncompleta(`Falta el nombre completo de ${nombreSiu}.`);
    }
    return { codigo, nombreSiu, nombre: propuesto.nombre };
  });
}

function planificarMateria(revision: RevisionMateria): PlanificacionMateria {
  const { materia, elegidos, reasignados, nombres } = revision;
  if (materia.tipo === "solo-nombres") {
    return { tipo: materia.tipo, codigo: materia.codigo, nombres: planificarNombres(revision) };
  }
  const docentes = materia.docentes.map((d) =>
    planificarDocente(
      d,
      materia.codigoEnBase,
      elegidos[d.nombreSiu],
      reasignados.has(d.nombreSiu),
      nombres[d.nombreSiu]?.nombre
    )
  );

  const codigos = docentes.flatMap((d) => ("codigo" in d ? [d.codigo] : []));
  if (new Set(codigos).size !== codigos.length) {
    throw new RevisionIncompleta(`En ${materia.codigo} hay un docente elegido dos veces.`);
  }

  return {
    tipo: materia.tipo,
    codigo: materia.codigo,
    nombre: materia.nombre,
    codigoEnBase: materia.codigoEnBase,
    esAlta: materia.esAlta,
    codigosCarreras: materia.codigosCarreras,
    cuatrimestre: materia.cuatrimestre,
    docentes,
    catedras: materia.catedras.map((c) => ({
      docentes: c.docentes.map(({ nombre, rol }) => ({ nombre, rol }))
    })),
    nombres: planificarNombres(revision),
    grafias: materia.grafiasDudosas.flatMap((g) => (g.decision ? [g.decision] : []))
  };
}
