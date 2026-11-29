"use client";

import { Search } from "@withicons/react/line";
import { abrirBuscador } from "@/components/busqueda/command-palette";
import { usaCmd, usePlataforma } from "@/lib/plataforma";

export function BuscadorInicio() {
  const conCmd = usaCmd(usePlataforma());

  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-keyshortcuts={conCmd ? "Meta+k" : "Control+k"}
      onClick={abrirBuscador}
      className="flex h-12 relieve-boton cursor-pointer items-center gap-3 bg-fiuba px-5 font-medium text-white outline-none [--relieve:var(--color-fiuba-oscuro)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fiuba"
    >
      <Search size={18} aria-hidden="true" className="shrink-0" />
      <span>Buscar materia o código</span>
      <kbd aria-hidden="true" className="hidden font-sans font-normal text-white/70 sm:inline">
        {conCmd ? "⌘ K" : "Ctrl K"}
      </kbd>
    </button>
  );
}
