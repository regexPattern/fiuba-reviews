import { CheckCircle, CircleDashed } from "@withicons/react/line";

export function Progreso({ resueltos, total }: { resueltos: number; total: number }) {
  const estaCompleto = resueltos === total;
  const Icono = estaCompleto ? CheckCircle : CircleDashed;
  return (
    <>
      <span className="font-mono text-base font-normal tracking-normal text-stone-500 tabular-nums">
        {resueltos}/{total}
      </span>
      <Icono
        size={22}
        aria-hidden="true"
        className={`shrink-0 ${estaCompleto ? "text-green-700" : "text-stone-400"}`}
      />
    </>
  );
}
