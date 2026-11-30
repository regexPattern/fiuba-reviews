import type { Metadata } from "next";
import { getMateria } from "@/server/db/queries/materias";
import { MateriaShell } from "./_componentes/materia-shell";
import { SidebarMateria, TituloMateria } from "./_componentes/sidebar-materia";

export async function generateMetadata({
  params
}: LayoutProps<"/materias/[codigo]">): Promise<Metadata> {
  const { codigo } = await params;
  const materia = await getMateria(codigo);

  if (!materia) return {};

  return { title: `${materia.codigo} • ${materia.nombre}` };
}

/**
 * Exige que toda la ruta se genere en el build. Los datos se actualizan
 * invalidando por tag (ver `server/cache.ts`).
 */
export const ensureStatic = "navigation";

export default function Layout({ params, children }: LayoutProps<"/materias/[codigo]">) {
  return (
    <MateriaShell
      titulo={<TituloMateria params={params} />}
      sidebar={<SidebarMateria params={params} />}
    >
      {children}
    </MateriaShell>
  );
}
