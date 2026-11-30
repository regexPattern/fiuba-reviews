"use client";

import { ChevronDown } from "@withicons/react/line";
import { type ReactNode, useId, useRef, useState } from "react";

/**
 * Envuelve el muro de comentarios con un botón para expandirlo en mobile. Los hijos se ocultan
 * con `group-data-[expandido=false]`.
 */
export function MuroExpandible({ children }: { children: ReactNode }) {
  const [expandido, setExpandido] = useState(false);
  const botonRef = useRef<HTMLButtonElement>(null);
  const id = useId();

  function handleToggle() {
    setExpandido(!expandido);

    /* Al contraer, el botón sube y puede quedar fuera de la pantalla. */
    if (expandido) {
      requestAnimationFrame(() => botonRef.current?.scrollIntoView({ block: "nearest" }));
    }
  }

  return (
    <div className="flex flex-col">
      <div id={id} data-expandido={expandido} className="group">
        {children}
      </div>
      <button
        ref={botonRef}
        type="button"
        aria-expanded={expandido}
        aria-controls={id}
        onClick={handleToggle}
        className="mx-auto boton-terciario scroll-mb-4 sm:hidden"
      >
        <ChevronDown
          size={18}
          aria-hidden="true"
          className={`shrink-0 transition-transform duration-150 motion-reduce:transition-none ${expandido ? "rotate-180" : ""}`}
        />
        {expandido ? "Mostrar menos comentarios" : "Mostrar más comentarios"}
      </button>
    </div>
  );
}
