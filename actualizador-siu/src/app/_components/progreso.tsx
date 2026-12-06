import type { ReactNode } from "react";
import { CheckCircle, CircleDashed } from "@withicons/react/line";

const RADIO = 9.5;
const PERIMETRO = 2 * Math.PI * RADIO;

export function Progreso({ resueltos, total }: { resueltos: number; total: number }) {
  return (
    <>
      <Numero>
        {resueltos}/{total}
      </Numero>
      {resueltos === total ? (
        <CheckCircle size={22} aria-hidden="true" className="shrink-0 text-green-700" />
      ) : (
        <Anillo porcion={total ? resueltos / total : 0} />
      )}
    </>
  );
}

function Numero({ children }: { children: ReactNode }) {
  return (
    <span className="font-mono text-base font-normal tracking-normal text-stone-500 tabular-nums">
      {children}
    </span>
  );
}

export function Anillo({ porcion }: { porcion: number }) {
  return (
    <svg
      width={22}
      height={22}
      viewBox="0 0 24 24"
      fill="none"
      strokeWidth={1.75}
      strokeLinecap="round"
      aria-hidden="true"
      className="shrink-0 -rotate-90"
    >
      <circle cx={12} cy={12} r={RADIO} className="stroke-stone-200" />
      {/* Con el arco en cero el extremo redondeado dibujaría un punto suelto arriba. */}
      {porcion > 0 && (
        <circle
          cx={12}
          cy={12}
          r={RADIO}
          strokeDasharray={PERIMETRO}
          strokeDashoffset={PERIMETRO * (1 - porcion)}
          className="stroke-fiuba transition-[stroke-dashoffset] duration-300 ease-out motion-reduce:transition-none"
        />
      )}
    </svg>
  );
}

export function Cantidad({ valor }: { valor: number }) {
  return (
    <>
      <Numero>{valor}</Numero>
      <CircleDashed size={22} aria-hidden="true" className="shrink-0 text-stone-400" />
    </>
  );
}
