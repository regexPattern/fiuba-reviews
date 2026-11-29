"use client";

import { Close } from "@withicons/react/line";

export function BotonCerrarAnuncio({ clave, className }: { clave: string; className?: string }) {
  function handleClick() {
    document.documentElement.dataset.anuncioCerrado = "";
    try {
      localStorage.setItem(clave, "1");
    } catch {}
  }

  return (
    <button
      type="button"
      aria-label="Cerrar anuncio"
      onClick={handleClick}
      className={`boton size-8 justify-center rounded-md text-fiuba-oscuro hover:bg-fiuba/10 ${className ?? ""}`}
    >
      <Close size={16} aria-hidden="true" />
    </button>
  );
}
