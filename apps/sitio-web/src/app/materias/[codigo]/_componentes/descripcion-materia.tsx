import Link from "next/link";
import { type Cuatrimestre, formatearCuatrimestre } from "@/lib/cuatrimestres";

export function DescripcionMateria({
  cuatrimestre,
  codigosEquivalencias
}: {
  cuatrimestre: Cuatrimestre | null;
  codigosEquivalencias: string[];
}) {
  return (
    <p className="px-4 py-3 text-sm text-stone-500 md:px-6">
      {cuatrimestre ? (
        <>
          La última oferta de esta materia es del{" "}
          <span className="font-mono text-stone-700 tabular-nums">
            {formatearCuatrimestre(cuatrimestre)}
          </span>
          . Si tenés una oferta más reciente, podés{" "}
        </>
      ) : (
        <>
          Estas cátedras corresponden a las equivalencias de la materia:{" "}
          <span className="font-mono text-stone-700 tabular-nums">
            {codigosEquivalencias.join(", ")}
          </span>
          . Todavía no tenemos la oferta del plan vigente. Podés{" "}
        </>
      )}
      <Link
        href="/planes"
        className="text-fiuba underline decoration-fiuba/40 underline-offset-2 hover:decoration-fiuba"
      >
        enviar la oferta de tu carrera
      </Link>
      .
    </p>
  );
}
