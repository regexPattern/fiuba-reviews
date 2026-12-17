"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { annotate } from "rough-notation";

// rough-notation lo pasa como atributo `stroke` del SVG, donde `var()` no funciona.
const COLOR_RESALTADO = "oklch(80% 0.1 241.55 / 0.45)";

export function Resaltado({ children, delay = 300 }: { children: ReactNode; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!ref.current) {
      return;
    }

    const annotation = annotate(ref.current, {
      type: "highlight",
      color: COLOR_RESALTADO,
      multiline: true,
      iterations: 1,
      padding: [6, 4],
      animationDuration: 1200,
      animate: !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    });
    const timeout = setTimeout(() => annotation.show(), delay);

    return () => {
      clearTimeout(timeout);
      annotation.remove();
    };
  }, [delay]);

  // El SVG se inserta como hermano del elemento anotado, así que se lo aísla en un span propio
  // para que no quede entre nodos que maneja React.
  return (
    <span>
      <span ref={ref}>{children}</span>
    </span>
  );
}
