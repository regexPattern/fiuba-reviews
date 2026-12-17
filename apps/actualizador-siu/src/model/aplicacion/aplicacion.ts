import type { DocenteEmparejado, DocenteRegistrado, MateriaEnRevision } from "@/model/docentes";
import type { Decision } from "@/model/revision/revision";
import { z } from "zod";
import { normalizarNombre } from "@/model/nombres";
import { DOCENTE_NUEVO } from "@/model/revision/puntuacion";

const texto = z.string().refine((s) => s.trim().length > 0);

export const SchemaNombreGenerado = z.object({ nombres: z.string(), apellidos: texto });
export type NombreGenerado = z.infer<typeof SchemaNombreGenerado>;

const SchemaDesvinculo = z.object({
  codigo: z.uuid(),
  nombreSiu: texto,
  mover: z.boolean()
});

const SchemaAccionDocente = z.discriminatedUnion("tipo", [
  z.object({ tipo: z.literal("mantener"), nombreSiu: texto, codigo: z.uuid() }),
  z.object({
    tipo: z.literal("revincular"),
    nombreSiu: texto,
    codigo: z.uuid(),
    nombreSiuAnterior: texto
  }),
  z.object({
    tipo: z.literal("vincular"),
    nombreSiu: texto,
    codigo: z.uuid(),
    desvinculo: SchemaDesvinculo.optional()
  }),
  z.object({
    tipo: z.literal("copiar"),
    nombreSiu: texto,
    codigo: z.uuid(),
    desvinculo: SchemaDesvinculo.optional()
  }),
  z.object({
    tipo: z.literal("alta"),
    nombreSiu: texto,
    nombre: SchemaNombreGenerado,
    desvinculo: SchemaDesvinculo.optional()
  })
]);
export type AccionDocente = z.infer<typeof SchemaAccionDocente>;

export const SchemaPlanificacionMateria = z.object({
  codigo: texto,
  nombre: texto,
  codigoEnBase: texto,
  esAlta: z.boolean(),
  carreras: z.array(texto),
  cuatrimestre: z.object({ numero: z.union([z.literal(1), z.literal(2)]), anio: z.number().int() }),
  docentes: z.array(SchemaAccionDocente),
  catedras: z.array(
    z.object({ docentes: z.array(z.object({ nombre: texto, rol: z.string().nullable() })) })
  )
});
export type PlanificacionMateria = z.infer<typeof SchemaPlanificacionMateria>;

export class RevisionIncompleta extends Error {}

export function planificarDocente(
  docente: DocenteEmparejado,
  codigoEnBase: string,
  elegido: string | undefined,
  reasignado: string | undefined,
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
  if (anterior?.codigo === elegido) {
    return anterior.nombreSiu === nombreSiu
      ? { tipo: "mantener", nombreSiu, codigo: elegido }
      : {
          tipo: "revincular",
          nombreSiu,
          codigo: elegido,
          nombreSiuAnterior: anterior.nombreSiu ?? nombreSiu
        };
  }

  const desvinculo = anterior?.nombreSiu
    ? { codigo: anterior.codigo, nombreSiu: anterior.nombreSiu, mover: reasignado === elegido }
    : undefined;
  if (elegido === DOCENTE_NUEVO) {
    if (!nombre) {
      throw new RevisionIncompleta(`Falta el nombre de ${nombreSiu}.`);
    }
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
    desvinculo
  };
}

export function planificarMateria(
  materia: MateriaEnRevision,
  decision: Decision | undefined,
  elegidos: Record<string, string>,
  reasignaciones: Record<string, string>,
  nombres: Record<string, NombreGenerado>
): PlanificacionMateria {
  const codigoEnBase = decision?.accion === "vincular" ? decision.de : materia.codigo;
  const docentes = materia.docentes.map((d) =>
    planificarDocente(
      d,
      codigoEnBase,
      elegidos[d.nombreSiu],
      reasignaciones[d.nombreSiu],
      nombres[d.nombreSiu]
    )
  );

  const codigos = docentes.flatMap((d) => ("codigo" in d ? [d.codigo] : []));
  if (new Set(codigos).size !== codigos.length) {
    throw new RevisionIncompleta(`En ${materia.codigo} hay un docente elegido dos veces.`);
  }

  return {
    codigo: materia.codigo,
    nombre: materia.nombre,
    codigoEnBase,
    esAlta: decision?.accion === "alta",
    carreras: materia.carreras,
    cuatrimestre: materia.cuatrimestre,
    docentes,
    catedras: materia.catedras.map((c) => ({
      docentes: c.docentes.map(({ nombre, rol }) => ({ nombre, rol }))
    }))
  };
}

export class ConflictoAplicacion extends Error {}

export function verificarPlanificacion(
  planificacion: PlanificacionMateria,
  disponibles: DocenteRegistrado[]
) {
  const porCodigo = new Map(disponibles.map((d) => [d.codigo, d]));
  const esPropio = (codigo: string, nombreSiu?: string | null) => {
    const docente = porCodigo.get(codigo);
    return (
      docente?.codigoMateria === planificacion.codigo &&
      (nombreSiu === undefined ||
        normalizarNombre(docente.nombreSiu ?? "") === normalizarNombre(nombreSiu ?? ""))
    );
  };
  const esValida = (accion: AccionDocente) => {
    switch (accion.tipo) {
      case "mantener":
        return esPropio(accion.codigo, accion.nombreSiu);
      case "revincular":
        return esPropio(accion.codigo, accion.nombreSiuAnterior);
      case "vincular":
        return esPropio(accion.codigo);
      case "copiar": {
        const docente = porCodigo.get(accion.codigo);
        return !!docente && !esPropio(accion.codigo) && !docente.estaCopiado;
      }
      case "alta":
        return true;
    }
  };

  for (const accion of planificacion.docentes) {
    const desvinculo = "desvinculo" in accion ? accion.desvinculo : undefined;
    if (!esValida(accion) || (desvinculo && !esPropio(desvinculo.codigo, desvinculo.nombreSiu))) {
      throw new ConflictoAplicacion(
        `${accion.nombreSiu} en ${planificacion.codigo}: el docente cambió en la base desde que se preparó la revisión.`
      );
    }
  }
}
