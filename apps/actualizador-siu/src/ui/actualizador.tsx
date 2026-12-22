"use client";

import type { Preparacion } from "@/model/preparacion/preparacion";
import { startTransition, useActionState, useState } from "react";
import { iniciarRevision, type EstadoRevision } from "@/model/revision/revision";
import { preparar } from "@/server/preparar";
import { Aplicada } from "@/ui/aplicacion/aplicada";
import { Inicio } from "@/ui/preparacion/inicio";
import { RevisionCodigos } from "@/ui/revision/revision-codigos";
import { RevisionMaterias, type Resultado } from "@/ui/revision/revision-materias";
import { mostrarError } from "@/ui/shared/toasts";

async function prepararOfertas(): Promise<Preparacion | undefined> {
  try {
    const respuesta = await preparar();
    if (!respuesta.ok) {
      mostrarError(respuesta.error);
      return;
    }
    if (respuesta.preparacion.sincronizacionCodigos.fallidos.length) {
      mostrarError("No se pudieron sincronizar algunos códigos. Revisá los conflictos de código.");
    }
    return respuesta.preparacion;
  } catch {
    mostrarError("No se recibió la respuesta del servidor al preparar las ofertas.");
  }
}

export function Actualizador() {
  const [preparacion, dispatchPreparacion, estaPreparando] = useActionState(
    prepararOfertas,
    undefined
  );
  const [revisionInicial, setRevisionInicial] = useState<EstadoRevision>();
  const [resultado, setResultado] = useState<Resultado>();

  if (!preparacion) {
    return (
      <Inicio
        estaPreparando={estaPreparando}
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
