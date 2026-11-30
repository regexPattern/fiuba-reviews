"use client";

import { useParams } from "next/navigation";
import { useMateriaVigente } from "@/components/materias-vigentes";
import { DescripcionMateria } from "./descripcion-materia";
import { Relleno } from "./skeleton-catedra";

const CANTIDAD_CATEDRAS_GENERICAS = 5;
const LARGO_NOMBRE_GENERICO = 24;
const LARGO_DESCRIPCION_GENERICA = 120;

/* Largos de los nombres de las cátedras, para que las filas no queden todas iguales. */
const LARGOS_NOMBRES_CATEDRAS = [34, 26, 40, 30, 22, 36];

function useMateriaDeLaUrl() {
  const { codigo } = useParams<{ codigo: string }>();
  return { codigo, materia: useMateriaVigente(codigo) };
}

/** Imita el título de la barra de mobile, con el nombre de la materia si ya se conoce. */
export function SkeletonTituloMateria() {
  const { codigo, materia } = useMateriaDeLaUrl();

  return (
    <span className="flex items-baseline gap-2">
      <span className="min-w-0 flex-1 truncate text-base/5 font-medium tracking-tight">
        {materia?.nombre ?? <Relleno largo={LARGO_NOMBRE_GENERICO} className="bg-stone-200" />}
      </span>
      <span className="shrink-0 font-mono text-sm/5">{codigo}</span>
    </span>
  );
}

/**
 * Imita la sidebar de la materia, con su nombre, su descripción y una fila por cátedra si ya se
 * conocen. Los nombres y puntajes de las cátedras llegan con la sidebar real.
 */
export function SkeletonSidebarMateria() {
  const { codigo, materia } = useMateriaDeLaUrl();
  const cantidad = materia?.cantidadCatedras ?? CANTIDAD_CATEDRAS_GENERICAS;

  return (
    <>
      <header className="shrink-0 divide-y divide-stone-200 border-b border-stone-200">
        <h1 className="flex items-baseline gap-2 px-4 py-4.5 text-stone-900 md:px-6">
          <span className="min-w-0 flex-1 text-base/5 font-medium tracking-tight">
            {materia?.nombre ?? <Relleno largo={LARGO_NOMBRE_GENERICO} className="bg-stone-200" />}
          </span>
          <span className="shrink-0 font-mono text-sm/5">{codigo}</span>
        </h1>
        {materia ? (
          <DescripcionMateria
            cuatrimestre={materia.cuatrimestre}
            codigosEquivalencias={materia.codigosEquivalencias}
          />
        ) : (
          <p aria-hidden="true" className="animate-pulse px-4 py-3 text-sm select-none md:px-6">
            <Relleno largo={LARGO_DESCRIPCION_GENERICA} />
          </p>
        )}
      </header>
      <div aria-hidden="true" className="flex min-h-0 flex-1 animate-pulse flex-col select-none">
        <div className="shrink-0 px-2 pt-3 pb-1 md:px-3">
          <div className="h-9 w-full rounded-md bg-stone-100" />
        </div>
        <ul className="min-h-0 flex-1 space-y-1.5 overflow-hidden p-2 md:px-3">
          {Array.from({ length: cantidad }, (_, i) => (
            <li key={i} className="item-lista">
              <span className="flex h-6 w-12 shrink-0 items-center font-mono">
                <Relleno largo={4} />
              </span>
              <span className="min-w-0 flex-1 text-base/6 tracking-tight">
                <Relleno largo={LARGOS_NOMBRES_CATEDRAS[i % LARGOS_NOMBRES_CATEDRAS.length]} />
              </span>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
