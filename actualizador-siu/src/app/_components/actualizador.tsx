"use client";

import type { Preparacion } from "@/lib/preparacion";
import { startTransition, useActionState, useState } from "react";
import { resolverRevision, type Confirmacion } from "@/lib/revision";
import { preparar } from "@/server/preparacion";
import { Paso0 } from "./paso-0/paso-0";
import { Paso1 } from "./paso-1/paso-1";
import { Paso2 } from "./paso-2/paso-2";
import { cargarProgreso, guardarProgreso } from "./revision-guardada";

type Estado = { preparacion?: Preparacion; confirmacionGuardada?: Confirmacion; error?: string };

/** Devuelve la confirmación guardada si sigue valiendo para la preparación. */
function restaurarConfirmacion({ materias, codigos }: Preparacion) {
  const { confirmacion } = cargarProgreso();
  if (!confirmacion) return undefined;
  try {
    resolverRevision(materias, codigos, confirmacion);
    return confirmacion;
  } catch {
    return undefined;
  }
}

async function prepararOfertas(): Promise<Estado> {
  try {
    const preparacion = await preparar();
    return { preparacion, confirmacionGuardada: restaurarConfirmacion(preparacion) };
  } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) };
  }
}

export function Actualizador() {
  const [{ preparacion, confirmacionGuardada, error }, dispatchPreparacion, estaPreparando] =
    useActionState(prepararOfertas, {});
  const [confirmacionElegida, setConfirmacion] = useState<Confirmacion>();
  const confirmacion = confirmacionElegida ?? confirmacionGuardada;

  if (!preparacion) {
    return (
      <Paso0
        estaPreparando={estaPreparando}
        error={error}
        onPreparar={() => startTransition(dispatchPreparacion)}
      />
    );
  }
  if (!confirmacion)
    return (
      <Paso1
        preparacion={preparacion}
        onConfirm={(confirmacion) => {
          guardarProgreso({ confirmacion });
          setConfirmacion(confirmacion);
        }}
      />
    );
  return (
    <Paso2 materias={resolverRevision(preparacion.materias, preparacion.codigos, confirmacion)} />
  );
}
