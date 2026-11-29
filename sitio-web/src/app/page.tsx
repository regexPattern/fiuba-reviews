import { Suspense } from "react";
import { getEstadisticas } from "@/server/db/queries/comentarios";
import { AcercaDelProyecto } from "./acerca-del-proyecto";
import { BuscadorInicio } from "./buscador-inicio";
import { Features } from "./features";
import { HeroPuntos } from "./hero-puntos";
import { MuroComentarios, MuroComentariosCargando } from "./muro-comentarios";
import { Resaltado } from "./resaltado";

const FORMATO_CANTIDAD = new Intl.NumberFormat("es-AR");

export default function Page() {
  return (
    <main>
      <HeroPuntos className="mx-auto flex max-w-6xl flex-col items-center gap-5 px-4 py-10 text-center sm:gap-6 sm:py-16 md:px-6 md:py-24">
        <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-balance text-stone-900 md:text-5xl">
          <Resaltado>Elegí con quién cursar, sabiendo lo que opinan los que ya cursaron.</Resaltado>
        </h1>
        <p className="max-w-2xl text-lg/relaxed text-pretty text-stone-600">
          Encontrá calificaciones y comentarios de los docentes de la FIUBA,
          escritos por estudiantes. Basado en el legendario Dolly FIUBA.
        </p>
        <BuscadorInicio />
        <Suspense fallback={<div className="h-12" />}>
          <Estadisticas />
        </Suspense>
      </HeroPuntos>

      <div className="mx-auto max-w-6xl px-4 md:px-6">
        <Features />

        <section
          aria-labelledby="titulo-comentarios"
          className="space-y-4 border-t border-stone-300 py-10 sm:space-y-6 sm:py-12 md:pb-16"
        >
          <h2 id="titulo-comentarios" className="text-center rotulo text-stone-500">
            Lo que dicen los estudiantes
          </h2>
          <Suspense fallback={<MuroComentariosCargando />}>
            <MuroComentarios />
          </Suspense>
        </section>

        <AcercaDelProyecto />
      </div>
    </main>
  );
}

async function Estadisticas() {
  const { comentarios, calificaciones, docentes, materias } = await getEstadisticas();

  const items = [
    { valor: comentarios, label: "comentarios" },
    { valor: calificaciones, label: "calificaciones" },
    { valor: docentes, label: "docentes calificados" },
    { valor: materias, label: "materias" }
  ];

  return (
    <dl className="grid grid-cols-2 gap-x-8 gap-y-4 pt-2 sm:flex sm:gap-10">
      {items.map(({ valor, label }) => (
        <div key={label} className="flex flex-col-reverse items-center gap-0.5">
          <dt className="text-sm text-stone-500">{label}</dt>
          <dd className="font-mono text-2xl font-medium text-stone-900 tabular-nums">
            {FORMATO_CANTIDAD.format(valor)}
          </dd>
        </div>
      ))}
    </dl>
  );
}
