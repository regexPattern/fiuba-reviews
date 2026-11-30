"use client";

import { IconAlertTriangle, IconLoader2 } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { formatearCuatrimestre, type EventoLectura } from "@/lib/ofertas";

type Materias = Extract<EventoLectura, { tipo: "resultado" }>["materias"];

type Estado =
  | { tipo: "cargando"; mensaje: string }
  | { tipo: "listo"; materias: Materias }
  | { tipo: "error"; mensaje: string };

/** Lee las ofertas recibidas mostrando qué se está haciendo, y después lista las materias. */
export function Ofertas() {
  const [estado, setEstado] = useState<Estado>({ tipo: "cargando", mensaje: "Conectando…" });

  useEffect(() => {
    const controller = new AbortController();

    leerEventos("/api/ofertas", controller.signal, (evento) => {
      setEstado(
        evento.tipo === "progreso"
          ? { tipo: "cargando", mensaje: evento.mensaje }
          : evento.tipo === "resultado"
            ? { tipo: "listo", materias: evento.materias }
            : evento
      );
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) {
        setEstado({ tipo: "error", mensaje: `No se pudieron leer las ofertas: ${String(error)}` });
      }
    });

    return () => controller.abort();
  }, []);

  if (estado.tipo === "cargando") {
    return (
      <p className="flex items-center gap-2 text-sm text-stone-600">
        <IconLoader2 size={16} className="animate-spin text-fiuba" />
        {estado.mensaje}
      </p>
    );
  }

  if (estado.tipo === "error") {
    return (
      <p className="flex items-center gap-2 text-sm text-red-700">
        <IconAlertTriangle size={16} />
        {estado.mensaje}
      </p>
    );
  }

  const { materias } = estado;
  const catedras = materias.reduce((total, m) => total + m.catedras.length, 0);

  return (
    <section className="space-y-4">
      <div className="flex items-baseline gap-3">
        <h1 className="text-xl font-semibold tracking-tight text-stone-900">Ofertas</h1>
        <span className="text-sm text-stone-500">
          {materias.length} materias · {catedras} cátedras
        </span>
      </div>
      <ul className="divide-y divide-stone-200 relieve bg-white">
        {materias.map((materia) => (
          <li key={materia.codigo}>
            <details className="group">
              <summary className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-stone-50">
                <span className="w-14 font-mono text-xs text-stone-500">{materia.codigo}</span>
                <span className="flex-1 text-stone-900">{materia.nombre}</span>
                {materia.conflictos.length > 0 ? (
                  <span
                    title={`Comisiones con docentes distintos según la carrera: ${materia.conflictos.join(", ")}`}
                    className="flex items-center gap-1 text-xs text-yellow-700"
                  >
                    <IconAlertTriangle size={14} />
                    {materia.conflictos.length}
                  </span>
                ) : null}
                <span className="font-mono text-xs text-stone-500">
                  {materia.catedras.length} cát.
                </span>
                <span className="font-mono text-xs text-stone-900">
                  {formatearCuatrimestre(materia.cuatrimestre)}
                </span>
              </summary>
              <ul className="space-y-2 bg-stone-50 px-3 py-2 pl-20 text-sm">
                {materia.catedras.map((catedra) => (
                  <li key={catedra.comisiones.join("\n")}>
                    <p className="text-stone-900">
                      {catedra.docentes.map((d) => d.nombre).join(", ")}
                    </p>
                    <p className="text-xs text-stone-500">{catedra.comisiones.join(" · ")}</p>
                  </li>
                ))}
                {materia.catedras.length === 0 ? (
                  <li className="text-stone-500">Sin comisiones de cursada con docentes.</li>
                ) : null}
              </ul>
            </details>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Lee una respuesta NDJSON y llama a `onEvento` con cada línea a medida que llega. */
async function leerEventos(
  url: string,
  signal: AbortSignal,
  onEvento: (evento: EventoLectura) => void
) {
  const respuesta = await fetch(url, { signal });
  if (!respuesta.ok || !respuesta.body) throw new Error(`HTTP ${respuesta.status}`);

  const lector = respuesta.body.pipeThrough(new TextDecoderStream()).getReader();
  let pendiente = "";

  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;

    const lineas = (pendiente + value).split("\n");
    pendiente = lineas.pop() ?? "";
    for (const linea of lineas) if (linea) onEvento(JSON.parse(linea) as EventoLectura);
  }
}
