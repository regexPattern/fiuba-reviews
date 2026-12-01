"use client";

import type { ContextoDocente } from "@/lib/contexto";
import type { Candidato } from "@/lib/docentes";
import { useEffect, useState } from "react";
import { puntuarNombres } from "@/lib/docentes";
import { normalizarNombre } from "@/lib/nombres";

type Estado =
  | { tipo: "cargando" }
  | { tipo: "listo"; docentes: ContextoDocente[] }
  | { tipo: "error"; mensaje: string };

/**
 * Muestra los datos de cada candidato que sirven para decidir si es el docente del SIU. Los
 * compañeros de cátedra que también están en la oferta actual son una buena señal.
 */
export function ContextoDocentes({
  nombreSiu,
  candidatos,
  docentesSiu
}: {
  nombreSiu: string;
  candidatos: Candidato[];
  /** Los demás docentes del SIU de la materia. */
  docentesSiu: string[];
}) {
  const [estado, setEstado] = useState<Estado>({ tipo: "cargando" });
  const codigos = candidatos.map((c) => c.codigo).join(",");

  useEffect(() => {
    const controlador = new AbortController();
    fetch("/api/docentes/contexto", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nombreSiu, codigos: codigos.split(",") }),
      signal: controlador.signal
    })
      .then(async (respuesta) => {
        const datos = await respuesta.json();
        setEstado(
          respuesta.ok
            ? { tipo: "listo", docentes: datos.docentes }
            : { tipo: "error", mensaje: datos.mensaje ?? `HTTP ${respuesta.status}` }
        );
      })
      .catch((err) => {
        if (controlador.signal.aborted) return;
        setEstado({ tipo: "error", mensaje: err instanceof Error ? err.message : String(err) });
      });
    return () => controlador.abort();
  }, [nombreSiu, codigos]);

  if (estado.tipo === "cargando")
    return <p className="text-sm text-stone-500">Cargando el contexto…</p>;
  if (estado.tipo === "error")
    return (
      <p role="alert" className="text-sm text-yellow-800">
        {estado.mensaje}
      </p>
    );

  const porCodigo = new Map(estado.docentes.map((d) => [d.codigo, d]));
  return (
    <ul className="grid gap-3 lg:grid-cols-2">
      {candidatos.flatMap((c) => {
        const docente = porCodigo.get(c.codigo);
        return docente
          ? [
              <li key={c.codigo}>
                <TarjetaContexto docente={docente} docentesSiu={docentesSiu} />
              </li>
            ]
          : [];
      })}
    </ul>
  );
}

function TarjetaContexto({
  docente,
  docentesSiu
}: {
  docente: ContextoDocente;
  docentesSiu: string[];
}) {
  const estaEnLaOferta = (nombre: string) =>
    docentesSiu.some((s) => puntuarNombres(s, nombre) === 1);
  return (
    <article className="space-y-3 rounded-lg border border-stone-200 p-3 text-sm">
      <header className="space-y-0.5">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-medium text-stone-900">{docente.nombre}</span>
          <span className="font-mono text-stone-500">{docente.materia.codigo}</span>
          <span className="text-stone-500">{docente.materia.nombre}</span>
        </p>
        <p className="text-stone-500">
          {docente.nombreSiu ? `SIU viejo: ${docente.nombreSiu} · ` : ""}
          {docente.cantidadComentarios} comentarios · {docente.cantidadCalificaciones}{" "}
          calificaciones
          {docente.promedio !== null ? ` · ${docente.promedio.toFixed(1)} de promedio` : ""}
        </p>
      </header>

      {docente.companeros.length > 0 && (
        <section className="space-y-1">
          <h4 className="rotulo text-stone-500">Compañeros de cátedra</h4>
          <p className="text-stone-700">
            {docente.companeros.map((nombre, i) => (
              <span key={nombre}>
                {i > 0 && ", "}
                {estaEnLaOferta(nombre) ? (
                  <mark
                    className="rounded bg-fiuba/10 px-0.5 font-medium text-fiuba-oscuro"
                    title="También está en la oferta actual de la materia"
                  >
                    {nombre}
                  </mark>
                ) : (
                  nombre
                )}
              </span>
            ))}
          </p>
        </section>
      )}

      {docente.menciones.length > 0 && (
        <section className="space-y-1">
          <h4 className="rotulo text-stone-500">Comentarios que lo nombran</h4>
          <ul className="space-y-1.5">
            {docente.menciones.map((m, i) => (
              <Comentario key={i} {...m} resaltadas={m.palabras} />
            ))}
          </ul>
        </section>
      )}

      {docente.resumen && (
        <section className="space-y-1">
          <h4 className="rotulo text-stone-500">Resumen</h4>
          <p className="line-clamp-4 text-stone-700" title={docente.resumen}>
            {docente.resumen}
          </p>
        </section>
      )}

      {docente.recientes.length > 0 && (
        <section className="space-y-1">
          <h4 className="rotulo text-stone-500">Comentarios recientes</h4>
          <ul className="space-y-1.5">
            {docente.recientes.map((c, i) => (
              <Comentario key={i} {...c} resaltadas={[]} />
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}

function Comentario({
  contenido,
  cuatrimestre,
  resaltadas
}: {
  contenido: string;
  cuatrimestre: string;
  /** Palabras normalizadas con `normalizarNombre`. */
  resaltadas: string[];
}) {
  const partes = resaltadas.length ? contenido.split(/([\p{L}\p{N}]+)/u) : [contenido];
  return (
    <li className="text-stone-700">
      <span className="line-clamp-3" title={contenido}>
        <span className="mr-1.5 font-mono text-xs text-stone-500">{cuatrimestre}</span>
        {partes.map((parte, i) =>
          resaltadas.includes(normalizarNombre(parte)) ? (
            <mark key={i} className="rounded bg-yellow-100 px-0.5 text-stone-900">
              {parte}
            </mark>
          ) : (
            parte
          )
        )}
      </span>
    </li>
  );
}
