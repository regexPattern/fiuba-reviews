"use client";

import { type PointerEvent, type ReactNode, useRef } from "react";

export function Hero({ className = "", children }: { className?: string; children: ReactNode }) {
  const resaltadoRef = useRef<HTMLDivElement>(null);

  /*
   * La posición se escribe en el DOM vía ref y no en estado: pointermove se dispara decenas de
   * veces por segundo y cada setState re-renderizaría el componente.
   */
  function handlePointerMove(event: PointerEvent<HTMLElement>) {
    const resaltado = resaltadoRef.current;
    if (event.pointerType !== "mouse" || !resaltado) {
      return;
    }

    const { left, top } = resaltado.getBoundingClientRect();
    resaltado.style.setProperty("--x", `${event.clientX - left}px`);
    resaltado.style.setProperty("--y", `${event.clientY - top}px`);
    resaltado.dataset.activo = "true";
  }

  function handlePointerLeave() {
    if (resaltadoRef.current) {
      resaltadoRef.current.dataset.activo = "false";
    }
  }

  return (
    <section
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative isolate"
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 fondo-puntos mask-[radial-gradient(ellipse_at_center,black_45%,transparent_90%)] [--puntos-color:var(--color-stone-200)]"
      >
        <div
          ref={resaltadoRef}
          data-activo="false"
          className="absolute inset-0 fondo-puntos mask-[radial-gradient(circle_100px_at_var(--x,50%)_var(--y,50%),black,transparent)] opacity-0 transition-opacity duration-300 [--puntos-color:var(--color-fiuba)] data-[activo=true]:opacity-60 motion-reduce:transition-none"
        />
      </div>
      <div className={className}>{children}</div>
    </section>
  );
}
