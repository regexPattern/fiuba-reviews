import { type ReactNode, Suspense } from "react";
import { crearMetadataOpenGraph } from "@/lib/metadata";
import { getEstadisticas } from "@/server/db/queries/comentarios";
import { AcercaDelProyecto } from "./_componentes/acerca-del-proyecto";
import { BuscadorInicio } from "./_componentes/buscador-inicio";
import { Contador } from "./_componentes/contador";
import { Features } from "./_componentes/features";
import { HeroPuntos } from "./_componentes/hero-puntos";
import { MuroComentarios, MuroComentariosCargando } from "./_componentes/muro-comentarios";
import { Resaltado } from "./_componentes/resaltado";

export const metadata = crearMetadataOpenGraph(
  "FIUBA Reviews",
  "Elegí con quién cursar en la Facultad de Ingeniería de la UBA. Consultá opiniones y puntajes de docentes y cátedras de la FIUBA escritos por estudiantes.",
  "/"
);

export default function Page() {
  return (
    <main>
      <HeroPuntos className="mx-auto flex max-w-6xl flex-col items-center gap-5 px-4 pt-10 pb-32 text-center sm:gap-6 sm:pt-16 sm:pb-30 md:px-6 md:pt-24 md:pb-38">
        <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-balance text-stone-900 md:text-5xl">
          <Resaltado>Elegí con quién cursar, sabiendo lo que opinan los que ya cursaron.</Resaltado>
        </h1>
        <p className="max-w-2xl text-lg/relaxed text-pretty text-stone-600">
          Encontrá calificaciones y comentarios de los docentes de la FIUBA, escritos por
          estudiantes. Basado en el legendario Dolly FIUBA.
        </p>
        <BuscadorInicio />
      </HeroPuntos>

      <div className="relative mx-auto -mt-22 max-w-4xl px-4 sm:-mt-14 md:px-6">
        <Suspense fallback={<TarjetaEstadisticas />}>
          <Estadisticas />
        </Suspense>
      </div>

      <div className="mx-auto max-w-6xl px-4 md:px-6">
        <Features />

        <section
          aria-labelledby="titulo-comentarios"
          className="space-y-4 py-10 sm:space-y-6 sm:py-12 md:pb-16"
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

/**
 * Redondea hacia abajo a dos cifras significativas, para mostrar "+12.000" en vez del total exacto.
 * Se resta uno para que el "+" siga siendo cierto cuando el total ya es redondo.
 */
function redondearHaciaAbajo(cantidad: number) {
  if (cantidad <= 10) return Math.max(cantidad - 1, 0);
  const paso = 10 ** (Math.floor(Math.log10(cantidad - 1)) - 1);
  return Math.floor((cantidad - 1) / paso) * paso;
}

async function Estadisticas() {
  const { comentarios, calificaciones, docentes, materias } = await getEstadisticas();

  return (
    <TarjetaEstadisticas
      items={[
        {
          valor: <Contador valor={redondearHaciaAbajo(comentarios)} prefix="+" />,
          label: "comentarios"
        },
        {
          valor: <Contador valor={redondearHaciaAbajo(calificaciones)} prefix="+" />,
          label: "calificaciones"
        },
        {
          valor: <Contador valor={redondearHaciaAbajo(docentes)} prefix="+" />,
          label: "docentes calificados"
        },
        { valor: <Contador valor={materias} />, label: "materias" }
      ]}
    />
  );
}

const ITEMS_CARGANDO = ["comentarios", "calificaciones", "docentes calificados", "materias"].map(
  (label) => ({ valor: "–", label })
);

function TarjetaEstadisticas({
  items = ITEMS_CARGANDO
}: {
  items?: { valor: ReactNode; label: string }[];
}) {
  return (
    <dl className="grid h-44 grid-cols-2 content-center gap-y-4 sm:h-28 sm:grid-cols-4 sm:divide-x sm:divide-stone-200">
      {items.map(({ valor, label }) => (
        <div key={label} className="flex flex-col-reverse items-center gap-1">
          <dt className="text-sm text-stone-500">{label}</dt>
          <dd className="font-mono text-3xl font-semibold tracking-tight text-fiuba tabular-nums sm:text-4xl">
            {valor}
          </dd>
        </div>
      ))}
    </dl>
  );
}
