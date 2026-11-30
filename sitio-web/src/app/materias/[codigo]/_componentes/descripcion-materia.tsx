import Link from "next/link";
import { type Cuatrimestre, formatearCuatrimestre } from "@/lib/cuatrimestres";

/**
 * Muestra de cuándo es la oferta de la materia o, si no tiene oferta propia, de qué equivalencias
 * son las cátedras. Se usa en la sidebar y en su skeleton.
 */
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
          Última actualización de cátedras en{" "}
          <span className="font-mono text-stone-700 tabular-nums">
            {formatearCuatrimestre(cuatrimestre)}
          </span>
          . Si ves que la oferta está desactualizada, podés colaborar{" "}
        </>
      ) : (
        <>
          Se muestran las cátedras de sus equivalencias:{" "}
          <span className="font-mono text-stone-700 tabular-nums">
            {codigosEquivalencias.join(", ")}
          </span>
          . Todavía no tenemos su oferta en los planes nuevos, pero podés colaborar{" "}
        </>
      )}
      <Link
        href="/planes"
        className="text-fiuba underline decoration-fiuba/40 underline-offset-2 hover:decoration-fiuba"
      >
        enviándola acá
      </Link>
      .
    </p>
  );
}
