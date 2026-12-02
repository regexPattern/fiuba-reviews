import type { Puntuacion } from "./actualizador";
import type { Catedra } from "@/lib/ofertas";
import type { ReactNode } from "react";
import { Dialog } from "@base-ui/react/dialog";
import {
  AlertTriangle,
  CalendarDays,
  ChevronRight,
  Close,
  MessageSquareText,
  Sparkles
} from "@withicons/react/line";
import { useState } from "react";
import {
  mapearRol,
  ROLES,
  type DocenteEmparejado,
  type MateriaEnRevision,
  type Rol
} from "@/lib/docentes";
import { normalizarNombre } from "@/lib/nombres";
import { formatearCuatrimestre, type Resolucion } from "@/lib/ofertas";
import { ContextoDocentes } from "./contexto-docentes";
import { ICONOS_RESOLUCION } from "./iconos-resolucion";
import { Progreso } from "./progreso";
import { SelectorDocente } from "./selector-docente";

const CLASES_PILL = "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm";

const RESOLUCIONES = {
  "oferta-mas-reciente": () => "Oferta más reciente de",
  coincidentes: (n: number) => `Coinciden ${n} carreras`,
  union: (n: number) => `Unión de ${n} carreras`,
  discrepancias: (n: number) => `Unión de ${n} carreras con discrepancias`
} satisfies Record<Resolucion, (carreras: number) => string>;

/** Devuelve "Curso 1A" para las comisiones que siguen el formato habitual, o el nombre tal cual. */
function describirComision(nombre: string) {
  const curso = nombre.match(/^curso\s*:?\s*(\d+[a-z]?)\b/i);
  return curso ? `Curso ${curso[1]!.toUpperCase()}` : nombre.trim();
}

/** Devuelve la primera palabra del nombre del SIU, que suele ser el apellido, capitalizada. */
function primerApellido(nombreSiu: string) {
  const palabra = nombreSiu.trim().split(/\s+/)[0] ?? "";
  return palabra.charAt(0) + palabra.slice(1).toLocaleLowerCase("es");
}

function prioridad(rol: Rol | null) {
  return rol ? ROLES.indexOf(rol) : ROLES.length;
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
  /** No se pasa si ningún docente nuevo tiene candidatos. */
  onResolverConIa: (() => void) | undefined;
  /** Docente de la base o `DOCENTE_NUEVO` elegido para cada nombre del SIU sin registrar. */
  elegidos: Record<string, string>;
  onElegir: (nombreSiu: string, valor: string) => void;
}) {
  const nuevos = materia.docentes.filter((d) => d.estado === "nuevo");
  const usados = new Set(Object.values(elegidos));
  const resueltos = materia.docentes.filter(
    (d) => d.estado === "registrado" || elegidos[d.nombreSiu]
  );
  const nombresResueltos = new Set(resueltos.map((d) => normalizarNombre(d.nombreSiu)));
  const catedrasResueltas = new Set(
    materia.catedras.filter((c) =>
      c.docentes.every((d) => nombresResueltos.has(normalizarNombre(d.nombre)))
    )
  );
  const nombresBase = new Map(
    materia.docentes.map((d) => [
      normalizarNombre(d.nombreSiu),
      d.estado === "registrado"
        ? d.docente.nombre
        : (d.candidatos.find((c) => c.codigo === elegidos[d.nombreSiu])?.nombre ??
          (elegidos[d.nombreSiu] ? primerApellido(d.nombreSiu) : null))
    ])
  );
  const IconoResolucion = ICONOS_RESOLUCION[materia.resolucion];
  const describir = RESOLUCIONES[materia.resolucion];
  // El encabezado reserva el mismo ancho que la barra de scroll del contenido para que el botón
  // quede alineado con los selectores de abajo.
  const [anchoScrollbar, setAnchoScrollbar] = useState(0);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header
        className="space-y-3 pb-4"
        style={{ paddingRight: `calc(${anchoScrollbar}px + var(--spacing) * 3)` }}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h2 className="flex min-w-0 items-baseline gap-3 text-2xl/8 font-medium tracking-tight text-stone-900">
            <span className="shrink-0 font-mono font-normal text-stone-500">{materia.codigo}</span>
            <span className="min-w-0">{materia.nombre}</span>
          </h2>
          {onResolverConIa && (
            <button
              type="button"
              className="boton-ia boton-secundario"
              aria-busy={puntuacion?.estado === "cargando"}
              disabled={puntuacion?.estado === "cargando"}
              onClick={onResolverConIa}
            >
              <Sparkles size={16} aria-hidden="true" className="shrink-0 text-fiuba" />
              {puntuacion?.estado === "cargando" ? "Resolviendo…" : "Resolver con IA"}
            </button>
          )}
        </div>
        <p className="flex flex-wrap items-center gap-2">
          <span className={`${CLASES_PILL} border-stone-200 bg-stone-50 font-mono text-stone-700`}>
            <CalendarDays size={14} aria-hidden="true" className="shrink-0 text-stone-500" />
            {formatearCuatrimestre(materia.cuatrimestre)}
          </span>
          <span
            className={`${CLASES_PILL} ${materia.resolucion === "discrepancias" ? "border-yellow-300 bg-yellow-50 text-yellow-800" : "border-stone-200 bg-stone-50 text-stone-700"}`}
            title={materia.carreras.join("\n")}
          >
            <IconoResolucion
              size={14}
              aria-hidden="true"
              className={`shrink-0 ${materia.resolucion === "discrepancias" ? "" : "text-stone-500"}`}
            />
            {describir(materia.carreras.length)}
            {materia.carreras.length === 1 && (
              <span className="font-medium text-stone-900">{materia.carreras[0]}</span>
            )}
          </span>
        </p>
      </header>

      {/* Solo scrollea el contenido: el encabezado queda afuera para que el resplandor del botón de
          IA no se recorte contra el borde del área scrolleable. */}
      <div
        ref={(el) => {
          if (el) setAnchoScrollbar(el.offsetWidth - el.clientWidth);
        }}
        className="relative -ml-1 min-h-0 flex-1 scrollbar-gutter-stable overflow-y-auto overscroll-contain pr-3 pb-8 pl-1"
      >
        <section className="border-b border-stone-200">
          <h3 className="flex items-center gap-2 py-3 text-xl/8 font-medium tracking-tight text-stone-900">
            Docentes resueltos
            <Progreso resueltos={resueltos.length} total={materia.docentes.length} />
          </h3>
        </section>

        <Seccion
          titulo="Docentes sin registrar"
          contador={
            <Progreso
              resueltos={nuevos.filter((d) => elegidos[d.nombreSiu]).length}
              total={nuevos.length}
            />
          }
        >
          <div className="space-y-3">
            {puntuacion?.estado === "error" && (
              <p role="alert" className="text-sm text-yellow-800">
                {puntuacion.mensaje}
              </p>
            )}
            {nuevos.length === 0 ? (
              <p className="text-sm text-stone-500">Todos los docentes están registrados.</p>
            ) : (
              <ul className="space-y-2">
                {nuevos.map((docente) => (
                  <FilaDocenteNuevo
                    key={docente.nombreSiu}
                    docente={docente}
                    valor={elegidos[docente.nombreSiu] ?? ""}
                    usados={usados}
                    onElegir={(valor) => onElegir(docente.nombreSiu, valor)}
                  />
                ))}
              </ul>
            )}
          </div>
        </Seccion>

        <Seccion
          titulo="Cátedras resueltas"
          contador={<Progreso resueltos={catedrasResueltas.size} total={materia.catedras.length} />}
        >
          {materia.catedras.length === 0 ? (
            <p className="text-sm text-stone-500">No tiene comisiones de cursada con docentes.</p>
          ) : (
            <ul className="space-y-2">
              {materia.catedras.map((catedra) => (
                <FilaCatedra
                  key={catedra.docentes.map((d) => d.nombre).join("\n")}
                  catedra={catedra}
                  nombresBase={nombresBase}
                />
              ))}
            </ul>
          )}
        </Seccion>
      </div>
    </div>
  );
}

function Seccion({
  titulo,
  contador,
  children
}: {
  titulo: string;
  contador: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="border-b border-stone-200 pb-6 last:border-b-0">
      <h3 className="flex items-center gap-2 py-3 text-xl/8 font-medium tracking-tight text-stone-900">
        {titulo}
        {contador}
      </h3>
      <div className="pt-1">{children}</div>
    </section>
  );
}

function FilaCatedra({
  catedra,
  nombresBase
}: {
  catedra: Catedra;
  nombresBase: Map<string, string | null>;
}) {
  const docentes = catedra.docentes
    .map((d) => ({
      ...d,
      rolMapeado: mapearRol(d.rol),
      nombreBase: nombresBase.get(normalizarNombre(d.nombre)) ?? null
    }))
    .sort((a, b) => prioridad(a.rolMapeado) - prioridad(b.rolMapeado));
  const cursos = [...new Set(catedra.comisiones.map(describirComision))];
  const variantes = [...new Set(catedra.variantes.map(describirComision))];
  const IconoUnion = ICONOS_RESOLUCION.union;
  const etiquetaVariantes = variantes
    .map((v, i) => (i === 0 ? v : v.replace(/^Curso (?=\d)/, "")))
    .join(" + ");
  const etiquetaCursos = variantes.length
    ? cursos.length > 1
      ? `${cursos.join(" · ")} (${etiquetaVariantes})`
      : etiquetaVariantes
    : cursos.join(" · ");
  return (
    <li className="flex min-h-[31px] items-center gap-2">
      <ChevronRight size={14} aria-hidden="true" className="shrink-0 text-stone-400" />
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
          <h4 className="text-base tracking-tight text-stone-900 uppercase">
            {docentes.map((d, i) => (
              <span key={d.nombre}>
                {i > 0 && "-"}
                {d.nombreBase ?? (
                  <span className="inline-block rounded border border-dashed border-stone-400 px-1 leading-5 text-stone-500">
                    <span className="sr-only">Docente pendiente: </span>
                    {primerApellido(d.nombre)}
                  </span>
                )}
              </span>
            ))}
          </h4>
          <span
            className="inline-flex items-center gap-1 text-sm text-stone-500"
            title={[...catedra.comisiones, ...catedra.variantes].join("\n")}
          >
            {variantes.length > 0 && (
              <IconoUnion
                size={14}
                aria-label="Unión de variantes de práctica"
                className="shrink-0"
              />
            )}
            <span>
              {etiquetaCursos.split(/(\b\d+[A-Z]?\b)/i).map((parte, i) =>
                i % 2 ? (
                  <span key={i} className="font-mono">
                    {parte}
                  </span>
                ) : (
                  parte
                )
              )}
            </span>
          </span>
        </div>
      </div>
    </li>
  );
}

function FilaDocenteNuevo({
  docente,
  valor,
  usados,
  onElegir
}: {
  docente: Extract<DocenteEmparejado, { estado: "nuevo" }>;
  valor: string;
  usados: Set<string>;
  onElegir: (valor: string) => void;
}) {
  const tieneMenciones = docente.candidatos.some((c) => c.tieneMenciones);
  const selector = (
    <SelectorDocente
      nombreSiu={docente.nombreSiu}
      valor={valor}
      candidatos={docente.candidatos}
      usados={usados}
      onChange={onElegir}
    />
  );
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <div className="flex min-w-0 items-center gap-2">
        <ChevronRight size={14} aria-hidden="true" className="shrink-0 text-stone-400" />
        <NombreDocente docente={docente} />
      </div>
      <span className="ml-auto flex items-center gap-2">
        {docente.candidatos.length > 0 && (
          <Dialog.Root>
            <Dialog.Trigger
              className="relative boton text-stone-500 transition-colors hover:text-stone-900 data-popup-open:text-fiuba motion-reduce:transition-none"
              aria-label={`Contexto de los candidatos para ${docente.nombreSiu}${tieneMenciones ? " (hay comentarios que lo nombran)" : ""}`}
            >
              <MessageSquareText size={16} aria-hidden="true" />
              {/* Centrado sobre la esquina redondeada del globo, que en el viewBox de 24 está en
                  (20.4, 4.1): a 2.4px del borde derecho y 2.7px del de arriba con el ícono de 16px. */}
              {tieneMenciones && (
                <span className="absolute top-[-1.3px] right-[-1.6px] size-2 rounded-full border border-current bg-fiuba-claro" />
              )}
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Backdrop className="fixed inset-0 z-40 bg-stone-900/20 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none" />
              <Dialog.Popup
                className={`fixed top-1/2 left-1/2 z-40 flex max-h-[85vh] ${docente.candidatos.length > 1 ? "w-[min(64rem,calc(100vw-3rem))]" : "w-[min(44rem,calc(100vw-3rem))]"} -translate-1/2 flex-col relieve bg-white transition-[scale,opacity] duration-150 outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none`}
              >
                <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-stone-200 p-4">
                  <div className="min-w-0">
                    <p className="rotulo text-stone-500">
                      {docente.candidatos.length === 1 ? "Candidato para" : "Candidatos para"}
                    </p>
                    <Dialog.Title>
                      <NombreDocente docente={docente} />
                    </Dialog.Title>
                  </div>
                  <span className="ml-auto flex items-center gap-2">
                    {selector}
                    <Dialog.Close
                      className="boton p-1 text-stone-500 hover:text-stone-900"
                      aria-label="Cerrar"
                    >
                      <Close size={18} aria-hidden="true" />
                    </Dialog.Close>
                  </span>
                </header>
                <div className="min-h-0 overflow-y-auto p-4">
                  <ContextoDocentes nombreSiu={docente.nombreSiu} candidatos={docente.candidatos} />
                </div>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        )}
        {selector}
      </span>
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
          <AlertTriangle size={14} aria-hidden="true" className="shrink-0" />
          {rolesSiu}
        </span>
      ) : null}
    </span>
  );
}
