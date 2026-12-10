"use client";

import type { Preparacion } from "@/model/preparacion/preparacion";
import { startTransition, useActionState, useState } from "react";
import { resolverRevision, type Confirmacion } from "@/model/revision/revision";
import { preparar } from "@/server/preparar";
import { Aplicada } from "@/ui/aplicacion/aplicada";
import { Inicio } from "@/ui/preparacion/inicio";
import { RevisionCodigos } from "@/ui/revision/revision-codigos";
import { RevisionMaterias, type Resultado } from "@/ui/revision/revision-materias";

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
      <Inicio
        estaPreparando={estaPreparando}
        error={error}
        onPreparar={() => startTransition(dispatchPreparacion)}
      />
    );
  }
  if (!confirmacion)
    return <RevisionCodigos preparacion={preparacion} onConfirm={setConfirmacion} />;
  if (resultado) return <Aplicada resultado={resultado} />;
  return (
    <RevisionMaterias
      materias={resolverRevision(preparacion.materias, preparacion.codigos, confirmacion)}
      confirmacion={confirmacion}
      onAplicada={setResultado}
    />
  );
}
