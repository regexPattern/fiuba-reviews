import type { Metadata } from "next";
import { Suspense } from "react";
import { getCatedrasMateria, getFormasCatedras } from "@/server/db/queries/catedras";
import { getMateria } from "@/server/db/queries/materias";
import { MateriaShell } from "./_componentes/materia-shell";
import { SidebarMateria, TituloMateria } from "./_componentes/sidebar-materia";
import { FormasCatedrasProvider, RegistrarFormasCatedras } from "./_componentes/skeleton-catedra";
import { SkeletonSidebarMateria, SkeletonTituloMateria } from "./_componentes/skeleton-materia";

export async function generateMetadata({
  params
}: LayoutProps<"/materias/[codigo]">): Promise<Metadata> {
  const { codigo } = await params;
  const materia = await getMateria(codigo);

  if (!materia) {
    return {};
  }

  return { title: `${materia.codigo} • ${materia.nombre}` };
}

/**
 * Exige que toda la ruta se genere en el build. Los datos se actualizan
 * invalidando por tag (ver `server/cache.ts`).
 */
export const ensureStatic = "navigation";

export default function Layout({ params, children }: LayoutProps<"/materias/[codigo]">) {
  return (
    <FormasCatedrasProvider>
      {/* Aparte y en su propio `<Suspense>`, para no demorar el resto del layout ni la page. */}
      <Suspense fallback={null}>
        <FormasCatedras params={params} />
      </Suspense>
      <MateriaShell
        titulo={
          <Suspense fallback={<SkeletonTituloMateria />}>
            <TituloMateria params={params} />
          </Suspense>
        }
        sidebar={
          <Suspense fallback={<SkeletonSidebarMateria />}>
            <SidebarMateria params={params} />
          </Suspense>
        }
      >
        {children}
      </MateriaShell>
    </FormasCatedrasProvider>
  );
}

async function FormasCatedras({ params }: Pick<LayoutProps<"/materias/[codigo]">, "params">) {
  const { codigo } = await params;
  const [catedras, formas] = await Promise.all([
    getCatedrasMateria(codigo),
    getFormasCatedras(codigo)
  ]);

  return <RegistrarFormasCatedras materia={codigo} primera={catedras[0]?.codigo} formas={formas} />;
}
