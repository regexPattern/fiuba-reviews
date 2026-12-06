"use client";

import type { Candidato, DocenteRegistrado } from "@/lib/docentes";
import { Dialog } from "@base-ui/react/dialog";
import { useState, useTransition } from "react";
import { DOCENTE_NUEVO } from "@/lib/puntuacion";
import { confirmarReasignacion } from "@/server/reasignacion";

type Estado =
  | { tipo: "inicial" }
  | { tipo: "error"; mensaje: string }
  | { tipo: "hecha"; destino: string; comentarios: number; calificaciones: number };

const solo = ({ codigo, nombre, nombreSiu, codigoMateria }: DocenteRegistrado) => ({
  codigo,
  nombre,
  nombreSiu,
  codigoMateria
});

/**
 * Corrige un vínculo anterior equivocado. Se confirma aparte de la elección porque escribe en la
 * base en el momento y mueve comentarios y calificaciones.
 */
export function ReasignarDocente({
  nombreSiu,
  anterior,
  valor,
  candidatos
}: {
  nombreSiu: string;
  anterior: DocenteRegistrado;
  valor: string;
  candidatos: Candidato[];
}) {
  const [estado, setEstado] = useState<Estado>({ tipo: "inicial" });
  const [nombreNuevo, setNombreNuevo] = useState("");
  const [pendiente, iniciar] = useTransition();
  const destino = candidatos.find((c) => c.codigo === valor);

  if (estado.tipo === "hecha")
    return (
      <p className="text-sm text-stone-600">
        Reasignado a {estado.destino}: {estado.comentarios} comentarios y {estado.calificaciones}{" "}
        calificaciones movidos.
      </p>
    );
  if (!valor || valor === anterior.codigo || (!destino && valor !== DOCENTE_NUEVO)) return null;

  function confirmar() {
    const nombre = destino?.nombre ?? nombreNuevo.trim();
    iniciar(async () => {
      const resultado = await confirmarReasignacion({
        confirmada: true,
        nombreSiu,
        anterior: solo(anterior),
        destino: destino ? { tipo: "existente", docente: solo(destino) } : { tipo: "nuevo", nombre }
      });
      setEstado(
        resultado.ok
          ? {
              tipo: "hecha",
              destino: nombre,
              comentarios: resultado.comentariosMovidos,
              calificaciones: resultado.calificacionesMovidas
            }
          : { tipo: "error", mensaje: resultado.error }
      );
    });
  }

  return (
    <Dialog.Root>
      <Dialog.Trigger className="boton text-sm text-yellow-800 hover:text-yellow-900">
        Reasignar en la base
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-stone-900/20" />
        <Dialog.Popup className="fixed top-1/2 left-1/2 z-40 w-[min(32rem,calc(100vw-3rem))] -translate-1/2 space-y-4 relieve bg-white p-5 text-sm outline-none">
          <Dialog.Title className="text-lg font-medium text-stone-900">
            Reasignar {nombreSiu}
          </Dialog.Title>
          <Dialog.Description className="text-stone-700">
            Se desvincula a {anterior.nombre} y se vincula a{" "}
            {destino ? `${destino.nombre} (${destino.codigoMateria})` : "un docente nuevo"}. Se le
            pasan los comentarios y calificaciones que {anterior.nombre} recibió desde que se
            vinculó con este nombre; los anteriores quedan donde están. Se guarda en el momento.
          </Dialog.Description>
          {!destino && (
            <label className="block space-y-1">
              <span className="text-stone-600">Nombre del docente nuevo</span>
              <input
                value={nombreNuevo}
                onChange={(e) => setNombreNuevo(e.target.value)}
                className="w-full rounded border border-stone-300 px-2 py-1"
              />
            </label>
          )}
          {estado.tipo === "error" && (
            <p role="alert" className="text-yellow-800">
              {estado.mensaje}
            </p>
          )}
          <div className="flex justify-end gap-3">
            <Dialog.Close className="boton text-stone-600">Cancelar</Dialog.Close>
            <button
              type="button"
              className="boton text-fiuba disabled:opacity-50"
              disabled={pendiente || (!destino && !nombreNuevo.trim())}
              onClick={confirmar}
            >
              {pendiente ? "Reasignando…" : "Confirmar"}
            </button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
