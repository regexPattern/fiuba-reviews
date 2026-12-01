"use client";

import type { MateriaListada } from "@/lib/ofertas";
import { useState } from "react";
import { DetalleMateria } from "./detalle-materia";
import { IndicadorPreparacion } from "./indicador-preparacion";
import { ListaMaterias } from "./lista-materias";
import { usePreparacion } from "./preparacion";
import { RevisionPreparacion } from "./revision-preparacion";
import { SkeletonRevisionPreparacion } from "./skeleton-revision-preparacion";

export function Actualizador() {
  const estado = usePreparacion();
  const [materias, setMaterias] = useState<MateriaListada[]>();
  const [codigoActivo, setCodigoActivo] = useState<string>();
  if (!materias) {
    return (
      <main className="min-h-0 flex-1 overflow-y-auto">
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
  return (
    <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col">
      <div className="max-h-[40dvh] shrink-0 overflow-y-auto px-4 py-2">
        <IndicadorPreparacion estado={estado} />
      </div>
      <div className="flex min-h-0 flex-1 flex-col border-t border-stone-200 sm:flex-row">
        <aside className="flex max-h-[40%] min-h-0 shrink-0 flex-col border-b border-stone-300 sm:max-h-none sm:w-80 sm:border-r sm:border-b-0">
          <header className="space-y-1 border-b border-stone-200 px-6 py-4">
            <p className="rotulo text-fiuba-oscuro">Paso 2 de 2</p>
            <h1 className="flex items-baseline justify-between gap-2 font-medium tracking-tight">
              Materias pendientes{" "}
              <span className="font-mono text-sm tabular-nums">{materias.length}</span>
            </h1>
          </header>
          <ListaMaterias
            materias={materias}
            codigoActivo={activa?.codigo}
            onSelect={setCodigoActivo}
          />
        </aside>
        <main className="min-w-0 flex-1 overflow-y-auto">
          {activa ? (
            <DetalleMateria key={activa.codigo} materia={activa} />
          ) : (
            <p className="p-6 text-sm text-stone-600">
              No quedaron materias para revisar en esta ejecución.
            </p>
          )}
        </main>
      </div>
    </div>
  );
}
