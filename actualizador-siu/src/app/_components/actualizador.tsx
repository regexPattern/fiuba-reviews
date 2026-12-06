"use client";

import type { Preparacion } from "@/lib/preparacion";
import { startTransition, useActionState, useState } from "react";
import { resolverRevision, type Confirmacion } from "@/lib/revision";
import { preparar } from "@/server/preparacion";
import { Paso0 } from "./paso-0/paso-0";
import { Paso1 } from "./paso-1/paso-1";
import { Paso2, type Revision } from "./paso-2/paso-2";
import { Paso3 } from "./paso-3/paso-3";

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
  const [revision, setRevision] = useState<Revision>();
  const [estaEnPaso3, setEstaEnPaso3] = useState(false);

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
  const materias = resolverRevision(preparacion.materias, preparacion.codigos, confirmacion);
  // Los pasos 2 y 3 quedan montados al ir y volver para no perder lo resuelto en cada uno.
  return (
    <>
      <div className={estaEnPaso3 ? "hidden" : "contents"}>
        <Paso2
          materias={materias}
          onContinuar={(revision) => {
            setRevision(revision);
            setEstaEnPaso3(true);
          }}
        />
      </div>
      {revision && (
        <div className={estaEnPaso3 ? "contents" : "hidden"}>
          <Paso3
            materias={materias.filter((m) => revision.codigos.includes(m.codigo))}
            confirmacion={confirmacion}
            elegidos={revision.elegidos}
            reasignaciones={revision.reasignaciones}
            onVolver={() => setEstaEnPaso3(false)}
          />
        </div>
      )}
    </>
  );
}
