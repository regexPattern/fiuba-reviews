"use client";

import type { ContextoDocente } from "@/lib/contexto";
import { History, Link, Quote, Users } from "@withicons/react/plush";
import { useEffect, useState } from "react";
import {
  razonesCandidato,
  type Candidato,
  type DocenteRegistrado,
  type Razon
} from "@/lib/docentes";
import { normalizarNombre } from "@/lib/nombres";
import { Anillo } from "../progreso";

type Estado =
  | { tipo: "cargando" }
  | { tipo: "listo"; docentes: ContextoDocente[] }
  | { tipo: "error"; mensaje: string };

export function ContextoDocentes({
  nombreSiu,
  candidatos,
  anterior
}: {
  nombreSiu: string;
  candidatos: Candidato[];
  anterior?: DocenteRegistrado;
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

  const porCodigo = new Map(
    estado.tipo === "listo" ? estado.docentes.map((d) => [d.codigo, d]) : []
  );
  return (
    <ul className={`grid gap-3 ${candidatos.length > 1 ? "lg:grid-cols-2" : ""}`}>
      {candidatos.map((c, i) => {
        const docente = porCodigo.get(c.codigo);
        return (
          <li key={c.codigo} className="space-y-2 rounded-lg border border-stone-200 p-3">
            <header className="flex items-start justify-between gap-3">
              <h3 className="text-lg font-medium text-stone-900">
                {i + 1}. {c.nombre}{" "}
                <span className="font-mono text-base font-normal text-stone-500">
                  {c.codigoMateria}
                </span>
              </h3>
              <p
                className="flex shrink-0 items-center gap-2"
                title="Probabilidad: promedio del parecido y las palabras en común, más el bono por colegas; máximo 100%."
              >
                <span className="font-mono text-base text-stone-700 tabular-nums">
                  {porcentaje(c.puntaje)}
                </span>
                <Anillo porcion={c.puntaje} />
              </p>
            </header>
            <Desglose candidato={c} anterior={anterior} />
            {estado.tipo === "error" ? (
              <p role="alert" className="text-sm text-yellow-800">
                {estado.mensaje}
              </p>
            ) : docente ? (
              <TarjetaContexto docente={docente} nombreSiu={nombreSiu} colegas={c.colegas} />
            ) : (
              <p className="text-sm text-stone-500">
                {estado.tipo === "cargando" ? "Cargando comentarios…" : "Sin contexto disponible."}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

const ICONOS_RAZON = {
  catedra: Users,
  anterior: History,
  vinculado: Link
} satisfies Record<Razon["tipo"], unknown>;

const porcentaje = (valor: number) => `${Math.round(valor * 100)}%`;

const CLASES_PILL =
  "inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-3 py-1 text-sm text-stone-700";

function Senal({ etiqueta, valor, titulo }: { etiqueta: string; valor: string; titulo?: string }) {
  return (
    <li className={CLASES_PILL} title={titulo}>
      {etiqueta}
      <span className="border-l border-stone-200 pl-1.5 font-mono text-stone-500 tabular-nums">
        {valor}
      </span>
    </li>
  );
}

function Desglose({ candidato, anterior }: { candidato: Candidato; anterior?: DocenteRegistrado }) {
  const razones = razonesCandidato(candidato, anterior);
  const { desglose } = candidato;
  return (
    <div className="space-y-3 text-sm">
      {razones.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {razones.map(({ tipo, texto, detalle }) => {
            const Icono = ICONOS_RAZON[tipo];
            return (
              <li key={tipo} title={detalle} className={CLASES_PILL}>
                <Icono size={14} aria-hidden="true" className="shrink-0" />
                {texto}
              </li>
            );
          })}
        </ul>
      )}
      <div className="space-y-2">
        {desglose && (
          <ul className="flex flex-wrap gap-1.5">
            <Senal
              etiqueta="Parecido"
              valor={porcentaje(desglose.trigramas)}
              titulo="Parecido del nombre por trigramas"
            />
            <Senal
              etiqueta="Palabras"
              valor={porcentaje(desglose.cobertura)}
              titulo="Proporción de palabras del nombre en común"
            />
            {desglose.bonoColegas > 0 && (
              <Senal
                etiqueta="Colegas"
                valor={`+${porcentaje(desglose.bonoColegas)}`}
                titulo={candidato.colegas?.join(", ")}
              />
            )}
            {candidato.probabilidad !== undefined && (
              <Senal etiqueta="IA" valor={porcentaje(candidato.probabilidad)} />
            )}
          </ul>
        )}
      </div>
    </div>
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
    <article className="space-y-4 border-t border-stone-200 pt-3 text-sm">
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
              <ListaComentarios comentarios={menciones} nombre={docente.nombre} />
            </section>
          )}
          {otros.length > 0 && (
            <section className="space-y-1">
              <h4 className="rotulo text-stone-500">
                {menciones.length > 0 ? "Otros comentarios" : `Comentarios sobre ${docente.nombre}`}
              </h4>
              <ListaComentarios comentarios={otros} nombre={docente.nombre} />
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

function ListaComentarios({
  comentarios,
  nombre
}: {
  comentarios: ContextoDocente["comentarios"];
  nombre: string;
}) {
  // También se resalta el nombre del candidato para ver si el comentario habla de él.
  const delNombre = normalizarNombre(nombre)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((p) => p.length >= 3);
  return (
    <ul className="-mx-2">
      {comentarios.map((c) => (
        <Comentario key={c.codigo} {...c} resaltadas={[...c.palabras, ...delNombre]} />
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
