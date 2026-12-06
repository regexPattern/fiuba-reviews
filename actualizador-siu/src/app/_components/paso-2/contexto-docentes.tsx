"use client";

import type { ContextoDocente } from "@/lib/contexto";
import type { Candidato } from "@/lib/docentes";
import { Quote } from "@withicons/react/plush";
import { useEffect, useState } from "react";
import { normalizarNombre } from "@/lib/nombres";

type Estado =
  | { tipo: "cargando" }
  | { tipo: "listo"; docentes: ContextoDocente[] }
  | { tipo: "error"; mensaje: string };

export function ContextoDocentes({
  nombreSiu,
  candidatos
}: {
  nombreSiu: string;
  candidatos: Candidato[];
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
            : {
                tipo: "error",
                mensaje: datos.mensaje ?? `HTTP ${respuesta.status}`
              }
        );
      })
      .catch((err) => {
        if (controlador.signal.aborted) return;
        setEstado({
          tipo: "error",
          mensaje: err instanceof Error ? err.message : String(err)
        });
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
    <ul className={`grid gap-3 ${candidatos.length > 1 ? "lg:grid-cols-2" : ""}`}>
      {candidatos.flatMap((c) => {
        const docente = porCodigo.get(c.codigo);
        return docente
          ? [
              <li key={c.codigo}>
                <TarjetaContexto docente={docente} nombreSiu={nombreSiu} colegas={c.colegas} />
              </li>
            ]
          : [];
      })}
    </ul>
  );
}

function TarjetaContexto({
  docente,
  nombreSiu,
  colegas = []
}: {
  docente: ContextoDocente;
  nombreSiu: string;
  colegas: string[] | undefined;
}) {
  const restantes = docente.cantidadComentarios - docente.comentarios.length;
  const menciones = docente.comentarios.filter((c) => c.palabras.length > 0);
  const otros = docente.comentarios.filter((c) => c.palabras.length === 0);
  return (
    <article className="space-y-4 rounded-lg border border-stone-200 px-3 py-4 text-sm">
      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h3 className="text-lg font-medium text-stone-900">{docente.nombre}</h3>
          {docente.nombreSiu && (
            <p className="text-stone-500">Ya vinculado con "{docente.nombreSiu}"</p>
          )}
        </div>
        <p
          className="inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-full border border-stone-200 bg-stone-50 px-3 py-1 text-sm text-stone-700"
          title="Materia de origen"
        >
          <span className="font-mono tabular-nums">{docente.materia.codigo}</span>
          <span className="border-l border-stone-300 pl-2">{docente.materia.nombre}</span>
        </p>
      </header>

      {colegas.length > 0 && (
        <section className="space-y-1">
          <h4 className="rotulo text-stone-500">Sigue en cátedra con</h4>
          <ul className="flex flex-wrap gap-1.5">
            {colegas.map((c) => (
              <li
                key={c}
                className="rounded-full border border-fiuba/40 bg-fiuba/10 px-2.5 py-0.5 text-stone-900"
                title={`Compartía cátedra con ${docente.nombre} en la base y hoy está en la de ${nombreSiu}`}
              >
                {c}
              </li>
            ))}
          </ul>
        </section>
      )}

      {docente.comentarios.length > 0 ? (
        <>
          {menciones.length > 0 && (
            <section className="space-y-1">
              <h4 className="rotulo text-stone-500">Posibles menciones a {nombreSiu}</h4>
              <ListaComentarios comentarios={menciones} />
            </section>
          )}
          {otros.length > 0 && (
            <section className="space-y-1">
              <h4 className="rotulo text-stone-500">
                {menciones.length > 0 ? "Otros comentarios" : `Comentarios sobre ${docente.nombre}`}
              </h4>
              <ListaComentarios comentarios={otros} />
              {restantes > 0 && (
                <p className="text-center text-sm text-stone-500">
                  +{restantes} {restantes === 1 ? "comentario" : "comentarios"}
                </p>
              )}
            </section>
          )}
        </>
      ) : (
        <h4 className="rotulo text-stone-500">Docente sin comentarios</h4>
      )}
    </article>
  );
}

function ListaComentarios({ comentarios }: { comentarios: ContextoDocente["comentarios"] }) {
  return (
    <ul className="-mx-2">
      {comentarios.map((c) => (
        <Comentario key={c.codigo} {...c} resaltadas={c.palabras} />
      ))}
    </ul>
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
    <li className="flex gap-2 p-2">
      <Quote size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-stone-400" />
      <div className="min-w-0 flex-1">
        <p className="text-base/relaxed text-stone-700">
          {partes.map((parte, i) =>
            resaltadas.includes(normalizarNombre(parte)) ? (
              <mark key={i} className="rounded bg-fiuba/20 px-0.5 text-stone-900">
                {parte}
              </mark>
            ) : (
              parte
            )
          )}
          <span className="select-none">{"\u00A0 "}</span>
          <span className="font-mono text-xs whitespace-nowrap text-stone-400 tabular-nums select-none">
            {cuatrimestre}
          </span>
        </p>
      </div>
    </li>
  );
}
