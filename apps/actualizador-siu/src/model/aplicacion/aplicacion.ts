import type { DocenteRegistrado } from "@/model/docentes";
import { z } from "zod";
import { normalizarNombre, SchemaNombreGenerado } from "@/model/nombres";

const texto = z.string().refine((s) => s.trim().length > 0);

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

export class ConflictoAplicacion extends Error {}

export class ConflictoReasignacion extends Error {}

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
