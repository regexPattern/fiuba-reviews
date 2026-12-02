"use client";

import type { MateriaEnRevision } from "@/lib/docentes";
import { useState } from "react";
import {
  aplicarProbabilidades,
  armarPedido,
  type PedidoPuntuacion,
  type Probabilidades
} from "@/lib/puntuacion";
import { DetalleMateria } from "./detalle-materia";
import { IndicadorPreparacion } from "./indicador-preparacion";
import { ListaMaterias } from "./lista-materias";
import { usePreparacion } from "./preparacion";
import { Progreso } from "./progreso";
import { RevisionPreparacion } from "./revision-preparacion";
import { SkeletonRevisionPreparacion } from "./skeleton-revision-preparacion";

export function Actualizador() {
  const estado = usePreparacion();
  const [materias, setMaterias] = useState<MateriaEnRevision[]>();
  const [codigoActivo, setCodigoActivo] = useState<string>();
  const [elegidos, setElegidos] = useState<Record<string, Record<string, string>>>({});
  const [puntuaciones, setPuntuaciones] = useState<Record<string, Puntuacion>>({});

  function resolverConIa(materia: MateriaEnRevision) {
    const { codigo } = materia;
    const pedido = armarPedido(materia);
    if (!pedido || puntuaciones[codigo]?.estado === "cargando") return;
    setPuntuaciones((actuales) => ({ ...actuales, [codigo]: { estado: "cargando" } }));
    void puntuar(pedido).then((puntuacion) => {
      setPuntuaciones((actuales) => ({ ...actuales, [codigo]: puntuacion }));
      if (puntuacion.estado !== "lista") return;
      const { preseleccionados } = aplicarProbabilidades(
        codigo,
        materia.docentes,
        puntuacion.probabilidades
      );
      // Las elecciones hechas a mano tienen prioridad sobre las de la IA.
      setElegidos((actuales) => ({
        ...actuales,
        [codigo]: { ...preseleccionados, ...actuales[codigo] }
      }));
    });
  }

  if (!materias) {
    // `relative` contiene a los `sr-only` (que son `absolute`): sin él se ubican respecto del
    // documento y le agregan una segunda scrollbar.
    return (
      <main className="relative min-h-0 flex-1 scrollbar-gutter-stable overflow-y-auto">
        <div className="mx-auto max-w-6xl space-y-1 px-6 py-8">
          <p className="rotulo text-fiuba-oscuro">Paso 1 de 2</p>
          <div className="grid gap-y-6 md:grid-cols-2">
            <div className="min-w-0 space-y-6 md:pr-6">
              <header className="space-y-1">
                <h1 className="text-2xl/8 font-medium tracking-tight">Preparar las ofertas</h1>
                <p className="text-sm text-stone-600">
                  Revisá la sincronización de códigos y resolvé los pendientes antes de pasar a las
                  cátedras.
                </p>
              </header>
              <IndicadorPreparacion estado={estado} />
            </div>
            <div className="min-w-0 border-t border-stone-200 pt-6 md:border-t-0 md:border-l md:pt-0 md:pl-6">
              {estado.tipo === "cargando" && <SkeletonRevisionPreparacion />}
              {estado.tipo === "error" && (
                <div role="alert" className="space-y-2 text-sm text-red-700">
                  <p>{estado.mensaje}</p>
                  <button className="boton-secundario" onClick={() => window.location.reload()}>
                    Reintentar preparación
                  </button>
                </div>
              )}
              {estado.tipo === "revision" && (
                <RevisionPreparacion resumen={estado.resumen} onConfirm={setMaterias} />
              )}
            </div>
          </div>
        </div>
      </main>
    );
  }
  const activa = materias.find((m) => m.codigo === codigoActivo) ?? materias[0];
  const revisadas = new Set(
    materias
      .filter((m) =>
        m.docentes.every((d) => d.estado === "registrado" || elegidos[m.codigo]?.[d.nombreSiu])
      )
      .map((m) => m.codigo)
  );
  const puntuacion = activa ? puntuaciones[activa.codigo] : undefined;
  return (
    <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col space-y-1 px-6 pt-8">
      <p className="rotulo text-fiuba-oscuro">Paso 2 de 2</p>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <aside className="flex max-h-[45%] min-h-0 shrink-0 flex-col border-b border-stone-200 md:max-h-none md:w-80 md:border-r md:border-b-0">
          <header className="space-y-1 pr-6 pb-4">
            <h1 className="flex flex-wrap items-center gap-2 text-xl/8 font-medium tracking-tight">
              Materias resueltas
              <Progreso resueltos={revisadas.size} total={materias.length} />
            </h1>
            <p className="text-sm text-stone-600">
              Revisá cómo quedaron agrupadas las cátedras y a qué docentes de la base corresponden.
            </p>
          </header>
          <ListaMaterias
            materias={materias}
            codigoActivo={activa?.codigo}
            revisadas={revisadas}
            onSelect={setCodigoActivo}
          />
        </aside>
        <main className="flex min-h-0 min-w-0 flex-1 flex-col pt-6 md:pt-0 md:pl-6">
          {activa ? (
            <DetalleMateria
              key={activa.codigo}
              materia={{
                ...activa,
                docentes: aplicarProbabilidades(
                  activa.codigo,
                  activa.docentes,
                  puntuacion?.estado === "lista" ? puntuacion.probabilidades : null
                ).docentes
              }}
              puntuacion={puntuacion}
              onResolverConIa={armarPedido(activa) ? () => resolverConIa(activa) : undefined}
              elegidos={elegidos[activa.codigo] ?? {}}
              onElegir={(nombreSiu, valor) =>
                setElegidos((actuales) => {
                  const { [nombreSiu]: _, ...resto } = actuales[activa.codigo] ?? {};
                  return {
                    ...actuales,
                    [activa.codigo]: valor ? { ...resto, [nombreSiu]: valor } : resto
                  };
                })
              }
            />
          ) : (
            <p className="text-sm text-stone-600">
              No quedaron materias para revisar en esta ejecución.
            </p>
          )}
        </main>
      </div>
    </div>
  );
}

export type Puntuacion =
  | { estado: "cargando" }
  | { estado: "lista"; probabilidades: Probabilidades }
  | { estado: "error"; mensaje: string };

async function puntuar(pedido: PedidoPuntuacion): Promise<Puntuacion> {
  try {
    const respuesta = await fetch("/api/docentes/puntuar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(pedido)
    });
    const datos = await respuesta.json();
    if (!respuesta.ok)
      return { estado: "error", mensaje: datos.mensaje ?? `HTTP ${respuesta.status}` };
    return { estado: "lista", probabilidades: datos.probabilidades };
  } catch (err) {
    return { estado: "error", mensaje: err instanceof Error ? err.message : String(err) };
  }
}
