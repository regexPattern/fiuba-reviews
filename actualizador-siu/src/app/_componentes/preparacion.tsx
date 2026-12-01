"use client";

import type {
  Etapa,
  EventoPreparacion,
  PasoPreparacion,
  ResumenPreparacion
} from "@/lib/preparacion";
import { useEffect, useState } from "react";

const MIN_DURACION_PASO_MS = 500;

export type EstadoPreparacion = { actividad: PasoPreparacion[] } & (
  | { tipo: "cargando" }
  | { tipo: "revision"; resumen: ResumenPreparacion }
  | { tipo: "error"; mensaje: string }
);

export function usePreparacion() {
  const [estado, setEstado] = useState<EstadoPreparacion>({ tipo: "cargando", actividad: [] });
  useEffect(() => {
    const controller = new AbortController();
    const pasos = new Map<Etapa, PasoPreparacion>();
    const inicios = new Map<Etapa, number>();
    function mostrar(paso: PasoPreparacion) {
      pasos.set(paso.etapa, paso);
      setEstado({ tipo: "cargando", actividad: [...pasos.values()] });
    }

    // Se espacia solo la presentación, sin demorar el trabajo ni las escrituras del servidor.
    leerEventos(controller.signal, async (evento) => {
      if (controller.signal.aborted) return;
      if (evento.tipo === "progreso") {
        for (const paso of evento.pasos) {
          const anterior = pasos.get(paso.etapa);
          if (anterior?.estado === "completo") continue;
          let inicio = inicios.get(paso.etapa);
          if (inicio === undefined) {
            inicio = performance.now();
            inicios.set(paso.etapa, inicio);
            mostrar(
              paso.estado === "en-curso"
                ? paso
                : { etapa: paso.etapa, estado: "en-curso", mensaje: "Procesando…" }
            );
          } else if (paso.estado === "en-curso" && paso.mensaje !== anterior?.mensaje) {
            mostrar(paso);
          }
          if (paso.estado === "completo") {
            const transcurrido = performance.now() - inicio;
            const restante = MIN_DURACION_PASO_MS - transcurrido;
            if (restante > 0) await new Promise<void>((resolve) => setTimeout(resolve, restante));
            if (controller.signal.aborted) return;
            mostrar(paso);
          }
        }
      } else {
        const actividad = [...pasos.values()];
        if (evento.tipo === "resultado")
          setEstado({ tipo: "revision", resumen: evento.resumen, actividad });
        else setEstado({ ...evento, actividad });
      }
    }).catch((err: unknown) => {
      if (!controller.signal.aborted)
        setEstado({ tipo: "error", actividad: [...pasos.values()], mensaje: String(err) });
    });
    return () => controller.abort();
  }, []);
  return estado;
}

async function leerEventos(
  signal: AbortSignal,
  onEvento: (evento: EventoPreparacion) => Promise<void>
) {
  const respuesta = await fetch("/api/preparacion", { method: "POST", signal });
  if (!respuesta.ok || !respuesta.body)
    throw new Error(`No se pudo iniciar la preparación (HTTP ${respuesta.status}).`);
  const lector = respuesta.body.pipeThrough(new TextDecoderStream()).getReader();
  let pendiente = "";
  for (;;) {
    const { done, value } = await lector.read();
    const lineas = (pendiente + (value ?? "")).split("\n");
    pendiente = done ? "" : (lineas.pop() ?? "");
    for (const linea of lineas) {
      if (!linea) continue;
      const evento = JSON.parse(linea) as EventoPreparacion;
      await onEvento(evento);
      if (evento.tipo !== "progreso") return;
    }
    if (done) throw new Error("La conexión se cerró antes de recibir el resumen.");
  }
}
