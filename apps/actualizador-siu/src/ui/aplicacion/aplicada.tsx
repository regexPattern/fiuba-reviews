import type { Resultado } from "@/ui/revision/revision-materias";
import { CheckCircle } from "@withicons/react/line";

export function Aplicada({ resultado }: { resultado: Resultado }) {
  return (
    <main className="mx-auto w-full max-w-4xl space-y-3 px-6 pt-8">
      <h1 className="flex items-center gap-2 text-2xl/8 font-medium tracking-tight">
        <CheckCircle size={22} aria-hidden="true" className="shrink-0 text-fiuba" />
        Revisión aplicada
      </h1>
      <p className="text-stone-600">
        Se actualizaron {resultado.materias} materias: {resultado.catedrasActivadas} cátedras siguen
        activas, {resultado.catedrasCreadas} se crearon y {resultado.catedrasDesactivadas} se
        desactivaron.
      </p>
    </main>
  );
}
