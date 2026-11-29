"use client";

import NumberFlow from "@number-flow/react";
import { useEffect, useState } from "react";

/** Fracción del total desde la que arranca el contador. */
const FRACCION_INICIAL = 0.9;

/** Muestra un número que sube hasta `valor` al montarse, arrancando cerca de él. */
export function Contador({ valor, prefix }: { valor: number; prefix?: string }) {
  const [actual, setActual] = useState(() => Math.round(valor * FRACCION_INICIAL));

  // NumberFlow solo anima cambios de valor: primero se pinta el inicial y en el frame siguiente el
  // total.
  useEffect(() => {
    const frame = requestAnimationFrame(() => setActual(valor));
    return () => cancelAnimationFrame(frame);
  }, [valor]);

  return <NumberFlow value={actual} prefix={prefix} locales="es-AR" />;
}
