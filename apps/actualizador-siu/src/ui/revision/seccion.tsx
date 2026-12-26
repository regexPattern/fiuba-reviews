import type { ReactNode } from "react";
import { ChevronRight } from "@withicons/react/line";

export function Seccion({
  titulo,
  contador,
  accion,
  children
}: {
  titulo: string;
  contador?: ReactNode;
  accion?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-xl/8 font-medium tracking-tight text-stone-900">
          {titulo}
          {contador}
        </h3>
        {accion}
      </div>
      {children}
    </section>
  );
}

export function Desplegable({
  titulo,
  estaAbierto = false,
  children
}: {
  titulo: ReactNode;
  estaAbierto?: boolean;
  children: ReactNode;
}) {
  return (
    <details open={estaAbierto} className="group/desplegable">
      <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 rounded-sm text-sm font-medium text-stone-700 outline-none hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fiuba">
        <ChevronRight
          size={14}
          aria-hidden="true"
          className="shrink-0 text-stone-400 group-open/desplegable:rotate-90 motion-safe:transition-transform"
        />
        {titulo}
      </summary>
      <div className="pt-2 pl-5">{children}</div>
    </details>
  );
}
