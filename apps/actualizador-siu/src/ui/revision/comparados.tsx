import type { Comparado } from "@/model/revision/diferencias";
import { Fragment } from "react";

/** Destaca lo que no publican las demás versiones. */
export function Comparados({ valores, vacio }: { valores: Comparado[]; vacio: string }) {
  if (valores.length === 0) {
    return <span className="text-stone-500">{vacio}</span>;
  }
  return valores.map(({ texto, esDiferencia }, i) => (
    <Fragment key={texto}>
      {i > 0 && ", "}
      {esDiferencia ? (
        <mark className="rounded bg-fiuba/20 px-0.5 font-medium text-stone-900">{texto}</mark>
      ) : (
        texto
      )}
    </Fragment>
  ));
}
