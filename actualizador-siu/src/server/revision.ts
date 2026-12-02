import "server-only";
import type { PlanCodigos } from "@/lib/codigos";
import { createHash } from "node:crypto";
import { planificarCodigos } from "@/lib/codigos";
import { buscarMenciones } from "@/lib/contexto";
import { emparejarDocentes, type MateriaEnRevision } from "@/lib/docentes";
import { resolverRevision, RevisionInvalida, type Confirmacion } from "@/lib/revision";
import { db } from "@/server/db";
import { getComentariosDocentes, getDocentesRegistrados } from "@/server/db/queries/docentes";
import {
  cambiarCodigoMateria,
  darDeAltaMateria,
  getMateriasRegistradas,
  refrescarVistas
} from "@/server/db/queries/materias";
import { getOfertasRecibidas } from "@/server/db/queries/ofertas";
import { leerOfertas } from "@/server/ofertas";

/** Identifica las ofertas y los casos presentados, sin guardar una sesión en el servidor. */
export function identificarRevision(
  oferta: Awaited<ReturnType<typeof leerOfertas>>,
  plan: PlanCodigos
) {
  const { cambios, pendientes, sinRegistrar, ambiguos } = plan;
  return createHash("sha256")
    .update(
      JSON.stringify([
        oferta.leidas,
        oferta.materias,
        cambios.map(({ de, a, nombre }) => [de, a, nombre]),
        pendientes,
        sinRegistrar,
        ambiguos
      ])
    )
    .digest("hex");
}

export async function confirmarRevision(confirmacion: Confirmacion) {
  return db.transaction(
    async (tx) => {
      const oferta = await leerOfertas(() => getOfertasRecibidas(tx));
      const { materias } = oferta;
      const plan = planificarCodigos(materias, await getMateriasRegistradas(tx));
      if (identificarRevision(oferta, plan) !== confirmacion.revision) {
        throw new RevisionInvalida(
          "Las ofertas o los códigos cambiaron. Volvé a preparar las ofertas antes de continuar."
        );
      }
      const carreras = new Map(materias.map((m) => [m.codigo, m.carreras]));
      const apartados = await resolverRevision(plan, confirmacion, {
        darDeAlta: (materia) => darDeAltaMateria(materia, carreras.get(materia.codigo) ?? [], tx),
        vincular: (cambio) => cambiarCodigoMateria(cambio, tx),
        refrescarVistas: () => refrescarVistas(tx)
      });
      const enRevision = materias.filter((m) => !apartados.has(m.codigo));
      const registrados = await getDocentesRegistrados(
        enRevision.map((m) => m.codigo),
        tx
      );
      const revision = enRevision.map(
        ({ codigo, nombre, cuatrimestre, carreras, catedras, resolucion }): MateriaEnRevision => ({
          codigo,
          nombre,
          cuatrimestre,
          carreras,
          catedras,
          resolucion,
          docentes: emparejarDocentes(
            codigo,
            catedras.flatMap((c) => c.docentes),
            registrados.get(codigo) ?? []
          )
        })
      );
      const comentarios = await getComentariosDocentes(
        [
          ...new Set(
            revision
              .flatMap((m) => m.docentes.flatMap((d) => (d.estado === "nuevo" ? d.candidatos : [])))
              .map((c) => c.codigo)
          )
        ],
        tx
      );
      return revision.map((materia) => ({
        ...materia,
        docentes: materia.docentes.map((d) =>
          d.estado === "nuevo"
            ? {
                ...d,
                candidatos: d.candidatos.map((c) => ({
                  ...c,
                  tieneMenciones:
                    buscarMenciones(d.nombreSiu, c.nombre, comentarios.get(c.codigo) ?? []).length >
                    0
                }))
              }
            : d
        )
      }));
    },
    { isolationLevel: "serializable" }
  );
}
