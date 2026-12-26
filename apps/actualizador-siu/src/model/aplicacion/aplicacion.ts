import { z } from "zod";
import { leFaltaNombre, type DocenteRegistrado } from "@/model/docentes";
import { esNombreCompleto, normalizarNombre, SchemaNombreGenerado } from "@/model/nombres";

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
    nombreSiuAnterior: texto,
    nombre: SchemaNombreGenerado
  }),
  z.object({
    tipo: z.literal("vincular"),
    nombreSiu: texto,
    codigo: z.uuid(),
    nombre: SchemaNombreGenerado,
    desvinculo: SchemaDesvinculo.optional()
  }),
  z.object({
    tipo: z.literal("copiar"),
    nombreSiu: texto,
    codigo: z.uuid(),
    nombre: SchemaNombreGenerado,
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

const SchemaNombreFaltante = z
  .object({ codigo: z.uuid(), nombreSiu: texto, nombre: SchemaNombreGenerado })
  .refine((n) => esNombreCompleto(n.nombreSiu, n.nombre));
export type NombreFaltante = z.infer<typeof SchemaNombreFaltante>;

const SchemaDecisionGrafias = z
  .object({ grafias: z.tuple([texto, texto]), conservada: texto.nullable() })
  .refine(({ grafias: [a, b] }) => normalizarNombre(a) !== normalizarNombre(b))
  .refine(
    ({ grafias, conservada }) =>
      conservada === null ||
      grafias.some((g) => normalizarNombre(g) === normalizarNombre(conservada))
  );

const SchemaPlanificacionConOferta = z.object({
  tipo: z.literal("con-oferta"),
  codigo: texto,
  nombre: texto,
  codigoEnBase: texto,
  esAlta: z.boolean(),
  codigosCarreras: z.array(z.number().int()),
  cuatrimestre: z.object({ numero: z.union([z.literal(1), z.literal(2)]), anio: z.number().int() }),
  docentes: z.array(
    SchemaAccionDocente.refine(
      (a) => a.tipo === "mantener" || esNombreCompleto(a.nombreSiu, a.nombre)
    )
  ),
  // Aplicar una oferta sin cátedras desactivaría todas las de la materia.
  catedras: z
    .array(
      z.object({
        docentes: z.array(z.object({ nombre: texto, rol: z.string().nullable() })).min(1)
      })
    )
    .min(1),
  aportes: z.record(texto, z.int().nonnegative()),
  grafias: z.array(SchemaDecisionGrafias),
  nombres: z.array(SchemaNombreFaltante)
});
export type PlanificacionConOferta = z.infer<typeof SchemaPlanificacionConOferta>;

// Es estricto para que nunca lleve cátedras: aplicarlas sin una oferta desactivaría las activas.
const SchemaPlanificacionSoloNombres = z.strictObject({
  tipo: z.literal("solo-nombres"),
  codigo: texto,
  nombres: z.array(SchemaNombreFaltante).min(1)
});
export type PlanificacionSoloNombres = z.infer<typeof SchemaPlanificacionSoloNombres>;

export const SchemaPlanificacionMateria = z.discriminatedUnion("tipo", [
  SchemaPlanificacionConOferta,
  SchemaPlanificacionSoloNombres
]);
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

  const conflicto = (nombreSiu: string) =>
    new ConflictoAplicacion(
      `${nombreSiu} en ${planificacion.codigo}: el docente cambió en la base desde que se preparó la revisión.`
    );

  for (const { codigo, nombreSiu } of planificacion.nombres) {
    if (!esPropio(codigo, nombreSiu) || !leFaltaNombre(porCodigo.get(codigo)!)) {
      throw conflicto(nombreSiu);
    }
  }
  if (planificacion.tipo === "solo-nombres") {
    return;
  }
  for (const accion of planificacion.docentes) {
    const desvinculo = "desvinculo" in accion ? accion.desvinculo : undefined;
    if (!esValida(accion) || (desvinculo && !esPropio(desvinculo.codigo, desvinculo.nombreSiu))) {
      throw conflicto(accion.nombreSiu);
    }
  }
}
