import type { Puntuacion } from "./actualizador";
import type { DocenteEmparejado, MateriaEnRevision } from "@/lib/docentes";
import { IconAlertTriangle } from "@tabler/icons-react";
import { MessageSquareText, Sparkles } from "@withicons/react/line";
import { useState } from "react";
import { formatearCuatrimestre, type Resolucion } from "@/lib/ofertas";
import { MIN_PROBABILIDAD_PRESELECCION } from "@/lib/puntuacion";
import { Contador } from "./contador";
import { ContextoDocentes } from "./contexto-docentes";
import { SelectorDocente } from "./selector-docente";

const CLASES_PILL = "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm";

function resumirCarreras(carreras: string[]) {
  return carreras.length === 1 ? carreras[0] : `${carreras.length} carreras`;
}

function describirResolucion(resolucion: Resolucion, carreras: number) {
  switch (resolucion) {
    case "oferta-mas-reciente":
      return "Oferta más reciente";
    case "coincidentes":
      return `Coinciden ${carreras} carreras`;
    case "union":
      return `Unión de ${carreras} carreras`;
    case "discrepancias":
      return `Unión de ${carreras} carreras con discrepancias`;
  }
}

export function DetalleMateria({
  materia,
  puntuacion,
  onResolverConIa,
  elegidos,
  onElegir
}: {
  materia: MateriaEnRevision;
  puntuacion: Puntuacion | undefined;
  /** No se pasa si ningún docente tiene candidatos. */
  onResolverConIa: (() => void) | undefined;
  /**
   * Docente de la base o `DOCENTE_NUEVO` elegido para cada nombre del SIU. En los registrados, solo
   * si se cambió el vínculo.
   */
  elegidos: Record<string, string>;
  onElegir: (nombreSiu: string, valor: string) => void;
}) {
  const nuevos = materia.docentes.filter((d) => d.estado === "nuevo");
  const registrados = materia.docentes.filter((d) => d.estado === "registrado");
  const usados = new Set(
    materia.docentes.flatMap((d) => {
      const valor = elegidos[d.nombreSiu] ?? (d.estado === "registrado" ? d.docente.codigo : "");
      return valor ? [valor] : [];
    })
  );
  const docentesSiu = materia.docentes.map((d) => d.nombreSiu);
  const fila = (docente: DocenteEmparejado) => (
    <FilaDocente
      key={docente.nombreSiu}
      docente={docente}
      valor={elegidos[docente.nombreSiu]}
      usados={usados}
      docentesSiu={docentesSiu.filter((n) => n !== docente.nombreSiu)}
      onElegir={(valor) => onElegir(docente.nombreSiu, valor)}
    />
  );
  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <h2 className="text-2xl/8 font-medium tracking-tight text-stone-900">{materia.nombre}</h2>
        <p className="flex flex-wrap items-center gap-2">
          <span className={`${CLASES_PILL} border-stone-200 bg-stone-50 font-mono text-stone-700`}>
            {materia.codigo}
          </span>
          <span className={`${CLASES_PILL} border-stone-200 bg-stone-50 font-mono text-stone-700`}>
            {formatearCuatrimestre(materia.cuatrimestre)}
          </span>
          <span
            className={`${CLASES_PILL} ${materia.resolucion === "discrepancias" ? "border-yellow-300 bg-yellow-50 text-yellow-800" : "border-stone-200 bg-stone-50 text-stone-700"}`}
            title={materia.carreras.join("\n")}
          >
            {materia.resolucion === "discrepancias" ? (
              <IconAlertTriangle size={14} className="shrink-0" />
            ) : null}
            {describirResolucion(materia.resolucion, materia.carreras.length)}
          </span>
        </p>
      </header>

      <section className="space-y-3">
        <header className="space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-xl/8 font-medium tracking-tight text-stone-900">
              Docentes sin registrar
              <Contador cantidad={nuevos.length} />
            </h3>
            {onResolverConIa && (
              <button
                type="button"
                className="boton-secundario disabled:pointer-events-none disabled:text-stone-400"
                disabled={puntuacion?.estado === "cargando"}
                onClick={onResolverConIa}
              >
                <Sparkles size={16} aria-hidden="true" className="shrink-0 text-fiuba" />
                {puntuacion?.estado === "cargando" ? "Resolviendo…" : "Resolver con IA"}
              </button>
            )}
          </div>
          <p className="text-sm text-stone-600">
            Elegí si cada uno es un docente que ya está en la base, de la materia o de una
            equivalencia, o uno nuevo.
          </p>
          {puntuacion?.estado === "error" && (
            <p role="alert" className="text-sm text-yellow-800">
              {puntuacion.mensaje}
            </p>
          )}
        </header>
        {nuevos.length === 0 ? (
          <p className="text-sm text-stone-500">Todos los docentes están registrados.</p>
        ) : (
          <ul className="space-y-2">{nuevos.map(fila)}</ul>
        )}
      </section>

      {registrados.length > 0 && (
        <section className="space-y-3">
          <header className="space-y-1">
            <h3 className="flex items-center gap-2 text-xl/8 font-medium tracking-tight text-stone-900">
              Docentes registrados
              <Contador cantidad={registrados.length} />
            </h3>
            <p className="text-sm text-stone-600">
              Se vincularon por el nombre del SIU en una actualización anterior. Si alguno está mal,
              elegí otro docente o uno nuevo.
            </p>
          </header>
          <ul className="space-y-2">{registrados.map(fila)}</ul>
        </section>
      )}

      <section className="space-y-2">
        <h3 className="flex items-center gap-2 text-xl/8 font-medium tracking-tight text-stone-900">
          Cátedras
          <Contador cantidad={materia.catedras.length} />
        </h3>
        {materia.catedras.length === 0 ? (
          <p className="text-sm text-stone-500">No tiene comisiones de cursada con docentes.</p>
        ) : (
          <ul className="divide-y divide-stone-200">
            {materia.catedras.map((catedra) => (
              <li key={catedra.docentes.map((d) => d.nombre).join("\n")} className="space-y-2 py-4">
                <ul className="space-y-0.5">
                  {catedra.docentes.map((docente) => (
                    <li key={docente.nombre} className="flex items-baseline gap-3">
                      <span className="text-base tracking-tight text-stone-900">
                        {docente.nombre}
                      </span>
                      {docente.rol ? (
                        <span className="text-sm text-stone-500">{docente.rol}</span>
                      ) : null}
                    </li>
                  ))}
                </ul>
                <p className="text-sm text-stone-500" title={catedra.carreras.join("\n")}>
                  {catedra.comisiones.join(" · ")} · {resumirCarreras(catedra.carreras)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function FilaDocente({
  docente,
  valor,
  usados,
  docentesSiu,
  onElegir
}: {
  docente: DocenteEmparejado;
  /** Lo elegido a mano o por la IA; en un registrado, `undefined` si se mantiene el vínculo. */
  valor: string | undefined;
  usados: Set<string>;
  docentesSiu: string[];
  onElegir: (valor: string) => void;
}) {
  const [conContexto, setConContexto] = useState(false);
  const vinculado = docente.estado === "registrado" ? docente.docente.codigo : undefined;
  const probabilidadVinculo = docente.candidatos.find((c) => c.codigo === vinculado)?.probabilidad;
  const esDudoso =
    valor === undefined &&
    probabilidadVinculo !== undefined &&
    probabilidadVinculo < MIN_PROBABILIDAD_PRESELECCION;
  return (
    <li className="space-y-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <NombreDocente docente={docente} />
        <span className="ml-auto flex items-center gap-2">
          {esDudoso && (
            <span
              className="flex items-center gap-1 text-sm text-yellow-800"
              title={`Probabilidad según la Decisions API: ${Math.round(probabilidadVinculo * 100)}%`}
            >
              <IconAlertTriangle size={14} className="shrink-0" />
              Dudoso
            </span>
          )}
          {docente.candidatos.length > 0 && (
            <button
              type="button"
              className="boton text-stone-500 hover:text-stone-900 aria-expanded:text-fiuba"
              aria-expanded={conContexto}
              aria-label={`Contexto de los candidatos para ${docente.nombreSiu}`}
              title="Ver comentarios y compañeros de cátedra de los candidatos"
              onClick={() => setConContexto(!conContexto)}
            >
              <MessageSquareText size={16} aria-hidden="true" />
            </button>
          )}
          <SelectorDocente
            nombreSiu={docente.nombreSiu}
            valor={valor ?? vinculado ?? ""}
            vinculado={vinculado}
            candidatos={docente.candidatos}
            usados={usados}
            onChange={(nuevo) => onElegir(nuevo === vinculado ? "" : nuevo)}
          />
        </span>
      </div>
      {conContexto && (
        <ContextoDocentes
          nombreSiu={docente.nombreSiu}
          candidatos={docente.candidatos}
          docentesSiu={docentesSiu}
        />
      )}
    </li>
  );
}

function NombreDocente({ docente }: { docente: DocenteEmparejado }) {
  const rolesSiu = docente.rolesSiu.join(" · ");
  return (
    <span className="flex min-w-0 items-baseline gap-3">
      <span className="text-base tracking-tight text-stone-900">{docente.nombreSiu}</span>
      {docente.rol ? (
        <span className="text-sm text-stone-500" title={rolesSiu}>
          {docente.rol}
        </span>
      ) : rolesSiu ? (
        <span className="flex items-center gap-1 text-sm text-yellow-800" title="Rol sin mapear">
          <IconAlertTriangle size={14} className="shrink-0" />
          {rolesSiu}
        </span>
      ) : null}
    </span>
  );
}
