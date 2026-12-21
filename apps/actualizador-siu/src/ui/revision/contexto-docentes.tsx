"use client";

import type { Candidato, DocenteRegistrado, MotivoRevision } from "@/model/docentes";
import type { ComentarioSeleccionado, ContextoDocente } from "@/model/menciones";
import { Tooltip } from "@base-ui/react/tooltip";
import { AlertTriangle, History, Link, Users } from "@withicons/react/line";
import { Quote } from "@withicons/react/plush";
import { useEffect, useId, useState } from "react";
import { razonesCandidato, type Razon } from "@/model/docentes";
import { Anillo } from "@/ui/shared/progreso";

type Estado =
  | { tipo: "cargando" }
  | { tipo: "listo"; docentes: ContextoDocente[] }
  | { tipo: "error"; mensaje: string };

export function ContextoDocentes({
  nombreSiu,
  candidatos,
  anterior,
  motivo
}: {
  nombreSiu: string;
  candidatos: Candidato[];
  anterior?: DocenteRegistrado;
  motivo: MotivoRevision;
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
        if (controlador.signal.aborted) {
          return;
        }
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
              <Puntaje candidato={c} />
            </header>
            <RazonesCandidato candidato={c} pendiente={{ nombreSiu, anterior, motivo }} />
            {estado.tipo === "error" ? (
              <p role="alert" className="text-sm text-yellow-800">
                {estado.mensaje}
              </p>
            ) : docente ? (
              <TarjetaContexto docente={docente} nombreSiu={nombreSiu} />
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
  vinculado: Link,
  revision: AlertTriangle
} satisfies Record<Razon["tipo"], unknown>;

const porcentaje = (valor: number) => `${Math.round(valor * 100)}%`;

const CLASES_PILL =
  "inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-3 py-1 text-sm text-stone-700";

function Puntaje({ candidato }: { candidato: Candidato }) {
  const idDesglose = useId();
  const { puntaje, desglose } = candidato;
  const total = porcentaje(puntaje);
  const bono = Math.round(desglose.bonoColegas * 100);

  return (
    <Tooltip.Root>
      <Tooltip.Trigger
        delay={250}
        aria-label={`Puntaje de ${candidato.nombre}, ${total}`}
        aria-describedby={idDesglose}
        className="flex shrink-0 cursor-help items-center gap-2 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fiuba"
      >
        <span className="grid text-right">
          <span className="text-xs text-stone-600">Puntaje</span>
          <span className="font-mono text-base text-stone-700 tabular-nums">{total}</span>
        </span>
        <Anillo porcion={puntaje} />
      </Tooltip.Trigger>
      <Tooltip.Portal keepMounted>
        <Tooltip.Positioner side="bottom" align="end" sideOffset={6} className="z-50">
          <Tooltip.Popup
            id={idDesglose}
            role="tooltip"
            className="max-w-(--available-width) rounded-md bg-stone-900 px-3 py-2 text-sm text-white shadow-md"
          >
            <dl className="space-y-1">
              <Senal etiqueta="Parecido del nombre" valor={porcentaje(desglose.trigramas)} />
              <Senal etiqueta="Palabras en común" valor={porcentaje(desglose.cobertura)} />
              <Senal etiqueta="Bono por colegas" valor={`${bono > 0 ? "+" : ""}${bono} puntos`} />
            </dl>
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

function Senal({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt>{etiqueta}</dt>
      <dd className="font-mono whitespace-nowrap tabular-nums">{valor}</dd>
    </div>
  );
}

function RazonesCandidato({
  candidato,
  pendiente
}: {
  candidato: Candidato;
  pendiente: { nombreSiu: string; anterior?: DocenteRegistrado; motivo: MotivoRevision };
}) {
  const razones = razonesCandidato(candidato, pendiente);
  if (razones.length === 0) {
    return null;
  }
  return (
    <ul className="flex flex-wrap gap-1.5">
      {razones.map(({ tipo, texto, detalle }) => {
        const Icono = ICONOS_RAZON[tipo];
        return (
          <li
            key={tipo}
            title={detalle}
            className={
              tipo === "revision"
                ? "inline-flex items-center gap-1.5 rounded-full border border-amber-400 bg-amber-50 px-3 py-1 text-sm text-amber-800"
                : CLASES_PILL
            }
          >
            <Icono size={14} aria-hidden="true" className="shrink-0" />
            {texto}
          </li>
        );
      })}
    </ul>
  );
}

function TarjetaContexto({ docente, nombreSiu }: { docente: ContextoDocente; nombreSiu: string }) {
  const { menciones, otros } = docente.comentarios;
  const mostrados = menciones.length + otros.length;
  const restantes = docente.cantidadComentarios - mostrados;
  return (
    <article className="space-y-4 border-t border-stone-200 pt-3 text-sm">
      {mostrados > 0 ? (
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

function ListaComentarios({ comentarios }: { comentarios: ComentarioSeleccionado[] }) {
  return (
    <ul className="-mx-2">
      {comentarios.map((c) => (
        <Comentario key={c.codigo} {...c} />
      ))}
    </ul>
  );
}

function Comentario({ cuatrimestre, segmentos }: ComentarioSeleccionado) {
  return (
    <li className="flex gap-2 p-2">
      <Quote size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-stone-400" />
      <div className="min-w-0 flex-1">
        <p className="text-base/relaxed text-stone-700">
          {segmentos.map(({ texto, resaltado }, i) =>
            resaltado ? (
              <mark key={i} className="rounded bg-fiuba/20 px-0.5 text-stone-900">
                {texto}
              </mark>
            ) : (
              texto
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
