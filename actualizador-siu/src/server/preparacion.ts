import "server-only";
import type { InformarPaso, ResumenPreparacion } from "@/lib/preparacion";
import { compartirPreparacion } from "@/lib/actividad-preparacion";
import { sincronizarCodigos } from "@/lib/codigos";
import { db } from "@/server/db";
import {
  cambiarCodigoMateria,
  getMateriasRegistradas,
  refrescarVistas
} from "@/server/db/queries/materias";
import { getOfertasRecibidas } from "@/server/db/queries/ofertas";
import { logger } from "@/server/logger";
import { leerOfertas } from "@/server/ofertas";
import { identificarRevision } from "@/server/revision";

const log = logger.child({ scope: "preparacion" });

export const preparar = compartirPreparacion(ejecutar);

async function ejecutar(informar: InformarPaso): Promise<ResumenPreparacion> {
  const { materias, leidas, codigos } = await db.transaction(
    async (tx) => {
      const oferta = await leerOfertas(() => getOfertasRecibidas(tx), informar);
      informar({
        etapa: "provisorias",
        estado: "en-curso",
        mensaje: "Buscando materias provisorias sin oferta…"
      });
      const codigos = await sincronizarCodigos(
        oferta.materias,
        {
          getMateriasRegistradas: () => getMateriasRegistradas(tx),
          cambiarCodigo: (cambio) => {
            // El savepoint permite apartar un cambio que viola una FK sin abortar los demás.
            return tx.transaction((punto) => cambiarCodigoMateria(cambio, punto));
          },
          refrescarVistas: () => refrescarVistas(tx)
        },
        (plan) => {
          const provisorias = plan.pendientes.length;
          informar({
            etapa: "provisorias",
            estado: "completo",
            mensaje:
              provisorias === 1
                ? "1 materia provisoria sin oferta."
                : `${provisorias} materias provisorias sin oferta.`
          });
          const sinRegistrar = plan.sinRegistrar.length;
          const ambiguas = plan.ambiguos.length;
          informar({
            etapa: "sin-registrar",
            estado: "completo",
            mensaje:
              (sinRegistrar === 1
                ? "1 materia de la oferta sin registrar"
                : `${sinRegistrar} materias de la oferta sin registrar`) +
              (ambiguas === 0
                ? "."
                : ambiguas === 1
                  ? " y 1 oferta con coincidencia ambigua."
                  : ` y ${ambiguas} ofertas con coincidencias ambiguas.`)
          });
          informar({
            etapa: "codigos",
            estado: "en-curso",
            mensaje:
              plan.cambios.length === 1
                ? "Sincronizando 1 código…"
                : `Sincronizando ${plan.cambios.length} códigos…`
          });
        }
      );
      return { ...oferta, codigos };
    },
    { isolationLevel: "serializable" }
  );

  const aplicados = codigos.aplicados.length;
  const fallidos = codigos.fallidos.length;
  const sincronizados =
    aplicados === 1 ? "1 código sincronizado." : `${aplicados} códigos sincronizados.`;
  const aviso =
    fallidos === 1 ? " 1 cambio fallido." : fallidos > 1 ? ` ${fallidos} cambios fallidos.` : "";
  informar({
    etapa: "codigos",
    estado: "completo",
    mensaje: sincronizados + aviso,
    desglose: [
      {
        titulo: "Cambios aplicados",
        items: codigos.aplicados.map(({ de, a, nombre }) => `${de} → ${a} · ${nombre}`)
      },
      {
        titulo: "Cambios fallidos",
        items: codigos.fallidos.map(({ de, a, nombre }) => `${de} → ${a} · ${nombre}`)
      }
    ]
  });

  for (const cambio of codigos.aplicados) log.info(cambio, "Código de materia cambiado.");
  for (const fallido of codigos.fallidos) {
    log.error(fallido, "No se pudo cambiar el código de la materia.");
  }
  if (codigos.ambiguos.length > 0) {
    log.warn(
      { materias: codigos.ambiguos },
      "Hay materias de la oferta que coinciden con más de una materia provisoria."
    );
  }
  if (codigos.sinRegistrar.length > 0) {
    log.warn(
      { materias: codigos.sinRegistrar.map((m) => m.codigo) },
      "Hay materias de la oferta que no están en la base."
    );
  }
  log.info(
    {
      aplicados: codigos.aplicados.length,
      ambiguos: codigos.ambiguos.length,
      sinRegistrar: codigos.sinRegistrar.length,
      pendientes: codigos.pendientes.length
    },
    "Códigos sincronizados."
  );

  return {
    revision: identificarRevision({ materias, leidas }, { ...codigos, cambios: codigos.fallidos }),
    codigos
  };
}
