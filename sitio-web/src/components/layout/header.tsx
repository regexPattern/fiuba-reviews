import { Headset } from "@withicons/react/line";
import Link from "next/link";
import { Suspense } from "react";
import { BotonBuscar, CommandPalette } from "@/components/busqueda/command-palette";
import { getMateriasVigentes } from "@/server/db/queries/materias";
import { MenuConfiguracion } from "./menu-configuracion";
import { Navegacion } from "./navegacion";

async function BusquedaGlobal() {
  const materias = await getMateriasVigentes();
  return <CommandPalette materias={materias} />;
}

export function Header() {
  return (
    <header className="fixed top-0 right-0 left-0 z-40 border-b border-stone-300 bg-white/75 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
      <nav
        aria-label="Navegación principal"
        className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-4 md:px-6"
      >
        <Link
          href="/"
          aria-label="FIUBA Reviews"
          className="flex min-h-11 shrink-0 items-center gap-2.5 text-base font-medium tracking-tight text-stone-900"
        >
          <span
            aria-hidden="true"
            className="flex size-7 items-center justify-center relieve bg-fiuba text-sm font-semibold tracking-tighter text-white transition-[translate,box-shadow] duration-100 ease-out [--relieve-alto:2px] [--relieve:var(--color-fiuba-oscuro)] active:translate-y-0.5 active:[--relieve-alto:0px] motion-reduce:transition-none"
          >
            FR
          </span>
          <span aria-hidden="true" className="hidden sm:inline">
            FIUBA Reviews
          </span>
        </Link>
        <div className="flex items-center gap-1">
          <Suspense fallback={<BotonBuscar disabled />}>
            <BusquedaGlobal />
          </Suspense>
          <Navegacion />
          <button
            type="button"
            id="boton-comentarios"
            aria-label="Contacto"
            className="boton-terciario h-9"
          >
            <Headset size={18} aria-hidden="true" className="text-amber-600" />
            <span className="hidden sm:inline">Contacto</span>
          </button>
          <MenuConfiguracion />
        </div>
      </nav>
    </header>
  );
}
