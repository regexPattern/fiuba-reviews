import { normalizarNombre } from "./nombres";

export type MateriaConCodigo = { codigo: string; nombre: string };

export type MateriaRegistrada = MateriaConCodigo & {
  /** Indica si la materia está en algún plan vigente. */
  esVigente: boolean;
};

export type CambioCodigo = { de: string; a: string; nombre: string };

export type PlanCodigos = {
  /** Materias provisorias cuyo nombre coincide con el de una sola materia de la oferta. */
  cambios: CambioCodigo[];
  /** Materias de la oferta que coinciden con varias provisorias, o que comparten candidata. */
  ambiguos: (MateriaConCodigo & { candidatos: string[] })[];
  /** Materias de la oferta que no están en la base ni coinciden con una provisoria. */
  sinRegistrar: MateriaConCodigo[];
  /** Materias provisorias vigentes que ninguna materia de la oferta reclama. */
  pendientes: MateriaConCodigo[];
};

export type ResumenCodigos = Omit<PlanCodigos, "cambios"> & {
  aplicados: CambioCodigo[];
  fallidos: (CambioCodigo & { error: string })[];
};

/**
 * Indica si el código es uno provisorio (`XX###`), de las materias de los planes nuevos que se
 * cargaron antes de conocer su código en el SIU.
 */
export function esCodigoProvisorio(codigo: string) {
  return /^XX\d{3}$/.test(codigo);
}

/**
 * Decide qué materias provisorias pasan a tener el código del SIU. Solo cambia las que coinciden
 * por nombre normalizado de a pares, sin ninguna otra candidata; el resto queda para revisar.
 */
export function planificarCodigos(
  ofertadas: MateriaConCodigo[],
  registradas: MateriaRegistrada[]
): PlanCodigos {
  const codigosRegistrados = new Set(registradas.map((m) => m.codigo));
  const codigosOfertados = new Set(ofertadas.map((m) => m.codigo));
  const provisorias = registradas.filter(
    (m) => m.esVigente && esCodigoProvisorio(m.codigo) && !codigosOfertados.has(m.codigo)
  );

  const candidatas = new Map<string, MateriaRegistrada[]>();
  for (const materia of ofertadas) {
    if (codigosRegistrados.has(materia.codigo) || candidatas.has(materia.codigo)) continue;
    const nombre = normalizarNombre(materia.nombre);
    candidatas.set(
      materia.codigo,
      provisorias.filter((p) => normalizarNombre(p.nombre) === nombre)
    );
  }

  const reclamos = new Map<string, number>();
  for (const lista of candidatas.values()) {
    for (const p of lista) reclamos.set(p.codigo, (reclamos.get(p.codigo) ?? 0) + 1);
  }

  const plan: PlanCodigos = { cambios: [], ambiguos: [], sinRegistrar: [], pendientes: [] };
  const nombres = new Map(ofertadas.map((m) => [m.codigo, m.nombre]));

  for (const [codigo, lista] of candidatas) {
    const nombre = nombres.get(codigo)!;
    const [unica] = lista;

    if (!unica) {
      plan.sinRegistrar.push({ codigo, nombre });
    } else if (lista.length === 1 && reclamos.get(unica.codigo) === 1) {
      plan.cambios.push({ de: unica.codigo, a: codigo, nombre: unica.nombre });
    } else {
      plan.ambiguos.push({ codigo, nombre, candidatos: lista.map((p) => p.codigo) });
    }
  }

  plan.pendientes = provisorias
    .filter((p) => !reclamos.has(p.codigo))
    .map(({ codigo, nombre }) => ({ codigo, nombre }));

  return plan;
}

export type DependenciasCodigos = {
  getMateriasRegistradas: () => Promise<MateriaRegistrada[]>;
  /** Devuelve `false` si no cambió nada, porque otra ejecución ya lo había aplicado. */
  cambiarCodigo: (cambio: CambioCodigo) => Promise<boolean>;
  refrescarVistas: () => Promise<void>;
};

/**
 * Cambia el código de las materias provisorias que se pueden resolver sin intervención. Un cambio
 * que falla no frena a los demás.
 */
export async function sincronizarCodigos(
  ofertadas: MateriaConCodigo[],
  { getMateriasRegistradas, cambiarCodigo, refrescarVistas }: DependenciasCodigos,
  onPlanificado?: (plan: PlanCodigos) => void
): Promise<ResumenCodigos> {
  const plan = planificarCodigos(ofertadas, await getMateriasRegistradas());
  onPlanificado?.(plan);
  const { cambios, ...resto } = plan;
  const resumen: ResumenCodigos = { ...resto, aplicados: [], fallidos: [] };

  for (const cambio of cambios) {
    try {
      if (await cambiarCodigo(cambio)) resumen.aplicados.push(cambio);
      else resumen.fallidos.push({ ...cambio, error: "El código de origen o de destino cambió." });
    } catch (error) {
      resumen.fallidos.push({ ...cambio, error: String(error) });
    }
  }

  if (resumen.aplicados.length > 0) await refrescarVistas();
  return resumen;
}
