"use client";

import { type PointerEvent, type ReactNode, useRef } from "react";

/** Envuelve el hero con una grilla de puntos que se tiñe de celeste alrededor del mouse. */
export function HeroPuntos({
  className = "",
  children
}: {
  className?: string;
  children: ReactNode;
}) {
  const resaltadoRef = useRef<HTMLDivElement>(null);

  /* Se actualizan variables de CSS directo en el DOM para no re-renderizar en cada movimiento. */
  function handlePointerMove(event: PointerEvent<HTMLElement>) {
    const resaltado = resaltadoRef.current;
    if (event.pointerType !== "mouse" || !resaltado) return;

    const { left, top } = resaltado.getBoundingClientRect();
    resaltado.style.setProperty("--x", `${event.clientX - left}px`);
    resaltado.style.setProperty("--y", `${event.clientY - top}px`);
    resaltado.dataset.activo = "true";
  }

  function handlePointerLeave() {
    if (resaltadoRef.current) resaltadoRef.current.dataset.activo = "false";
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
