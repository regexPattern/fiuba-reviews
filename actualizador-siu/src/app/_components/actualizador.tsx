"use client";

import type { Preparacion } from "@/lib/preparacion";
import { startTransition, useActionState, useState } from "react";
import { resolverRevision, type Confirmacion } from "@/lib/revision";
import { preparar } from "@/server/preparacion";
import { Aplicada } from "./aplicada";
import { Paso0 } from "./paso-0/paso-0";
import { Paso1 } from "./paso-1/paso-1";
import { Paso2, type Resultado } from "./paso-2/paso-2";

type Estado = { preparacion?: Preparacion; error?: string };

async function prepararOfertas(): Promise<Estado> {
  try {
    return { preparacion: await preparar() };
  } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) };
  }
}

export function Actualizador() {
  const [{ preparacion, error }, dispatchPreparacion, estaPreparando] = useActionState(
    prepararOfertas,
    {}
  );
  const [confirmacion, setConfirmacion] = useState<Confirmacion>();
  const [resultado, setResultado] = useState<Resultado>();

  if (!preparacion) {
    return (
      <Paso0
        estaPreparando={estaPreparando}
        error={error}
        onPreparar={() => startTransition(dispatchPreparacion)}
      />
    );
  }
  if (!confirmacion) return <Paso1 preparacion={preparacion} onConfirm={setConfirmacion} />;
  if (resultado) return <Aplicada resultado={resultado} />;
  return (
    <Paso2
      materias={resolverRevision(preparacion.materias, preparacion.codigos, confirmacion)}
      confirmacion={confirmacion}
      onAplicada={setResultado}
    />
  );
}
