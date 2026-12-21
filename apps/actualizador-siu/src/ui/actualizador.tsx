"use client";

import type { Preparacion } from "@/model/preparacion/preparacion";
import { startTransition, useActionState, useState } from "react";
import { iniciarRevision, type EstadoRevision } from "@/model/revision/revision";
import { preparar } from "@/server/preparar";
import { Aplicada } from "@/ui/aplicacion/aplicada";
import { Inicio } from "@/ui/preparacion/inicio";
import { RevisionCodigos } from "@/ui/revision/revision-codigos";
import { RevisionMaterias, type Resultado } from "@/ui/revision/revision-materias";

type Estado = { preparacion?: Preparacion; error?: string };

async function prepararOfertas(): Promise<Estado> {
  const respuesta = await preparar();
  return respuesta.ok ? { preparacion: respuesta.preparacion } : { error: respuesta.error };
}

export function Actualizador() {
  const [{ preparacion, error }, dispatchPreparacion, estaPreparando] = useActionState(
    prepararOfertas,
    {}
  );
  const [revisionInicial, setRevisionInicial] = useState<EstadoRevision>();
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

  if (!revisionInicial) {
    return (
      <RevisionCodigos
        preparacion={preparacion}
        onConfirm={(confirmacion) => setRevisionInicial(iniciarRevision(preparacion, confirmacion))}
      />
    );
  }

  if (resultado) {
    return <Aplicada resultado={resultado} />;
  }

  return <RevisionMaterias inicial={revisionInicial} onAplicada={setResultado} />;
}
