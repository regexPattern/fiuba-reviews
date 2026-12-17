"use client";

import Link from "next/link";
import posthog from "posthog-js";
import { useEffect } from "react";
import { PaginaError } from "@/components/error/pagina-error";
import { esErrorDelServidor } from "@/lib/utils";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  const esDelServidor = esErrorDelServidor(error);

  useEffect(() => {
    console.error(error);
    if (!esDelServidor) {
      posthog.captureException(error);
    }
  }, [error, esDelServidor]);

  return (
    <>
      <title>Algo salió mal | FIUBA Reviews</title>
      <PaginaError
        codigo={esDelServidor ? 500 : undefined}
        descripcion="Algo se rompió en el camino. Probá de nuevo en un rato."
      >
        <button type="button" onClick={() => retry()} className="boton-primario">
          Reintentar
        </button>
        <Link href="/" className="boton-secundario">
          Volver al inicio
        </Link>
      </PaginaError>
    </>
  );
}
