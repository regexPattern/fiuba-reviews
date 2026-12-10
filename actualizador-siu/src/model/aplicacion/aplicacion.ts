import type { DocenteRegistrado, MateriaEnRevision } from "@/model/docentes";
import type { Decision } from "@/model/revision/revision";
import { z } from "zod";
import { normalizarNombre } from "@/model/nombres";
import { DOCENTE_NUEVO } from "@/model/revision/puntuacion";

const texto = z.string().refine((s) => s.trim().length > 0);

/** Los nombres quedan vacíos si el SIU trae una sola palabra. */
export const SchemaNombreGenerado = z.object({ nombres: z.string(), apellidos: texto });
export type NombreGenerado = z.infer<typeof SchemaNombreGenerado>;

/** Docente del vínculo anterior que pierde el nombre del SIU. */
const SchemaDesvinculo = z.object({
  codigo: z.uuid(),
  nombreSiu: texto,
  /** Indica si se le pasa al nuevo lo que recibió desde que se vinculó. */
  mover: z.boolean()
});

const SchemaAccionDocente = z.discriminatedUnion("tipo", [
  /** Ya estaba vinculado con el mismo nombre del SIU. */
  z.object({ tipo: z.literal("mantener"), nombreSiu: texto, codigo: z.uuid() }),
  /** Se confirma el vínculo anterior, que tenía otro nombre del SIU (por ejemplo, recortado). */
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
  /** El docente es de una equivalencia del plan anterior y se copia a la materia. */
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

export const SchemaPlanMateria = z.object({
  codigo: texto,
  nombre: texto,
  /** Código con el que la materia está en la base antes de aplicar. */
  codigoEnBase: texto,
  /** Indica si la materia no está en la base y hay que darla de alta. */
  esAlta: z.boolean(),
  carreras: z.array(texto),
  cuatrimestre: z.object({ numero: z.union([z.literal(1), z.literal(2)]), anio: z.number().int() }),
  docentes: z.array(SchemaAccionDocente),
  catedras: z.array(
    z.object({ docentes: z.array(z.object({ nombre: texto, rol: z.string().nullable() })) })
  )
});
export type PlanMateria = z.infer<typeof SchemaPlanMateria>;

export class RevisionIncompleta extends Error {}

/**
 * Traduce lo que se eligió en la revisión de una materia a lo que hay que escribir en la base.
 * Falla si queda algún docente sin resolver o sin nombre generado.
 */
export function planificarMateria(
  materia: MateriaEnRevision,
  decision: Decision | undefined,
  elegidos: Record<string, string>,
  reasignaciones: Record<string, string>,
  nombres: Record<string, NombreGenerado>
): PlanMateria {
  const codigoEnBase = decision?.accion === "vincular" ? decision.de : materia.codigo;
  const docentes = materia.docentes.map((docente): AccionDocente => {
    const { nombreSiu } = docente;
    if (docente.estado === "registrado")
      return { tipo: "mantener", nombreSiu, codigo: docente.docente.codigo };

    const valor = elegidos[nombreSiu];
    if (!valor) throw new RevisionIncompleta(`Falta resolver a ${nombreSiu}.`);
    const { anterior } = docente;
    if (anterior?.codigo === valor)
      return anterior.nombreSiu === nombreSiu
        ? { tipo: "mantener", nombreSiu, codigo: valor }
        : {
            tipo: "revincular",
            nombreSiu,
            codigo: valor,
            nombreSiuAnterior: anterior.nombreSiu ?? nombreSiu
          };

    const desvinculo = anterior?.nombreSiu
      ? {
          codigo: anterior.codigo,
          nombreSiu: anterior.nombreSiu,
          mover: reasignaciones[nombreSiu] === valor
        }
      : undefined;
    if (valor === DOCENTE_NUEVO) {
      const nombre = nombres[nombreSiu];
      if (!nombre) throw new RevisionIncompleta(`Falta el nombre de ${nombreSiu}.`);
      return { tipo: "alta", nombreSiu, nombre, desvinculo };
    }
    const candidato = docente.candidatos.find((c) => c.codigo === valor);
    if (!candidato)
      throw new RevisionIncompleta(`${nombreSiu} tiene un docente que no es candidato.`);
    return {
      tipo: candidato.codigoMateria === codigoEnBase ? "vincular" : "copiar",
      nombreSiu,
      codigo: valor,
      desvinculo
    };
  });

  const codigos = docentes.flatMap((d) => ("codigo" in d ? [d.codigo] : []));
  if (new Set(codigos).size !== codigos.length)
    throw new RevisionIncompleta(`En ${materia.codigo} hay un docente elegido dos veces.`);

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

/**
 * Comprueba que los docentes del plan siguen en la base como estaban al revisar. `disponibles` son
 * los de la materia y sus equivalencias, leídos después de cambiarle el código.
 */
export function verificarPlan(plan: PlanMateria, disponibles: DocenteRegistrado[]) {
  const porCodigo = new Map(disponibles.map((d) => [d.codigo, d]));
  const propio = (codigo: string, nombreSiu?: string | null) => {
    const docente = porCodigo.get(codigo);
    return (
      docente?.codigoMateria === plan.codigo &&
      (nombreSiu === undefined ||
        normalizarNombre(docente.nombreSiu ?? "") === normalizarNombre(nombreSiu ?? ""))
    );
  };
  for (const accion of plan.docentes) {
    const esValida =
      accion.tipo === "mantener"
        ? propio(accion.codigo, accion.nombreSiu)
        : accion.tipo === "revincular"
          ? propio(accion.codigo, accion.nombreSiuAnterior)
          : accion.tipo === "vincular"
            ? propio(accion.codigo)
            : accion.tipo === "copiar"
              ? porCodigo.has(accion.codigo) &&
                !propio(accion.codigo) &&
                !porCodigo.get(accion.codigo)!.estaCopiado
              : true;
    const desvinculo = "desvinculo" in accion ? accion.desvinculo : undefined;
    if (!esValida || (desvinculo && !propio(desvinculo.codigo, desvinculo.nombreSiu)))
      throw new ConflictoAplicacion(
        `${accion.nombreSiu} en ${plan.codigo}: el docente cambió en la base desde que se preparó la revisión.`
      );
  }
}
