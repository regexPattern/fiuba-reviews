import { normalizarNombre } from "./nombres";

export type MateriaConCodigo = { codigo: string; nombre: string };

export type MateriaRegistrada = MateriaConCodigo & {
  esVigente: boolean;
};

export type CambioCodigo = { de: string; a: string; nombre: string };

export type PlanificacionCodigos = {
  cambios: CambioCodigo[];
  ambiguos: (MateriaConCodigo & { candidatos: string[] })[];
  sinRegistrar: MateriaConCodigo[];
  pendientes: MateriaConCodigo[];
};

export type SincronizacionCodigos = Omit<PlanificacionCodigos, "cambios"> & {
  aplicados: CambioCodigo[];
  fallidos: (CambioCodigo & { error: string })[];
};

export function esNoIdentificada(codigo: string) {
  return /^XX\d{3}$/.test(codigo);
}

export function planificarCodigos(
  ofertadas: MateriaConCodigo[],
  registradas: MateriaRegistrada[]
): PlanificacionCodigos {
  const codigosRegistrados = new Set(registradas.map((m) => m.codigo));
  const codigosOfertados = new Set(ofertadas.map((m) => m.codigo));
  const noIdentificadas = registradas.filter(
    (m) => m.esVigente && esNoIdentificada(m.codigo) && !codigosOfertados.has(m.codigo)
  );

  const candidatas = new Map<string, MateriaRegistrada[]>();
  for (const materia of ofertadas) {
    if (codigosRegistrados.has(materia.codigo) || candidatas.has(materia.codigo)) {
      continue;
    }
    const nombre = normalizarNombre(materia.nombre);
    candidatas.set(
      materia.codigo,
      noIdentificadas.filter((p) => normalizarNombre(p.nombre) === nombre)
    );
  }

  const reclamos = new Map<string, number>();
  for (const lista of candidatas.values()) {
    for (const p of lista) {
      reclamos.set(p.codigo, (reclamos.get(p.codigo) ?? 0) + 1);
    }
  }

  const planificacion: PlanificacionCodigos = {
    cambios: [],
    ambiguos: [],
    sinRegistrar: [],
    pendientes: []
  };
  const nombres = new Map(ofertadas.map((m) => [m.codigo, m.nombre]));

  for (const [codigo, lista] of candidatas) {
    const nombre = nombres.get(codigo)!;
    const [unica] = lista;

    if (!unica) {
      planificacion.sinRegistrar.push({ codigo, nombre });
    } else if (lista.length === 1 && reclamos.get(unica.codigo) === 1) {
      planificacion.cambios.push({ de: unica.codigo, a: codigo, nombre: unica.nombre });
    } else {
      planificacion.ambiguos.push({ codigo, nombre, candidatos: lista.map((p) => p.codigo) });
    }
  }

  planificacion.pendientes = noIdentificadas
    .filter((p) => !reclamos.has(p.codigo))
    .map(({ codigo, nombre }) => ({ codigo, nombre }));

  return planificacion;
}

export type DependenciasCodigos = {
  getMateriasRegistradas: () => Promise<MateriaRegistrada[]>;
  cambiarCodigo: (cambio: CambioCodigo) => Promise<boolean>;
  refrescarVistas: () => Promise<void>;
};

export async function sincronizarCodigos(
  ofertadas: MateriaConCodigo[],
  { getMateriasRegistradas, cambiarCodigo, refrescarVistas }: DependenciasCodigos
): Promise<SincronizacionCodigos> {
  const planificacion = planificarCodigos(ofertadas, await getMateriasRegistradas());
  const { cambios, ...resto } = planificacion;
  const sincronizacion: SincronizacionCodigos = { ...resto, aplicados: [], fallidos: [] };

  for (const cambio of cambios) {
    try {
      if (await cambiarCodigo(cambio)) {
        sincronizacion.aplicados.push(cambio);
      } else {
        sincronizacion.fallidos.push({
          ...cambio,
          error: "El código de origen o de destino cambió."
        });
      }
    } catch (error) {
      sincronizacion.fallidos.push({ ...cambio, error: String(error) });
    }
  }

  if (sincronizacion.aplicados.length > 0) {
    await refrescarVistas();
  }
  return sincronizacion;
}
