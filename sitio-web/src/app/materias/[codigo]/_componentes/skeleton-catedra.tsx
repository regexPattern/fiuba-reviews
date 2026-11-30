"use client";

import type { FormaDocente } from "@/server/db/queries/catedras";
import { useParams } from "next/navigation";
import { type ReactNode, createContext, useCallback, useContext, useEffect, useState } from "react";

type FormasCatedras = {
  /** Por materia, la cátedra que se muestra en su página, sin cátedra en la URL. */
  primeras: Record<string, string | undefined>;
  formas: Record<string, FormaDocente[]>;
};

const FormasContext = createContext<{
  valor: FormasCatedras;
  registrar: (
    materia: string,
    primera: string | undefined,
    formas: FormasCatedras["formas"]
  ) => void;
}>({ valor: { primeras: {}, formas: {} }, registrar: () => {} });

/*
 * El fallback del `<Suspense>` forma parte del App Shell, que es el mismo para todas las cátedras,
 * así que no puede traer datos de una en particular. Las formas llegan con el layout de la materia,
 * se acumulan acá y el skeleton elige la de la cátedra de la URL en el cliente.
 */
export function FormasCatedrasProvider({ children }: { children: ReactNode }) {
  const [valor, setValor] = useState<FormasCatedras>({ primeras: {}, formas: {} });

  const registrar = useCallback(
    (materia: string, primera: string | undefined, formas: FormasCatedras["formas"]) =>
      setValor((anterior) => ({
        primeras: { ...anterior.primeras, [materia]: primera },
        formas: { ...anterior.formas, ...formas }
      })),
    []
  );

  return <FormasContext value={{ valor, registrar }}>{children}</FormasContext>;
}

export function RegistrarFormasCatedras({
  materia,
  primera,
  formas
}: {
  materia: string;
  primera: string | undefined;
  formas: FormasCatedras["formas"];
}) {
  const { registrar } = useContext(FormasContext);

  useEffect(() => registrar(materia, primera, formas), [registrar, materia, primera, formas]);

  return null;
}

const CANTIDAD_DOCENTES_GENERICOS = 3;
const FORMA_GENERICA: FormaDocente = {
  largoNombre: 24,
  largoSubtitulo: 16,
  largoResumen: null,
  largosComentarios: [140, 90, 120],
  cantidadOcultos: 0
};

/* Lo que se agrega al final de cada comentario: el cuatrimestre y el espacio que lo separa. */
const LARGO_CUATRIMESTRE = 8;

/**
 * Imita el detalle de la cátedra de la URL mientras carga, con la cantidad de docentes y
 * comentarios y el largo aproximado de cada texto, para que no haya saltos al mostrarlo.
 */
export function SkeletonCatedra() {
  const { primeras, formas } = useContext(FormasContext).valor;
  const params = useParams<{ codigo: string; catedra?: string }>();
  const codigo = params.catedra ?? primeras[params.codigo];
  const docentes =
    (codigo && formas[codigo]) ||
    Array.from({ length: CANTIDAD_DOCENTES_GENERICOS }, () => FORMA_GENERICA);

  return (
    <div aria-hidden="true" className="animate-pulse space-y-12 p-4 select-none md:p-6">
      {docentes.map((docente, i) => (
        <SkeletonDocente key={i} docente={docente} />
      ))}
    </div>
  );
}

function SkeletonDocente({ docente }: { docente: FormaDocente }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-xl/7 font-medium tracking-tight">
            <Relleno largo={docente.largoNombre} className="bg-stone-200" />
          </p>
          {docente.largoSubtitulo > 0 && (
            <p className="rotulo">
              <Relleno largo={docente.largoSubtitulo} />
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-start gap-2">
          <div className="h-8 w-20 rounded-md bg-stone-100" />
          <div className="-order-1 h-8 w-24 rounded-md bg-stone-200 sm:order-0" />
        </div>
      </div>

      {docente.largoResumen !== null && (
        <div className="overflow-hidden relieve bg-white [--relieve:var(--color-stone-200)]">
          <p className="px-6 py-5 text-base/relaxed">
            <Relleno largo={docente.largoResumen} />
          </p>
          <div className="flex items-center gap-2 border-t border-stone-200 bg-stone-50 px-3 py-2 rotulo">
            <span className="size-4.5 shrink-0" />
            <Relleno largo={23} />
          </div>
        </div>
      )}

      {docente.largosComentarios.length > 0 ? (
        <div className="-mx-2">
          {docente.largosComentarios.map((largo, i) => (
            <div key={i} className="flex gap-2 p-2">
              <span className="mt-1 size-4.5 shrink-0" />
              <p className="min-w-0 flex-1 text-base/relaxed">
                <Relleno largo={largo + LARGO_CUATRIMESTRE} />
              </p>
            </div>
          ))}
          {docente.cantidadOcultos > 0 && (
            <div className="mx-auto mt-1 flex w-fit items-center gap-1.5 px-3 py-1.5 text-sm">
              <Relleno largo={26} />
            </div>
          )}
        </div>
      ) : (
        <p className="flex items-center gap-2 rounded-md border-[1.5px] border-dashed border-stone-200 p-3 text-sm">
          <span className="size-4.5 shrink-0" />
          <Relleno largo={40} />
        </p>
      )}
    </div>
  );
}

/**
 * Muestra un texto invisible de `largo` caracteres con fondo, que ocupa y corta las líneas como lo
 * haría el texto real.
 */
export function Relleno({
  largo,
  className = "bg-stone-100"
}: {
  largo: number;
  className?: string;
}) {
  return (
    <span className={`rounded-sm box-decoration-clone text-transparent ${className}`}>
      {crearTextoDeRelleno(largo)}
    </span>
  );
}

/** Devuelve un texto de `largo` caracteres con palabras de largo parecido al del castellano. */
function crearTextoDeRelleno(largo: number) {
  return "xxxxx ".repeat(Math.ceil(largo / 6)).slice(0, Math.max(largo, 1));
}
